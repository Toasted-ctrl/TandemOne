import type { AdminUserSpendLimit, AdminUserSpendLimitPayload } from './add-admin-user-spend-limit'
import { decisionAgentError } from './get-decision-agent'

// Omitted fields are left unchanged
export type AdminUserSpendLimitUpdate = Partial<AdminUserSpendLimitPayload>

// Returns null on a 404, which the API sends when the User has no limit yet (or doesn't exist)
export async function updateAdminUserSpendLimit(userId: string, update: AdminUserSpendLimitUpdate): Promise<AdminUserSpendLimit | null> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/user-privileges/spend-limit/${encodeURIComponent(userId)}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': applicationKey
            },
            credentials: 'include',
            body: JSON.stringify(update)
        }
    )

    if (response.status === 404) {
        return null
    }

    if (!response.ok) {
        throw await decisionAgentError(response, 'Failed to update spend limit')
    }

    return response.json()
}
