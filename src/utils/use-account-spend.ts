import { useEffect, useState } from 'react'
import { getAdminUserSpendSummary, type AdminUserSpendSummary } from '../services/get-admin-user-spend-summary'
import type { SpendPeriod } from '../services/get-user-spend'

// The outcome of the last load, tagged with the period it belongs to so a
// response for a period the admin has since switched away from is never shown
type LoadResult =
    | { period: SpendPeriod; summary: AdminUserSpendSummary }
    | { period: SpendPeriod; error: string }

// One account's spend for a period, loaded when the calling panel mounts and again
// whenever the period changes. While another period loads, `summary` keeps the
// previous figures and `loading` is true, so the panel can dim them instead of jumping.
export function useAccountSpend(userId: string, period: SpendPeriod = 'current_month') {
    const [result, setResult] = useState<LoadResult | null>(null)
    const [reloadKey, setReloadKey] = useState(0)

    useEffect(() => {
        let cancelled = false
        getAdminUserSpendSummary(userId, period)
            .then(summary => {
                if (!cancelled) setResult({ period, summary })
            })
            .catch(err => {
                if (!cancelled) setResult({ period, error: err instanceof Error ? err.message : 'Failed to load spend' })
            })
        return () => {
            cancelled = true
        }
    }, [userId, period, reloadKey])

    const loading = result === null || result.period !== period
    const summary = result && 'summary' in result ? result.summary : null
    const error = !loading && result && 'error' in result ? result.error : null

    function retry() {
        setResult(null)
        setReloadKey(k => k + 1)
    }

    return { summary, loading, error, retry }
}
