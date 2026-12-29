import { useId, useState, type ReactNode } from 'react'
import type { AdminAggregateSpendSummary, AdminModelUsage, AdminTranscriptionUsage } from '../services/get-admin-aggregate-spend-summary'
import { formatDuration, usdFormatter } from '../utils/usage-format'
import { TokenStat } from './token-stat'

// Collapsible per-model spend list, as returned by the admin spend summaries:
// token usage per chat model, then audio usage per transcription model
export function ModelUsageBreakdown({ summary }: { summary: AdminAggregateSpendSummary }) {
    const listId = useId()
    const [open, setOpen] = useState(false)

    const { models, transcriptions } = summary
    const count = models.length + transcriptions.length

    if (count === 0) {
        return <p className="mt-3 text-xs text-ui-500">No usage in this period.</p>
    }

    // Shares are of the whole period's spend, so token and transcription bars compare directly
    const totalSpend = Number(summary.total_spend_usd)
    // Only label the groups when there is more than one to tell apart
    const labelled = models.length > 0 && transcriptions.length > 0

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
                {open ? 'Hide' : 'Show'} breakdown by model ({count})
            </button>
            {open && (
                <div id={listId} className="mt-3 space-y-4">
                    {models.length > 0 && (
                        <UsageGroup label={labelled ? 'Tokens' : null} spendUsd={summary.token_spend_usd}>
                            {models.map(model => (
                                <ModelUsageRow key={model.model_uuid} model={model} totalSpend={totalSpend} />
                            ))}
                        </UsageGroup>
                    )}
                    {transcriptions.length > 0 && (
                        <UsageGroup label={labelled ? 'Transcription' : null} spendUsd={summary.transcription_spend_usd}>
                            {transcriptions.map(usage => (
                                <TranscriptionUsageRow
                                    key={`${usage.provider_id}:${usage.model_id}`}
                                    usage={usage}
                                    totalSpend={totalSpend}
                                />
                            ))}
                        </UsageGroup>
                    )}
                </div>
            )}
        </>
    )
}

function UsageGroup({ label, spendUsd, children }: { label: string | null; spendUsd: string; children: ReactNode }) {
    return (
        <div>
            {label && (
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs text-ui-500">
                    <span className="font-medium">{label}</span>
                    <span className="tabular-nums">{usdFormatter.format(Number(spendUsd))}</span>
                </div>
            )}
            <ul className="space-y-2">{children}</ul>
        </div>
    )
}

function ModelUsageRow({ model, totalSpend }: { model: AdminModelUsage; totalSpend: number }) {
    return (
        <UsageRow name={model.model_name} providerName={model.provider_name} spendUsd={model.total_spend_usd} totalSpend={totalSpend}>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <TokenStat label="Input" value={model.input_token_count} />
                <TokenStat label="Cache read" value={model.cache_read_token_count} />
                <TokenStat label="Output" value={model.output_token_count} />
            </div>
        </UsageRow>
    )
}

function TranscriptionUsageRow({ usage, totalSpend }: { usage: AdminTranscriptionUsage; totalSpend: number }) {
    return (
        <UsageRow name={usage.model_id} providerName={usage.provider_name} spendUsd={usage.total_spend_usd} totalSpend={totalSpend}>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <TokenStat label="Transcriptions" value={usage.transcription_count} />
                <TokenStat label="Audio" value={formatDuration(usage.total_duration_seconds)} />
            </div>
        </UsageRow>
    )
}

type UsageRowProps = {
    name: string
    providerName: string
    // Decimal string, as the API sends it
    spendUsd: string
    totalSpend: number
    children: ReactNode
}

function UsageRow({ name, providerName, spendUsd, totalSpend, children }: UsageRowProps) {
    const spend = Number(spendUsd)
    const share = totalSpend > 0 ? (spend / totalSpend) * 100 : 0

    return (
        <li className="rounded-lg border border-ui-800 bg-ui-950/40 px-3 py-2.5">
            <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 text-sm break-words text-ui-50">
                    {name}
                    <span className="text-ui-500"> · {providerName}</span>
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
            {children}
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
