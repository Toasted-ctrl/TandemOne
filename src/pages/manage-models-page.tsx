import { useEffect, useId, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AppHeader } from '../components/app-header'
import { addAdminModel } from '../services/add-admin-model'
import { deleteAdminModel } from '../services/delete-admin-model'
import { getAdminModels, type AdminModel, type ManagedExpertise } from '../services/get-admin-models'
import { getAdminProviders, type AdminProvider } from '../services/get-admin-providers'
import { getUser, isAdmin } from '../services/get-user'
import { updateAdminModel } from '../services/update-admin-model'

// Matches the API's max length for a model id and name
const MODEL_FIELD_MAX_LENGTH = 255

const EXPERTISES: { value: ManagedExpertise; label: string; description: string }[] = [
    { value: 'chat_completion', label: 'Chat completion', description: 'Models available for chat and chat agents.' },
    { value: 'system_one', label: 'System One', description: 'Models available for decision agents.' },
]

// Matches Tailwind's `sm` breakpoint; the add panel starts expanded on wider screens only
const WIDE_SCREEN_QUERY = '(min-width: 640px)'

const compareOptions = { numeric: true, sensitivity: 'base' } as const

// By the name shown in the list. Numeric so "GLM 5.10" comes after "GLM 5.3".
function compareModels(a: AdminModel, b: AdminModel): number {
    return a.name.localeCompare(b.name, undefined, compareOptions)
        || a.model_id.localeCompare(b.model_id, undefined, compareOptions)
}

const inputClassName = 'mt-1.5 w-full rounded-lg border border-ui-700 bg-ui-800 px-3 py-2 text-sm text-ui-50 placeholder-ui-500 outline-none focus:border-ui-500 focus:ring-1 focus:ring-ui-500'

function ModelIcon() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-ui-500">
            <rect x="4" y="4" width="16" height="16" rx="2" />
            <rect x="9" y="9" width="6" height="6" />
            <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" />
        </svg>
    )
}

