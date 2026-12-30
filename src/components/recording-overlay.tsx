import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"

const BAR_COUNT = 29

// Frequency bins (fftSize 512, about 94 Hz each at 48 kHz) covering the range of speech
const LOWEST_BIN = 2
const HIGHEST_BIN = 45

// Height of a bar in silence, as a share of the canvas height
const REST_LEVEL = 0.08

// How long each accent colour shows before blending into the next
const COLOR_CYCLE_MS = 1400

// Theme variables holding the navbar's accent colours (see index.css). Themes without
// them leave the bars in the brand colour.
const ACCENT_VARIABLES = ["--nav-accent-1", "--nav-accent-2", "--nav-accent-3", "--nav-accent-4", "--nav-accent-5"]

type Mode = "listening" | "cancelling" | "transcribing"
type Rgb = [number, number, number]

type RecordingOverlayProps = {
    // The live microphone; null once recording has stopped
    stream: MediaStream | null
    phase: "recording" | "transcribing"
    // The pointer has moved away from the button, so letting go discards the recording
    willCancel: boolean
    elapsed: number
    maxSeconds: number
}

function formatElapsed(seconds: number): string {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}

// Blurs the page and floats sound bars over its centre that follow the microphone while the record button is
// held, and settle into a slow wave while the recording is transcribed
export function RecordingOverlay({ stream, phase, willCancel, elapsed, maxSeconds }: RecordingOverlayProps) {
    const recording = phase === "recording"
    const mode: Mode = !recording ? "transcribing" : willCancel ? "cancelling" : "listening"

    // Pointer events stay with the held button (it captures the pointer), so the overlay takes none
    return createPortal(
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-ui-950/55 px-8 backdrop-blur-md motion-safe:animate-[overlay-in_200ms_ease-out]">
            <div className="flex w-full max-w-sm flex-col items-center">
                <SoundBars stream={stream} mode={mode} />

                <div role="status" aria-live="polite" className="mt-6 flex items-center gap-2 text-base">
                    {mode === "transcribing" ? (
                        <span className="text-ui-300">Transcribing…</span>
                    ) : mode === "cancelling" ? (
                        <span className="font-medium text-red-400">Release to cancel</span>
                    ) : (
                        <>
                            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
                            <span className="font-medium text-ui-100">Listening</span>
                            <span className="tabular-nums text-ui-400" aria-hidden="true">{formatElapsed(elapsed)}</span>
                        </>
                    )}
                </div>
                {mode === "listening" && (
                    <p className="mt-2 text-center text-xs text-ui-400">
                        Release to transcribe. Slide away or press Esc to cancel.
                    </p>
                )}
                {recording && maxSeconds - elapsed <= 30 && (
                    <p className="mt-1 text-xs text-amber-400">Stops at {formatElapsed(maxSeconds)}</p>
                )}
            </div>
        </div>,
        document.body,
    )
}

// Any CSS colour as RGB, using the canvas to parse it. Null when the value isn't a colour.
function parseColor(ctx: CanvasRenderingContext2D, value: string): Rgb | null {
    if (!value) return null
    ctx.fillStyle = "#010203"
    ctx.fillStyle = value
    const parsed = String(ctx.fillStyle)
    if (parsed === "#010203") return null
    if (parsed.startsWith("#")) {
        const n = parseInt(parsed.slice(1, 7), 16)
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    }
    const parts = parsed.match(/[\d.]+/g)
    return parts && parts.length >= 3 ? [Number(parts[0]), Number(parts[1]), Number(parts[2])] : null
}

