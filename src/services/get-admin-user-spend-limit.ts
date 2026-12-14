import type { AdminUserSpendLimit } from './add-admin-user-spend-limit'
import { decisionAgentError } from './get-decision-agent'

// A User without a configured limit comes back as a $0 limit with has_limit true,
// which is how the API enforces it, so the two cases can't be told apart here
export async function getAdminUserSpendLimit(userId: string): Promise<AdminUserSpendLimit> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/user-spend/${encodeURIComponent(userId)}`, {
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        throw await decisionAgentError(response, 'Failed to load spend limit')
    }

    return response.json()
}
