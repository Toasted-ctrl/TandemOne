// null means "use the provider default"
export type ModelParameters = {
    temperature: number | null
    top_k: number | null
    top_p: number | null
}

// An agent brings its own model and tools, so those are only sent when chatting with a model directly
export type StreamRequest = {
    // The last finished response of the conversation; left out to start a new one
    previousResponseId?: string | null
    prompt: string
} & (
    | { agentId: string }
    | {
        agentId?: undefined
        provider: string
        model: string
        parameters?: ModelParameters
        mcpTools?: string[]
        userVsFiles?: boolean
        userVsMemories?: boolean
        userVsSkills?: boolean
        webSearch?: boolean
    }
)

// The API runs these itself, unlike tools of type "function"
function buildTools(request: Extract<StreamRequest, { agentId?: undefined }>) {
    return [
        ...(request.mcpTools ?? []).map((id) => ({ type: "synapse:mcp", id })),
        ...(request.webSearch ? [{ type: "synapse:web_search" }] : []),
        ...(request.userVsFiles ? [{ type: "synapse:file_search" }] : []),
        ...(request.userVsMemories ? [{ type: "synapse:memory_search" }] : []),
        ...(request.userVsSkills ? [{ type: "synapse:skill_search" }] : []),
    ]
}

function buildRequestBody(request: StreamRequest) {
    const common = {
        input: request.prompt,
        previous_response_id: request.previousResponseId ?? null,
        stream: true,
    }
    if (request.agentId !== undefined) return { ...common, model: `agent/${request.agentId}` }

    return {
        ...common,
        model: `${request.provider}/${request.model}`,
        temperature: request.parameters?.temperature ?? null,
        top_p: request.parameters?.top_p ?? null,
        top_k: request.parameters?.top_k ?? null,
        tools: buildTools(request),
    }
}

export type StreamCallbacks = {
    onChunk: (text: string) => void
    // Only called once the response has finished, as a failed one can't be continued
    onResponseId?: (responseId: string) => void
    onToolCall?: (id: string, name: string, args: string) => void
    onToolResult?: (id: string, name: string, content: string, isError: boolean) => void
}

// A tool the API ran, sent when the call starts and again once it has a result
type ToolCallItem = {
    type: "synapse:tool_call"
    id: string
    name: string
    arguments: string
    output: string | null
    is_error: boolean
}

// The events of the Open Responses standard that the chat uses; all others are ignored
type StreamEvent =
    | { type: "response.output_text.delta"; delta: string }
    | { type: "response.output_item.added" | "response.output_item.done"; item: ToolCallItem | { type: "message" | "reasoning" } }
    | { type: "response.completed" | "response.incomplete"; response: { id: string } }
    | { type: "error"; error: { message?: string } }

// Thrown for failures the backend reports, so the chat can show them instead of an empty reply
export class StreamError extends Error {
    status?: number

    constructor(message: string, status?: number) {
        super(message)
        this.name = "StreamError"
        this.status = status
    }
}

const STATUS_MESSAGES: Record<number, string> = {
    502: "The upstream service returned an invalid response",
    503: "The service is temporarily unavailable",
    504: "The upstream service timed out",
}

async function errorFromResponse(response: Response) {
    let detail: unknown
    try {
        detail = (await response.json())?.error?.message
    } catch {
        // Not JSON, e.g. an HTML error page from a proxy
    }
    const message = typeof detail === "string" && detail
        ? detail
        : STATUS_MESSAGES[response.status] ?? "Something went wrong on the server"
    return new StreamError(`${message} (${response.status})`, response.status)
}

export async function streamAgent(
    request: StreamRequest,
    callbacks: StreamCallbacks,
    signal?: AbortSignal,
) {
    const applicationKey = import.meta.env.VITE_API_KEY

    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/responses`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-API-Key": applicationKey,
            },
            credentials: "include",
            signal,
            body: JSON.stringify(buildRequestBody(request)),
        },
    )

    if (!response.ok) throw await errorFromResponse(response)

    const reader = response.body?.getReader()
    if (!reader) throw new Error("No response body")

    const decoder = new TextDecoder()
    let buffer = ""

    while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })

        const lines = buffer.split("\n")
        buffer = lines.pop() ?? ""

        for (const line of lines) {
            if (!line.startsWith("data: ")) continue
            let event: StreamEvent
            try {
                event = JSON.parse(line.slice(6))
            } catch {
                continue // skip unparseable lines
            }

            switch (event.type) {
                case "response.output_text.delta":
                    callbacks.onChunk(event.delta)
                    break
                case "response.output_item.added":
                    if (event.item.type === "synapse:tool_call") {
                        callbacks.onToolCall?.(event.item.id, event.item.name, event.item.arguments)
                    }
                    break
                case "response.output_item.done":
                    if (event.item.type === "synapse:tool_call") {
                        callbacks.onToolResult?.(event.item.id, event.item.name, event.item.output ?? "", event.item.is_error)
                    }
                    break
                // Incomplete means it was cut off, e.g. by the output token limit; it can still be continued
                case "response.completed":
                case "response.incomplete":
                    callbacks.onResponseId?.(event.response.id)
                    return
                // Headers are already sent once streaming starts, so failures are reported as an event
                case "error":
                    throw new StreamError(event.error.message || "The response failed unexpectedly")
            }
        }
    }

    throw new StreamError("The connection was lost before the reply was finished")
}
