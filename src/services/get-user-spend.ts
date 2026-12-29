export type SpendPeriod = 'current_month' | 'last_month'

// Decimal fields arrive as JSON strings (e.g. "1.2345") to preserve precision
export type UserSpendUsage = {
    // Half-open UTC range: [from_date, to_date)
    from_date: string
    to_date: string
    period: SpendPeriod
    // token_spend_usd plus transcription_spend_usd
    total_spend_usd: string
    token_spend_usd: string
    input_token_count: number
    cache_read_token_count: number
    output_token_count: number
    // Sum of input, cache read and output token counts
    total_token_count: number
    // Decimal string
    transcription_duration_seconds: string
    transcription_spend_usd: string
}

export type UserSpendLimit = {
    // When false the User can spend without restriction and spend_limit_usd is meaningless
    has_limit: boolean
    // When has_limit is true, 0 means no spend is allowed at all
    spend_limit_usd: string
}

export type UserSpend = {
    user_id: string
    usage: UserSpendUsage
    limit: UserSpendLimit
}

export async function getUserSpend(period: SpendPeriod = 'current_month'): Promise<UserSpend> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const params = new URLSearchParams({ period })
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/user/me/spend?${params}`, {
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        throw new Error('Failed to fetch spend')
    }

    return response.json()
}
