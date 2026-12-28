import type { AdminProviderKey } from './add-admin-provider-key'
import { decisionAgentError } from './get-decision-agent'

export type AdminProviderKeyRotation = {
    api_key: string
    // Between 1 and 365
    expiry_days: number
}

// Replaces the provider's unexpired key; the old key stops working the moment the new one is stored
export async function rotateAdminProviderKey(providerId: string, payload: AdminProviderKeyRotation): Promise<AdminProviderKey> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/provider-keys/rotate/${encodeURIComponent(providerId)}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': applicationKey
            },
            credentials: 'include',
            body: JSON.stringify(payload)
        }
    )

    if (!response.ok) {
        // Surfaces the API's message, e.g. on a 409 when the provider has no unexpired key to rotate
        throw await decisionAgentError(response, 'Failed to rotate API key')
    }

    return response.json()
}
