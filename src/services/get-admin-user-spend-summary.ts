import type { AdminAggregateSpendSummary } from './get-admin-aggregate-spend-summary'
import { decisionAgentError } from './get-decision-agent'
import type { SpendPeriod, UserSpendLimit } from './get-user-spend'

// One User's spend for one period, broken down by model, with their current limit.
// A User without a configured limit comes back as a $0 limit with has_limit true,
// which is how the API enforces it, so the two cases can't be told apart here.
export type AdminUserSpendSummary = AdminAggregateSpendSummary & {
    user_id: string
    limit: UserSpendLimit
}

export async function getAdminUserSpendSummary(userId: string, period: SpendPeriod = 'current_month'): Promise<AdminUserSpendSummary> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const params = new URLSearchParams({ period })
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/user-spend/user/${encodeURIComponent(userId)}/summary?${params}`, {
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        throw await decisionAgentError(response, 'Failed to load spend')
    }

    return response.json()
}
