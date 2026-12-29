import { tokenFormatter } from '../utils/usage-format'

// A number is formatted as a count; a string is shown as given (e.g. a duration)
export function TokenStat({ label, value }: { label: string; value: number | string }) {
    return (
        // Mobile: one compact row (label left, value right); sm+: stacked tile in a 3-column grid
        <div className="flex items-baseline justify-between gap-3 rounded-lg border border-ui-800 bg-ui-950/40 px-3 py-2 sm:block sm:py-2.5">
            <div className="text-xs text-ui-500">{label}</div>
            <div className="text-sm font-semibold tabular-nums text-ui-100 sm:mt-1 sm:text-base">
                {typeof value === 'number' ? tokenFormatter.format(value) : value}
            </div>
        </div>
    )
}
