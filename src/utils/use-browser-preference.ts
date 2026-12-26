import { useState } from "react"

function readStoredBoolean(key: string): boolean {
    try {
        return localStorage.getItem(key) === "true"
    } catch {
        // Storage can be blocked; remembering a display preference is only a convenience.
        return false
    }
}

// Retains presentation choices (not user/account data) for this browser.
export function useBrowserBooleanPreference(key: string, initialValue: boolean) {
    const [value, setValue] = useState(() => readStoredBoolean(key) || initialValue)

    function setPreference(next: boolean) {
        try {
            localStorage.setItem(key, String(next))
        } catch {
            // Still allow the control to work for the current page.
        }
        setValue(next)
    }

    return [value, setPreference] as const
}
