import { useEffect, useState } from 'react'
import { getAdminAggregateSpendSummary, type AdminAggregateSpendSummary } from '../services/get-admin-aggregate-spend-summary'
import type { SpendPeriod } from '../services/get-user-spend'
import { formatDuration, formatPeriod, tokenFormatter, usdFormatter } from '../utils/usage-format'
import { ModelUsageBreakdown } from './model-usage-breakdown'

const PERIODS: { value: SpendPeriod; label: string }[] = [
    { value: 'current_month', label: 'This month' },
    { value: 'last_month', label: 'Last month' },
]

// The outcome of the last load, tagged with the period it belongs to so a
// response for a period the admin has since switched away from is never shown
type LoadResult =
    | { period: SpendPeriod; data: AdminAggregateSpendSummary }
    | { period: SpendPeriod; error: string }

// Spend, token and transcription usage across all users, with a per-model breakdown
export function TotalSpendCard() {
    const [period, setPeriod] = useState<SpendPeriod>('current_month')
    const [result, setResult] = useState<LoadResult | null>(null)
    const [reloadKey, setReloadKey] = useState(0)

    useEffect(() => {
        let cancelled = false
        getAdminAggregateSpendSummary(period)
            .then(data => {
                if (!cancelled) setResult({ period, data })
            })
            .catch(err => {
                if (!cancelled) setResult({ period, error: err instanceof Error ? err.message : 'Failed to load total spend' })
            })
        return () => {
            cancelled = true
        }
    }, [period, reloadKey])

    const loading = result === null || result.period !== period
    // While another period loads the previous figures stay up, dimmed, so the card doesn't jump
    const spend = result && 'data' in result ? result.data : null
    const error = !loading && result && 'error' in result ? result.error : null

    return (
        <section aria-labelledby="total-spend-heading" className="mt-8 rounded-xl border border-ui-800 bg-ui-900 px-5 py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="total-spend-heading" className="text-sm text-ui-400">Total spend, all users</h2>
                <div role="radiogroup" aria-label="Period" className="flex rounded-lg bg-ui-800 p-0.5">
                    {PERIODS.map(p => {
                        const active = period === p.value
                        return (
                            <button
                                key={p.value}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                onClick={() => setPeriod(p.value)}
                                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition ${active ? 'bg-ui-600 text-ui-50 shadow-sm' : 'text-ui-400 hover:text-ui-200'}`}
                            >
                                {p.label}
                            </button>
                        )
                    })}
                </div>
            </div>

            {error ? (
                <div className="mt-4 flex items-center justify-between gap-3">
                    <p className="text-xs text-red-400">{error}</p>
                    <button
                        type="button"
                        onClick={() => {
                            setResult(null)
                            setReloadKey(k => k + 1)
                        }}
                        className="shrink-0 cursor-pointer text-xs font-medium text-ui-300 underline-offset-2 hover:text-ui-100 hover:underline"
                    >
                        Retry
                    </button>
                </div>
            ) : !spend ? (
                <p className="mt-4 text-xs text-ui-500">Loading total spend…</p>
            ) : (
                <div aria-busy={loading} className={`transition-opacity ${loading ? 'opacity-50' : ''}`}>
                    <div className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-ui-50">
                        {usdFormatter.format(Number(spend.total_spend_usd))}
                    </div>
                    <p className="mt-1 text-xs text-ui-500">
                        {tokenFormatter.format(spend.total_token_count)} tokens
                        {Number(spend.transcription_duration_seconds) > 0 && (
                            <> · {formatDuration(spend.transcription_duration_seconds)} audio</>
                        )}
                        {' · '}{formatPeriod(spend.from_date, spend.to_date)}
                    </p>
                    <ModelUsageBreakdown summary={spend} />
                </div>
            )}
        </section>
    )
}
