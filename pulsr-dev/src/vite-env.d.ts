/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_USE_REAL_API?: string
}

declare module '*.module.css' {
  const classes: Readonly<Record<string, string>>
  export default classes
}
