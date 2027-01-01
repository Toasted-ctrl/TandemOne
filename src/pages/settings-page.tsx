import { useEffect, useState, type KeyboardEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { AppHeader } from "../components/app-header"
import { getUser } from "../services/get-user"
import { logoutUser } from "../services/logout-user"
import { useTheme, type ThemePreference } from "../theme"

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
    { value: "funky", label: "Funky" },
    { value: "system", label: "System" },
]

export function SettingsPage() {
    const navigate = useNavigate()
    const { preference, setTheme } = useTheme()
    const [loggingOut, setLoggingOut] = useState(false)
    const [logoutError, setLogoutError] = useState<string | null>(null)

    useEffect(() => {
        getUser().catch(() => navigate("/login", { replace: true }))
    }, [navigate])

    async function handleLogout() {
        setLoggingOut(true)
        setLogoutError(null)
        try {
            await logoutUser()
            navigate("/login", { replace: true })
        } catch (error) {
            setLogoutError(error instanceof Error ? error.message : "Failed to log out")
            setLoggingOut(false)
        }
    }

    function handleThemeKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return
        event.preventDefault()
        const current = THEME_OPTIONS.findIndex((option) => option.value === preference)
        let next: number
        if (event.key === "Home") next = 0
        else if (event.key === "End") next = THEME_OPTIONS.length - 1
        else {
            const direction = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1
            next = (current + direction + THEME_OPTIONS.length) % THEME_OPTIONS.length
        }
        setTheme(THEME_OPTIONS[next].value)
        document.querySelectorAll<HTMLButtonElement>('[role="radiogroup"] [role="radio"]')[next]?.focus()
    }

    return (
        <div className="flex min-h-svh flex-col bg-ui-950 bg-grid">
            <AppHeader />
            <div className="flex-1 px-4 py-10">
            <div className="mx-auto max-w-xl">
                <h1 className="text-2xl font-bold tracking-tight text-ui-50">
                    Settings
                </h1>
                <p className="mt-2 text-sm text-ui-400">
                    Manage your account and configuration.
                </p>

                <div className="mt-8 space-y-3">
                    <Link
                        to="/settings/personal"
                        className="flex items-center justify-between rounded-xl border border-ui-800 bg-ui-900 p-5 transition hover:border-ui-700 hover:bg-ui-800/60"
                    >
                        <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                                    <circle cx="12" cy="7" r="4" />
                                </svg>
                            </div>
                            <div>
                                <span className="text-sm font-medium text-ui-50">Personal</span>
                                <p className="text-xs text-ui-500">View your account details</p>
                            </div>
                        </div>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-ui-600">
                            <path d="M9 18l6-6-6-6" />
                        </svg>
                    </Link>

                    <Link
                        to="/settings/usage"
                        className="flex items-center justify-between rounded-xl border border-ui-800 bg-ui-900 p-5 transition hover:border-ui-700 hover:bg-ui-800/60"
                    >
                        <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M3 3v18h18" />
                                    <path d="M7 15l4-4 3 3 6-6" />
                                </svg>
                            </div>
                            <div>
                                <span className="text-sm font-medium text-ui-50">Usage statistics</span>
                                <p className="text-xs text-ui-500">See your spend for the current month</p>
                            </div>
                        </div>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-ui-600">
                            <path d="M9 18l6-6-6-6" />
                        </svg>
                    </Link>

                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-ui-800 bg-ui-900 p-5">
                        <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500/15 text-brand-500">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="12" cy="12" r="9" />
                                    <path d="M12 3v18" />
                                    <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
                                </svg>
                            </div>
                            <div>
                                <span className="text-sm font-medium text-ui-50">Appearance</span>
                                <p className="text-xs text-ui-500">Choose a look, or follow your device</p>
                            </div>
                        </div>
                        <div role="radiogroup" aria-label="Theme" className="flex w-full flex-wrap gap-1 sm:w-auto sm:justify-end">
                            {THEME_OPTIONS.map((option) => {
                                const active = preference === option.value
                                return (
                                    <button
                                        key={option.value}
                                        type="button"
                                        role="radio"
                                        aria-checked={active}
                                        tabIndex={active ? 0 : -1}
                                        onKeyDown={handleThemeKeyDown}
                                        onClick={() => setTheme(option.value)}
                                        className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition ${
                                            active
                                                ? "bg-flame text-ui-950"
                                                : "bg-ui-800 text-ui-400 hover:bg-ui-700 hover:text-ui-200"
                                        }`}
                                    >
                                        {option.label}
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                </div>

                <div className="mt-8 flex flex-col items-center gap-2">
                    <button
                        type="button"
                        onClick={handleLogout}
                        disabled={loggingOut}
                        className="flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-red-400 transition hover:bg-red-500/10 disabled:pointer-events-none disabled:opacity-50"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                            <path d="M16 17l5-5-5-5" />
                            <path d="M21 12H9" />
                        </svg>
                        {loggingOut ? "Logging out…" : "Log out"}
                    </button>
                    {logoutError && (
                        <p role="alert" className="text-xs text-red-400">{logoutError}</p>
                    )}
                </div>

                <p className="mt-6 text-center text-xs text-ui-500">
                    <Link to="/terms" state={{ from: "settings" }} className="text-ui-400 underline underline-offset-2 transition-colors hover:text-ui-50">
                        Terms of Service
                    </Link>
                    {" · "}
                    <Link to="/privacy" state={{ from: "settings" }} className="text-ui-400 underline underline-offset-2 transition-colors hover:text-ui-50">
                        Privacy Policy
                    </Link>
                </p>
            </div>
            </div>
        </div>
    )
}
