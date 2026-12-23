import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppHeader } from '../components/app-header'
import { EditToggleButton } from '../components/edit-toggle-button'
import { addAdminProviderKey } from '../services/add-admin-provider-key'
import { getAdminProviderKeys, type AdminProviderKeyStatus } from '../services/get-admin-provider-keys'
import { getUser, isAdmin } from '../services/get-user'

// The API accepts 1 to 365 days
const EXPIRY_OPTIONS = [30, 90, 180, 365]
const DEFAULT_EXPIRY_DAYS = EXPIRY_OPTIONS[0]
// The API rejects shorter keys
const MIN_KEY_LENGTH = 10
// Fixed width so the status pills line up in one column
const PILL_CLASS = 'w-36 shrink-0 truncate rounded-full px-2.5 py-0.5 text-center text-xs font-medium tabular-nums'

function compareProviders(a: AdminProviderKeyStatus, b: AdminProviderKeyStatus): number {
    return a.provider_name.localeCompare(b.provider_name, undefined, { numeric: true, sensitivity: 'base' })
}

// The API sends naive UTC timestamps; without a zone the browser would read them as local time
function parseUtc(value: string): Date {
    return new Date(/(Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}Z`)
}

function formatFullDate(date: Date): string {
    return date.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

function KeyIcon() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-ui-500">
            <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
        </svg>
    )
}

export function ManageKeysPage() {
    const navigate = useNavigate()
    const [authorized, setAuthorized] = useState(false)
    const [providers, setProviders] = useState<AdminProviderKeyStatus[]>([])
    const [providersLoading, setProvidersLoading] = useState(true)
    const [loadError, setLoadError] = useState(false)
    const [keyInputs, setKeyInputs] = useState<Record<string, string>>({})
    const [expiryInputs, setExpiryInputs] = useState<Record<string, number>>({})
    const [savingId, setSavingId] = useState<string | null>(null)
    const [saveErrors, setSaveErrors] = useState<Record<string, string>>({})
    const [expandedId, setExpandedId] = useState<string | null>(null)

    useEffect(() => {
        getUser()
            .then(user => {
                if (!isAdmin(user)) {
                    navigate('/chat', { replace: true })
                    return
                }
                setAuthorized(true)
            })
            .catch(() => navigate('/login', { replace: true }))
    }, [navigate])

    useEffect(() => {
        if (!authorized) return
        loadProviders()
    }, [authorized])

    function loadProviders() {
        return getAdminProviderKeys()
            .then(res => {
                setProviders([...res.providers].sort(compareProviders))
                setLoadError(false)
            })
            .catch(() => setLoadError(true))
            .finally(() => setProvidersLoading(false))
    }

    async function handleSave(provider: AdminProviderKeyStatus) {
        const apiKey = keyInputs[provider.provider_id]?.trim()
        if (!apiKey) return

        setSavingId(provider.provider_id)
        setSaveErrors(prev => {
            const next = { ...prev }
            delete next[provider.provider_id]
            return next
        })
        try {
            await addAdminProviderKey({
                provider_id: provider.provider_id,
                api_key: apiKey,
                expiry_days: expiryInputs[provider.provider_id] ?? DEFAULT_EXPIRY_DAYS,
            })
            setKeyInputs(prev => ({ ...prev, [provider.provider_id]: '' }))
            setExpiryInputs(prev => ({ ...prev, [provider.provider_id]: DEFAULT_EXPIRY_DAYS }))
            setExpandedId(prev => prev === provider.provider_id ? null : prev)
            // Reload rather than patch locally: the response lacks the key ID
            await loadProviders()
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Save failed'
            setSaveErrors(prev => ({ ...prev, [provider.provider_id]: message }))
        } finally {
            setSavingId(null)
        }
    }

    if (!authorized) return null

    const keyedProviders = providers.filter(p => p.requires_api_key)

    return (
        <div className="flex min-h-svh flex-col bg-ui-950 bg-grid">
            <AppHeader />
            <div className="flex-1 px-4 py-10">
                <div className="mx-auto max-w-xl">
                    <h1 className="text-2xl font-bold tracking-tight text-ui-50">API Keys</h1>
                    <p className="mt-2 text-sm text-ui-400">
                        Set the API keys the providers are reached with. Keys are shared by every user and stored encrypted. A new key can be added once the current one expires.
                    </p>

                    <div className="mt-8 space-y-2">
                        <h2 className="text-sm font-medium text-ui-400">Providers that need a key</h2>
                        {providersLoading ? (
                            <p className="text-xs text-ui-500">Loading…</p>
                        ) : loadError ? (
                            <p className="text-xs text-red-400">Failed to load API keys.</p>
                        ) : keyedProviders.length === 0 ? (
                            <p className="text-xs text-ui-500">No providers need an API key.</p>
                        ) : (
                            keyedProviders.map(provider => {
                                const id = provider.provider_id
                                const keyInput = keyInputs[id] ?? ''
                                const saving = savingId === id
                                const expanded = expandedId === id
                                return (
                                    <div key={id} className="rounded-lg border border-ui-800 bg-ui-900 px-3 py-2">
                                        <div className="flex items-center gap-2.5">
                                            <KeyIcon />
                                            <p className="min-w-0 flex-1 truncate text-sm text-ui-50" title={provider.provider_name}>
                                                {provider.provider_name}
                                            </p>
                                            {provider.api_key_configured ? (
                                                <ConfiguredPill expiresAt={provider.expires_at} />
                                            ) : (
                                                <span className={`${PILL_CLASS} bg-red-900/50 text-red-400`}>
                                                    Not configured
                                                </span>
                                            )}
                                            <EditToggleButton
                                                expanded={expanded}
                                                disabled={saving}
                                                label={provider.api_key_configured
                                                    ? `Show the API key for ${provider.provider_name}`
                                                    : `Add an API key for ${provider.provider_name}`}
                                                onClick={() => setExpandedId(prev => prev === id ? null : id)}
                                            />
                                        </div>

                                        {expanded && provider.api_key_configured && <KeyDetails provider={provider} />}

                                        {expanded && !provider.api_key_configured && (
                                            <form
                                                onSubmit={e => {
                                                    e.preventDefault()
                                                    handleSave(provider)
                                                }}
                                                className="mt-2 flex flex-col gap-2 border-t border-ui-800/60 pt-2 sm:flex-row"
                                            >
                                                <input
                                                    // Plain text: a password field makes browsers offer to save or fill a login
                                                    type="text"
                                                    autoFocus
                                                    autoComplete="off"
                                                    autoCapitalize="off"
                                                    autoCorrect="off"
                                                    spellCheck={false}
                                                    // Keeps 1Password, LastPass and Bitwarden from offering to fill it
                                                    data-1p-ignore
                                                    data-lpignore="true"
                                                    data-bwignore
                                                    value={keyInput}
                                                    onChange={e => setKeyInputs(prev => ({ ...prev, [id]: e.target.value }))}
                                                    placeholder="Enter API key…"
                                                    aria-label={`API key for ${provider.provider_name}`}
                                                    className="min-w-0 flex-1 rounded-lg border border-ui-700 bg-ui-800 px-3 py-1.5 text-sm text-ui-100 placeholder-ui-500 outline-none transition focus:border-ui-600 focus:ring-1 focus:ring-ui-600"
                                                />
                                                <div className="flex gap-2">
                                                    <select
                                                        value={expiryInputs[id] ?? DEFAULT_EXPIRY_DAYS}
                                                        onChange={e => setExpiryInputs(prev => ({ ...prev, [id]: Number(e.target.value) }))}
                                                        title="Days until expiry"
                                                        aria-label={`Days until the API key for ${provider.provider_name} expires`}
                                                        className="flex-1 cursor-pointer rounded-lg border border-ui-700 bg-ui-800 px-2.5 py-1.5 text-sm text-ui-100 outline-none transition focus:border-ui-600 focus:ring-1 focus:ring-ui-600 sm:flex-none"
                                                    >
                                                        {EXPIRY_OPTIONS.map(days => (
                                                            <option key={days} value={days}>{days} days</option>
                                                        ))}
                                                    </select>
                                                    <button
                                                        type="submit"
                                                        disabled={keyInput.trim().length < MIN_KEY_LENGTH || saving}
                                                        className="shrink-0 cursor-pointer rounded-lg bg-ui-50 px-3.5 py-1.5 text-sm font-medium text-ui-900 transition-all hover:bg-ui-200 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
                                                    >
                                                        {saving ? 'Saving…' : 'Save'}
                                                    </button>
                                                </div>
                                            </form>
                                        )}
                                        {expanded && saveErrors[id] && <p className="mt-1.5 text-xs text-red-400">{saveErrors[id]}</p>}
                                    </div>
                                )
                            })
                        )}
                    </div>

                </div>
            </div>
        </div>
    )
}

function KeyDetails({ provider }: { provider: AdminProviderKeyStatus }) {
    const expires = provider.expires_at ? parseUtc(provider.expires_at) : null
    return (
        <div className="mt-2 border-t border-ui-800/60 pt-2 text-xs">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <dt className="text-ui-500">Key</dt>
                <dd className="min-w-0 break-all font-mono text-ui-300">
                    {provider.api_key_short ? `${provider.api_key_short}…` : 'Unknown'}
                </dd>
                <dt className="text-ui-500">Expires</dt>
                <dd className="text-ui-300 tabular-nums">
                    {expires && !isNaN(expires.getTime()) ? (
                        <time dateTime={provider.expires_at ?? undefined}>{formatFullDate(expires)}</time>
                    ) : (
                        'Never'
                    )}
                </dd>
            </dl>
            <p className="mt-2 text-ui-500">
                This key can't be changed until it expires. To stop using it now, disable the provider.
            </p>
        </div>
    )
}

function ConfiguredPill({ expiresAt }: { expiresAt?: string | null }) {
    // Read the clock once on mount so renders stay pure
    const [now] = useState(Date.now)
    const date = expiresAt ? parseUtc(expiresAt) : null

    if (!expiresAt || !date || isNaN(date.getTime())) {
        return (
            <span className={`${PILL_CLASS} bg-green-900/50 text-green-400`}>
                Configured
            </span>
        )
    }

    const expired = date.getTime() < now
    const shortDate = date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    const fullDate = formatFullDate(date)

    return (
        <span
            title={fullDate}
            className={`${PILL_CLASS} ${
                expired ? 'bg-red-900/50 text-red-400' : 'bg-green-900/50 text-green-400'
            }`}
        >
            {expired ? 'Expired' : 'Expires'} <time dateTime={expiresAt}>{shortDate}</time>
        </span>
    )
}
