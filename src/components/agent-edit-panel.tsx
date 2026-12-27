import { useEffect, useState } from 'react'
import { AgentForm } from './agent-form'
import { DecisionAgentForm } from './decision-agent-form'
import { deleteDecisionAgent } from '../services/delete-decision-agent'
import { deletePlaygroundAgent } from '../services/delete-playground-agent'
import { getDecisionAgent, type DecisionAgent, type DecisionAgentPayload } from '../services/get-decision-agent'
import type { Mcp } from '../services/get-mcps'
import type { ProvidersOffering } from '../services/get-models'
import { getPlaygroundAgent, type Agent, type AgentPayload } from '../services/get-playground-agent'
import { updateDecisionAgent } from '../services/update-decision-agent'
import { updatePlaygroundAgent } from '../services/update-playground-agent'

// Legacy agents were stored unencrypted; saving them again encrypts them
export function LegacyAgentNotice() {
    return (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-800 bg-amber-950 px-4 py-3 text-sm text-amber-300">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <path d="M12 9v4" />
                <path d="M12 17h.01" />
            </svg>
            <p>
                This agent was stored using a legacy format and isn't encrypted yet.
                Edit and save it again to encrypt it.
            </p>
        </div>
    )
}

// Loads an agent for an edit panel; the list only knows ids and names
function useLoadedAgent<T>(agentId: string, load: (agentId: string) => Promise<T>, fallbackError: string) {
    const [agent, setAgent] = useState<T | null>(null)
    const [loadError, setLoadError] = useState<string | null>(null)

    useEffect(() => {
        let cancelled = false
        load(agentId)
            .then(res => { if (!cancelled) setAgent(res) })
            .catch(err => { if (!cancelled) setLoadError(err instanceof Error ? err.message : fallbackError) })
        return () => { cancelled = true }
    }, [agentId, load, fallbackError])

    return { agent, loadError }
}

// Saves or deletes the agent, keeping the error from either to show under the form
function useAgentActions<P, T>({ agentId, agentName, label, update, remove, onSaved, onDeleted }: {
    agentId: string
    agentName: string | undefined
    label: string
    update: (agentId: string, payload: P) => Promise<T>
    remove: (agentId: string) => Promise<void>
    onSaved: (agent: T) => void
    onDeleted: (agentId: string) => void
}) {
    const [deleting, setDeleting] = useState(false)
    const [error, setError] = useState<string | null>(null)

    async function handleSave(payload: P): Promise<boolean> {
        setError(null)
        try {
            // The owner collapses the panel once saved
            onSaved(await update(agentId, payload))
            return true
        } catch (err) {
            setError(err instanceof Error ? err.message : `Failed to update ${label}`)
            return false
        }
    }

    async function handleDelete() {
        if (!window.confirm(`Delete the ${label} "${agentName ?? agentId}"? This can't be undone.`)) return
        setError(null)
        setDeleting(true)
        try {
            await remove(agentId)
            // The owner removes the row, and this panel with it
            onDeleted(agentId)
        } catch (err) {
            setError(err instanceof Error ? err.message : `Failed to delete ${label}`)
            setDeleting(false)
        }
    }

    return { deleting, error, handleSave, handleDelete }
}

type EditPanelProps<T> = {
    agentId: string
    offerings: ProvidersOffering | null
    onSaved: (agent: T) => void
    onCancel: () => void
    onDeleted: (agentId: string) => void
    onDirtyChange: (dirty: boolean) => void
}

function PanelStatus({ loadError }: { loadError: string | null }) {
    return loadError
        ? <p className="text-xs text-red-400">{loadError}</p>
        : <p className="text-xs text-ui-500">Loading agent…</p>
}

export function AgentEditPanel({ agentId, mcps, offerings, onSaved, onCancel, onDeleted, onDirtyChange }: EditPanelProps<Agent> & { mcps: Mcp[] }) {
    const { agent, loadError } = useLoadedAgent(agentId, getPlaygroundAgent, 'Failed to load agent')
    const { deleting, error, handleSave, handleDelete } = useAgentActions<AgentPayload, Agent>({
        agentId, agentName: agent?.name, label: 'agent',
        update: updatePlaygroundAgent, remove: deletePlaygroundAgent, onSaved, onDeleted,
    })

    if (!agent) return <PanelStatus loadError={loadError} />

    return (
        <div className="space-y-4">
            {!agent.is_encrypted && <LegacyAgentNotice />}
            <div>
                <AgentForm
                    offerings={offerings}
                    mcps={mcps}
                    initialAgent={agent}
                    onSave={handleSave}
                    onCancel={onCancel}
                    onDirtyChange={onDirtyChange}
                    allowUnchangedSave={!agent.is_encrypted}
                    onDelete={handleDelete}
                    deleting={deleting}
                />
                {error && <p className="mt-3 text-xs text-red-400">{error}</p>}
            </div>
        </div>
    )
}

export function DecisionAgentEditPanel({ agentId, offerings, onSaved, onCancel, onDeleted, onDirtyChange }: EditPanelProps<DecisionAgent>) {
    const { agent, loadError } = useLoadedAgent(agentId, getDecisionAgent, 'Failed to load decision agent')
    const { deleting, error, handleSave, handleDelete } = useAgentActions<DecisionAgentPayload, DecisionAgent>({
        agentId, agentName: agent?.name, label: 'decision agent',
        update: updateDecisionAgent, remove: deleteDecisionAgent, onSaved, onDeleted,
    })

    if (!agent) return <PanelStatus loadError={loadError} />

    return (
        <div>
            <DecisionAgentForm
                offerings={offerings}
                initialAgent={agent}
                onSave={handleSave}
                onCancel={onCancel}
                onDirtyChange={onDirtyChange}
                onDelete={handleDelete}
                deleting={deleting}
            />
            {error && <p className="mt-3 text-xs text-red-400">{error}</p>}
        </div>
    )
}
