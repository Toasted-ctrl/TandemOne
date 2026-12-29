// Shared formatting for spend and token usage, as shown to users and admins

import type { UserSpendLimit } from '../services/get-user-spend'

export const usdFormatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
})

export const tokenFormatter = new Intl.NumberFormat('en-US')

const dateFormatter = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
})

export function formatPeriod(fromDate: string, toDate: string): string {
    // to_date is exclusive (00:00 on the 1st of the next month), so step back to the last day
    const lastDay = new Date(new Date(toDate).getTime() - 1)
    return `${dateFormatter.format(new Date(fromDate))} – ${dateFormatter.format(lastDay)} (UTC)`
}

// Audio length, e.g. "42s", "12m 5s" or "3h 12m". Takes the API's decimal string of seconds.
export function formatDuration(seconds: string | number): string {
    const total = Math.round(Number(seconds))
    if (!Number.isFinite(total) || total <= 0) return '0s'
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor((total % 3600) / 60)
    const secs = total % 60
    if (hours > 0) return `${tokenFormatter.format(hours)}h ${minutes}m`
    if (minutes > 0) return `${minutes}m ${secs}s`
    return `${secs}s`
}

// A spend limit in words, e.g. "limited to $25.00 per month"
export function describeSpendLimit(limit: UserSpendLimit): string {
    const amount = Number(limit.spend_limit_usd)
    return !limit.has_limit
        ? 'no spend limit'
        : amount <= 0
            ? 'spending disabled ($0 limit)'
            : `limited to ${usdFormatter.format(amount)} per month`
}
