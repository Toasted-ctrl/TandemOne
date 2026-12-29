import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ActiveSwitch } from '../components/active-switch'
import { AppHeader } from '../components/app-header'
import { ClientTypePill, UserIcon } from '../components/client-type-pill'
import { ModelUsageBreakdown } from '../components/model-usage-breakdown'
import { TotalSpendCard } from '../components/total-spend-card'
import { addAdminUserSpendLimit, type AdminUserSpendLimit } from '../services/add-admin-user-spend-limit'
import { getAdminUserSpendSummary, type AdminUserSpendSummary } from '../services/get-admin-user-spend-summary'
import { getAdminUsersByEmail, type AdminUser } from '../services/get-admin-users-by-email'
import { getUser, isAdmin } from '../services/get-user'
import type { UserSpendLimit } from '../services/get-user-spend'
import { updateAdminUserSpendLimit, type AdminUserSpendLimitUpdate } from '../services/update-admin-user-spend-limit'
import { normalizeDecimalInput } from '../utils/decimal-input'
import { noAutofillInputClassName, noAutofillInputProps } from '../utils/no-autofill-input'
import { shortUserId } from '../utils/short-user-id'
import { formatDuration, tokenFormatter, usdFormatter } from '../utils/usage-format'

// Dollars and cents, no sign
const USD_PATTERN = /^\d+(\.\d{1,2})?$/

const inputClassName = 'w-full rounded-lg border border-ui-700 bg-ui-800 px-3 py-1.5 text-sm text-ui-100 placeholder-ui-500 outline-none transition focus:border-ui-600 focus:ring-1 focus:ring-ui-600'

function compareUsers(a: AdminUser, b: AdminUser): number {
    return a.client_name.localeCompare(b.client_name, undefined, { numeric: true, sensitivity: 'base' })
}

// The API stores amounts with extra decimals (e.g. "25.0000"); trim trailing zeros
// down to cents so the value fits the input. Sub-cent amounts are kept as they are.
function toInputAmount(value: string): string {
    return value.includes('.') ? value.replace(/(\.\d{2}\d*?)0+$/, '$1') : value
}

// Reading a limit can't tell whether one is stored (a missing limit reads as $0),
// so try the update first and create the limit when the API says none exists yet.
// Without an amount the update keeps the stored one, while a new limit starts at $0.
async function saveSpendLimit(userId: string, amount: string | null, hasLimit: boolean): Promise<AdminUserSpendLimit> {
    const update: AdminUserSpendLimitUpdate = amount === null
        ? { has_limit: hasLimit }
        : { spend_limit_usd: amount, has_limit: hasLimit }
    const updated = await updateAdminUserSpendLimit(userId, update)
    return updated ?? addAdminUserSpendLimit(userId, { spend_limit_usd: amount ?? '0', has_limit: hasLimit })
}

