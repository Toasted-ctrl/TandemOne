import type { AdminModel, ManagedExpertise, ModelPricing } from './get-admin-models'
import { decisionAgentError } from './get-decision-agent'

// Omitted fields are left unchanged
export type AdminModelUpdate = {
    name?: string
    expertise?: ManagedExpertise
    is_active?: boolean
    // Replaces all pricing fields at once
    pricing?: ModelPricing
}

export async function updateAdminModel(id: string, update: AdminModelUpdate): Promise<AdminModel> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/models/${encodeURIComponent(id)}`, {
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
        throw await decisionAgentError(response, 'Failed to update model')
    }

    return response.json()
}
