type ActiveSwitchProps = {
    checked: boolean
    disabled: boolean
    label: string
    onChange: (checked: boolean) => void
}

export function ActiveSwitch({ checked, disabled, label, onChange }: ActiveSwitchProps) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            title={checked ? 'Enabled' : 'Disabled'}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={`relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition disabled:pointer-events-none disabled:opacity-50 ${
                checked ? 'bg-brand-500' : 'bg-ui-700'
            }`}
        >
            <span
                className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    checked ? 'translate-x-4' : ''
                }`}
            />
        </button>
    )
}
