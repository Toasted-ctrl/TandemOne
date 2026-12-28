import { decisionAgentError } from './get-decision-agent'

export type AdminProviderKeyDeactivation = {
    provider_id: string
    provider_name: string
    // How many unexpired keys were deactivated
    deactivated_count: number
    deactivated_at: string
}

// Expires the provider's unexpired keys now, so it can't be used until a new key is added
export async function deactivateAdminProviderKeys(providerId: string): Promise<AdminProviderKeyDeactivation> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/provider-keys/deactivate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': applicationKey
            },
            credentials: 'include',
            body: JSON.stringify({ provider_id: providerId })
        }
    )

    if (!response.ok) {
        // Surfaces the API's message, e.g. on a 409 when the provider has no unexpired key
        throw await decisionAgentError(response, 'Failed to deactivate API key')
    }

    return response.json()
}
