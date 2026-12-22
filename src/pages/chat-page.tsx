import { useCallback, useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { AppHeader } from "../components/app-header"
import { ChatInput } from "../components/chat-input"
import { ChatWindow, type Message, type ContentBlock, type ToolBlock } from "../components/chat-window"
import type { ChatMode } from "../components/chat-mode-toggle"
import { getAgents, type AgentSummary } from "../services/get-agents"
import { getProviderModels, modelName, type ProvidersOffering } from "../services/get-models"
import { getProviderConfiguration, type ProviderConfiguration } from "../services/get-provider-configuration"
import { getMcps, type Mcp } from "../services/get-mcps"
import { getModelSampling, type ModelSamplingSupport } from "../services/get-model-sampling"
import { getPlaygroundAgent, type Agent } from "../services/get-playground-agent"
import { getUser, type User } from "../services/get-user"
import { streamAgent, StreamError, type ModelParameters } from "../services/stream-agent"
import { readLastChatTarget, writeLastChatTarget } from "../utils/last-chat-target"

const GREETINGS: ((name: string) => string)[] = [
    (name) => `Hi ${name}!`,
    (name) => `Hello ${name}!`,
    (name) => `Hey there, ${name}!`,
    (name) => `Welcome back, ${name}!`,
    (name) => `Good to see you, ${name}!`,
    (name) => `Nice to see you, ${name}!`,
    (name) => `Hey ${name}, what's on your mind?`,
    (name) => `What's up, ${name}?`,
    (name) => `How's it going, ${name}?`,
    (name) => `Ready when you are, ${name}!`,
    (name) => `What shall we build, ${name}?`,
    (name) => `What are we working on, ${name}?`,
    (name) => `Got a question, ${name}?`,
    (name) => `Let's get started, ${name}!`,
    (name) => `Back for more, ${name}?`,
    (name) => `Howdy ${name}!`,
    (name) => `Greetings, ${name}!`,
    (name) => `Ahoy ${name}!`,
    (name) => `Look who's here, ${name}!`,
    (name) => `What can I do for you, ${name}?`,
]

function randomGreeting() {
    return GREETINGS[Math.floor(Math.random() * GREETINGS.length)]
}

type ModelChoice = { provider: string, model: string }

// Only true once the lists have loaded and rule the model out, so a remembered model is usable before then
function isModelUnavailable(
    offerings: ProvidersOffering | null,
    providerConfigs: ProviderConfiguration[],
    provider: string,
    model: string,
): boolean {
    if (!offerings || !provider || !model) return false
    const offered = offerings.providers[provider]?.chat_completion.some((m) => m.model_id === model)
    const config = providerConfigs.find((p) => p.name === provider)
    const needsKey = config?.requires_api_key && !config.api_key_configured
    return !offered || !!needsKey
}

export function ChatPage() {
    const navigate = useNavigate()
    const [user, setUser] = useState<User | null>(null)
    const [offerings, setOfferings] = useState<ProvidersOffering | null>(null)
    const [providerConfigs, setProviderConfigs] = useState<ProviderConfiguration[]>([])
    const [messages, setMessages] = useState<Message[]>([])
    const [input, setInput] = useState("")
    const [loading, setLoading] = useState(false)
    // What was used on the last visit, with the names shown then; only read once
    const [remembered] = useState(readLastChatTarget)
    const [mode, setMode] = useState<ChatMode>(remembered.mode)
    const [chosenProvider, setChosenProvider] = useState(remembered.model?.provider ?? "")
    const [chosenModel, setChosenModel] = useState(remembered.model?.model ?? "")
    // Null until the list is first fetched
    const [agents, setAgents] = useState<AgentSummary[] | null>(null)
    const [agentId, setAgentId] = useState<string | null>(remembered.agent?.id ?? null)
    // Details of the selected agent; may briefly belong to the previous selection while the next one loads
    const [agentDetails, setAgentDetails] = useState<Agent | null>(null)
    const [mcps, setMcps] = useState<Mcp[]>([])
    const [selectedMcps, setSelectedMcps] = useState<string[]>([])
    const [userVsFiles, setUserVsFiles] = useState(false)
    const [userVsMemories, setUserVsMemories] = useState(false)
    const [userVsSkills, setUserVsSkills] = useState(false)
    const [webSearch, setWebSearch] = useState(false)
    const [parameters, setParameters] = useState<ModelParameters>({ temperature: null, top_p: null, top_k: null })
    // Tagged with the model it was fetched for, so a result for a previous model is never shown
    const [sampling, setSampling] = useState<ModelChoice & { support: ModelSamplingSupport } | null>(null)
    const [threadId, setThreadId] = useState<string | null>(null)
    const [greeting, setGreeting] = useState(randomGreeting)
    const abortRef = useRef<AbortController | null>(null)

    useEffect(() => {
        getUser()
            .then(setUser)
            .catch(() => navigate("/login", { replace: true }))
    }, [navigate])

    // Only uses state setters, so it never changes
    const loadAgents = useCallback(() => {
        getAgents("All", "Conversational")
            .then((res) => {
                setAgents(res.agents)
                // Drop the selection if the agent is no longer available
                setAgentId((prev) => prev && res.agents.some((a) => a.id === prev) ? prev : null)
            })
            .catch((err) => {
                console.error(err)
                setAgents((prev) => prev ?? [])
            })
    }, [])

    useEffect(() => {
        getProviderModels().then(setOfferings).catch(console.error)
        getProviderConfiguration().then((res) => setProviderConfigs(res.providers)).catch(console.error)
        getMcps().then((res) => setMcps(res.mcps)).catch(console.error)
        // Otherwise only fetched on switching to agent mode
        if (remembered.mode === "agent") loadAgents()
    }, [remembered, loadAgents])

    // Ignore a remembered model once we know it's no longer offered or its provider lost its API key
    const chosenUnavailable = isModelUnavailable(offerings, providerConfigs, chosenProvider, chosenModel)
    const provider = chosenUnavailable ? "" : chosenProvider
    const model = chosenUnavailable ? "" : chosenModel
    const samplingSupport = sampling?.provider === provider && sampling.model === model ? sampling.support : null

    // The remembered names stand in until the lists load, then the current names take over
    const rememberedModelName = remembered.model?.provider === provider && remembered.model.model === model
        ? remembered.model.name
        : undefined
    const currentModelName = model ? modelName(offerings, provider, model, rememberedModelName) : undefined
    // A loaded list drops an agent that's gone, so this only outlives loading if the list failed to load
    const agentName = agents?.find((a) => a.id === agentId)?.name
        ?? ((agentId && agentId === remembered.agent?.id && remembered.agent.name) || undefined)

    // Also forgets a model or agent once we know it's no longer available, as both are cleared then
    useEffect(() => {
        writeLastChatTarget({
            mode,
            model: provider && model ? { provider, model, name: currentModelName ?? "" } : null,
            agent: agentId ? { id: agentId, name: agentName ?? "" } : null,
        })
    }, [mode, provider, model, currentModelName, agentId, agentName])

    function handleModelSelect(nextProvider: string, nextModel: string) {
        setChosenProvider(nextProvider)
        setChosenModel(nextModel)
    }

    useEffect(() => {
        if (!provider || !model) return

        let cancelled = false
        getModelSampling(provider, model)
            .then((res) => {
                if (cancelled) return
                setSampling({ provider, model, support: res.sampling })
                // Drop values the new model can't accept so they aren't sent with the request
                setParameters((prev) => ({
                    temperature: res.sampling.temperature ? prev.temperature : null,
                    top_p: res.sampling.top_p ? prev.top_p : null,
                    top_k: res.sampling.top_k ? prev.top_k : null,
                }))
            })
            .catch(console.error)
        return () => { cancelled = true }
    }, [provider, model])

    useEffect(() => {
        if (!agentId) return

        let cancelled = false
        getPlaygroundAgent(agentId)
            .then((res) => { if (!cancelled) setAgentDetails(res) })
            // The description is only extra context, so chatting still works without it
            .catch(console.error)
        return () => { cancelled = true }
    }, [agentId])

    function handleModeChange(next: ChatMode) {
        setMode(next)
        // Refetch on every switch so newly created or shared agents show up
        if (next === "agent") loadAgents()
    }

    const assistantName = mode === "agent" ? agentName : currentModelName
    const assistantDescription = mode === "agent" && agentDetails?.id === agentId ? agentDetails.description : null

    async function handleSend() {
        const text = input.trim()
        if (!text || loading) return
        if (mode === "agent" ? !agentId : !provider || !model) return

        const userMessage: Message = { role: "user", content: text }
        setMessages((prev) => [...prev, userMessage])
        setInput("")
        setLoading(true)

        setMessages((prev) => [...prev, { role: "assistant", content: "", blocks: [{ type: "text", text: "" }], assistantName }])

        const controller = new AbortController()
        abortRef.current = controller

        function appendBlock(block: ContentBlock) {
            setMessages((prev) => {
                const updated = [...prev]
                const last = updated[updated.length - 1]
                const blocks = [...(last.blocks ?? [])]
                blocks.push(block)
                updated[updated.length - 1] = { ...last, blocks }
                return updated
            })
        }

        // Updates the latest tool block matching `match`, or appends `fallback` if there is none
        function updateToolBlock(
            match: (b: ToolBlock) => boolean,
            update: (b: ToolBlock) => ToolBlock,
            fallback?: ToolBlock,
        ) {
            setMessages((prev) => {
                const updated = [...prev]
                const last = updated[updated.length - 1]
                const blocks = [...(last.blocks ?? [])]
                const at = blocks.findLastIndex((b) => b.type === "tool" && match(b))
                const block = blocks[at]
                if (block?.type === "tool") blocks[at] = update(block)
                else if (fallback) blocks.push(fallback)
                else return prev
                updated[updated.length - 1] = { ...last, blocks }
                return updated
            })
        }

        try {
            const mcpToolIds = selectedMcps
                .map((name) => mcps.find((m) => m.name === name)?.id)
                .filter((id): id is string => !!id)

            await streamAgent(
                mode === "agent" && agentId
                    ? { threadId, agentId, prompt: text }
                    : {
                        threadId,
                        provider,
                        model,
                        prompt: text,
                        parameters,
                        mcpTools: mcpToolIds,
                        userVsFiles,
                        userVsMemories,
                        userVsSkills,
                        webSearch,
                    },
                {
                    onChunk: (chunk) => {
                        setMessages((prev) => {
                            const updated = [...prev]
                            const last = updated[updated.length - 1]
                            const blocks = [...(last.blocks ?? [])]
                            const lastBlock = blocks[blocks.length - 1]
                            if (lastBlock?.type === "text") {
                                blocks[blocks.length - 1] = { ...lastBlock, text: lastBlock.text + chunk }
                            } else {
                                blocks.push({ type: "text", text: chunk })
                            }
                            updated[updated.length - 1] = {
                                ...last,
                                content: last.content + chunk,
                                blocks,
                            }
                            return updated
                        })
                    },
                    onToolCall: (id, name, args) => {
                        appendBlock({ type: "tool", id, name, input: args, status: "running", startedAt: Date.now() })
                    },
                    onToolCallArgs: (id, args) => {
                        updateToolBlock(
                            (b) => b.id === id,
                            (b) => ({ ...b, input: b.input + args }),
                        )
                    },
                    onToolResult: (id, name, output, isError) => {
                        const status = isError ? "error" : "success"
                        updateToolBlock(
                            // Without an id, pair with the latest running call of the same tool
                            (b) => (id ? b.id === id : b.name === name && b.status === "running"),
                            (b) => ({ ...b, output, status, finishedAt: Date.now() }),
                            { type: "tool", id, name, input: "", output, status },
                        )
                    },
                    onThreadId: (id) => setThreadId(id),
                },
                controller.signal,
            )
        } catch (err) {
            if ((err as Error).name !== "AbortError") {
                const error = err instanceof StreamError
                    ? err.message
                    // fetch rejects with a TypeError when the server can't be reached at all
                    : "Couldn't reach the server. Check your connection and try again."
                console.error(err)
                setMessages((prev) => {
                    const last = prev[prev.length - 1]
                    if (last?.role !== "assistant") return prev
                    return [...prev.slice(0, -1), { ...last, error }]
                })
            }
        } finally {
            // Any call still waiting when the stream ends never got a result
            setMessages((prev) => {
                const last = prev[prev.length - 1]
                if (!last?.blocks?.some((b) => b.type === "tool" && b.status === "running")) return prev
                const blocks = last.blocks.map((b) =>
                    b.type === "tool" && b.status === "running"
                        ? { ...b, status: "error" as const, output: b.output ?? "No result received." }
                        : b,
                )
                return [...prev.slice(0, -1), { ...last, blocks }]
            })
            abortRef.current = null
            setLoading(false)
        }
    }

    return (
        <div className="flex h-svh flex-col bg-ui-950 bg-grid">
            <AppHeader
                showNewChat={messages.length > 0}
                onNewChat={() => {
                    if (loading) abortRef.current?.abort()
                    setMessages([])
                    setThreadId(null)
                    setLoading(false)
                    setGreeting(randomGreeting)
                }}
            />

            <ChatWindow
                messages={messages}
                loading={loading}
                mode={mode}
                greeting={user ? greeting(user.first_name) : undefined}
                greetingName={user?.first_name}
                assistantName={assistantName}
                assistantDescription={assistantDescription}
            />

            <ChatInput
                input={input}
                onInputChange={setInput}
                onSend={handleSend}
                loading={loading}
                mode={mode}
                onModeChange={handleModeChange}
                offerings={offerings}
                providerConfigs={providerConfigs}
                provider={provider}
                model={model}
                modelName={currentModelName}
                onModelSelect={handleModelSelect}
                agents={agents}
                agentId={agentId}
                agentName={agentName}
                onAgentSelect={setAgentId}
                mcps={mcps}
                selectedMcps={selectedMcps}
                onMcpToggle={(name) =>
                    setSelectedMcps((prev) =>
                        prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
                    )
                }
                userVsFiles={userVsFiles}
                onUserVsFilesToggle={() => setUserVsFiles((v) => !v)}
                userVsMemories={userVsMemories}
                onUserVsMemoriesToggle={() => setUserVsMemories((v) => !v)}
                userVsSkills={userVsSkills}
                onUserVsSkillsToggle={() => setUserVsSkills((v) => !v)}
                webSearch={webSearch}
                onWebSearchToggle={() => setWebSearch((v) => !v)}
                parameters={parameters}
                onParametersChange={setParameters}
                samplingSupport={samplingSupport}
            />
        </div>
    )
}
