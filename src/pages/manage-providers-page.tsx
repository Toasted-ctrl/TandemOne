import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ActiveSwitch } from '../components/active-switch'
import { AppHeader } from '../components/app-header'
import { EditToggleButton } from '../components/edit-toggle-button'
import { ProviderEditForm, ProviderForm } from '../components/provider-form'
import { addAdminProvider, type AdminProviderPayload } from '../services/add-admin-provider'
import { deleteAdminProvider } from '../services/delete-admin-provider'
import { getAdminProviders, type AdminProvider } from '../services/get-admin-providers'
import { getUser, isAdmin } from '../services/get-user'
import { updateAdminProvider, type AdminProviderUpdate } from '../services/update-admin-provider'
import { useBrowserBooleanPreference } from '../utils/use-browser-preference'

// Matches Tailwind's `sm` breakpoint; the add panel starts expanded on wider screens only
const WIDE_SCREEN_QUERY = '(min-width: 640px)'

function compareProviders(a: AdminProvider, b: AdminProvider): number {
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
        || a.base_url.localeCompare(b.base_url)
}

function compareProvidersByStatus(a: AdminProvider, b: AdminProvider): number {
    return Number(b.is_active) - Number(a.is_active) || compareProviders(a, b)
}

function ProviderIcon() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-ui-500">
            <rect x="2" y="3" width="20" height="8" rx="2" />
            <rect x="2" y="13" width="20" height="8" rx="2" />
            <line x1="6" y1="7" x2="6.01" y2="7" />
            <line x1="6" y1="17" x2="6.01" y2="17" />
        </svg>
    )
}

