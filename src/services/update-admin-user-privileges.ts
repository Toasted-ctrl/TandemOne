import type { AdminUserPrivileges } from './get-admin-user-privileges'
import { decisionAgentError } from './get-decision-agent'

// Only what is sent changes. A privilege without a record yet is created by the API,
// starting from its default (a new spend limit starts at $0).
export type AdminUserPrivilegesUpdate = {
    transcription?: { has_access: boolean }
    spend_limit?: {
        // 0 or more, as a string to keep its precision
        spend_limit_usd?: string
        // When false the User can spend without restriction
        has_limit?: boolean
    }
}

// Returns all of the User's privileges after the change
export async function updateAdminUserPrivileges(userId: string, update: AdminUserPrivilegesUpdate): Promise<AdminUserPrivileges> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/users/${encodeURIComponent(userId)}/privileges`, {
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
        throw await decisionAgentError(response, 'Failed to update user privileges')
    }

    return response.json()
}
