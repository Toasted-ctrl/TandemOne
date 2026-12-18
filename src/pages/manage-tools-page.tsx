import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ActiveSwitch } from '../components/active-switch'
import { AppHeader } from '../components/app-header'
import { EditToggleButton } from '../components/edit-toggle-button'
import { McpAccessPanel, type KnownUser } from '../components/mcp-access-panel'
import { McpForm } from '../components/mcp-form'
import { createAdminMcp, type McpPayload } from '../services/create-admin-mcp'
import { deleteAdminMcp } from '../services/delete-admin-mcp'
import { getAdminMcps, type AdminMcp } from '../services/get-admin-mcps'
import { getUser, isAdmin } from '../services/get-user'
import { updateAdminMcp } from '../services/update-admin-mcp'

// Matches Tailwind's `sm` breakpoint; the add panel starts expanded on wider screens only
const WIDE_SCREEN_QUERY = '(min-width: 640px)'

function sortByName(mcps: AdminMcp[]): AdminMcp[] {
    return [...mcps].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
}

type OpenPanel = { id: string; kind: 'edit' | 'access' }

function AccessToggleButton({ expanded, disabled, label, onClick }: {
    expanded: boolean
    disabled?: boolean
    label: string
    onClick: () => void
}) {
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
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
        </button>
    )
}

function McpIcon() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-ui-500">
            <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
    )
}

