import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { AppHeader } from "../components/app-header"
import { BackToSettingsLink } from "../components/back-to-settings-link"
import { getUser } from "../services/get-user"
import { getUserSpend, type UserSpend } from "../services/get-user-spend"

const usdFormatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
})

const tokenFormatter = new Intl.NumberFormat("en-US")

const dateFormatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
})

function formatPeriod(fromDate: string, toDate: string): string {
    // to_date is exclusive (00:00 on the 1st of the next month), so step back to the last day
    const lastDay = new Date(new Date(toDate).getTime() - 1)
    return `${dateFormatter.format(new Date(fromDate))} – ${dateFormatter.format(lastDay)} (UTC)`
}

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

function TokenStat({ label, value }: { label: string; value: number }) {
    return (
        // Mobile: one compact row (label left, value right); sm+: stacked tile in a 3-column grid
        <div className="flex items-baseline justify-between gap-3 rounded-lg border border-ui-800 bg-ui-950/40 px-3 py-2 sm:block sm:py-2.5">
            <div className="text-xs text-ui-500">{label}</div>
            <div className="text-sm font-semibold tabular-nums text-ui-100 sm:mt-1 sm:text-base">
                {tokenFormatter.format(value)}
            </div>
        </div>
    )
}

export function SettingsUsagePage() {
    const navigate = useNavigate()
    const [spend, setSpend] = useState<UserSpend | null>(null)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        getUser()
            .then(() => getUserSpend("current_month"))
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
                    Your spend and token usage for the current month.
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
                            <span className="text-sm text-ui-400">Spend</span>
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
                    </div>

                    <div className="mt-4 rounded-xl border border-ui-800 bg-ui-900 px-5 py-5">
                        <span className="text-sm text-ui-400">Tokens used</span>
                        <div className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-ui-50">
                            {tokenFormatter.format(spend.usage.total_token_count)}
                        </div>
                        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <TokenStat label="Input" value={spend.usage.input_token_count} />
                            <TokenStat label="Cache read" value={spend.usage.cache_read_token_count} />
                            <TokenStat label="Output" value={spend.usage.output_token_count} />
                        </div>
                    </div>
                    </>
                )}
            </div>
            </div>
        </div>
    )
}
