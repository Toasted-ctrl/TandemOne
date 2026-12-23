// Optional details for the legal pages, read from <meta> tags in index.html. They live there rather than
// in the bundle because index.html is never cached, so a changed value shows up straight away.
function readMeta(name: string): string | null {
    const value = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content.trim()
    // Unset values leave Vite's %VITE_...% or the Docker image's __VITE_...__ placeholder behind
    if (!value || /^(%VITE_\w+%|__VITE_\w+__)$/.test(value)) return null
    return value
}

export const projectName = readMeta("project-name") ?? "Tandem One & SynapseAPI"
export const operatorName = readMeta("operator-name")
export const contactEmail = readMeta("contact-email")
