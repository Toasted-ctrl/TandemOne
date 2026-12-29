import { decisionAgentError } from './get-decision-agent'
import type { SpendPeriod } from './get-user-spend'

// Decimal fields arrive as JSON strings (e.g. "1.2345") to preserve precision
export type AdminModelUsage = {
    model_uuid: string
    // Human friendly, e.g. "Claude Opus 5.5"
    model_name: string
    provider_name: string
    total_spend_usd: string
    input_token_count: number
    cache_read_token_count: number
    output_token_count: number
    // Sum of input, cache read and output token counts
    total_token_count: number
}

// Audio transcription usage for one transcription model
export type AdminTranscriptionUsage = {
    provider_id: string
    provider_name: string
    // The provider's model name, e.g. "gpt-transcribe"
    model_id: string
    transcription_count: number
    // Decimal string
    total_duration_seconds: string
    total_spend_usd: string
}

// Spend across all Users for one period
export type AdminAggregateSpendSummary = {
    // Half-open UTC range: [from_date, to_date)
    from_date: string
    to_date: string
    period: SpendPeriod
    // token_spend_usd plus transcription_spend_usd
    total_spend_usd: string
    token_spend_usd: string
    total_token_count: number
    // Decimal string
    transcription_duration_seconds: string
    transcription_spend_usd: string
    // Ordered by spend, highest first; models without usage in the period are left out
    models: AdminModelUsage[]
    // Ordered by spend, highest first; models without usage in the period are left out
    transcriptions: AdminTranscriptionUsage[]
}

export async function getAdminAggregateSpendSummary(period: SpendPeriod = 'current_month'): Promise<AdminAggregateSpendSummary> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const params = new URLSearchParams({ period })
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/user-spend/aggregate/summary?${params}`, {
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        throw await decisionAgentError(response, 'Failed to load total spend')
    }

    return response.json()
}
