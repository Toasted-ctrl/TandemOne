import type { ChatMode } from "../components/chat-mode-toggle"

const STORAGE_KEY = "lastChatTarget"
// Held only { provider, model } before the mode and names were remembered too
const LEGACY_MODEL_KEY = "lastModel"

// The names are what was shown when last used, so they can be shown again before the lists load
export type RememberedModel = { provider: string, model: string, name: string }
export type RememberedAgent = { id: string, name: string }

// Both are kept, so switching modes brings back what was last picked in each
export type LastChatTarget = {
    mode: ChatMode
    model: RememberedModel | null
    agent: RememberedAgent | null
}

function isString(value: unknown): value is string {
    return typeof value === "string"
}

function parseModel(value: unknown): RememberedModel | null {
    const v = value as Partial<RememberedModel> | null
    if (!isString(v?.provider) || !isString(v.model) || !v.provider || !v.model) return null
    return { provider: v.provider, model: v.model, name: isString(v.name) ? v.name : "" }
}

function parseAgent(value: unknown): RememberedAgent | null {
    const v = value as Partial<RememberedAgent> | null
    if (!isString(v?.id) || !v.id) return null
    return { id: v.id, name: isString(v.name) ? v.name : "" }
}

function readJson(key: string): unknown {
    try {
        return JSON.parse(localStorage.getItem(key) ?? "null")
    } catch {
        return null
    }
}

// Read synchronously so chatting can start before the model and agent lists have loaded
export function readLastChatTarget(): LastChatTarget {
    const stored = readJson(STORAGE_KEY) as Partial<LastChatTarget> | null
    if (stored) {
        return {
            mode: stored.mode === "agent" ? "agent" : "model",
            model: parseModel(stored.model),
            agent: parseAgent(stored.agent),
        }
    }
    return { mode: "model", model: parseModel(readJson(LEGACY_MODEL_KEY)), agent: null }
}

export function writeLastChatTarget(target: LastChatTarget) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(target))
        localStorage.removeItem(LEGACY_MODEL_KEY)
    } catch {
        // Storage can be full or blocked; remembering the choice is only a convenience
    }
}

// On logout, so the next person to sign in on this browser doesn't see the last agent's name
export function forgetLastChatTarget() {
    try {
        localStorage.removeItem(STORAGE_KEY)
        localStorage.removeItem(LEGACY_MODEL_KEY)
    } catch {
        // Storage can be blocked; there is then nothing remembered to forget
    }
}
