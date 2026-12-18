export type AdminMcpAccessUsersResponse = {
    // Admins have access to every MCP without a record, so they're never listed
    user_ids: string[]
}

export async function getAdminMcpAccessUsers(mcpId: string): Promise<AdminMcpAccessUsersResponse> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/tools/mcp-access/${encodeURIComponent(mcpId)}`, {
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        throw new Error('Failed to load who has access')
    }

    return response.json()
}