function ActiveSwitch({ checked, disabled, label, onChange }: {
    checked: boolean
    disabled: boolean
    label: string
    onChange: (checked: boolean) => void
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            title={checked ? 'Enabled' : 'Disabled'}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={`relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition disabled:pointer-events-none disabled:opacity-50 ${
                checked ? 'bg-brand-500' : 'bg-ui-700'
            }`}
        >
            <span
                className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    checked ? 'translate-x-4' : ''
                }`}
            />
        </button>
    )
}

export function ManageModelsPage() {
    const navigate = useNavigate()
    const idPrefix = useId()
    const [authorized, setAuthorized] = useState(false)
    // The provider and expertise live in the URL (?provider=<id>&tab=system_one) so they survive a refresh
    const [searchParams, setSearchParams] = useSearchParams()
    const tabParam = searchParams.get('tab')
    const expertise: ManagedExpertise = EXPERTISES.find(x => x.value === tabParam)?.value ?? 'chat_completion'
    const providerParam = searchParams.get('provider')
    // Null until loaded
    const [models, setModels] = useState<AdminModel[] | null>(null)
    const [loadError, setLoadError] = useState(false)
    const [providers, setProviders] = useState<AdminProvider[] | null>(null)
    const [addPanelOpen, setAddPanelOpen] = useState(() => window.matchMedia(WIDE_SCREEN_QUERY).matches)
    const [newModelId, setNewModelId] = useState('')
    const [newName, setNewName] = useState('')
    const [saving, setSaving] = useState(false)
    const [saveError, setSaveError] = useState<string | null>(null)
    const [busyIds, setBusyIds] = useState<Set<string>>(new Set())
    const [rowError, setRowError] = useState<string | null>(null)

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
        getAdminModels()
            .then(res => setModels(res.models))
            .catch(() => {
                setModels([])
                setLoadError(true)
            })
        getAdminProviders()
            .then(res => setProviders([...res.providers].sort((a, b) => a.name.localeCompare(b.name, undefined, compareOptions))))
            .catch(() => setProviders([]))
    }, [authorized])

    // Falls back to the first provider when none (or an unknown one) is in the URL
    const provider = providers?.find(p => p.id === providerParam) ?? providers?.[0] ?? null

    function updateFilters(next: { provider?: string; tab?: ManagedExpertise }) {
        setSearchParams({
            ...(provider ? { provider: provider.id } : {}),
            tab: expertise,
            ...next,
        }, { replace: true })
        setSaveError(null)
        setRowError(null)
    }

    const selectedProviderId = provider?.id ?? ''
    const trimmedModelId = newModelId.trim()
    const trimmedName = newName.trim()
    const canSave = !!selectedProviderId && trimmedModelId.length > 0 && trimmedName.length > 0 && !saving

    function setBusy(id: string, busy: boolean) {
        setBusyIds(prev => {
            const next = new Set(prev)
            if (busy) next.add(id)
            else next.delete(id)
            return next
        })
    }

    async function handleAdd(e: React.FormEvent) {
        e.preventDefault()
        if (!canSave) return

        setSaving(true)
        setSaveError(null)
        try {
            const created = await addAdminModel({
                provider_id: selectedProviderId,
                expertise,
                model_id: trimmedModelId,
                name: trimmedName,
            })
            setModels(prev => [...(prev ?? []), created])
            setNewModelId('')
            setNewName('')
        } catch (err) {
            setSaveError(err instanceof Error ? err.message : 'Save failed')
        } finally {
            setSaving(false)
        }
    }

    async function handleToggleActive(model: AdminModel, isActive: boolean) {
        setRowError(null)
        setBusy(model.id, true)
        try {
            const updated = await updateAdminModel(model.id, { is_active: isActive })
            setModels(prev => (prev ?? []).map(m => m.id === updated.id ? updated : m))
        } catch (err) {
            setRowError(err instanceof Error ? err.message : 'Update failed')
        } finally {
            setBusy(model.id, false)
        }
    }

    async function handleDelete(model: AdminModel) {
        if (!window.confirm(`Delete "${model.name}" from ${model.provider_name}? It will no longer be available to users or agents. To keep it but block its use, disable it instead. This can't be undone.`)) return
        setRowError(null)
        setBusy(model.id, true)
        try {
            await deleteAdminModel(model.id)
            setModels(prev => (prev ?? []).filter(m => m.id !== model.id))
        } catch (err) {
            // Leave the item in place so the user can retry
            setRowError(err instanceof Error ? err.message : 'Delete failed')
        } finally {
            setBusy(model.id, false)
        }
    }

    if (!authorized) return null

    const current = EXPERTISES.find(x => x.value === expertise)!
    const currentModels = models && provider
        ? models.filter(m => m.provider_id === provider.id && m.expertise === expertise).sort(compareModels)
        : null

    return (
        <div className="flex min-h-svh flex-col bg-ui-950 bg-grid">
            <AppHeader />
            <div className="flex-1 px-4 py-10">
                <div className="mx-auto max-w-xl">
                    <h1 className="text-2xl font-bold tracking-tight text-ui-50">Models</h1>
                    <p className="mt-2 text-sm text-ui-400">
                        Manage which models each provider offers, per expertise.
                    </p>

                    <div className="mt-8">
                        <label htmlFor={`${idPrefix}-provider`} className="block text-sm font-medium text-ui-300">
                            Provider
                        </label>
                        <select
                            id={`${idPrefix}-provider`}
                            value={selectedProviderId}
                            onChange={e => updateFilters({ provider: e.target.value })}
                            disabled={!providers?.length}
                            className={`${inputClassName} cursor-pointer disabled:cursor-default`}
                        >
                            {providers === null && <option value="">Loading…</option>}
                            {providers?.length === 0 && <option value="">No providers</option>}
                            {providers?.map(p => (
                                <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="mt-4 flex gap-1 rounded-lg bg-ui-900 p-1 border border-ui-800">
                        {EXPERTISES.map(x => (
                            <button
                                key={x.value}
                                onClick={() => updateFilters({ tab: x.value })}
                                className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition ${
                                    expertise === x.value
                                        ? 'bg-ui-800 text-ui-50'
                                        : 'text-ui-400 hover:text-ui-200'
                                }`}
                            >
                                {x.label}
                            </button>
                        ))}
                    </div>
                    <p className="mt-2 text-xs text-ui-500">{current.description}</p>

                    {providers?.length === 0 ? (
                        <p className="mt-4 rounded-xl border border-ui-800 bg-ui-900 px-6 py-4 text-sm text-ui-500">
                            Add a provider first.
                        </p>
                    ) : (
                        <div className="mt-4 rounded-xl border border-ui-800 bg-ui-900">
                            <button
                                onClick={() => setAddPanelOpen(open => !open)}
                                aria-expanded={addPanelOpen}
                                aria-controls="add-model-panel"
                                className="flex w-full cursor-pointer items-center justify-between gap-3 px-6 py-4 text-sm font-medium text-ui-300 transition hover:text-ui-50"
                            >
                                <span className="flex items-center gap-2">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-ui-500">
                                        <path d="M12 5v14M5 12h14" />
                                    </svg>
                                    Add a {current.label.toLowerCase()} model
                                </span>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 text-ui-500 transition-transform duration-200 ${addPanelOpen ? 'rotate-180' : ''}`}>
                                    <polyline points="6 9 12 15 18 9" />
                                </svg>
                            </button>
                            {/* Hidden rather than unmounted so in-progress input survives collapsing */}
                            <form
                                id="add-model-panel"
                                onSubmit={handleAdd}
                                className={`space-y-4 border-t border-ui-800/60 px-6 pb-6 pt-4 ${addPanelOpen ? '' : 'hidden'}`}
                            >
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <label htmlFor={`${idPrefix}-model-id`} className="block text-sm font-medium text-ui-300">
                                            Model ID
                                        </label>
                                        <input
                                            id={`${idPrefix}-model-id`}
                                            type="text"
                                            value={newModelId}
                                            onChange={e => setNewModelId(e.target.value)}
                                            maxLength={MODEL_FIELD_MAX_LENGTH}
                                            placeholder="e.g. claude-opus-5-5"
                                            autoComplete="off"
                                            spellCheck={false}
                                            className={`${inputClassName} font-mono`}
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor={`${idPrefix}-name`} className="block text-sm font-medium text-ui-300">
                                            Name
                                        </label>
                                        <input
                                            id={`${idPrefix}-name`}
                                            type="text"
                                            value={newName}
                                            onChange={e => setNewName(e.target.value)}
                                            maxLength={MODEL_FIELD_MAX_LENGTH}
                                            placeholder="e.g. Claude Opus 5.5"
                                            autoComplete="off"
                                            className={inputClassName}
                                        />
                                    </div>
                                </div>
                                <p className="text-xs text-ui-500">
                                    Added to {provider?.name ?? 'the selected provider'}. Use the model ID exactly as the provider expects it; users only see the name.
                                </p>
                                <div className="flex justify-end">
                                    <button
                                        type="submit"
                                        disabled={!canSave}
                                        className="flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-ui-700 bg-ui-800 px-4 py-2 text-sm font-medium text-ui-300 transition hover:border-ui-600 hover:text-ui-50 disabled:pointer-events-none disabled:opacity-50"
                                    >
                                        {saving ? 'Adding…' : 'Add'}
                                    </button>
                                </div>
                                {saveError && <p className="text-xs text-red-400">{saveError}</p>}
                            </form>
                        </div>
                    )}

                    <div className="mt-6 space-y-2">
                        <h2 className="text-sm font-medium text-ui-400">
                            {current.label} models{provider ? ` on ${provider.name}` : ''}
                        </h2>
                        {rowError && <p className="text-xs text-red-400">{rowError}</p>}
                        {providers?.length === 0 ? null : currentModels === null ? (
                            <p className="text-xs text-ui-500">Loading…</p>
                        ) : loadError ? (
                            <p className="text-xs text-red-400">Failed to load models.</p>
                        ) : currentModels.length === 0 ? (
                            <p className="text-xs text-ui-500">No models have been added to this provider yet.</p>
                        ) : (
                            currentModels.map(model => (
                                <div key={model.id} className="flex items-center gap-3 rounded-lg border border-ui-800 bg-ui-900 px-4 py-3">
                                    <ModelIcon />
                                    <div className={`min-w-0 flex-1 ${model.is_active ? '' : 'opacity-50'}`}>
                                        <p className="truncate text-sm text-ui-50">{model.name}</p>
                                        <p className="truncate font-mono text-xs text-ui-600" title={model.model_id}>{model.model_id}</p>
                                    </div>
                                    <ActiveSwitch
                                        checked={model.is_active}
                                        disabled={busyIds.has(model.id)}
                                        label={`Enable ${model.name} on ${model.provider_name}`}
                                        onChange={checked => handleToggleActive(model, checked)}
                                    />
                                    <button
                                        onClick={() => handleDelete(model)}
                                        disabled={busyIds.has(model.id)}
                                        aria-label={`Delete ${model.name} from ${model.provider_name}`}
                                        className="shrink-0 cursor-pointer rounded-md p-1.5 text-ui-500 transition hover:bg-ui-800 hover:text-red-400 disabled:pointer-events-none disabled:opacity-50"
                                    >
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <polyline points="3 6 5 6 21 6" />
                                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                            <path d="M10 11v6" />
                                            <path d="M14 11v6" />
                                            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                                        </svg>
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