export function ManageToolsPage() {
    const navigate = useNavigate()
    const [authorized, setAuthorized] = useState(false)
    const [addPanelOpen, setAddPanelOpen] = useState(() => window.matchMedia(WIDE_SCREEN_QUERY).matches)
    const [mcps, setMcps] = useState<AdminMcp[]>([])
    const [mcpsLoading, setMcpsLoading] = useState(true)
    const [loadError, setLoadError] = useState(false)
    const [saveError, setSaveError] = useState<string | null>(null)
    const [busyIds, setBusyIds] = useState<Set<string>>(new Set())
    const [rowError, setRowError] = useState<string | null>(null)
    // The MCP whose edit form or access panel is open; one at a time
    const [openPanel, setOpenPanel] = useState<OpenPanel | null>(null)
    // Accounts looked up by email in any access panel, to show who an access entry belongs to
    const [knownUsers, setKnownUsers] = useState<Record<string, KnownUser>>({})
    const [deletingId, setDeletingId] = useState<string | null>(null)
    // Errors from saving or deleting in the open edit panel, shown inside it
    const [editError, setEditError] = useState<string | null>(null)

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
        getAdminMcps()
            .then(res => setMcps(sortByName(res.mcps)))
            .catch(() => setLoadError(true))
            .finally(() => setMcpsLoading(false))
    }, [authorized])

    function setBusy(id: string, busy: boolean) {
        setBusyIds(prev => {
            const next = new Set(prev)
            if (busy) next.add(id)
            else next.delete(id)
            return next
        })
    }

    function togglePanel(id: string, kind: OpenPanel['kind']) {
        setEditError(null)
        setOpenPanel(prev => prev?.id === id && prev.kind === kind ? null : { id, kind })
    }

    function rememberUsers(users: KnownUser[]) {
        setKnownUsers(prev => {
            const next = { ...prev }
            for (const user of users) next[user.user_id] = user
            return next
        })
    }

    function replaceMcp(updated: AdminMcp) {
        setMcps(prev => sortByName(prev.map(m => m.id === updated.id ? updated : m)))
    }

    async function handleSave(payload: McpPayload): Promise<boolean> {
        setSaveError(null)
        try {
            const created = await createAdminMcp(payload)
            setMcps(prev => sortByName([...prev, created]))
        } catch (err) {
            setSaveError(err instanceof Error ? err.message : 'Save failed')
            return false
        }
        setAddPanelOpen(false)
        return true
    }

    async function handleEdit(mcp: AdminMcp, payload: McpPayload): Promise<boolean> {
        setEditError(null)
        setBusy(mcp.id, true)
        try {
            replaceMcp(await updateAdminMcp(mcp.id, payload))
            setOpenPanel(null)
            return true
        } catch (err) {
            setEditError(err instanceof Error ? err.message : 'Update failed')
            return false
        } finally {
            setBusy(mcp.id, false)
        }
    }

    async function handleToggleActive(mcp: AdminMcp, isActive: boolean) {
        // The switch is easy to hit by accident and takes effect for everyone at once
        const message = isActive
            ? `Enable the MCP server "${mcp.name}"? Users with access will see it again, and agents that use it will get its tools back.`
            : `Disable the MCP server "${mcp.name}"? It will be hidden from users, and agents that use it will run without its tools until it's enabled again.`
        if (!window.confirm(message)) return
        setRowError(null)
        setBusy(mcp.id, true)
        try {
            replaceMcp(await updateAdminMcp(mcp.id, { is_active: isActive }))
        } catch (err) {
            setRowError(err instanceof Error ? err.message : 'Update failed')
        } finally {
            setBusy(mcp.id, false)
        }
    }

    async function handleDelete(mcp: AdminMcp) {
        if (!window.confirm(`Delete the MCP server "${mcp.name}"? Agents using it will lose access to its tools. To keep it but block its use, disable it instead. This can't be undone.`)) return
        setEditError(null)
        setBusy(mcp.id, true)
        setDeletingId(mcp.id)
        try {
            await deleteAdminMcp(mcp.id)
            setMcps(prev => prev.filter(m => m.id !== mcp.id))
            setOpenPanel(null)
        } catch (err) {
            // Leave the item in place so the user can retry
            setEditError(err instanceof Error ? err.message : 'Delete failed')
        } finally {
            setBusy(mcp.id, false)
            setDeletingId(null)
        }
    }

    if (!authorized) return null

    return (
        <div className="flex min-h-svh flex-col bg-ui-950 bg-grid">
            <AppHeader />
            <div className="flex-1 px-4 py-10">
                <div className="mx-auto max-w-xl">
                    <h1 className="text-2xl font-bold tracking-tight text-ui-50">Tools</h1>
                    <p className="mt-2 text-sm text-ui-400">
                        Manage the MCP servers that agents can use as tools, and which users may use each one. Disabled servers are hidden from users and skipped by agents that use them.
                    </p>

                    <div className="mt-8 rounded-xl border border-ui-800 bg-ui-900">
                        <button
                            onClick={() => setAddPanelOpen(open => !open)}
                            aria-expanded={addPanelOpen}
                            aria-controls="add-mcp-panel"
                            className="flex w-full cursor-pointer items-center justify-between gap-3 px-6 py-4 text-sm font-medium text-ui-300 transition hover:text-ui-50"
                        >
                            <span className="flex items-center gap-2">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-ui-500">
                                    <path d="M12 5v14M5 12h14" />
                                </svg>
                                Add an MCP server
                            </span>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 text-ui-500 transition-transform duration-200 ${addPanelOpen ? 'rotate-180' : ''}`}>
                                <polyline points="6 9 12 15 18 9" />
                            </svg>
                        </button>
                        {/* Hidden rather than unmounted so in-progress input survives collapsing */}
                        <div id="add-mcp-panel" className={`border-t border-ui-800/60 px-6 pb-6 pt-4 ${addPanelOpen ? '' : 'hidden'}`}>
                            <McpForm onSave={handleSave} />
                            {saveError && <p className="mt-3 text-xs text-red-400">{saveError}</p>}
                        </div>
                    </div>

                    <div className="mt-6 space-y-2">
                        <h2 className="text-sm font-medium text-ui-400">MCP servers</h2>
                        {rowError && <p className="text-xs text-red-400">{rowError}</p>}
                        {mcpsLoading ? (
                            <p className="text-xs text-ui-500">Loading…</p>
                        ) : loadError ? (
                            <p className="text-xs text-red-400">Failed to load MCP servers.</p>
                        ) : mcps.length === 0 ? (
                            <p className="text-xs text-ui-500">No MCP servers have been added yet.</p>
                        ) : (
                            mcps.map(mcp => {
                                const busy = busyIds.has(mcp.id)
                                const editing = openPanel?.id === mcp.id && openPanel.kind === 'edit'
                                const managingAccess = openPanel?.id === mcp.id && openPanel.kind === 'access'
                                return (
                                    <div key={mcp.id} className="rounded-lg border border-ui-800 bg-ui-900">
                                        <div className="flex items-center gap-3 px-4 py-3">
                                            <McpIcon />
                                            <div className={`min-w-0 flex-1 ${mcp.is_active ? '' : 'opacity-50'}`}>
                                                <p className="truncate text-sm text-ui-50">{mcp.name}</p>
                                                <p className="truncate font-mono text-xs text-ui-600" title={mcp.url}>{mcp.url}</p>
                                            </div>
                                            <ActiveSwitch
                                                checked={mcp.is_active}
                                                disabled={busy}
                                                label={`Enable ${mcp.name}`}
                                                onChange={checked => handleToggleActive(mcp, checked)}
                                            />
                                            <AccessToggleButton
                                                expanded={managingAccess}
                                                label={`Manage who can use ${mcp.name}`}
                                                onClick={() => togglePanel(mcp.id, 'access')}
                                            />
                                            <EditToggleButton
                                                expanded={editing}
                                                disabled={busy}
                                                label={`Edit ${mcp.name}`}
                                                onClick={() => togglePanel(mcp.id, 'edit')}
                                            />
                                        </div>
                                        {editing && (
                                            <div className="border-t border-ui-800/60 px-4 pb-4 pt-3">
                                                <McpForm
                                                    initial={{ name: mcp.name, transport: mcp.transport, url: mcp.url }}
                                                    submitLabel="Save changes"
                                                    onSave={payload => handleEdit(mcp, payload)}
                                                    onCancel={() => setOpenPanel(null)}
                                                    onDelete={() => handleDelete(mcp)}
                                                    deleting={deletingId === mcp.id}
                                                />
                                                {editError && <p className="mt-3 text-xs text-red-400">{editError}</p>}
                                            </div>
                                        )}
                                        {managingAccess && (
                                            <div className="border-t border-ui-800/60 px-4 pb-4 pt-3">
                                                <McpAccessPanel mcp={mcp} knownUsers={knownUsers} onUsersFound={rememberUsers} />
                                            </div>
                                        )}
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
