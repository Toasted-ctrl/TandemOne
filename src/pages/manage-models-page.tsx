import { useEffect, useId, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ActiveSwitch } from '../components/active-switch'
import { AppHeader } from '../components/app-header'
import { DeleteButton } from '../components/delete-button'
import { EditToggleButton } from '../components/edit-toggle-button'
import { addAdminModel } from '../services/add-admin-model'
import { deleteAdminModel } from '../services/delete-admin-model'
import { getAdminModels, type AdminModel, type ManagedExpertise, type ModelPricing, type PricingCurrency } from '../services/get-admin-models'
import { getAdminProviders, type AdminProvider } from '../services/get-admin-providers'
import { getUser, isAdmin } from '../services/get-user'
import { updateAdminModel, type AdminModelUpdate } from '../services/update-admin-model'
import { normalizeDecimalInput } from '../utils/decimal-input'
import { useBrowserBooleanPreference } from '../utils/use-browser-preference'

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

const CURRENCIES: PricingCurrency[] = ['USD', 'EUR']

// Ollama models aren't priced. The API still requires pricing on
// create, and recording usage fails for a model without any, so these get an explicit zero price.
const FREE_PRICING: ModelPricing = {
    currency_code: 'USD',
    ppm_input_tokens: '0',
    ppm_cache_read_tokens: '0',
    ppm_output_token: '0',
}

function isPriced(provider: AdminProvider | null | undefined): boolean {
    return provider?.langchain_con !== 'ChatOllama'
}

// The pricing inputs as typed; prices are per million tokens
type PricingDraft = {
    currency: PricingCurrency
    input: string
    cacheRead: string
    output: string
}

const EMPTY_PRICING_DRAFT: PricingDraft = { currency: 'USD', input: '', cacheRead: '', output: '' }

function pricingToDraft(pricing: ModelPricing | null): PricingDraft {
    if (!pricing) return EMPTY_PRICING_DRAFT
    return {
        currency: pricing.currency_code,
        input: pricing.ppm_input_tokens,
        cacheRead: pricing.ppm_cache_read_tokens,
        output: pricing.ppm_output_token,
    }
}

// A non-negative decimal such as "3", "0.30" or ".5", returned with a period as the API
// expects; null when empty or invalid. A decimal comma ("0,30") is accepted too, as phones
// in many locales only offer a comma on the decimal keypad.
function parsePrice(value: string): string | null {
    const normalized = normalizeDecimalInput(value)
    return /^(\d+\.?\d*|\.\d+)$/.test(normalized) ? normalized : null
}

function isPricingDraftEmpty(draft: PricingDraft): boolean {
    return !draft.input.trim() && !draft.cacheRead.trim() && !draft.output.trim()
}

// Null unless every price is filled in and valid
function draftToPricing(draft: PricingDraft): ModelPricing | null {
    const input = parsePrice(draft.input)
    const cacheRead = parsePrice(draft.cacheRead)
    const output = parsePrice(draft.output)
    if (input === null || cacheRead === null || output === null) return null
    return {
        currency_code: draft.currency,
        ppm_input_tokens: input,
        ppm_cache_read_tokens: cacheRead,
        ppm_output_token: output,
    }
}

// Compares by value, so "3" equals "3.00"
function samePricing(a: ModelPricing | null, b: ModelPricing | null): boolean {
    if (!a || !b) return a === b
    return a.currency_code === b.currency_code
        && Number(a.ppm_input_tokens) === Number(b.ppm_input_tokens)
        && Number(a.ppm_cache_read_tokens) === Number(b.ppm_cache_read_tokens)
        && Number(a.ppm_output_token) === Number(b.ppm_output_token)
}

const priceFormatters = new Map<PricingCurrency, Intl.NumberFormat>()

// Up to 6 decimals, as per-million prices like 0.075 are common
function formatPrice(value: string, currency: PricingCurrency): string {
    let formatter = priceFormatters.get(currency)
    if (!formatter) {
        formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 6 })
        priceFormatters.set(currency, formatter)
    }
    return formatter.format(Number(value))
}

function PricingSummary({ model, priced }: { model: AdminModel; priced: boolean }) {
    if (!priced) return null
    const { pricing } = model
    if (!pricing) {
        return <p className="text-xs text-amber-400">No pricing set</p>
    }
    const c = pricing.currency_code
    const prices = [
        { label: 'in', value: pricing.ppm_input_tokens },
        { label: 'cache', value: pricing.ppm_cache_read_tokens },
        { label: 'out', value: pricing.ppm_output_token },
    ]
    // Wraps between prices rather than truncating, so narrow screens still show all three.
    // "Per million tokens" is noted once above the list.
    return (
        <p className="flex flex-wrap gap-x-2 text-xs text-ui-500">
            {prices.map(({ label, value }) => (
                <span key={label} className="whitespace-nowrap">
                    {formatPrice(value, c)} <span className="text-ui-600">{label}</span>
                </span>
            ))}
        </p>
    )
}

