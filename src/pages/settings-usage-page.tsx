import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { AppHeader } from "../components/app-header"
import { BackToSettingsLink } from "../components/back-to-settings-link"
import { getUser } from "../services/get-user"
import { getUserSpend, type UserSpend } from "../services/get-user-spend"
import { formatDuration, formatPeriod, tokenFormatter, usdFormatter } from "../utils/usage-format"

function LimitBadge({ hasLimit, spendDisabled }: { hasLimit: boolean; spendDisabled: boolean }) {
    const { label, className } = !hasLimit
        ? { label: "No limit", className: "bg-emerald-500/15 text-emerald-400" }
        : spendDisabled
            ? { label: "Spending disabled", className: "bg-red-500/15 text-red-400" }
            : { label: "Monthly limit", className: "bg-indigo-500/15 text-indigo-400" }
    return (
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${className}`}>
            {label}
        </span>
    )
}

// One labelled row in a card's breakdown list, e.g. "Input  12,345"
function UsageLine({ label, value, emphasis = false }: { label: string; value: string; emphasis?: boolean }) {
    return (
        <div className="flex items-baseline justify-between gap-3 py-2">
            <dt className={emphasis ? "font-medium text-ui-200" : "text-ui-400"}>{label}</dt>
            <dd className={`tabular-nums ${emphasis ? "font-semibold text-ui-50" : "text-ui-100"}`}>{value}</dd>
        </div>
    )
}

export function SettingsUsagePage() {
    const navigate = useNavigate()
    const [spend, setSpend] = useState<UserSpend | null>(null)
    const [hasTranscriptionAccess, setHasTranscriptionAccess] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        getUser()
            .then((user) => {
                setHasTranscriptionAccess(user.has_transcription_access)
                return getUserSpend("current_month")
            })
            .then(setSpend)
            .catch((err: unknown) => {
                if (err instanceof Error && err.message === "Failed to fetch user") {
                    navigate("/login", { replace: true })
                    return
                }
                setError("Could not load your usage. Please try again later.")
            })
    }, [navigate])

    const total = spend ? Number(spend.usage.total_spend_usd) : 0
    const limit = spend ? Number(spend.limit.spend_limit_usd) : 0
    const hasLimit = spend?.limit.has_limit ?? false
    // A limit of 0 means spending is disabled entirely, not "unlimited"
    const spendDisabled = hasLimit && limit <= 0
    const showProgress = hasLimit && limit > 0
    const percent = showProgress ? Math.min(100, (total / limit) * 100) : 0
    const remaining = Math.max(0, limit - total)
    const barColor = percent >= 90 ? "bg-red-500" : percent >= 75 ? "bg-amber-500" : "bg-emerald-500"
    // Users who can't transcribe and never have see the page without $0 transcription rows;
    // anyone with usage sees it, even if their access has since been removed
    const showTranscription = spend !== null && (
        hasTranscriptionAccess
        || Number(spend.usage.transcription_duration_seconds) > 0
        || Number(spend.usage.transcription_spend_usd) > 0
    )

    return (
        <div className="flex min-h-svh flex-col bg-ui-950 bg-grid">
            <AppHeader />
            <div className="flex-1 px-4 py-10">
            <div className="mx-auto max-w-xl">
                <BackToSettingsLink />
                <h1 className="text-2xl font-bold tracking-tight text-ui-50">
                    Usage statistics
                </h1>
                <p className="mt-2 text-sm text-ui-400">
                    Your spend and usage for the current month.
                </p>
                {spend && (
                    <p className="mt-1 text-xs text-ui-500">
                        {formatPeriod(spend.usage.from_date, spend.usage.to_date)}
                    </p>
                )}

                {error ? (
                    <div className="mt-8 rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-4 text-sm text-red-300">
                        {error}
                    </div>
                ) : !spend ? (
                    <div className="mt-8 text-sm text-ui-500">Loading usage...</div>
                ) : (
                    <>
                    <div className="mt-8 rounded-xl border border-ui-800 bg-ui-900 px-5 py-5">
                        <div className="flex items-center gap-2">
                            <span className="text-sm text-ui-400">{showTranscription ? "Total spend" : "Spend"}</span>
                            <LimitBadge hasLimit={hasLimit} spendDisabled={spendDisabled} />
                        </div>

                        <div className="mt-3 flex flex-wrap items-baseline gap-2">
                            <span className="text-3xl font-bold tracking-tight text-ui-50">
                                {usdFormatter.format(total)}
                            </span>
                            {showProgress && (
                                <span className="text-sm text-ui-500">
                                    of {usdFormatter.format(limit)} monthly limit
                                </span>
                            )}
                        </div>

                        {!hasLimit && (
                            <p className="mt-3 text-xs text-ui-500">
                                You have no monthly spend limit.
                            </p>
                        )}

                        {spendDisabled && (
                            <p className="mt-3 text-xs text-red-300">
                                Spending is disabled for your account, so requests that incur cost will be refused. Please contact your Administrator.
                            </p>
                        )}

                        {showProgress && (
                            <>
                                <div
                                    role="progressbar"
                                    aria-label="Spend against monthly limit"
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={Math.round(percent)}
                                    className="mt-4 h-2 w-full overflow-hidden rounded-full bg-ui-800"
                                >
                                    <div
                                        className={`h-full rounded-full transition-all ${barColor}`}
                                        style={{ width: `${percent}%` }}
                                    />
                                </div>
                                <div className="mt-2 flex justify-between text-xs text-ui-500">
                                    <span>{percent.toFixed(1)}% used</span>
                                    <span>{usdFormatter.format(remaining)} remaining</span>
                                </div>
                            </>
                        )}

                        {showTranscription && (
                            <dl className="mt-4 divide-y divide-ui-800 border-t border-ui-800 text-sm">
                                <UsageLine label="Tokens" value={usdFormatter.format(Number(spend.usage.token_spend_usd))} />
                                <UsageLine label="Transcription" value={usdFormatter.format(Number(spend.usage.transcription_spend_usd))} />
                                <UsageLine label="Total" value={usdFormatter.format(Number(spend.usage.total_spend_usd))} emphasis />
                            </dl>
                        )}
                    </div>

                    <div className="mt-4 rounded-xl border border-ui-800 bg-ui-900 px-5 py-5">
                        <span className="text-sm text-ui-400">Tokens used</span>
                        <div className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-ui-50">
                            {tokenFormatter.format(spend.usage.total_token_count)}
                        </div>
                        <dl className="mt-4 divide-y divide-ui-800 border-t border-ui-800 text-sm">
                            <UsageLine label="Input" value={tokenFormatter.format(spend.usage.input_token_count)} />
                            <UsageLine label="Cache read" value={tokenFormatter.format(spend.usage.cache_read_token_count)} />
                            <UsageLine label="Output" value={tokenFormatter.format(spend.usage.output_token_count)} />
                        </dl>
                    </div>

                    {showTranscription && (
                        <div className="mt-4 rounded-xl border border-ui-800 bg-ui-900 px-5 py-5">
                            <span className="text-sm text-ui-400">Audio transcribed</span>
                            <div className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-ui-50">
                                {formatDuration(spend.usage.transcription_duration_seconds)}
                            </div>
                        </div>
                    )}
                    </>
                )}
            </div>
            </div>
        </div>
    )
}
