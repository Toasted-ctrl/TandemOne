import type { ReactNode } from "react"
import { Link } from "react-router-dom"

type BackLinkProps = {
    to: string
    children: ReactNode
}

// Sits above a page's title and leads back to where the page was opened from
export function BackLink({ to, children }: BackLinkProps) {
    return (
        <Link
            to={to}
            className="mb-4 inline-flex items-center gap-1.5 text-sm text-ui-400 transition-colors hover:text-ui-50"
        >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 18l-6-6 6-6" />
            </svg>
            {children}
        </Link>
    )
}
