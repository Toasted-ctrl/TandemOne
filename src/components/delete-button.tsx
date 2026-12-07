import type { ReactNode } from 'react'

type DeleteButtonProps = {
    onClick: () => void
    disabled?: boolean
    className?: string
    children: ReactNode
}

// Destructive action inside an edit panel; the row itself only has edit and enable controls
export function DeleteButton({ onClick, disabled, className = '', children }: DeleteButtonProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-red-400 transition hover:bg-red-500/10 disabled:pointer-events-none disabled:opacity-50 ${className}`}
        >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                <path d="M10 11v6" />
                <path d="M14 11v6" />
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
            </svg>
            {children}
        </button>
    )
}
