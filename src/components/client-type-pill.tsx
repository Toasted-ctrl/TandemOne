import { CLIENT_TYPE_LABELS, type ClientType } from '../services/get-admin-users-by-email'

// Hues avoid green/amber/red, which the app uses for status
const CLIENT_TYPE_PILL_CLASS: Record<ClientType, string> = {
    web_app: 'bg-sky-500/10 text-sky-300 ring-sky-500/30',
    user_cli: 'bg-violet-500/10 text-violet-300 ring-violet-500/30',
    service_account: 'bg-teal-500/10 text-teal-300 ring-teal-500/30',
}

// The client a User signed in through, e.g. "Web app"
export function ClientTypePill({ clientType }: { clientType: ClientType }) {
    return (
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${CLIENT_TYPE_PILL_CLASS[clientType] ?? 'bg-ui-800 text-ui-300 ring-ui-700'}`}>
            {CLIENT_TYPE_LABELS[clientType] ?? clientType}
        </span>
    )
}

export function UserIcon() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-ui-500">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
        </svg>
    )
}
