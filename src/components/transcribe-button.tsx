import { useCallback, useEffect, useRef, useState } from "react"
import { MAX_AUDIO_BYTES, transcribeAudio } from "../services/transcribe-audio"
import { RecordingOverlay } from "./recording-overlay"

// Transcription is billed per minute, so a recording stops itself after this long
const MAX_RECORDING_SECONDS = 5 * 60

// Plenty for speech, and keeps 5 minutes around 1.2 MB, well under the upload limit
const AUDIO_BITS_PER_SECOND = 32_000

// Browsers may ignore the bitrate, so recording also stops before the upload limit.
// Chunks arrive every second, so the margin covers the last one.
const STOP_AT_BYTES = MAX_AUDIO_BYTES - 512 * 1024

// Shorter holds are taken as a tap by mistake: nothing is sent, and a hint explains
const MIN_HOLD_MS = 400

// Moving the pointer this far outside the button, then letting go, cancels the recording
const CANCEL_DISTANCE_PX = 48

// In order of preference; Safari only records audio/mp4
const PREFERRED_MIME_TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"]

const HOLD_HINT = "Hold the button while you speak."

type Status = "idle" | "starting" | "recording" | "transcribing"

type Notice = { text: string; tone: "error" | "info" }

function microphoneErrorMessage(err: unknown): string {
    const name = err instanceof DOMException ? err.name : ""
    switch (name) {
        case "NotAllowedError":
        case "SecurityError":
            return "Microphone access is blocked. Allow it in your browser's site settings."
        case "NotFoundError":
        case "OverconstrainedError":
            return "No microphone was found."
        case "NotReadableError":
            return "Your microphone is in use by another app."
        default:
            return "Couldn't start the microphone."
    }
}

