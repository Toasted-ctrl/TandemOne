import { forgetLastChatTarget } from '../utils/last-chat-target'
import { decisionAgentError } from './get-decision-agent'

// Ends the session in the session cookie and has the API remove the cookie
export async function logoutUser(): Promise<void> {
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/auth/logout`, {
            method: 'POST',
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    // A 401 means there was no session left to end, so the user is logged out either way
    if (!response.ok && response.status !== 401) {
        throw await decisionAgentError(response, 'Failed to log out')
    }

    forgetLastChatTarget()
}
