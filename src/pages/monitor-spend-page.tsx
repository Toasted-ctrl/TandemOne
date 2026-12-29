import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AccountSpend, LoadError } from '../components/account-spend'
import { AppHeader } from '../components/app-header'
import { SpendPeriodToggle } from '../components/spend-period-toggle'
import { TotalSpendCard } from '../components/total-spend-card'
import { UserSearch } from '../components/user-search'
import type { AdminUser } from '../services/get-admin-users-by-email'
import { getUser, isAdmin } from '../services/get-user'
import type { SpendPeriod } from '../services/get-user-spend'
import { useAccountSpend } from '../utils/use-account-spend'
import { describeSpendLimit } from '../utils/usage-format'

// Read-only: limits are changed on the User Privileges page.
// One period applies to the whole page: the total and the opened account alike.
export function MonitorSpendPage() {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const [authorized, setAuthorized] = useState(false)
    const [period, setPeriod] = useState<SpendPeriod>('current_month')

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
                    <h1 className="text-2xl font-bold tracking-tight text-ui-50">Spend</h1>
                    <p className="mt-2 text-sm text-ui-400">
                        See what's being spent per calendar month (UTC), across all users or by account. A user has a separate account for each client they sign in through.
                    </p>

                    <div className="mt-6">
                        <SpendPeriodToggle value={period} onChange={setPeriod} />
                    </div>

                    <TotalSpendCard period={period} />

                    <h2 className="mt-10 text-sm font-medium text-ui-400">Spend by user</h2>
                    <UserSearch
                        initialEmail={searchParams.get('email') ?? undefined}
                        hint={`Select an account to see its spend ${period === 'last_month' ? 'last month' : 'this month'}.`}
                        renderAccount={(user, email) => <AccountSpendPanel user={user} email={email} period={period} />}
                    />
                </div>
            </div>
        </div>
    )
}

type AccountSpendPanelProps = {
    user: AdminUser
    email: string
    period: SpendPeriod
}

function AccountSpendPanel({ user, email, period }: AccountSpendPanelProps) {
    const { summary, loading, error, retry } = useAccountSpend(user.user_id, period)

    if (error) return <LoadError message={error} onRetry={retry} />
    if (!summary) return <p className="text-xs text-ui-500">Loading spend…</p>

    return (
        // While another period loads the previous figures stay up, dimmed, so the panel doesn't jump
        <div aria-busy={loading} className={`transition-opacity ${loading ? 'opacity-50' : ''}`}>
            <AccountSpend summary={summary} limit={summary.limit} period={period} showBreakdown />
            <div className="mt-2.5 flex items-baseline justify-between gap-3 border-t border-ui-800 pt-2.5">
                {/* The API only returns the limit as it is now, also when looking at last month */}
                <p className="text-xs text-ui-400">Current limit: {describeSpendLimit(summary.limit)}</p>
                <Link
                    to={`/manage/user-privileges?email=${encodeURIComponent(email)}`}
                    className="shrink-0 text-xs font-medium text-ui-400 underline-offset-2 hover:text-ui-200 hover:underline"
                >
                    Change limit
                </Link>
            </div>
        </div>
    )
}
