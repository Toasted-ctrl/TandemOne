import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AccountSpend, LoadError } from '../components/account-spend'
import { ActiveSwitch } from '../components/active-switch'
import { AppHeader } from '../components/app-header'
import { adminInputClassName, UserSearch } from '../components/user-search'
import { addAdminUserSpendLimit, type AdminUserSpendLimit } from '../services/add-admin-user-spend-limit'
import type { AdminUserSpendSummary } from '../services/get-admin-user-spend-summary'
import type { AdminUser } from '../services/get-admin-users-by-email'
import { getUser, isAdmin } from '../services/get-user'
import type { UserSpendLimit } from '../services/get-user-spend'
import { updateAdminUserSpendLimit, type AdminUserSpendLimitUpdate } from '../services/update-admin-user-spend-limit'
import { normalizeDecimalInput } from '../utils/decimal-input'
import { useAccountSpend } from '../utils/use-account-spend'
import { describeSpendLimit } from '../utils/usage-format'

// Dollars and cents, no sign
const USD_PATTERN = /^\d+(\.\d{1,2})?$/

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

// What an admin may change per account. Each section saves on its own.
export function ManageUserPrivilegesPage() {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const [authorized, setAuthorized] = useState(false)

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

    if (!authorized) return null

    return (
        <div className="flex min-h-svh flex-col bg-ui-950 bg-grid">
            <AppHeader />
            <div className="flex-1 px-4 py-10">
                <div className="mx-auto max-w-xl">
                    <h1 className="text-2xl font-bold tracking-tight text-ui-50">User Privileges</h1>
                    <p className="mt-2 text-sm text-ui-400">
                        Look a user up by email address to change what they may do. A user has a separate account for each client they sign in through, and each account has its own settings.
                    </p>

                    <UserSearch
                        initialEmail={searchParams.get('email') ?? undefined}
                        hint="Select an account to change its settings. An account without a configured spend limit shows as $0, which blocks all spending."
                        renderAccount={(user, email) => (
                            <AccountSection
                                title="Spend limit"
                                link={{ to: `/monitor/spend?email=${encodeURIComponent(email)}`, label: 'View spend' }}
                            >
                                <SpendLimitSection user={user} />
                            </AccountSection>
                        )}
                    />
                </div>
            </div>
        </div>
    )
}

type AccountSectionProps = {
    title: string
    // A related page, e.g. where the same account can be monitored
    link?: { to: string; label: string }
    children: ReactNode
}

// One group of settings in an account's panel
function AccountSection({ title, link, children }: AccountSectionProps) {
    return (
        <section className="pt-1">
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <h3 className="text-xs font-medium tracking-wide text-ui-500 uppercase">{title}</h3>
                {link && (
                    <Link to={link.to} className="text-xs font-medium text-ui-400 underline-offset-2 hover:text-ui-200 hover:underline">
                        {link.label}
                    </Link>
                )}
            </div>
            {children}
        </section>
    )
}

function SpendLimitSection({ user }: { user: AdminUser }) {
    const { summary, error, retry } = useAccountSpend(user.user_id)

    if (error) return <LoadError message={error} onRetry={retry} />
    if (!summary) return <p className="text-xs text-ui-500">Loading spend limit…</p>

    return <SpendLimitForm user={user} summary={summary} initialLimit={summary.limit} />
}

type SpendLimitFormProps = {
    user: AdminUser
    summary: AdminUserSpendSummary
    initialLimit: UserSpendLimit
}

function SpendLimitForm({ user, summary, initialLimit }: SpendLimitFormProps) {
    // The limit as the API last reported it, from the initial load or the last save
    const [current, setCurrent] = useState<UserSpendLimit>(initialLimit)
    const [limitInput, setLimitInput] = useState(() => toInputAmount(initialLimit.spend_limit_usd))
    const [hasLimit, setHasLimit] = useState(initialLimit.has_limit)
    const [saving, setSaving] = useState(false)
    const [justSaved, setJustSaved] = useState(false)
    const [error, setError] = useState<string | null>(null)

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
            <AccountSpend summary={summary} limit={current} />

            <p className={`text-xs ${justSaved ? 'text-green-400' : 'text-ui-400'}`}>
                {justSaved ? 'Saved' : 'Current'}: {describeSpendLimit(current)}
            </p>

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
                        className={`${adminInputClassName} pl-6 disabled:cursor-not-allowed disabled:opacity-50`}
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
