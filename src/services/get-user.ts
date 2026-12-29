export type User = {
    user_id: string
    first_name: string
    last_name: string
    email: string
    is_admin: boolean
    is_super_admin: boolean
    // Whether the User may transcribe audio (e.g. voice input)
    has_transcription_access: boolean
}

export function isAdmin(user: User): boolean {
    return user.is_admin || user.is_super_admin
}


export async function getUser(): Promise<User> {
    console.log("Calling /api/v1/user/me")
    const applicationKey = import.meta.env.VITE_API_KEY
    const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/user/me`, {
            headers: {
                'X-API-Key': applicationKey
            },
            credentials: 'include'
        }
    )

    if (!response.ok) {
        throw new Error('Failed to fetch user')
    }

    return response.json()
}