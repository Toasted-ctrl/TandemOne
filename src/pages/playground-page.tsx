import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AgentDetailsDialog } from '../components/agent-details-dialog'
import { AgentEditPanel, DecisionAgentEditPanel } from '../components/agent-edit-panel'
import { AgentForm } from '../components/agent-form'
import { AppHeader } from '../components/app-header'
import { DecisionAgentDetailsDialog } from '../components/decision-agent-details-dialog'
import { DecisionAgentForm } from '../components/decision-agent-form'
import { EditToggleButton } from '../components/edit-toggle-button'
import { ShareAgentDialog } from '../components/share-agent-dialog'
import { ShareIcon } from '../components/share-icon'
import { createDecisionAgent } from '../services/create-decision-agent'
import { createPlaygroundAgent } from '../services/create-playground-agent'
import { getAgents, type AgentSummary } from '../services/get-agents'
import type { DecisionAgentPayload } from '../services/get-decision-agent'
import { getMcps, type Mcp } from '../services/get-mcps'
import { getProviderModels, type ProvidersOffering } from '../services/get-models'
import type { AgentPayload } from '../services/get-playground-agent'
import { getUser } from '../services/get-user'

type Tab = 'agents' | 'decision'

const TABS: Record<Tab, { label: string; addLabel: string; listLabel: string; emptyLabel: string }> = {
    agents: {
        label: 'Chat agents',
        addLabel: 'Create a chat agent',
        listLabel: 'Your chat agents',
        emptyLabel: "You haven't created any chat agents yet.",
    },
    decision: {
        label: 'Decision agents',
        addLabel: 'Create a decision agent',
        listLabel: 'Your decision agents',
        emptyLabel: "You haven't created any decision agents yet.",
    },
}

// Matches Tailwind's `sm` breakpoint; the add panel starts expanded on wider screens only
const WIDE_SCREEN_QUERY = '(min-width: 640px)'

function AgentIcon() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-ui-500">
            <rect x="3" y="8" width="18" height="12" rx="2" />
            <path d="M12 8V4" />
            <circle cx="12" cy="3" r="1" />
            <path d="M9 13v2M15 13v2" />
        </svg>
    )
}

type AgentListProps = {
    heading: string
    emptyLabel: string
    agents: AgentSummary[]
    loading: boolean
    editingId: string | null
    onPreview: (agentId: string) => void
    onShare: (agent: AgentSummary) => void
    onToggleEditing: (agentId: string) => void
    renderEditPanel: (agentId: string) => ReactNode
}

function AgentList({ heading, emptyLabel, agents, loading, editingId, onPreview, onShare, onToggleEditing, renderEditPanel }: AgentListProps) {
    return (
        <div className="mt-6 space-y-2">
            <h2 className="text-sm font-medium text-ui-400">{heading}</h2>
            {loading ? (
                <p className="text-xs text-ui-500">Loading…</p>
            ) : agents.length === 0 ? (
                <p className="text-xs text-ui-500">{emptyLabel}</p>
            ) : (
                agents.map(agent => {
                    const editing = editingId === agent.id
                    return (
                        <div key={agent.id} className="rounded-lg border border-ui-800 bg-ui-900">
                            <div className="flex items-center gap-3 px-4 py-3">
                                <button
                                    onClick={() => onPreview(agent.id)}
                                    className="group flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                                >
                                    <AgentIcon />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm text-ui-50 group-hover:text-brand-300">{agent.name}</p>
                                        <p className="truncate text-xs text-ui-600" title={agent.id}>{agent.id.length > 18 ? `${agent.id.slice(0, 18)}...` : agent.id}</p>
                                    </div>
                                </button>
                                <button
                                    onClick={() => onShare(agent)}
                                    aria-label={`Share ${agent.name}`}
                                    className="shrink-0 cursor-pointer rounded-md p-1.5 text-ui-500 transition hover:bg-ui-800 hover:text-brand-300"
                                >
                                    <ShareIcon />
                                </button>
                                <EditToggleButton
                                    expanded={editing}
                                    label={`Edit ${agent.name}`}
                                    onClick={() => onToggleEditing(agent.id)}
                                />
                            </div>
                            {editing && (
                                <div className="border-t border-ui-800/60 px-4 pb-4 pt-3">
                                    {renderEditPanel(agent.id)}
                                </div>
                            )}
                        </div>
                    )
                })
            )}
        </div>
    )
}

