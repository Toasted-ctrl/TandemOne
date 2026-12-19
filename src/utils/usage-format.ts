// Shared formatting for spend and token usage, as shown to users and admins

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