export function ManageSpendPage() {
    const navigate = useNavigate()
    const [authorized, setAuthorized] = useState(false)
    const [emailInput, setEmailInput] = useState('')
    // The email the shown results belong to
    const [searchedEmail, setSearchedEmail] = useState<string | null>(null)
    const [users, setUsers] = useState<AdminUser[]>([])
    const [searching, setSearching] = useState(false)
    const [searchError, setSearchError] = useState<string | null>(null)
    const [selectedUserId, setSelectedUserId] = useState<string | null>(null)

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

    async function handleSearch() {
        const email = emailInput.trim()
        if (!email) return

        setSearching(true)
        setSearchError(null)
        try {
            const res = await getAdminUsersByEmail(email)
            const sorted = [...res.users].sort(compareUsers)
            setUsers(sorted)
            setSearchedEmail(email)
            // Open the only account straight away; otherwise let the admin pick one
            setSelectedUserId(sorted.length === 1 ? sorted[0].user_id : null)
        } catch (err) {
            setUsers([])
            setSearchedEmail(null)
            setSelectedUserId(null)
            setSearchError(err instanceof Error ? err.message : 'Lookup failed')
        } finally {
            setSearching(false)
        }
    }

    if (!authorized) return null

    return (
        <div className="flex min-h-svh flex-col bg-ui-950 bg-grid">
            <AppHeader />
            <div className="flex-1 px-4 py-10">
                <div className="mx-auto max-w-xl">
                    <h1 className="text-2xl font-bold tracking-tight text-ui-50">User Spend</h1>
                    <p className="mt-2 text-sm text-ui-400">
                        Set how much a user may spend per calendar month (UTC). Users without a configured limit cannot spend at all. A user has a separate account for each client they sign in through, and each account has its own limit.
                    </p>

                    <TotalSpendCard />

                    <h2 className="mt-10 text-sm font-medium text-ui-400">Spend limits</h2>
                    <form
                        onSubmit={e => {
                            e.preventDefault()
                            handleSearch()
                        }}
                        className="mt-3 flex gap-2"
                    >
                        <input
                            {...noAutofillInputProps}
                            inputMode="email"
                            value={emailInput}
                            onChange={e => setEmailInput(e.target.value)}
                            placeholder="user@example.com"
                            aria-label="Email address of the user"
                            className={`${inputClassName} ${noAutofillInputClassName} min-w-0 flex-1`}
                        />
                        <button
                            type="submit"
                            disabled={!emailInput.trim() || searching}
                            className="shrink-0 cursor-pointer rounded-lg bg-ui-50 px-3.5 py-1.5 text-sm font-medium text-ui-900 transition-all hover:bg-ui-200 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                            {searching ? 'Searching…' : 'Find user'}
                        </button>
                    </form>
                    {searchError && <p className="mt-1.5 text-xs text-red-400">{searchError}</p>}

                    {searchedEmail !== null && (
                        <div className="mt-8 space-y-2">
                            <h2 className="text-sm font-medium text-ui-400">
                                Accounts for <span className="text-ui-200">{searchedEmail}</span>
                            </h2>
                            {users.length === 0 ? (
                                <p className="text-xs text-ui-500">No users are registered with this email address.</p>
                            ) : (
                                <>
                                    {users.map(user => (
                                        <UserSpendRow
                                            key={user.user_id}
                                            user={user}
                                            selected={selectedUserId === user.user_id}
                                            onToggle={() => setSelectedUserId(id => (id === user.user_id ? null : user.user_id))}
                                        />
                                    ))}
                                    <p className="pt-1 text-xs text-ui-500">
                                        Select an account to see its spend this month and change its limit. An account without a configured limit shows as $0, which blocks all spending.
                                    </p>
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

type UserSpendRowProps = {
    user: AdminUser
    selected: boolean
    onToggle: () => void
}

function UserSpendRow({ user, selected, onToggle }: UserSpendRowProps) {
    const editorId = `spend-editor-${user.user_id}`

    return (
        <div className={`rounded-lg border bg-ui-900 transition ${selected ? 'border-ui-600' : 'border-ui-800 hover:border-ui-700'}`}>
            <button
                type="button"
                onClick={onToggle}
                aria-expanded={selected}
                aria-controls={editorId}
                className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left"
            >
                <UserIcon />
                {/* The client name never truncates: it wraps if needed and the user ID gives way.
                    On mobile the ID moves to its own line so the name gets the full width. */}
                <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-2">
                    <p className="max-w-full shrink-0 text-sm break-words text-ui-50">
                        <span className="text-ui-500">Client: </span>{user.client_name}
                    </p>
                    <code className="min-w-0 truncate font-mono text-xs text-ui-500" title={user.user_id}>
                        {'// '}
                        <span className="sm:hidden">{shortUserId(user.user_id)}</span>
                        <span className="hidden sm:inline">{user.user_id}</span>
                    </code>
                </div>
                <ClientTypePill clientType={user.client_type} />
                <ChevronIcon open={selected} />
            </button>

            {/* Mounting on selection fetches a fresh limit each time a card is opened */}
            {selected && (
                <div id={editorId} className="border-t border-ui-800 px-3 pt-2 pb-2.5">
                    <UserSpendEditor user={user} />
                </div>
            )}
        </div>
    )
}

function UserSpendEditor({ user }: { user: AdminUser }) {
    // This month's spend; its limit is only read on load, after that `current` is kept up to date
    const [summary, setSummary] = useState<AdminUserSpendSummary | null>(null)
    // The limit as the API last reported it, from the initial load or the last save
    const [current, setCurrent] = useState<UserSpendLimit | null>(null)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [reloadKey, setReloadKey] = useState(0)
    const [limitInput, setLimitInput] = useState('')
    const [hasLimit, setHasLimit] = useState(true)
    const [saving, setSaving] = useState(false)
    const [justSaved, setJustSaved] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        let cancelled = false
        getAdminUserSpendSummary(user.user_id, 'current_month')
            .then(spend => {
                if (cancelled) return
                setSummary(spend)
                setCurrent(spend.limit)
                setLimitInput(toInputAmount(spend.limit.spend_limit_usd))
                setHasLimit(spend.limit.has_limit)
            })
            .catch(err => {
                if (cancelled) return
                setLoadError(err instanceof Error ? err.message : 'Failed to load spend')
            })
        return () => {
            cancelled = true
        }
    }, [user.user_id, reloadKey])

    if (loadError) {
        return (
            <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-red-400">{loadError}</p>
                <button
                    type="button"
                    onClick={() => {
                        setLoadError(null)
                        setReloadKey(k => k + 1)
                    }}
                    className="shrink-0 cursor-pointer text-xs font-medium text-ui-300 underline-offset-2 hover:text-ui-100 hover:underline"
                >
                    Retry
                </button>
            </div>
        )
    }

    if (!summary || !current) {
        return <p className="text-xs text-ui-500">Loading spend…</p>
    }

    // Also accepts a decimal comma, as typed on phones in many locales
    const trimmedLimit = normalizeDecimalInput(limitInput)
    const limitInvalid = trimmedLimit.length > 0 && !USD_PATTERN.test(trimmedLimit)
    const unchanged = hasLimit === current.has_limit
        && (trimmedLimit === '' || Number(trimmedLimit) === Number(current.spend_limit_usd))
    // Without enforcement the amount is ignored, so it may stay empty
    const canSave = !saving && !unchanged && !limitInvalid && (trimmedLimit.length > 0 || !hasLimit)

    async function handleSave() {
        if (!canSave) return

        setSaving(true)
        setError(null)
        setJustSaved(false)
        try {
            const result = await saveSpendLimit(user.user_id, trimmedLimit || null, hasLimit)
            setCurrent(result)
            setLimitInput(toInputAmount(result.spend_limit_usd))
            setHasLimit(result.has_limit)
            setJustSaved(true)
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Save failed')
        } finally {
            setSaving(false)
        }
    }

    return (
        <>
            <MonthSpend summary={summary} limit={current} />

            <CurrentLimit limit={current} justSaved={justSaved} />

            <form
                onSubmit={e => {
                    e.preventDefault()
                    handleSave()
                }}
                className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center"
            >
                <div className="relative min-w-0 flex-1">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-ui-500">$</span>
                    <input
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        value={limitInput}
                        onChange={e => {
                            setLimitInput(e.target.value)
                            setJustSaved(false)
                        }}
                        disabled={!hasLimit}
                        placeholder={hasLimit ? 'Monthly limit, e.g. 25.00' : 'No limit'}
                        aria-label={`Monthly spend limit in USD for ${user.client_name}`}
                        aria-invalid={limitInvalid}
                        className={`${inputClassName} pl-6 disabled:cursor-not-allowed disabled:opacity-50`}
                    />
                </div>
                <div className="flex items-center justify-between gap-3 sm:justify-start">
                    <div className="flex items-center gap-2 text-sm text-ui-300">
                        <ActiveSwitch
                            checked={hasLimit}
                            disabled={saving}
                            label={`Enforce a spend limit for ${user.client_name}`}
                            onChange={checked => {
                                setHasLimit(checked)
                                setJustSaved(false)
                            }}
                        />
                        <span aria-hidden="true">Enforce</span>
                    </div>
                    <button
                        type="submit"
                        disabled={!canSave}
                        className="shrink-0 cursor-pointer rounded-lg bg-ui-50 px-3.5 py-1.5 text-sm font-medium text-ui-900 transition-all hover:bg-ui-200 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                        {saving ? 'Saving…' : 'Save'}
                    </button>
                </div>
            </form>
            {limitInvalid && <p className="mt-1.5 text-xs text-red-400">Enter an amount in dollars, with at most two decimals.</p>}
            {hasLimit && trimmedLimit !== '' && !limitInvalid && Number(trimmedLimit) === 0 && (
                <p className="mt-1.5 text-xs text-amber-400">A $0 limit stops this account from spending anything.</p>
            )}
            {error && <p className="mt-1.5 text-xs text-red-400">{error}</p>}
        </>
    )
}

function MonthSpend({ summary, limit }: { summary: AdminUserSpendSummary; limit: UserSpendLimit }) {
    const spent = Number(summary.total_spend_usd)
    const limitAmount = Number(limit.spend_limit_usd)
    const showShare = limit.has_limit && limitAmount > 0

    return (
        <div className="mb-2.5 border-b border-ui-800 pb-2.5">
            <p className="text-xs text-ui-400">
                Spent this month:{' '}
                <span className="font-semibold tabular-nums text-ui-100">{usdFormatter.format(spent)}</span>
                {showShare && (
                    <> of {usdFormatter.format(limitAmount)} ({Math.round((spent / limitAmount) * 100)}%)</>
                )}
                <span className="text-ui-500">
                    {' · '}{tokenFormatter.format(summary.total_token_count)} tokens
                    {Number(summary.transcription_duration_seconds) > 0 && (
                        <> · {formatDuration(summary.transcription_duration_seconds)} audio</>
                    )}
                </span>
            </p>
            <ModelUsageBreakdown summary={summary} />
        </div>
    )
}

function CurrentLimit({ limit, justSaved }: { limit: UserSpendLimit; justSaved: boolean }) {
    const amount = Number(limit.spend_limit_usd)
    const description = !limit.has_limit
        ? 'no spend limit'
        : amount <= 0
            ? 'spending disabled ($0 limit)'
            : `limited to ${usdFormatter.format(amount)} per month`

    return (
        <p className={`text-xs ${justSaved ? 'text-green-400' : 'text-ui-400'}`}>
            {justSaved ? 'Saved' : 'Current'}: {description}
        </p>
    )
}

function ChevronIcon({ open }: { open: boolean }) {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 text-ui-500 transition-transform ${open ? 'rotate-180' : ''}`}>
            <path d="m6 9 6 6 6-6" />
        </svg>
    )
}
