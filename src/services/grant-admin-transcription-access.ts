import type { AdminTranscriptionAccess } from './get-admin-transcription-access'
import { decisionAgentError } from './get-decision-agent'

// Creates the User's access record with access turned on
export async function grantAdminTranscriptionAccess(userId: string): Promise<AdminTranscriptionAccess> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/admin/user-privileges/transcription/${encodeURIComponent(userId)}`, {
            method: 'POST',
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        // Surfaces the API's message, e.g. on a 409 when the User already has an access record
        throw await decisionAgentError(response, 'Failed to grant transcription access')
    }

    return response.json()
}