// Push to talk: records while the button is held (pointer, touch, or Space/Enter) and
// transcribes on release, handing the text to onTranscript. Sliding away from the
// button before letting go, pressing Escape, or leaving the window discards the recording.
export function TranscribeButton({ onTranscript }: { onTranscript: (text: string) => void }) {
    const [status, setStatus] = useState<Status>("idle")
    const [elapsed, setElapsed] = useState(0)
    const [notice, setNotice] = useState<Notice | null>(null)
    // The live microphone, for the overlay's sound bars
    const [stream, setStream] = useState<MediaStream | null>(null)
    // The pointer is far enough from the button that letting go cancels
    const [willCancel, setWillCancel] = useState(false)
    const buttonRef = useRef<HTMLButtonElement>(null)
    const recorderRef = useRef<MediaRecorder | null>(null)
    const streamRef = useRef<MediaStream | null>(null)
    const mountedRef = useRef(true)
    // Whether the button is held down right now
    const holdingRef = useRef(false)
    const willCancelRef = useRef(false)
    const recordingStartedAtRef = useRef(0)
    // Set when cancelling, so the recording that stops next is thrown away
    const discardRef = useRef(false)
    // Transcription finishes later, by when the input (and so the callback) may have changed
    const onTranscriptRef = useRef(onTranscript)

    useEffect(() => {
        onTranscriptRef.current = onTranscript
    })

    // Both use only refs and state setters, so they never change between renders
    const stopRecorder = useCallback(() => {
        const recorder = recorderRef.current
        if (recorder && recorder.state !== "inactive") recorder.stop()
    }, [])

    const discardHold = useCallback(() => {
        holdingRef.current = false
        discardRef.current = true
        willCancelRef.current = false
        setWillCancel(false)
        stopRecorder()
    }, [stopRecorder])

    // Leaving the chat mid-recording discards the audio and releases the microphone
    useEffect(() => {
        mountedRef.current = true
        return () => {
            mountedRef.current = false
            const recorder = recorderRef.current
            if (recorder) {
                recorder.onstop = null
                if (recorder.state !== "inactive") recorder.stop()
            }
            streamRef.current?.getTracks().forEach((track) => track.stop())
        }
    }, [])

    useEffect(() => {
        if (status !== "recording") return
        const startedAt = Date.now()
        const timer = setInterval(() => {
            const seconds = Math.floor((Date.now() - startedAt) / 1000)
            setElapsed(seconds)
            if (seconds >= MAX_RECORDING_SECONDS) stopRecorder()
        }, 250)
        return () => clearInterval(timer)
    }, [status, stopRecorder])

    // Escape, or switching to another window or app (which may swallow the release), cancels
    useEffect(() => {
        if (status !== "starting" && status !== "recording") return
        function handleKeyDown(e: KeyboardEvent) {
            if (e.key === "Escape") discardHold()
        }
        window.addEventListener("keydown", handleKeyDown)
        window.addEventListener("blur", discardHold)
        return () => {
            window.removeEventListener("keydown", handleKeyDown)
            window.removeEventListener("blur", discardHold)
        }
    }, [status, discardHold])

    useEffect(() => {
        if (!notice) return
        const timer = setTimeout(() => setNotice(null), 5000)
        return () => clearTimeout(timer)
    }, [notice])

    function beginHold() {
        if (status !== "idle") return
        holdingRef.current = true
        willCancelRef.current = false
        setWillCancel(false)
        void startRecording()
    }

    // Letting go: transcribe, unless the pointer was moved away or the hold was only a tap
    function endHold() {
        if (!holdingRef.current) return
        holdingRef.current = false
        const cancelled = willCancelRef.current
        willCancelRef.current = false
        setWillCancel(false)

        // Still waiting for the microphone: startRecording sees the button was let go
        if (!recorderRef.current) return

        if (cancelled) {
            discardRef.current = true
        } else if (Date.now() - recordingStartedAtRef.current < MIN_HOLD_MS) {
            discardRef.current = true
            setNotice({ text: HOLD_HINT, tone: "info" })
        }
        stopRecorder()
    }

    async function startRecording() {
        setNotice(null)
        if (!window.isSecureContext) {
            holdingRef.current = false
            setNotice({ text: "Recording needs a secure (HTTPS) connection.", tone: "error" })
            return
        }
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
            holdingRef.current = false
            setNotice({ text: "Your browser can't record audio.", tone: "error" })
            return
        }

        setStatus("starting")
        let stream: MediaStream
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        } catch (err) {
            holdingRef.current = false
            if (!mountedRef.current) return
            setStatus("idle")
            setNotice({ text: microphoneErrorMessage(err), tone: "error" })
            return
        }
        if (!mountedRef.current) {
            stream.getTracks().forEach((track) => track.stop())
            return
        }
        // Let go (or cancelled) while the microphone started, most likely while answering
        // the browser's permission prompt the first time
        if (!holdingRef.current) {
            stream.getTracks().forEach((track) => track.stop())
            discardRef.current = false
            setStatus("idle")
            setNotice({ text: HOLD_HINT, tone: "info" })
            return
        }

        const mimeType = PREFERRED_MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type))
        let recorder: MediaRecorder
        try {
            recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: AUDIO_BITS_PER_SECOND })
        } catch {
            holdingRef.current = false
            stream.getTracks().forEach((track) => track.stop())
            setStatus("idle")
            setNotice({ text: "Your browser can't record audio.", tone: "error" })
            return
        }

        const chunks: Blob[] = []
        let recordedBytes = 0
        recorder.ondataavailable = (e) => {
            if (e.data.size === 0) return
            chunks.push(e.data)
            recordedBytes += e.data.size
            if (recordedBytes >= STOP_AT_BYTES) stopRecorder()
        }
        // When audio actually starts flowing, for telling a tap from a hold
        recorder.onstart = () => {
            recordingStartedAtRef.current = Date.now()
        }
        recorder.onstop = () => {
            stream.getTracks().forEach((track) => track.stop())
            streamRef.current = null
            recorderRef.current = null
            setStream(null)
            setWillCancel(false)
            if (discardRef.current) {
                discardRef.current = false
                setStatus("idle")
                return
            }
            void transcribe(new Blob(chunks, { type: recorder.mimeType || mimeType || "audio/webm" }))
        }

        streamRef.current = stream
        recorderRef.current = recorder
        discardRef.current = false
        setStream(stream)
        // Deliver audio every second, so the size limit is noticed while recording
        recordingStartedAtRef.current = Number.POSITIVE_INFINITY
        recorder.start(1000)
        setElapsed(0)
        setStatus("recording")
    }

    async function transcribe(audio: Blob) {
        if (audio.size === 0) {
            setStatus("idle")
            setNotice({ text: "No audio was recorded.", tone: "error" })
            return
        }
        setStatus("transcribing")
        try {
            const { transcribed_text } = await transcribeAudio(audio)
            if (!mountedRef.current) return
            if (transcribed_text.trim()) {
                onTranscriptRef.current(transcribed_text)
            } else {
                setNotice({ text: "No speech was heard in the recording.", tone: "error" })
            }
        } catch (err) {
            if (mountedRef.current) {
                setNotice({ text: err instanceof Error ? err.message : "Transcription failed.", tone: "error" })
            }
        } finally {
            if (mountedRef.current) setStatus("idle")
        }
    }

    function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
        if (e.button !== 0) return
        // Keep text from being selected and the button from taking focus away from the message box
        e.preventDefault()
        // Keep receiving this pointer's moves and release even once it leaves the button
        e.currentTarget.setPointerCapture(e.pointerId)
        beginHold()
    }

    function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
        if (!holdingRef.current) return
        const rect = e.currentTarget.getBoundingClientRect()
        const dx = Math.max(rect.left - e.clientX, 0, e.clientX - rect.right)
        const dy = Math.max(rect.top - e.clientY, 0, e.clientY - rect.bottom)
        const away = Math.hypot(dx, dy) > CANCEL_DISTANCE_PX
        if (away !== willCancelRef.current) {
            willCancelRef.current = away
            setWillCancel(away)
        }
    }

    function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
        if (e.key !== " " && e.key !== "Enter") return
        // Stops Space from scrolling the page and Enter from sending the message
        e.preventDefault()
        if (!e.repeat) beginHold()
    }

    function handleKeyUp(e: React.KeyboardEvent<HTMLButtonElement>) {
        if (e.key !== " " && e.key !== "Enter") return
        e.preventDefault()
        endHold()
    }

    const recording = status === "recording"
    const label = status === "transcribing" ? "Transcribing…" : "Hold to record a voice message"

    return (
        <div className="relative flex items-center">
            {(recording || status === "transcribing") && (
                <RecordingOverlay
                    stream={stream}
                    phase={recording ? "recording" : "transcribing"}
                    willCancel={willCancel}
                    elapsed={elapsed}
                    maxSeconds={MAX_RECORDING_SECONDS}
                />
            )}
            <button
                ref={buttonRef}
                type="button"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={endHold}
                // The browser took the gesture over (e.g. to scroll), so the release never comes
                onPointerCancel={discardHold}
                onKeyDown={handleKeyDown}
                onKeyUp={handleKeyUp}
                // A long press would otherwise open the context menu on touch screens
                onContextMenu={(e) => e.preventDefault()}
                disabled={status === "transcribing"}
                aria-label={label}
                title={label}
                className={`flex h-10 w-10 shrink-0 cursor-pointer touch-none items-center justify-center rounded-lg transition-all select-none [-webkit-touch-callout:none] disabled:cursor-not-allowed ${
                    recording && willCancel
                        ? "bg-ui-700 text-ui-400"
                        : recording
                            ? "scale-110 bg-red-500/15 text-red-400 ring-1 ring-red-500/30"
                            : "text-ui-400 hover:bg-ui-700 hover:text-ui-100 disabled:opacity-60 disabled:hover:bg-transparent"
                }`}
            >
                {status === "transcribing" ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="animate-spin">
                        <path d="M21 12a9 9 0 1 1-6.22-8.56" />
                    </svg>
                ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="9" y="2" width="6" height="12" rx="3" />
                        <path d="M19 10v1a7 7 0 0 1-14 0v-1" />
                        <path d="M12 18v4" />
                    </svg>
                )}
            </button>
            {notice && (
                <p
                    role={notice.tone === "error" ? "alert" : "status"}
                    className={`absolute right-0 bottom-full mb-2 w-max max-w-64 rounded-lg border border-ui-700 bg-ui-900 px-2.5 py-1.5 text-xs shadow-lg ${
                        notice.tone === "error" ? "text-red-300" : "text-ui-300"
                    }`}
                >
                    {notice.text}
                </p>
            )}
        </div>
    )
}