function PricingFields({ draft, onChange }: {
    draft: PricingDraft
    onChange: (draft: PricingDraft) => void
}) {
    const idPrefix = useId()
    const prices: { key: 'input' | 'cacheRead' | 'output'; label: string }[] = [
        { key: 'input', label: 'Input' },
        { key: 'cacheRead', label: 'Cache read' },
        { key: 'output', label: 'Output' },
    ]

    return (
        <fieldset>
            <legend className="text-sm font-medium text-ui-300">Pricing</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                <div>
                    <label htmlFor={`${idPrefix}-currency`} className="block text-xs text-ui-500">
                        Currency
                    </label>
                    <select
                        id={`${idPrefix}-currency`}
                        value={draft.currency}
                        onChange={e => onChange({ ...draft, currency: e.target.value as PricingCurrency })}
                        className={`${inputClassName} cursor-pointer`}
                    >
                        {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                </div>
                {prices.map(({ key, label }) => {
                    const value = draft[key]
                    const invalid = value.trim() !== '' && parsePrice(value) === null
                    return (
                        <div key={key}>
                            <label htmlFor={`${idPrefix}-${key}`} className="block text-xs text-ui-500">
                                {label}
                            </label>
                            <input
                                id={`${idPrefix}-${key}`}
                                type="text"
                                inputMode="decimal"
                                value={value}
                                onChange={e => onChange({ ...draft, [key]: e.target.value })}
                                placeholder="0.00"
                                autoComplete="off"
                                aria-invalid={invalid}
                                className={`${inputClassName} font-mono ${invalid ? 'border-red-500/70 focus:border-red-500 focus:ring-red-500' : ''}`}
                            />
                        </div>
                    )
                })}
            </div>
            <p className="mt-2 text-xs text-ui-500">
                Prices per million tokens, used to calculate spend. Use 0 for a token type the model doesn't charge for.
            </p>
        </fieldset>
    )
}

function ModelIcon() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-ui-500">
            <rect x="4" y="4" width="16" height="16" rx="2" />
            <rect x="9" y="9" width="6" height="6" />
            <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" />
        </svg>
    )
}

