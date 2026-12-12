import { decisionAgentError } from './get-decision-agent'

export type AdminProviderKeyPayload = {
    provider_id: string
    api_key: string
    // Between 1 and 365
    expiry_days: number
}

export type AdminProviderKey = {
    provider_id: string
    provider_name: string
    api_key_short: string
    expires_at: string
    created_at: string
}

export async function addAdminProviderKey(payload: AdminProviderKeyPayload): Promise<AdminProviderKey> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/providers/keys`, {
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
        // Surfaces the API's message, e.g. on a 409 when the provider already has an unexpired key
        throw await decisionAgentError(response, 'Failed to add API key')
    }

    return response.json()
}