function toCss([r, g, b]: Rgb): string {
    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function SoundBars({ stream, mode }: { stream: MediaStream | null; mode: Mode }) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    // Read by the drawing loop, so changing mode doesn't restart the audio analysis
    const modeRef = useRef(mode)
    // The canvas's text colour, used outside the listening mode (grey, or red when cancelling)
    const solidColorRef = useRef("")

    // Declared before the drawing effect, so both refs are set before the first frame
    useEffect(() => {
        modeRef.current = mode
        if (canvasRef.current) solidColorRef.current = getComputedStyle(canvasRef.current).color
    }, [mode])

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas?.getContext("2d")
        if (!canvas || !ctx) return

        let audioContext: AudioContext | null = null
        let analyser: AnalyserNode | null = null
        let spectrum: Uint8Array<ArrayBuffer> | null = null
        if (stream) {
            try {
                audioContext = new AudioContext()
                analyser = audioContext.createAnalyser()
                analyser.fftSize = 512
                analyser.smoothingTimeConstant = 0.6
                // Room noise sits near the bottom of this range, normal speech near the top
                analyser.minDecibels = -85
                analyser.maxDecibels = -25
                audioContext.createMediaStreamSource(stream).connect(analyser)
                spectrum = new Uint8Array(analyser.frequencyBinCount)
                void audioContext.resume()
            } catch {
                // No Web Audio: the bars fall back to the idle wave
                analyser = null
            }
        }

        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        const rootStyle = getComputedStyle(document.documentElement)
        const accents = ACCENT_VARIABLES
            .map((name) => parseColor(ctx, rootStyle.getPropertyValue(name).trim()))
            .filter((color): color is Rgb => color !== null)
        const levels = new Float32Array(BAR_COUNT).fill(REST_LEVEL)
        const middle = (BAR_COUNT - 1) / 2
        let frame = 0

        // The colour of one bar while listening: the theme's accents in turn, each
        // starting in the middle and spreading outwards. Otherwise the canvas colour.
        function barColor(now: number, fromMiddle: number): string {
            if (modeRef.current !== "listening" || accents.length === 0) return solidColorRef.current
            if (accents.length === 1 || reduceMotion) return toCss(accents[0])
            const position = now / COLOR_CYCLE_MS - fromMiddle * 0.8
            const index = Math.floor(position)
            const t = position - index
            const from = accents[((index % accents.length) + accents.length) % accents.length]
            const to = accents[(((index + 1) % accents.length) + accents.length) % accents.length]
            // Hold each colour for a moment, then blend smoothly into the next
            const blend = Math.min(1, Math.max(0, (t - 0.5) * 2))
            return toCss(mix(from, to, blend * blend * (3 - 2 * blend)))
        }

        function draw(now: number) {
            if (!canvas || !ctx) return
            const dpr = window.devicePixelRatio || 1
            const width = canvas.clientWidth
            const height = canvas.clientHeight
            if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
                canvas.width = Math.round(width * dpr)
                canvas.height = Math.round(height * dpr)
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.clearRect(0, 0, width, height)

            if (analyser && spectrum) analyser.getByteFrequencyData(spectrum)

            const slot = width / BAR_COUNT
            const barWidth = Math.max(2, slot * 0.55)
            for (let i = 0; i < BAR_COUNT; i++) {
                // 0 in the middle, 1 at either end: the middle bars show the strongest
                // (lowest) speech frequencies, so the shape is mirrored and peaks in the centre
                const fromMiddle = Math.abs(i - middle) / middle
                let target: number
                if (analyser && spectrum) {
                    const bin = Math.round(LOWEST_BIN + fromMiddle * (HIGHEST_BIN - LOWEST_BIN))
                    const loudness = spectrum[bin] / 255
                    target = REST_LEVEL + loudness * loudness * (1 - 0.45 * fromMiddle)
                } else if (reduceMotion) {
                    target = REST_LEVEL
                } else {
                    // A slow wave travelling outwards from the middle
                    const wave = (Math.sin(now / 260 - fromMiddle * 5) + 1) / 2
                    target = REST_LEVEL + wave * 0.22 * (1 - 0.5 * fromMiddle)
                }
                // Rise quickly, fall back slowly, so the bars don't flicker
                const rate = target > levels[i] ? 0.45 : 0.12
                levels[i] += (target - levels[i]) * rate

                const barHeight = Math.max(barWidth, Math.min(1, levels[i]) * height)
                const x = i * slot + (slot - barWidth) / 2
                const y = (height - barHeight) / 2
                ctx.fillStyle = barColor(now, fromMiddle)
                ctx.globalAlpha = 0.45 + 0.55 * (1 - fromMiddle)
                ctx.beginPath()
                ctx.roundRect(x, y, barWidth, barHeight, barWidth / 2)
                ctx.fill()
            }
            ctx.globalAlpha = 1

            frame = requestAnimationFrame(draw)
        }

        frame = requestAnimationFrame(draw)
        return () => {
            cancelAnimationFrame(frame)
            void audioContext?.close()
        }
    }, [stream])

    const colorClass = mode === "listening" ? "text-brand-400" : mode === "cancelling" ? "text-red-400" : "text-ui-500"
    return <canvas ref={canvasRef} aria-hidden="true" className={`h-28 w-full ${colorClass}`} />
}
