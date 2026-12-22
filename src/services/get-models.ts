import { modelDisplayName } from '../utils/model-display-name'

export type AvailableModel = {
    // Sent to the backend, e.g. "claude-opus-5-5"
    model_id: string
    // Shown to the user, e.g. "Claude Opus 5.5"
    name: string
}

export type ProviderModels = {
    chat_completion: AvailableModel[]
    translation: AvailableModel[]
    vector_embedding: AvailableModel[]
    system_one: AvailableModel[]
}


export type ModelCapability = keyof ProviderModels


export type ProvidersOffering = {
    providers: Record<string, ProviderModels>
}


// Human name of a model id offered by a provider, for any capability.
// Falls back to `fallback` (e.g. a remembered name), or else a shortened id, when the model isn't
// (or isn't yet known to be) offered.
export function modelName(offerings: ProvidersOffering | null, provider: string, modelId: string, fallback?: string): string {
    const byCapability = offerings?.providers[provider]
    if (byCapability) {
        for (const models of Object.values(byCapability)) {
            const match = models.find(m => m.model_id === modelId)
            if (match) return match.name
        }
    }
    return fallback || modelDisplayName(modelId)
}


export async function getProviderModels(): Promise<ProvidersOffering> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/providers/models`, {
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        throw new Error('Failed to fetch Models')
    }

    // The API doesn't order models by name (ids like "accounts/fireworks/models/..."
    // sort differently), so sort by the name the user sees.
    // Numeric so "GLM 5.10" comes after "GLM 5.3".
    const offering: ProvidersOffering = await response.json()
    for (const byCapability of Object.values(offering.providers)) {
        for (const models of Object.values(byCapability)) {
            models.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
                || a.model_id.localeCompare(b.model_id))
        }
    }
    return offering
}
