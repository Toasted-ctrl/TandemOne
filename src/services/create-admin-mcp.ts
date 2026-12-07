import type { AdminMcp } from './get-admin-mcps'
import { decisionAgentError } from './get-decision-agent'

export type McpTransport = 'streamable_http'

export type McpPayload = {
    name: string
    transport: McpTransport
    url: string
}

export async function createAdminMcp(mcp: McpPayload): Promise<AdminMcp> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/tools/mcp`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': applicationKey
            },
            credentials: 'include',
            body: JSON.stringify(mcp)
        }
    )

    if (!response.ok) {
        // Surfaces the API's reason, e.g. a name that's already taken
        throw await decisionAgentError(response, 'Failed to add MCP')
    }

    return response.json()
}
