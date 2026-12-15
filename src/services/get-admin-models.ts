// Only the expertises the frontends currently use; the API also knows translation and vector_embedding
export type ManagedExpertise = 'chat_completion' | 'system_one'

export type PricingCurrency = 'EUR' | 'USD'

// Prices are per million tokens. The API sends them as decimal strings (e.g. "3.00") to keep
// their precision, and accepts strings back.
export type ModelPricing = {
    currency_code: PricingCurrency
    ppm_input_tokens: string
    ppm_cache_read_tokens: string
    // Singular "token", as the API names it
    ppm_output_token: string
}

// A model allowed on one provider
export type AdminModel = {
    id: string
    provider_id: string
    provider_name: string
    expertise: string
    // As used by the provider's API, e.g. "claude-opus-5-5"
    model_id: string
    // Human friendly, e.g. "Claude Opus 5.5"
    name: string
    is_active: boolean
    // Null when no pricing has been set
    pricing: ModelPricing | null
    created_at: string
    updated_at: string
}

export type AdminModelsResponse = {
    models: AdminModel[]
}

export async function getAdminModels(): Promise<AdminModelsResponse> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/models`, {
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        throw new Error('Failed to fetch models')
    }

    return response.json()
}
