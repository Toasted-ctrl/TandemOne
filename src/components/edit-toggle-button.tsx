type EditToggleButtonProps = {
    expanded: boolean
    disabled?: boolean
    label: string
    onClick: () => void
}

// Opens and closes a list row's edit panel
export function EditToggleButton({ expanded, disabled, label, onClick }: EditToggleButtonProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            aria-label={label}
            aria-expanded={expanded}
            className={`shrink-0 cursor-pointer rounded-md p-1.5 transition hover:bg-ui-800 hover:text-ui-50 disabled:pointer-events-none disabled:opacity-50 ${expanded ? 'bg-ui-800 text-ui-50' : 'text-ui-500'}`}
        >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
            </svg>
        </button>
    )
}
