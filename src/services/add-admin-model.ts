import type { AdminModel, ManagedExpertise, ModelPricing } from './get-admin-models'
import { decisionAgentError } from './get-decision-agent'

export type AdminModelPayload = {
    provider_id: string
    expertise: ManagedExpertise
    model_id: string
    name: string
    is_active?: boolean
    // Required by the API, also for models that aren't billed (send zeros)
    pricing: ModelPricing
}

export async function addAdminModel(model: AdminModelPayload): Promise<AdminModel> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/models`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': applicationKey
            },
            credentials: 'include',
            body: JSON.stringify(model)
        }
    )

    if (!response.ok) {
        // Surfaces the API's message, e.g. on a 409 when the provider already has the model
        throw await decisionAgentError(response, 'Failed to add model')
    }

    return response.json()
}
