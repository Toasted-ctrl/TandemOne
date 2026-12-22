import { useEffect, useState } from 'react'
import { getAdminMcpAccessUsers } from '../services/get-admin-mcp-access-users'
import { getAdminUsersByEmail, type AdminUser } from '../services/get-admin-users-by-email'
import type { AdminMcp } from '../services/get-admin-mcps'
import { grantAdminMcpAccess } from '../services/grant-admin-mcp-access'
import { revokeAdminMcpAccess } from '../services/revoke-admin-mcp-access'
import { noAutofillInputClassName, noAutofillInputProps } from '../utils/no-autofill-input'
import { shortUserId } from '../utils/short-user-id'
import { ClientTypePill, UserIcon } from './client-type-pill'

// An account found through an email search. The access list only holds user IDs,
// so accounts looked up this session are remembered to show who an ID belongs to.
export type KnownUser = AdminUser & { email: string }

type McpAccessPanelProps = {
    mcp: AdminMcp
    knownUsers: Record<string, KnownUser>
    onUsersFound: (users: KnownUser[]) => void
}

const inputClassName = 'w-full rounded-lg border border-ui-700 bg-ui-800 px-3 py-1.5 text-sm text-ui-100 placeholder-ui-500 outline-none transition focus:border-ui-600 focus:ring-1 focus:ring-ui-600'

const smallButtonClassName = 'shrink-0 cursor-pointer rounded-md border border-ui-700 px-2.5 py-1 text-xs font-medium text-ui-200 transition hover:border-ui-600 hover:bg-ui-800 hover:text-ui-50 disabled:cursor-not-allowed disabled:opacity-40'

function compareUsers(a: AdminUser, b: AdminUser): number {
    return a.client_name.localeCompare(b.client_name, undefined, { numeric: true, sensitivity: 'base' })
}

