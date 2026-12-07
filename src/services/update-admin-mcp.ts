import type { McpTransport } from './create-admin-mcp'
import type { AdminMcp } from './get-admin-mcps'
import { decisionAgentError } from './get-decision-agent'

// Omitted fields are left unchanged
export type AdminMcpUpdate = {
    name?: string
    transport?: McpTransport
    url?: string
    is_active?: boolean
}

export async function updateAdminMcp(id: string, update: AdminMcpUpdate): Promise<AdminMcp> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/tools/mcp/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': applicationKey
            },
            credentials: 'include',
            body: JSON.stringify(update)
        }
    )

    if (!response.ok) {
        throw await decisionAgentError(response, 'Failed to update MCP')
    }

    return response.json()
}
