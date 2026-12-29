import { decisionAgentError } from './get-decision-agent'

export type Transcription = {
    transcription_id: string
    transcribed_text: string
    // Decimal string, e.g. "0.0045"
    transcription_cost_usd: string
}

// The API refuses larger uploads
export const MAX_AUDIO_BYTES = 5 * 1024 * 1024

// The API recognises the audio format by file extension only, so the upload needs a
// filename that matches what the browser recorded (Safari records audio/mp4)
const EXTENSIONS: [mimePrefix: string, extension: string][] = [
    ['audio/webm', 'webm'],
    ['audio/mp4', 'mp4'],
    ['audio/ogg', 'ogg'],
    ['audio/mpeg', 'mp3'],
    ['audio/wav', 'wav'],
    ['audio/flac', 'flac'],
]

function audioFilename(audio: Blob): string {
    const match = EXTENSIONS.find(([prefix]) => audio.type.startsWith(prefix))
    return `recording.${match ? match[1] : 'webm'}`
}

// Turns recorded speech into text. Requires transcription access; the API also
// refuses when the user has reached their spend limit.
export async function transcribeAudio(audio: Blob): Promise<Transcription> {
    if (audio.size > MAX_AUDIO_BYTES) {
        throw new Error('The recording is too long to transcribe.')
    }

    const applicationKey = import.meta.env.VITE_API_KEY
    const body = new FormData()
    body.append('file', audio, audioFilename(audio))

    let response: Response
    try {
        response = await fetch(
            `${import.meta.env.VITE_API_BASE_URL}/api/v1/inference/transcription`, {
                method: 'POST',
                // No Content-Type: the browser sets it, with the multipart boundary
                headers: {
                    'X-API-Key': applicationKey
                },
                body,
                credentials: 'include'
            }
        )
    } catch {
        throw new Error("Couldn't reach the server. Check your connection and try again.")
    }

    if (!response.ok) {
        throw await decisionAgentError(response, 'Transcription failed.')
    }

    return response.json()
}
