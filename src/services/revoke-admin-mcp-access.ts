import { decisionAgentError } from './get-decision-agent'

export async function revokeAdminMcpAccess(userId: string, mcpId: string): Promise<void> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const params = new URLSearchParams({ user_id: userId, mcp_id: mcpId })
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/tools/mcp-access?${params}`, {
            method: 'DELETE',
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        throw await decisionAgentError(response, 'Failed to revoke access')
    }
}
