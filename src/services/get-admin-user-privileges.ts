import { decisionAgentError } from './get-decision-agent'
import type { UserSpendLimit } from './get-user-spend'

// Everything an admin may change for a User. A privilege without a stored record
// shows its default: no transcription access, and an enforced $0 spend limit.
export type AdminUserPrivileges = {
    user_id: string
    transcription: { has_access: boolean }
    // Decimals travel as strings to keep their precision
    spend_limit: UserSpendLimit
}

export async function getAdminUserPrivileges(userId: string): Promise<AdminUserPrivileges> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/users/${encodeURIComponent(userId)}/privileges`, {
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        throw await decisionAgentError(response, 'Failed to load user privileges')
    }

    return response.json()
}
