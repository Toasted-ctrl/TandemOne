import { useId, useState } from 'react'
import type { AdminModelUsage } from '../services/get-admin-aggregate-spend-summary'
import { usdFormatter } from '../utils/usage-format'
import { TokenStat } from './token-stat'

type ModelUsageBreakdownProps = {
    models: AdminModelUsage[]
    // Decimal string, as the API sends it
    totalSpendUsd: string
}

// Collapsible per-model spend and token list, as returned by the admin spend summaries
export function ModelUsageBreakdown({ models, totalSpendUsd }: ModelUsageBreakdownProps) {
    const listId = useId()
    const [open, setOpen] = useState(false)

    if (models.length === 0) {
        return <p className="mt-3 text-xs text-ui-500">No usage in this period.</p>
    }

    const totalSpend = Number(totalSpendUsd)

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                aria-expanded={open}
                aria-controls={listId}
                className="mt-3 flex cursor-pointer items-center gap-1 text-xs font-medium text-ui-300 hover:text-ui-100"
            >
                <ChevronIcon open={open} />
                {open ? 'Hide' : 'Show'} breakdown by model ({models.length})
            </button>
            {open && (
                <ul id={listId} className="mt-3 space-y-2">
                    {models.map(model => (
                        <ModelUsageRow key={model.model_uuid} model={model} totalSpend={totalSpend} />
                    ))}
                </ul>
            )}
        </>
    )
}

function ModelUsageRow({ model, totalSpend }: { model: AdminModelUsage; totalSpend: number }) {
    const spend = Number(model.total_spend_usd)
    const share = totalSpend > 0 ? (spend / totalSpend) * 100 : 0

    return (
        <li className="rounded-lg border border-ui-800 bg-ui-950/40 px-3 py-2.5">
            <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 text-sm break-words text-ui-50">
                    {model.model_name}
                    <span className="text-ui-500"> · {model.provider_name}</span>
                </p>
                <p className="shrink-0 text-sm font-semibold tabular-nums text-ui-100">
                    {usdFormatter.format(spend)}
                </p>
            </div>
            <div
                role="img"
                aria-label={`${share.toFixed(1)}% of total spend`}
                className="mt-2 h-1 w-full overflow-hidden rounded-full bg-ui-800"
            >
                <div className="h-full rounded-full bg-ui-400" style={{ width: `${share}%` }} />
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <TokenStat label="Input" value={model.input_token_count} />
                <TokenStat label="Cache read" value={model.cache_read_token_count} />
                <TokenStat label="Output" value={model.output_token_count} />
            </div>
        </li>
    )
}

function ChevronIcon({ open }: { open: boolean }) {
    return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}>
            <path d="m9 18 6-6-6-6" />
        </svg>
    )
}
