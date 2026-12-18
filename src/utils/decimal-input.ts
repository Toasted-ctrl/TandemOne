// Phones set to a locale that writes decimals with a comma often only offer a comma
// on the decimal keypad, while the API expects a period. Takes either: the first
// comma becomes a period, so "0,30" reads as "0.30". Anything with more than one
// separator ("1.000,50", "1,2,3") still fails the caller's validation.
export function normalizeDecimalInput(value: string): string {
    return value.trim().replace(',', '.')
}
