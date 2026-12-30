import type { AdminUserSpendSummary } from '../services/get-admin-user-spend-summary'
import type { SpendPeriod, UserSpendLimit } from '../services/get-user-spend'
import { formatDuration, tokenFormatter, usdFormatter } from '../utils/usage-format'
import { ModelUsageBreakdown } from './model-usage-breakdown'

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
        <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-red-400">{message}</p>
            <button
                type="button"
                onClick={onRetry}
                className="shrink-0 cursor-pointer text-xs font-medium text-ui-300 underline-offset-2 hover:text-ui-100 hover:underline"
            >
                Retry
            </button>
        </div>
    )
}

type AccountSpendProps = {
    summary: AdminUserSpendSummary
    limit: UserSpendLimit
    period?: SpendPeriod
    // Adds each model's spend and tokens below the totals
    showBreakdown?: boolean
}

export function AccountSpend({ summary, limit, period = 'current_month', showBreakdown = false }: AccountSpendProps) {
    const spent = Number(summary.total_spend_usd)
    const limitAmount = Number(limit.spend_limit_usd)
    // The API only knows the current limit, which may not be what applied last month
    const showShare = period === 'current_month' && limit.has_limit && limitAmount > 0

    return (
        <>
            <p className="text-xs text-ui-400">
                {period === 'last_month' ? 'Spent last month' : 'Spent this month'}:{' '}
                <span className="font-semibold tabular-nums text-ui-100">{usdFormatter.format(spent)}</span>
                {showShare && (
                    <> of {usdFormatter.format(limitAmount)} ({Math.round((spent / limitAmount) * 100)}%)</>
                )}
                <span className="text-ui-500">
                    {' · '}{tokenFormatter.format(summary.total_token_count)} tokens
                    {Number(summary.transcription_duration_seconds) > 0 && (
                        <> · {formatDuration(summary.transcription_duration_seconds)} audio</>
                    )}
                </span>
            </p>
            {showBreakdown && <ModelUsageBreakdown summary={summary} />}
        </>
    )
}
