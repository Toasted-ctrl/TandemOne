// On mobile the full ID crowds a row; the first two blocks are enough to tell users apart
export function shortUserId(id: string): string {
    return id.length > 13 ? `${id.slice(0, 13)}...` : id
}
