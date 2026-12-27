import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { modelName, type ModelCapability, type ProvidersOffering } from "../services/get-models"

type ChatModelSelectorProps = {
    // Null while the list is loading; the menu says so, and the button shows selectedModelName
    offerings: ProvidersOffering | null
    selectedProvider: string
    selectedModel: string
    // Shown until the list confirms the name, e.g. the name remembered from the last visit
    selectedModelName?: string
    onSelect: (provider: string, model: string) => void
    // Which side of the button the menu opens on
    placement?: "up" | "down"
    // Which kind of models to offer
    capability?: ModelCapability
}

export function ChatModelSelector({
    offerings,
    selectedProvider,
    selectedModel,
    selectedModelName,
    onSelect,
    placement = "up",
    capability = "chat_completion",
}: ChatModelSelectorProps) {
    const [open, setOpen] = useState(false)
    const containerRef = useRef<HTMLDivElement>(null)
    const menuRef = useRef<HTMLDivElement>(null)
    const selectedRef = useRef<HTMLButtonElement>(null)

    // Opens the menu at the selected model, also when the list only loads after opening.
    // Unlike scrollIntoView, this never scrolls the page itself.
    useLayoutEffect(() => {
        const menu = menuRef.current
        const selected = selectedRef.current
        if (!open || !menu || !selected) return
        menu.scrollTop = selected.offsetTop - (menu.clientHeight - selected.offsetHeight) / 2
    }, [open, offerings])

    useEffect(() => {
        function handleClick(e: MouseEvent) {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setOpen(false)
            }
        }
        if (open) {
            document.addEventListener("mousedown", handleClick)
            return () => document.removeEventListener("mousedown", handleClick)
        }
    }, [open])

    // The models list only includes providers that are usable, i.e. have an API key if they need one
    const providerNames = Object.keys(offerings?.providers ?? {})
    const hasSelection = selectedProvider && selectedModel

    return (
        <div ref={containerRef} className="relative min-w-0">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                title={hasSelection ? `${selectedProvider} / ${selectedModel}` : undefined}
                className={`
                    flex max-w-44 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition sm:max-w-64
                    ${hasSelection
                        ? "bg-brand-500/10 text-brand-300 hover:bg-brand-500/15"
                        : "text-ui-300 hover:bg-ui-700 hover:text-ui-100"
                    }
                `}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-brand-500">
                    <path d="M12 2a4 4 0 0 0-4 4v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2h-2V6a4 4 0 0 0-4-4Z" />
                </svg>
                {hasSelection ? (
                    <span className="min-w-0 truncate">{modelName(offerings, selectedProvider, selectedModel, selectedModelName)}</span>
                ) : (
                    <span className="min-w-0 truncate">Pick model</span>
                )}
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="ml-0.5 shrink-0 opacity-40">
                    <path d="M6 9l6 6 6-6" />
                </svg>
            </button>

            {open && (
                <div ref={menuRef} className={`absolute left-0 z-50 ${placement === "up" ? "bottom-full mb-1.5" : "top-full mt-1.5"} max-h-72 min-w-56 overflow-y-auto rounded-xl border border-ui-700/50 bg-ui-900 py-1.5 shadow-xl shadow-black/10 dark:shadow-black/50`}>
                    {offerings === null && (
                        <div className="px-3 py-1.5 pl-8 text-xs text-ui-600 italic">Loading models...</div>
                    )}
                    {offerings !== null && providerNames.map((providerName) => {
                        const models = offerings.providers[providerName]?.[capability] ?? []

                        return (
                            <div key={providerName}>
                                <div className="px-3 pt-2 pb-1 text-[11px] font-medium tracking-wide text-ui-500 uppercase">
                                    {providerName}
                                </div>
                                {models.length === 0 ? (
                                    <div className="px-3 py-1.5 pl-8 text-xs text-ui-600 italic">
                                        No models available
                                    </div>
                                ) : (
                                    models.map((m) => {
                                        const selected = providerName === selectedProvider && m.model_id === selectedModel
                                        return (
                                            <button
                                                key={m.model_id}
                                                ref={selected ? selectedRef : undefined}
                                                type="button"
                                                title={m.model_id}
                                                onClick={() => {
                                                    onSelect(providerName, m.model_id)
                                                    setOpen(false)
                                                }}
                                                className={`
                                                    flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-xs transition
                                                    ${selected
                                                        ? "bg-brand-500/10 font-medium text-brand-200"
                                                        : "text-ui-400 hover:bg-ui-800 hover:text-ui-200"
                                                    }
                                                `}
                                            >
                                                {selected && (
                                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-brand-400">
                                                        <path d="M20 6L9 17l-5-5" />
                                                    </svg>
                                                )}
                                                <span className={selected ? "" : "pl-5"}>{m.name}</span>
                                            </button>
                                        )
                                    })
                                )}
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
