import type { AdminProvider } from './get-admin-providers'
import { decisionAgentError } from './get-decision-agent'

// Omitted fields are left unchanged. The API doesn't allow changing the other fields.
export type AdminProviderUpdate = {
    base_url?: string
    use_responses_api?: boolean
    is_active?: boolean
}

export async function updateAdminProvider(id: string, update: AdminProviderUpdate): Promise<AdminProvider> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/providers/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': applicationKey
            },
            credentials: 'include',
            body: JSON.stringify(update)
        }
    )

    if (!response.ok) {
        // Surfaces the API's message, e.g. on a 409 when another provider already uses the base URL
        throw await decisionAgentError(response, 'Failed to update provider')
    }

    return response.json()
}
