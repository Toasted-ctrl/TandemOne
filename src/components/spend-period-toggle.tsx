import type { SpendPeriod } from '../services/get-user-spend'

const PERIODS: { value: SpendPeriod; label: string }[] = [
    { value: 'current_month', label: 'This month' },
    { value: 'last_month', label: 'Last month' },
]

type SpendPeriodToggleProps = {
    value: SpendPeriod
    onChange: (period: SpendPeriod) => void
}

export function SpendPeriodToggle({ value, onChange }: SpendPeriodToggleProps) {
    return (
        <div role="radiogroup" aria-label="Period" className="inline-flex rounded-lg bg-ui-800 p-0.5">
            {PERIODS.map(p => {
                const active = value === p.value
                return (
                    <button
                        key={p.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => onChange(p.value)}
                        className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition ${active ? 'bg-ui-600 text-ui-50 shadow-sm' : 'text-ui-400 hover:text-ui-200'}`}
                    >
                        {p.label}
                    </button>
                )
            })}
        </div>
    )
}
