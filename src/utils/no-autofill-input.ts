// For inputs that look up someone else (a user ID or email), never the user's own login.
//
// Browsers ignore autocomplete="off" when they think a field is a login field: iOS Safari then
// offers saved passwords and its key icon above the keyboard. Safari doesn't offer AutoFill on
// search fields, so these use type="search" (pair with inputMode="email" for an email keyboard).
// The data attributes keep the common password manager extensions away too (1Password, LastPass,
// Bitwarden, Dashlane). Also avoid "user", "login" or "email" in the field's id or name, which
// browsers read as login hints.
export const noAutofillInputProps = {
    type: 'search',
    autoComplete: 'off',
    autoCorrect: 'off',
    autoCapitalize: 'none',
    spellCheck: false,
    'data-1p-ignore': '',
    'data-lpignore': 'true',
    'data-bwignore': '',
    'data-form-type': 'other',
} as const

// Drops the search field's native look and clear button, so it looks like the other inputs
export const noAutofillInputClassName = 'appearance-none [&::-webkit-search-cancel-button]:appearance-none'
