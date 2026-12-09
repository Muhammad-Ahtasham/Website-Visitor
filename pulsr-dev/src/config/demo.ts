export const DEMO_MODE = import.meta.env.VITE_USE_REAL_API !== 'true'
// Useful for local demos against a non-protected API.
export const SKIP_AUTH = import.meta.env.VITE_SKIP_AUTH === 'true'