export function ManageProvidersPage() {
    const navigate = useNavigate()
    const [authorized, setAuthorized] = useState(false)
    const [searchParams, setSearchParams] = useSearchParams()
    // Migrate the original URL preference before returning to a clean providers URL.
    const [enabledFirst, setEnabledFirst] = useBrowserBooleanPreference('admin-providers-enabled-first', searchParams.get('sort') === 'enabled')
    const [addPanelOpen, setAddPanelOpen] = useState(() => window.matchMedia(WIDE_SCREEN_QUERY).matches)
    const [providers, setProviders] = useState<AdminProvider[]>([])
    const [providersLoading, setProvidersLoading] = useState(true)
    const [loadError, setLoadError] = useState(false)
    const [saveError, setSaveError] = useState<string | null>(null)
    const [busyIds, setBusyIds] = useState<Set<string>>(new Set())
    // Errors from the switches in the list, shown above it
    const [rowError, setRowError] = useState<string | null>(null)
    // The provider whose edit panel is open; one at a time
    const [editingId, setEditingId] = useState<string | null>(null)
    const [deletingId, setDeletingId] = useState<string | null>(null)
    // Errors from saving or deleting in the open edit panel, shown inside it
    const [editError, setEditError] = useState<string | null>(null)

    useEffect(() => {
        if (!searchParams.has('sort')) return
        const next = new URLSearchParams(searchParams)
        next.delete('sort')
        setSearchParams(next, { replace: true })
    }, [searchParams, setSearchParams])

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
        getAdminProviders()
            .then(res => setProviders([...res.providers].sort(compareProviders)))
            .catch(() => setLoadError(true))
            .finally(() => setProvidersLoading(false))
    }, [authorized])

    function toggleEnabledFirst(enabled: boolean) {
        setEnabledFirst(enabled)
        setRowError(null)
    }

    async function handleSave(payload: AdminProviderPayload): Promise<boolean> {
        setSaveError(null)
        try {
            const created = await addAdminProvider(payload)
            setProviders(prev => [...prev, created].sort(compareProviders))
        } catch (err) {
            setSaveError(err instanceof Error ? err.message : 'Save failed')
            return false
        }
        setAddPanelOpen(false)
        return true
    }

    function setBusy(id: string, busy: boolean) {
        setBusyIds(prev => {
            const next = new Set(prev)
            if (busy) next.add(id)
            else next.delete(id)
            return next
        })
    }

    function replaceProvider(updated: AdminProvider) {
        setProviders(prev => prev.map(p => p.id === updated.id ? updated : p).sort(compareProviders))
    }

    async function handleToggleActive(provider: AdminProvider, isActive: boolean) {
        // The switch is easy to hit by accident and takes effect for everyone at once
        const message = isActive
            ? `Enable the provider "${provider.name}"? Its enabled models will be available to users and agents again.`
            : `Disable the provider "${provider.name}"? None of its models will be available to users or agents until it's enabled again.`
        if (!window.confirm(message)) return
        setRowError(null)
        setBusy(provider.id, true)
        try {
            replaceProvider(await updateAdminProvider(provider.id, { is_active: isActive }))
        } catch (err) {
            setRowError(err instanceof Error ? err.message : 'Update failed')
        } finally {
            setBusy(provider.id, false)
        }
    }

    function toggleEditing(id: string) {
        setEditError(null)
        setEditingId(prev => prev === id ? null : id)
    }

    async function handleEdit(provider: AdminProvider, update: AdminProviderUpdate) {
        setEditError(null)
        setBusy(provider.id, true)
        try {
            replaceProvider(await updateAdminProvider(provider.id, update))
            setEditingId(null)
        } catch (err) {
            setEditError(err instanceof Error ? err.message : 'Update failed')
        } finally {
            setBusy(provider.id, false)
        }
    }

    async function handleDelete(provider: AdminProvider) {
        if (!window.confirm(`Delete the provider "${provider.name}"? Its models will no longer be reachable. To keep it but block its use, disable it instead. This can't be undone.`)) return
        setEditError(null)
        setBusy(provider.id, true)
        setDeletingId(provider.id)
        try {
            await deleteAdminProvider(provider.id)
            setProviders(prev => prev.filter(p => p.id !== provider.id))
            setEditingId(null)
        } catch (err) {
            // Leave the item in place so the user can retry
            setEditError(err instanceof Error ? err.message : 'Delete failed')
        } finally {
            setBusy(provider.id, false)
            setDeletingId(null)
        }
    }

    if (!authorized) return null

    const visibleProviders = [...providers].sort(enabledFirst ? compareProvidersByStatus : compareProviders)

    return (
        <div className="flex min-h-svh flex-col bg-ui-950 bg-grid">
            <AppHeader />
            <div className="flex-1 px-4 py-10">
                <div className="mx-auto max-w-xl">
                    <h1 className="text-2xl font-bold tracking-tight text-ui-50">Providers</h1>
                    <p className="mt-2 text-sm text-ui-400">
                        Manage the providers that serve models to users and agents.
                    </p>

                    <div className="mt-8 rounded-xl border border-ui-800 bg-ui-900">
                        <button
                            onClick={() => setAddPanelOpen(open => !open)}
                            aria-expanded={addPanelOpen}
                            aria-controls="add-provider-panel"
                            className="flex w-full cursor-pointer items-center justify-between gap-3 px-6 py-4 text-sm font-medium text-ui-300 transition hover:text-ui-50"
                        >
                            <span className="flex items-center gap-2">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-ui-500">
                                    <path d="M12 5v14M5 12h14" />
                                </svg>
                                Add a provider
                            </span>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 text-ui-500 transition-transform duration-200 ${addPanelOpen ? 'rotate-180' : ''}`}>
                                <polyline points="6 9 12 15 18 9" />
                            </svg>
                        </button>
                        {/* Hidden rather than unmounted so in-progress input survives collapsing */}
                        <div id="add-provider-panel" className={`border-t border-ui-800/60 px-6 pb-6 pt-4 ${addPanelOpen ? '' : 'hidden'}`}>
                            <ProviderForm onSave={handleSave} />
                            {saveError && <p className="mt-3 text-xs text-red-400">{saveError}</p>}
                        </div>
                    </div>

                    <div className="mt-6 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                            <h2 className="text-sm font-medium text-ui-400">Providers</h2>
                            <label className="flex cursor-pointer items-center gap-2 text-sm text-ui-400 transition hover:text-ui-200">
                                <input
                                    type="checkbox"
                                    checked={enabledFirst}
                                    onChange={event => toggleEnabledFirst(event.target.checked)}
                                    className="h-4 w-4 cursor-pointer accent-brand-500"
                                />
                                Enabled first
                            </label>
                        </div>
                        {rowError && <p className="text-xs text-red-400">{rowError}</p>}
                        {providersLoading ? (
                            <p className="text-xs text-ui-500">Loading…</p>
                        ) : loadError ? (
                            <p className="text-xs text-red-400">Failed to load providers.</p>
                        ) : providers.length === 0 ? (
                            <p className="text-xs text-ui-500">No providers have been added yet.</p>
                        ) : (
                            visibleProviders.map(provider => {
                                const busy = busyIds.has(provider.id)
                                const editing = editingId === provider.id
                                return (
                                    <div key={provider.id} className="rounded-lg border border-ui-800 bg-ui-900">
                                        <div className="flex items-center gap-3 px-4 py-3">
                                            <ProviderIcon />
                                            <div className={`min-w-0 flex-1 ${provider.is_active ? '' : 'opacity-50'}`}>
                                                <p className="truncate text-sm text-ui-50">{provider.name}</p>
                                                <p className="truncate font-mono text-xs text-ui-600" title={provider.base_url}>{provider.base_url}</p>
                                                <p className="mt-0.5 truncate text-xs text-ui-500">
                                                    {provider.internal ? 'Internal' : 'External'}
                                                    {provider.mac_address && <>{' · '}<span className="font-mono">{provider.mac_address}</span></>}
                                                </p>
                                            </div>
                                            <ActiveSwitch
                                                checked={provider.is_active}
                                                disabled={busy}
                                                label={`Enable ${provider.name}`}
                                                onChange={checked => handleToggleActive(provider, checked)}
                                            />
                                            <EditToggleButton
                                                expanded={editing}
                                                disabled={busy}
                                                label={`Edit ${provider.name}`}
                                                onClick={() => toggleEditing(provider.id)}
                                            />
                                        </div>
                                        {editing && (
                                            <div className="border-t border-ui-800/60 px-4 pb-4 pt-3">
                                                <ProviderEditForm
                                                    provider={provider}
                                                    deleting={deletingId === provider.id}
                                                    onSave={update => handleEdit(provider, update)}
                                                    onCancel={() => setEditingId(null)}
                                                    onDelete={() => handleDelete(provider)}
                                                />
                                                {editError && <p className="mt-3 text-xs text-red-400">{editError}</p>}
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
