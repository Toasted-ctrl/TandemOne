import { decisionAgentError } from './get-decision-agent'

export type AdminMcpAccess = {
    user_id: string
    mcp_id: string
}

// For an admin the API answers the same, but stores nothing: admins already have access to every MCP
export async function grantAdminMcpAccess(userId: string, mcpId: string): Promise<AdminMcpAccess> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/tools/mcp-access`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': applicationKey
            },
            credentials: 'include',
            body: JSON.stringify({ user_id: userId, mcp_id: mcpId })
        }
    )

    if (!response.ok) {
        // Surfaces the API's reason, e.g. on a 409 when the user already has access
        throw await decisionAgentError(response, 'Failed to grant access')
    }

    return response.json()
}