// Lists the users that may use an MCP server, and grants or revokes access by email
export function McpAccessPanel({ mcp, knownUsers, onUsersFound }: McpAccessPanelProps) {
    // Null while loading
    const [userIds, setUserIds] = useState<string[] | null>(null)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [reloadKey, setReloadKey] = useState(0)
    const [emailInput, setEmailInput] = useState('')
    const [searching, setSearching] = useState(false)
    const [searchError, setSearchError] = useState<string | null>(null)
    // The accounts registered with the last searched email
    const [results, setResults] = useState<{ email: string; users: AdminUser[] } | null>(null)
    const [busyUserIds, setBusyUserIds] = useState<Set<string>>(new Set())
    const [actionError, setActionError] = useState<string | null>(null)
    const [notice, setNotice] = useState<string | null>(null)

    useEffect(() => {
        let cancelled = false
        getAdminMcpAccessUsers(mcp.id)
            .then(res => {
                if (!cancelled) setUserIds(res.user_ids)
            })
            .catch(err => {
                if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Failed to load who has access')
            })
        return () => {
            cancelled = true
        }
    }, [mcp.id, reloadKey])

    function setBusy(userId: string, busy: boolean) {
        setBusyUserIds(prev => {
            const next = new Set(prev)
            if (busy) next.add(userId)
            else next.delete(userId)
            return next
        })
    }

    async function handleSearch() {
        const email = emailInput.trim()
        if (!email) return

        setSearching(true)
        setSearchError(null)
        setNotice(null)
        try {
            const res = await getAdminUsersByEmail(email)
            const users = [...res.users].sort(compareUsers)
            setResults({ email, users })
            onUsersFound(users.map(u => ({ ...u, email })))
        } catch (err) {
            setResults(null)
            setSearchError(err instanceof Error ? err.message : 'Lookup failed')
        } finally {
            setSearching(false)
        }
    }

    async function handleGrant(user: AdminUser) {
        setActionError(null)
        setNotice(null)
        setBusy(user.user_id, true)
        try {
            await grantAdminMcpAccess(user.user_id, mcp.id)
            // Reload rather than add the ID: the API accepts a grant for an admin without
            // storing it, so only the list tells whether the account was actually added
            const res = await getAdminMcpAccessUsers(mcp.id)
            setUserIds(res.user_ids)
            if (!res.user_ids.includes(user.user_id)) {
                setNotice(`The ${user.client_name} account is an admin account, and admins can use every MCP server already.`)
            }
        } catch (err) {
            setActionError(err instanceof Error ? err.message : 'Failed to grant access')
        } finally {
            setBusy(user.user_id, false)
        }
    }

    async function handleRevoke(userId: string) {
        setActionError(null)
        setNotice(null)
        setBusy(userId, true)
        try {
            await revokeAdminMcpAccess(userId, mcp.id)
            setUserIds(prev => prev?.filter(id => id !== userId) ?? prev)
        } catch (err) {
            setActionError(err instanceof Error ? err.message : 'Failed to revoke access')
        } finally {
            setBusy(userId, false)
        }
    }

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

    if (userIds === null) {
        return <p className="text-xs text-ui-500">Loading who has access…</p>
    }

    const accessIds = new Set(userIds)
    // Known accounts first, by email, then the rest by ID, so the order stays put between reloads
    const sortedIds = [...userIds].sort((a, b) => {
        const ua = knownUsers[a]
        const ub = knownUsers[b]
        if (ua && ub) return ua.email.localeCompare(ub.email) || compareUsers(ua, ub)
        if (ua || ub) return ua ? -1 : 1
        return a.localeCompare(b)
    })

    return (
        <div>
            <h3 className="text-sm font-medium text-ui-300">Access</h3>
            <p className="mt-1 text-xs text-ui-500">
                Users listed here can use {mcp.name}. Admins can use every MCP server and aren't listed. A user has a separate account for each client they sign in through; grant access to each account that needs it.
            </p>

            <div className="mt-3 space-y-1.5">
                {sortedIds.length === 0 ? (
                    <p className="text-xs text-ui-500">No users have access yet.</p>
                ) : (
                    sortedIds.map(userId => (
                        <AccessRow
                            key={userId}
                            userId={userId}
                            user={knownUsers[userId]}
                            busy={busyUserIds.has(userId)}
                            onRevoke={() => handleRevoke(userId)}
                        />
                    ))
                )}
            </div>

            <form
                onSubmit={e => {
                    e.preventDefault()
                    handleSearch()
                }}
                className="mt-4 flex gap-2"
            >
                <input
                    {...noAutofillInputProps}
                    inputMode="email"
                    value={emailInput}
                    onChange={e => setEmailInput(e.target.value)}
                    placeholder="user@example.com"
                    aria-label={`Email address of a user to grant access to ${mcp.name}`}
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

            {results && (
                <div className="mt-3 space-y-1.5">
                    <p className="text-xs text-ui-400">
                        Accounts for <span className="text-ui-200">{results.email}</span>
                    </p>
                    {results.users.length === 0 ? (
                        <p className="text-xs text-ui-500">No users are registered with this email address.</p>
                    ) : (
                        results.users.map(user => {
                            const hasAccess = accessIds.has(user.user_id)
                            const busy = busyUserIds.has(user.user_id)
                            return (
                                <div key={user.user_id} className="flex items-center gap-2.5 rounded-lg border border-ui-800 px-3 py-2">
                                    <UserIcon />
                                    <AccountLabel user={user} />
                                    <button
                                        type="button"
                                        onClick={() => handleGrant(user)}
                                        disabled={hasAccess || busy}
                                        aria-label={hasAccess ? `${user.client_name} account has access` : `Grant the ${user.client_name} account access to ${mcp.name}`}
                                        className={smallButtonClassName}
                                    >
                                        {hasAccess ? 'Has access' : busy ? 'Granting…' : 'Grant'}
                                    </button>
                                </div>
                            )
                        })
                    )}
                </div>
            )}

            {notice && <p className="mt-2 text-xs text-amber-400">{notice}</p>}
            {actionError && <p className="mt-2 text-xs text-red-400">{actionError}</p>}
        </div>
    )
}

function AccessRow({ userId, user, busy, onRevoke }: {
    userId: string
    // Undefined when the account hasn't been looked up this session
    user: KnownUser | undefined
    busy: boolean
    onRevoke: () => void
}) {
    return (
        <div className="flex items-center gap-2.5 rounded-lg border border-ui-800 px-3 py-2">
            <UserIcon />
            {user ? (
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-ui-50" title={user.email}>{user.email}</p>
                    <AccountLabel user={user} />
                </div>
            ) : (
                <code className="min-w-0 flex-1 truncate font-mono text-xs text-ui-400" title={userId}>
                    <span className="sm:hidden">{shortUserId(userId)}</span>
                    <span className="hidden sm:inline">{userId}</span>
                </code>
            )}
            <button
                type="button"
                onClick={onRevoke}
                disabled={busy}
                aria-label={`Revoke access for ${user ? `${user.email} (${user.client_name})` : userId}`}
                className={smallButtonClassName}
            >
                {busy ? 'Revoking…' : 'Revoke'}
            </button>
        </div>
    )
}

// The client name and type that tell one person's accounts apart
function AccountLabel({ user }: { user: AdminUser }) {
    return (
        <div className="flex min-w-0 flex-1 items-center gap-2">
            <p className="min-w-0 truncate text-xs text-ui-400" title={user.user_id}>
                <span className="text-ui-500">Client: </span>{user.client_name}
            </p>
            <ClientTypePill clientType={user.client_type} />
        </div>
    )
}
