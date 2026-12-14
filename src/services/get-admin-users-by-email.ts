export type ClientType = 'web_app' | 'user_cli' | 'service_account'

export const CLIENT_TYPE_LABELS: Record<ClientType, string> = {
    web_app: 'Web app',
    user_cli: 'CLI',
    service_account: 'Service account',
}

// A Person has one User per Client they signed in through
export type AdminUser = {
    user_id: string
    client_id: string
    client_type: ClientType
    client_name: string
}

export type AdminUsersResponse = {
    users: AdminUser[]
}

export async function getAdminUsersByEmail(email: string): Promise<AdminUsersResponse> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const params = new URLSearchParams({ email })
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/user-spend/users?${params}`, {
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        throw new Error('Failed to look up users')
    }

    return response.json()
}
