import { decisionAgentError } from './get-decision-agent'

export type AdminTranscriptionAccess = {
    user_id: string
    has_access: boolean
}

// A User without an access record reads as has_access false, the same as one whose
// access was turned off, so the two cases can't be told apart here.
export async function getAdminTranscriptionAccess(userId: string): Promise<AdminTranscriptionAccess> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/user-privileges/transcription/${encodeURIComponent(userId)}`, {
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        throw await decisionAgentError(response, 'Failed to load transcription access')
    }

    return response.json()
}
