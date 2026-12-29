import { useState } from "react"

const THEMES = ["light", "dark", "funky"] as const

export type Theme = (typeof THEMES)[number]
export type ThemePreference = Theme | "system"

const STORAGE_KEY = "theme"
const THEME_COLORS: Record<Theme, string> = {
    light: "#f1f1fb",
    dark: "#171825",
    funky: "#e8f6ee",
}
const LEGACY_THEMES: Record<string, Theme> = {
    atelier: "light",
    "atelier-dark": "dark",
}
const darkQuery = window.matchMedia("(prefers-color-scheme: dark)")

export function getThemePreference(): ThemePreference {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return "system"
    if (stored === "system") return stored

    const theme = THEMES.find((theme) => theme === stored) ?? LEGACY_THEMES[stored]
    if (!theme) return "system"

    // Keep the renamed Atelier preferences when the app loads.
    if (theme !== stored) localStorage.setItem(STORAGE_KEY, theme)
    return theme
}

// Mirrors the inline script in index.html, which runs before first paint.
// Explicit themes also set `.dark` where needed to pick up the `dark:` variants.
function applyTheme(preference: ThemePreference) {
    const theme = preference === "funky"
        ? "funky"
        : preference === "dark" || (preference === "system" && darkQuery.matches) ? "dark" : "light"
    document.documentElement.classList.toggle("dark", theme === "dark")
    for (const name of THEMES) document.documentElement.classList.toggle(name, name === theme)
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme])
}

// Follow OS changes app-wide while the preference is "system"
darkQuery.addEventListener("change", () => {
    if (getThemePreference() === "system") applyTheme("system")
})

export function useTheme() {
    const [preference, setPreference] = useState(getThemePreference)

    function setTheme(next: ThemePreference) {
        if (next === "system") localStorage.removeItem(STORAGE_KEY)
        else localStorage.setItem(STORAGE_KEY, next)
        applyTheme(next)
        setPreference(next)
    }

    return { preference, setTheme }
}
