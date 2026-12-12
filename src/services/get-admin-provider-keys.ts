// API key status of a single provider; the key itself is never returned
export type AdminProviderKeyStatus = {
    provider_id: string
    provider_name: string
    requires_api_key: boolean
    // True only if the provider requires a key and has an unexpired one
    api_key_configured: boolean
    api_key_id: string | null
    api_key_short: string | null
    expires_at: string | null
}

export type AdminProviderKeysResponse = {
    providers: AdminProviderKeyStatus[]
}

export async function getAdminProviderKeys(): Promise<AdminProviderKeysResponse> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/providers/keys`, {
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        throw new Error('Failed to fetch provider API keys')
    }

    return response.json()
}
