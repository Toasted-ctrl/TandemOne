import { useEffect, useRef, useState, type ReactNode } from 'react'
import { getAdminUsersByEmail, type AdminUser } from '../services/get-admin-users-by-email'
import { noAutofillInputClassName, noAutofillInputProps } from '../utils/no-autofill-input'
import { shortUserId } from '../utils/short-user-id'
import { ClientTypePill, UserIcon } from './client-type-pill'

export const adminInputClassName = 'w-full rounded-lg border border-ui-700 bg-ui-800 px-3 py-1.5 text-sm text-ui-100 placeholder-ui-500 outline-none transition focus:border-ui-600 focus:ring-1 focus:ring-ui-600'

function compareUsers(a: AdminUser, b: AdminUser): number {
    return a.client_name.localeCompare(b.client_name, undefined, { numeric: true, sensitivity: 'base' })
}

type UserSearchProps = {
    // Searched for straight away, e.g. when another admin page links here
    initialEmail?: string
    // Shown below the accounts, explaining what opening one does
    hint: string
    // The panel of an opened account. It mounts on opening, so it loads fresh data each time.
    renderAccount: (user: AdminUser, email: string) => ReactNode
}

// Looks a person up by email and lists their accounts, one per client they sign in
// through. One account is open at a time.
export function UserSearch({ initialEmail, hint, renderAccount }: UserSearchProps) {
    const [emailInput, setEmailInput] = useState(initialEmail ?? '')
    // The email the shown results belong to
    const [searchedEmail, setSearchedEmail] = useState<string | null>(null)
    const [users, setUsers] = useState<AdminUser[]>([])
    const [searching, setSearching] = useState(false)
    const [searchError, setSearchError] = useState<string | null>(null)
    const [selectedUserId, setSelectedUserId] = useState<string | null>(null)

    async function search(input: string) {
        const email = input.trim()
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

    // Only the first mount searches, so typing a new email doesn't trigger a lookup
    const searchedInitial = useRef(false)
    useEffect(() => {
        if (searchedInitial.current || !initialEmail) return
        searchedInitial.current = true
        search(initialEmail)
    }, [initialEmail])

    return (
        <>
            <form
                onSubmit={e => {
                    e.preventDefault()
                    search(emailInput)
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
                    className={`${adminInputClassName} ${noAutofillInputClassName} min-w-0 flex-1`}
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
                                <AccountRow
                                    key={user.user_id}
                                    user={user}
                                    selected={selectedUserId === user.user_id}
                                    onToggle={() => setSelectedUserId(id => (id === user.user_id ? null : user.user_id))}
                                >
                                    {renderAccount(user, searchedEmail)}
                                </AccountRow>
                            ))}
                            <p className="pt-1 text-xs text-ui-500">{hint}</p>
                        </>
                    )}
                </div>
            )}
        </>
    )
}

type AccountRowProps = {
    user: AdminUser
    selected: boolean
    onToggle: () => void
    children: ReactNode
}

function AccountRow({ user, selected, onToggle, children }: AccountRowProps) {
    const panelId = `account-panel-${user.user_id}`

    return (
        <div className={`rounded-lg border bg-ui-900 transition ${selected ? 'border-ui-600' : 'border-ui-800 hover:border-ui-700'}`}>
            <button
                type="button"
                onClick={onToggle}
                aria-expanded={selected}
                aria-controls={panelId}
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

            {selected && (
                <div id={panelId} className="border-t border-ui-800 px-3 pt-2 pb-2.5">
                    {children}
                </div>
            )}
        </div>
    )
}

function ChevronIcon({ open }: { open: boolean }) {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 text-ui-500 transition-transform ${open ? 'rotate-180' : ''}`}>
            <path d="m6 9 6 6 6-6" />
        </svg>
    )
}