export function PlaygroundPage() {
    const navigate = useNavigate()
    // The active tab lives in the URL (?tab=decision) so it survives a refresh
    const [searchParams, setSearchParams] = useSearchParams()
    const tabParam = searchParams.get('tab')
    const tab: Tab = tabParam !== null && Object.hasOwn(TABS, tabParam) ? tabParam as Tab : 'agents'

    const [addPanelOpen, setAddPanelOpen] = useState(() => window.matchMedia(WIDE_SCREEN_QUERY).matches)

    const [offerings, setOfferings] = useState<ProvidersOffering | null>(null)
    const [mcps, setMcps] = useState<Mcp[]>([])

    const [agents, setAgents] = useState<AgentSummary[]>([])
    const [agentsLoading, setAgentsLoading] = useState(true)
    const [saveError, setSaveError] = useState<string | null>(null)
    const [previewAgentId, setPreviewAgentId] = useState<string | null>(null)
    const closeAgentPreview = useCallback(() => setPreviewAgentId(null), [])

    // The agent whose edit panel is open, in either tab; one at a time
    const [editingId, setEditingId] = useState<string | null>(null)
    const [editDirty, setEditDirty] = useState(false)

    const [sharingAgent, setSharingAgent] = useState<AgentSummary | null>(null)
    const closeShareDialog = useCallback(() => setSharingAgent(null), [])

    const [decisionAgents, setDecisionAgents] = useState<AgentSummary[]>([])
    const [decisionAgentsLoading, setDecisionAgentsLoading] = useState(true)
    const [decisionSaveError, setDecisionSaveError] = useState<string | null>(null)
    const [previewDecisionAgentId, setPreviewDecisionAgentId] = useState<string | null>(null)
    const closeDecisionAgentPreview = useCallback(() => setPreviewDecisionAgentId(null), [])

    // Closes the open edit panel, if any; false when the user keeps their unsaved changes
    function closeEditing(): boolean {
        if (editDirty && !window.confirm('Discard your unsaved changes to this agent?')) return false
        setEditingId(null)
        setEditDirty(false)
        return true
    }

    function setTab(next: Tab) {
        if (next === tab) return
        // The lists are swapped out, so an open edit panel would lose its changes
        if (!closeEditing()) return
        setSearchParams({ tab: next }, { replace: true })
    }

    function toggleEditing(agentId: string) {
        const wasOpen = editingId === agentId
        if (!closeEditing()) return
        if (!wasOpen) setEditingId(agentId)
    }

    // From the preview's Edit button
    function openEditing(agentId: string) {
        setPreviewAgentId(null)
        setPreviewDecisionAgentId(null)
        if (editingId !== agentId) toggleEditing(agentId)
    }

    function handleAgentSaved(updated: { id: string; name: string }) {
        const rename = (prev: AgentSummary[]) => prev.map(a => (a.id === updated.id ? { ...a, name: updated.name } : a))
        setAgents(rename)
        setDecisionAgents(rename)
        setEditingId(null)
        setEditDirty(false)
    }

    function handleAgentDeleted(agentId: string) {
        const remove = (prev: AgentSummary[]) => prev.filter(a => a.id !== agentId)
        setAgents(remove)
        setDecisionAgents(remove)
        setEditingId(null)
        setEditDirty(false)
    }

    useEffect(() => {
        getUser().catch(() => navigate('/login', { replace: true }))
    }, [navigate])

    useEffect(() => {
        getProviderModels().then(setOfferings).catch(console.error)
        getMcps().then(res => setMcps(res.mcps)).catch(console.error)
        // The playground only manages agents the user owns
        getAgents('User Owned', 'Conversational')
            .then(res => setAgents(res.agents))
            .catch(() => setAgents([]))
            .finally(() => setAgentsLoading(false))
        getAgents('User Owned', 'Decision')
            .then(res => setDecisionAgents(res.agents))
            .catch(() => setDecisionAgents([]))
            .finally(() => setDecisionAgentsLoading(false))
    }, [])

    async function handleSave(payload: AgentPayload): Promise<boolean> {
        setSaveError(null)
        try {
            const agent = await createPlaygroundAgent(payload)
            setAgents(prev => [...prev, { id: agent.id, name: agent.name }])
            setAddPanelOpen(false)
            return true
        } catch (err) {
            setSaveError(err instanceof Error ? err.message : 'Save failed')
            return false
        }
    }

    async function handleDecisionSave(payload: DecisionAgentPayload): Promise<boolean> {
        setDecisionSaveError(null)
        try {
            const agent = await createDecisionAgent(payload)
            setDecisionAgents(prev => [...prev, { id: agent.id, name: agent.name }])
            setAddPanelOpen(false)
            return true
        } catch (err) {
            setDecisionSaveError(err instanceof Error ? err.message : 'Save failed')
            return false
        }
    }

    return (
        <div className="flex min-h-svh flex-col bg-ui-950 bg-grid">
            <AppHeader />
            <div className="flex-1 px-4 py-10">
                <div className="mx-auto max-w-xl">
                    <h1 className="text-2xl font-bold tracking-tight text-ui-50">Playground</h1>
                    <p className="mt-2 text-sm text-ui-400">
                        Create and manage your own agents, each with its own model, tools and instructions.
                    </p>

                    <div className="mt-8 flex gap-1 rounded-lg bg-ui-900 p-1 border border-ui-800">
                        {(Object.keys(TABS) as Tab[]).map(key => (
                            <button
                                key={key}
                                onClick={() => setTab(key)}
                                className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition ${
                                    tab === key
                                        ? 'bg-ui-800 text-ui-50'
                                        : 'text-ui-400 hover:text-ui-200'
                                }`}
                            >
                                {TABS[key].label}
                            </button>
                        ))}
                    </div>

                    <div className="mt-4 rounded-xl border border-ui-800 bg-ui-900">
                        <button
                            onClick={() => setAddPanelOpen(open => !open)}
                            aria-expanded={addPanelOpen}
                            aria-controls="add-panel"
                            className="flex w-full cursor-pointer items-center justify-between gap-3 px-6 py-4 text-sm font-medium text-ui-300 transition hover:text-ui-50"
                        >
                            <span className="flex items-center gap-2">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-ui-500">
                                    <path d="M12 5v14M5 12h14" />
                                </svg>
                                {TABS[tab].addLabel}
                            </span>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 text-ui-500 transition-transform duration-200 ${addPanelOpen ? 'rotate-180' : ''}`}>
                                <polyline points="6 9 12 15 18 9" />
                            </svg>
                        </button>
                        {/* Hidden rather than unmounted so in-progress input survives collapsing */}
                        <div id="add-panel" className={`border-t border-ui-800/60 px-6 pb-6 pt-4 ${addPanelOpen ? '' : 'hidden'}`}>
                            {/* Both forms stay mounted so switching tabs keeps in-progress input */}
                            <div className={tab === 'agents' ? '' : 'hidden'}>
                                <AgentForm
                                    offerings={offerings}
                                    mcps={mcps}
                                    onSave={handleSave}
                                />
                                {saveError && <p className="mt-3 text-xs text-red-400">{saveError}</p>}
                            </div>
                            <div className={tab === 'decision' ? '' : 'hidden'}>
                                <DecisionAgentForm
                                    offerings={offerings}
                                    onSave={handleDecisionSave}
                                />
                                {decisionSaveError && <p className="mt-3 text-xs text-red-400">{decisionSaveError}</p>}
                            </div>
                        </div>
                    </div>

                    {tab === 'agents' ? (
                        <AgentList
                            heading={TABS.agents.listLabel}
                            emptyLabel={TABS.agents.emptyLabel}
                            agents={agents}
                            loading={agentsLoading}
                            editingId={editingId}
                            onPreview={setPreviewAgentId}
                            onShare={setSharingAgent}
                            onToggleEditing={toggleEditing}
                            renderEditPanel={agentId => (
                                <AgentEditPanel
                                    agentId={agentId}
                                    mcps={mcps}
                                    offerings={offerings}
                                    onSaved={handleAgentSaved}
                                    onCancel={closeEditing}
                                    onDeleted={handleAgentDeleted}
                                    onDirtyChange={setEditDirty}
                                />
                            )}
                        />
                    ) : (
                        <AgentList
                            heading={TABS.decision.listLabel}
                            emptyLabel={TABS.decision.emptyLabel}
                            agents={decisionAgents}
                            loading={decisionAgentsLoading}
                            editingId={editingId}
                            onPreview={setPreviewDecisionAgentId}
                            onShare={setSharingAgent}
                            onToggleEditing={toggleEditing}
                            renderEditPanel={agentId => (
                                <DecisionAgentEditPanel
                                    agentId={agentId}
                                    offerings={offerings}
                                    onSaved={handleAgentSaved}
                                    onCancel={closeEditing}
                                    onDeleted={handleAgentDeleted}
                                    onDirtyChange={setEditDirty}
                                />
                            )}
                        />
                    )}
                </div>
            </div>

            {previewAgentId && (
                <AgentDetailsDialog
                    key={previewAgentId}
                    agentId={previewAgentId}
                    mcps={mcps}
                    offerings={offerings}
                    onClose={closeAgentPreview}
                    onEdit={() => openEditing(previewAgentId)}
                />
            )}

            {previewDecisionAgentId && (
                <DecisionAgentDetailsDialog
                    key={previewDecisionAgentId}
                    agentId={previewDecisionAgentId}
                    offerings={offerings}
                    onClose={closeDecisionAgentPreview}
                    onEdit={() => openEditing(previewDecisionAgentId)}
                />
            )}

            {sharingAgent && (
                <ShareAgentDialog
                    key={sharingAgent.id}
                    agentId={sharingAgent.id}
                    agentName={sharingAgent.name}
                    onClose={closeShareDialog}
                />
            )}
        </div>
    )
}