function ModelEditForm({ model, priced, deleting, onSave, onCancel, onDelete }: {
    model: AdminModel
    // False for providers whose models aren't priced (Ollama); hides the pricing fields
    priced: boolean
    deleting: boolean
    onSave: (update: AdminModelUpdate) => Promise<void>
    onCancel: () => void
    onDelete: () => void
}) {
    const idPrefix = useId()
    const [name, setName] = useState(model.name)
    const [expertise, setExpertise] = useState(model.expertise)
    const [pricingDraft, setPricingDraft] = useState(() => pricingToDraft(model.pricing))
    const [saving, setSaving] = useState(false)

    const trimmedName = name.trim()
    const pricing = priced ? draftToPricing(pricingDraft) : null
    // A model without pricing may be saved with the fields left empty; otherwise all prices are needed
    const pricingValid = !priced || pricing !== null || (!model.pricing && isPricingDraftEmpty(pricingDraft))
    const pricingChanged = pricing !== null && !samePricing(model.pricing, pricing)
    const unchanged = trimmedName === model.name && expertise === model.expertise && !pricingChanged
    const canSave = trimmedName.length > 0 && pricingValid && !unchanged && !saving && !deleting

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        if (!canSave) return
        setSaving(true)
        await onSave({
            name: trimmedName,
            expertise: expertise as ManagedExpertise,
            ...(pricingChanged && pricing ? { pricing } : {}),
        })
        setSaving(false)
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
                <div>
                    <label htmlFor={`${idPrefix}-name`} className="block text-sm font-medium text-ui-300">
                        Name
                    </label>
                    <input
                        id={`${idPrefix}-name`}
                        type="text"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        maxLength={MODEL_FIELD_MAX_LENGTH}
                        autoComplete="off"
                        className={inputClassName}
                    />
                </div>
                <div>
                    <label htmlFor={`${idPrefix}-expertise`} className="block text-sm font-medium text-ui-300">
                        Expertise
                    </label>
                    <select
                        id={`${idPrefix}-expertise`}
                        value={expertise}
                        onChange={e => setExpertise(e.target.value)}
                        className={`${inputClassName} cursor-pointer`}
                    >
                        {EXPERTISES.map(x => (
                            <option key={x.value} value={x.value}>{x.label}</option>
                        ))}
                    </select>
                </div>
            </div>
            {expertise !== model.expertise && (
                <p className="text-xs text-ui-500">
                    The model will move to the {EXPERTISES.find(x => x.value === expertise)?.label} tab.
                </p>
            )}
            {priced && <PricingFields draft={pricingDraft} onChange={setPricingDraft} />}
            <div className="flex items-center gap-2">
                <button
                    type="submit"
                    disabled={!canSave}
                    className="flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-ui-700 bg-ui-800 px-4 py-2 text-sm font-medium text-ui-300 transition hover:border-ui-600 hover:text-ui-50 disabled:pointer-events-none disabled:opacity-50"
                >
                    {saving ? 'Saving…' : 'Save changes'}
                </button>
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={saving}
                    className="cursor-pointer rounded-lg px-3 py-2 text-sm font-medium text-ui-400 transition hover:text-ui-50 disabled:pointer-events-none disabled:opacity-50"
                >
                    Cancel
                </button>
                <DeleteButton onClick={onDelete} disabled={saving || deleting} className="ml-auto">
                    {deleting ? 'Deleting…' : 'Delete'}
                </DeleteButton>
            </div>
        </form>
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
    // Migrate the original URL preference before returning to clean, shareable provider/tab URLs.
    const urlEnabledFirst = searchParams.get('sort') === 'enabled' || searchParams.get('enabled') === 'true'
    const [enabledFirst, setEnabledFirst] = useBrowserBooleanPreference('admin-models-enabled-first', urlEnabledFirst)
    // Null until loaded
    const [models, setModels] = useState<AdminModel[] | null>(null)
    const [loadError, setLoadError] = useState(false)
    const [providers, setProviders] = useState<AdminProvider[] | null>(null)
    const [addPanelOpen, setAddPanelOpen] = useState(() => window.matchMedia(WIDE_SCREEN_QUERY).matches)
    const [newModelId, setNewModelId] = useState('')
    const [newName, setNewName] = useState('')
    const [newPricing, setNewPricing] = useState<PricingDraft>(EMPTY_PRICING_DRAFT)
    const [saving, setSaving] = useState(false)
    const [saveError, setSaveError] = useState<string | null>(null)
    const [busyIds, setBusyIds] = useState<Set<string>>(new Set())
    const [rowError, setRowError] = useState<string | null>(null)
    // The model whose edit panel is open; one at a time
    const [editingId, setEditingId] = useState<string | null>(null)
    const [deletingId, setDeletingId] = useState<string | null>(null)
    // Errors from saving or deleting in the open edit panel, shown inside it
    const [editError, setEditError] = useState<string | null>(null)

    useEffect(() => {
        if (!searchParams.has('sort') && !searchParams.has('enabled')) return
        const next = new URLSearchParams(searchParams)
        next.delete('sort')
        next.delete('enabled')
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
        const params = new URLSearchParams(searchParams)
        if (next.provider ?? provider?.id) params.set('provider', next.provider ?? provider!.id)
        else params.delete('provider')
        params.set('tab', next.tab ?? expertise)
        setSearchParams(params, { replace: true })
        setSaveError(null)
        setRowError(null)
        setEditingId(null)
    }

    function toggleEnabledFirst(enabled: boolean) {
        setEnabledFirst(enabled)
        setRowError(null)
    }

    const selectedProviderId = provider?.id ?? ''
    const providerPriced = isPriced(provider)
    const trimmedModelId = newModelId.trim()
    const trimmedName = newName.trim()
    const pricing = providerPriced ? draftToPricing(newPricing) : FREE_PRICING
    const canSave = !!selectedProviderId && trimmedModelId.length > 0 && trimmedName.length > 0 && pricing !== null && !saving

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
        if (!canSave || !pricing) return

        setSaving(true)
        setSaveError(null)
        try {
            const created = await addAdminModel({
                provider_id: selectedProviderId,
                expertise,
                model_id: trimmedModelId,
                name: trimmedName,
                pricing,
            })
            setModels(prev => [...(prev ?? []), created])
            setNewModelId('')
            setNewName('')
            // Keeps the currency, as the next model is likely priced in the same one
            setNewPricing(prev => ({ ...EMPTY_PRICING_DRAFT, currency: prev.currency }))
        } catch (err) {
            setSaveError(err instanceof Error ? err.message : 'Save failed')
        } finally {
            setSaving(false)
        }
    }

    async function handleToggleActive(model: AdminModel, isActive: boolean) {
        // The switch is easy to hit by accident and takes effect for everyone at once
        const message = isActive
            ? `Enable "${model.name}" on ${model.provider_name}? Users and agents will be able to use it again.`
            : `Disable "${model.name}" on ${model.provider_name}? It will no longer be available to users or agents until it's enabled again.`
        if (!window.confirm(message)) return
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

    function toggleEditing(id: string) {
        setEditError(null)
        setEditingId(prev => prev === id ? null : id)
    }

    async function handleEdit(model: AdminModel, update: AdminModelUpdate) {
        setEditError(null)
        setBusy(model.id, true)
        try {
            const updated = await updateAdminModel(model.id, update)
            setModels(prev => (prev ?? []).map(m => m.id === updated.id ? updated : m))
            setEditingId(null)
        } catch (err) {
            setEditError(err instanceof Error ? err.message : 'Update failed')
        } finally {
            setBusy(model.id, false)
        }
    }

    async function handleDelete(model: AdminModel) {
        if (!window.confirm(`Delete "${model.name}" from ${model.provider_name}? It will no longer be available to users or agents. To keep it but block its use, disable it instead. This can't be undone.`)) return
        setEditError(null)
        setBusy(model.id, true)
        setDeletingId(model.id)
        try {
            await deleteAdminModel(model.id)
            setModels(prev => (prev ?? []).filter(m => m.id !== model.id))
            setEditingId(null)
        } catch (err) {
            // Leave the item in place so the user can retry
            setEditError(err instanceof Error ? err.message : 'Delete failed')
        } finally {
            setBusy(model.id, false)
            setDeletingId(null)
        }
    }

    if (!authorized) return null

    const current = EXPERTISES.find(x => x.value === expertise)!
    const currentModels = models && provider
        ? models
            .filter(m => m.provider_id === provider.id && m.expertise === expertise)
            .sort((a, b) => enabledFirst ? Number(b.is_active) - Number(a.is_active) || compareModels(a, b) : compareModels(a, b))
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
                                <option key={p.id} value={p.id}>{p.name}{p.is_active ? '' : ' (disabled)'}</option>
                            ))}
                        </select>
                        {provider && !provider.is_active && (
                            <p className="mt-1.5 text-xs text-amber-400">
                                This provider is disabled, so none of its models are available until it's enabled again on the Providers page.
                            </p>
                        )}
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
                                {providerPriced ? (
                                    <PricingFields draft={newPricing} onChange={setNewPricing} />
                                ) : (
                                    <p className="text-xs text-ui-500">
                                        Ollama models aren't priced; their usage is recorded at no cost.
                                    </p>
                                )}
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
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                            <h2 className="text-sm font-medium text-ui-400">
                                {current.label} models{provider ? ` on ${provider.name}` : ''}
                            </h2>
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
                        {providerPriced && currentModels?.length ? (
                            <p className="text-xs text-ui-500">Prices are per million tokens.</p>
                        ) : null}
                        {rowError && <p className="text-xs text-red-400">{rowError}</p>}
                        {providers?.length === 0 ? null : currentModels === null ? (
                            <p className="text-xs text-ui-500">Loading…</p>
                        ) : loadError ? (
                            <p className="text-xs text-red-400">Failed to load models.</p>
                        ) : currentModels.length === 0 ? (
                            <p className="text-xs text-ui-500">No models have been added to this provider yet.</p>
                        ) : (
                            currentModels.map(model => {
                                const busy = busyIds.has(model.id)
                                const editing = editingId === model.id
                                return (
                                    <div key={model.id} className="rounded-lg border border-ui-800 bg-ui-900">
                                        <div className="flex items-center gap-3 px-4 py-3">
                                            <ModelIcon />
                                            <div className={`min-w-0 flex-1 ${model.is_active ? '' : 'opacity-50'}`}>
                                                <p className="truncate text-sm text-ui-50">{model.name}</p>
                                                <p className="truncate font-mono text-xs text-ui-600" title={model.model_id}>{model.model_id}</p>
                                                <PricingSummary model={model} priced={providerPriced} />
                                            </div>
                                            <ActiveSwitch
                                                checked={model.is_active}
                                                disabled={busy}
                                                label={`Enable ${model.name} on ${model.provider_name}`}
                                                onChange={checked => handleToggleActive(model, checked)}
                                            />
                                            <EditToggleButton
                                                expanded={editing}
                                                disabled={busy}
                                                label={`Edit ${model.name} on ${model.provider_name}`}
                                                onClick={() => toggleEditing(model.id)}
                                            />
                                        </div>
                                        {editing && (
                                            <div className="border-t border-ui-800/60 px-4 pb-4 pt-3">
                                                <ModelEditForm
                                                    model={model}
                                                    priced={providerPriced}
                                                    deleting={deletingId === model.id}
                                                    onSave={update => handleEdit(model, update)}
                                                    onCancel={() => setEditingId(null)}
                                                    onDelete={() => handleDelete(model)}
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
