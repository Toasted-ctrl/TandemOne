import { decisionAgentError } from './get-decision-agent'

// Decimals travel as strings to keep their precision
export type AdminUserSpendLimitPayload = {
    // 0 or more
    spend_limit_usd: string
    // When false the User can spend without restriction
    has_limit: boolean
}

export type AdminUserSpendLimit = {
    user_id: string
    spend_limit_usd: string
    has_limit: boolean
}

export async function addAdminUserSpendLimit(userId: string, payload: AdminUserSpendLimitPayload): Promise<AdminUserSpendLimit> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/user-privileges/spend-limit/${encodeURIComponent(userId)}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': applicationKey
            },
            credentials: 'include',
            body: JSON.stringify(payload)
        }
    )

    if (!response.ok) {
        // Surfaces the API's message, e.g. on a 409 when the User already has a limit
        throw await decisionAgentError(response, 'Failed to add spend limit')
    }

    return response.json()
}
