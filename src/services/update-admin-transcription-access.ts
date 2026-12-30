import type { AdminTranscriptionAccess } from './get-admin-transcription-access'
import { decisionAgentError } from './get-decision-agent'

// Returns null on a 404, which the API sends when the User has no access record yet (or doesn't exist)
export async function updateAdminTranscriptionAccess(userId: string, hasAccess: boolean): Promise<AdminTranscriptionAccess | null> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/user-privileges/transcription/${encodeURIComponent(userId)}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': applicationKey
            },
            credentials: 'include',
            body: JSON.stringify({ has_access: hasAccess })
        }
    )

    if (response.status === 404) {
        return null
    }

    if (!response.ok) {
        throw await decisionAgentError(response, 'Failed to update transcription access')
    }

    return response.json()
}
