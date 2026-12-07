import type { McpTransport } from './create-admin-mcp'

// Full MCP configuration, only visible to admins
export type AdminMcp = {
    id: string
    name: string
    transport: McpTransport
    url: string
    // Disabled MCPs are hidden from users and skipped by agents that use them
    is_active: boolean
}

export type AdminMcpsResponse = {
    mcps: AdminMcp[]
}

// Unlike getMcps, this includes disabled MCPs
export async function getAdminMcps(): Promise<AdminMcpsResponse> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/tools/mcp`, {
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        throw new Error('Failed to fetch MCPs')
    }

    return response.json()
}
