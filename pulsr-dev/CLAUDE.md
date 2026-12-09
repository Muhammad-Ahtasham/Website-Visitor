# CLAUDE.md — Pixel Platform Frontend

## What this project is

Multi-tenant React + TypeScript SaaS dashboard for an AI-powered visitor identification platform. Agencies log in, manage tracking pixels installed on client websites, view identified visitor profiles, export data as CSV, and configure CRM automations. Light-themed, desktop-only, data-forward design.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | React 18 + TypeScript 5 (strict) |
| Build | Vite 5 |
| Routing | React Router v6 |
| State (server) | TanStack Query v5 |
| State (client) | Zustand v4 |
| Auth | Supabase Auth (magic link) |
| HTTP | Axios with interceptors |
| Forms | react-hook-form + zod |
| Charts | Recharts |
| Styling | Plain CSS + CSS custom properties (no Tailwind, no CSS-in-JS) |
| Typography | Rubik (UI body & chrome), Libre Baskerville (headings & display), system `ui-monospace` stack for code |
| Date handling | date-fns |
| Utils | clsx for className merging |

## Project structure

```
src/
├── assets/
├── components/
│   ├── ui/          ← presentational only, zero business logic
│   ├── layout/      ← AppShell, Sidebar, Topbar, PageHeader
│   └── features/    ← analytics/, pixels/, exports/, crm/
├── hooks/           ← all custom hooks
├── models/          ← TypeScript interfaces (canonical data shapes)
├── pages/           ← one folder per route
├── services/        ← API calls, Supabase wrappers
├── store/           ← Zustand slices
├── styles/          ← globals.css, animations.css
├── types/           ← shared enums and utility types
├── utils/           ← format.ts, validators.ts, cn.ts
└── router/          ← routes.ts, ProtectedRoute.tsx
```

## Commands

```bash
npm install          # install dependencies
npm run dev          # dev server on http://localhost:5173
npm run build        # production build
npm run preview      # preview production build
npm run lint         # ESLint
npm run type-check   # tsc --noEmit
```

## Environment variables

Copy `.env.example` to `.env.local` and fill in:

```
VITE_API_URL=http://localhost:8000
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Never commit `.env.local`. Never access `process.env` — always use `import.meta.env.VITE_*`.

## TypeScript rules

- Strict mode is on. `noImplicitAny`, `strictNullChecks`, `noUncheckedIndexedAccess` — all enabled.
- Never use `any`. Use `unknown` and narrow with type guards.
- All models live in `src/models/`. Import from there — do not redefine shapes inline.
- Prefer `type` over `interface` for union types and mapped types. Use `interface` for object shapes that may be extended.
- `React.FC` is not used. Define components as plain functions with explicit return type where needed.
- Event handler types: `React.MouseEvent<HTMLButtonElement>`, `React.ChangeEvent<HTMLInputElement>`, etc. — never `any`.

## Styling rules

- All colours, spacing, and radius values come from CSS custom properties defined in `src/styles/globals.css`. Never hardcode hex values in component CSS.
- No inline `style` props except for truly dynamic values (e.g. a chart colour derived from data, a user-set brand colour preview).
- Component CSS lives in a `.module.css` file next to the component file.
- Class names composed with the `cn()` utility from `src/utils/cn.ts` (wraps `clsx`).
- Animation keyframes live in `src/styles/animations.css`. Reference them by name in component CSS — do not define keyframes in module files.
- No Tailwind. No styled-components. No emotion.

## Data fetching rules

- All server state through TanStack Query. No raw `useEffect` for fetching.
- Query keys are string arrays defined as constants in the relevant service or hook file.
- On successful mutations: always `queryClient.invalidateQueries` the affected query keys.
- Loading states: use `Skeleton` component for initial page load. Use `Spinner` inside buttons and inline actions.
- Error states: surface `ApiError.message` in a toast for mutations. Show an inline error card for query failures.

## Form rules

- All forms use `react-hook-form` with a `zod` schema via `@hookform/resolvers/zod`.
- Validation errors shown inline below the relevant field, never in a banner.
- Submit buttons show a `Spinner` and are disabled while `isSubmitting` is true.
- Never submit a form on Enter unless it is a single-field search input.

## Component rules

- `src/components/ui/` components are purely presentational. They receive data and callbacks as props. They have no knowledge of API calls, stores, or routing.
- `src/components/features/` components may use hooks and access the store. They are composed from `ui/` primitives.
- Pages (`src/pages/`) are the only place that should trigger navigation. Feature components emit events upward via callbacks.
- All modals must: trap focus, close on Escape, close on backdrop click, use `scaleIn` animation.
- All lists with potential empty state must render the `EmptyState` component — never just nothing.

## State management rules

- TanStack Query owns all server state. Zustand owns only client-side UI state and auth session.
- Zustand stores in `src/store/`. One file per slice. Export the hook directly (`export const useAuthStore = create(...)`).
- Do not put derived data in Zustand — derive it in the component or hook using `useMemo`.

## Auth flow

- Auth state lives in `useAuthStore`. Hydrated on app mount from `supabase.auth.getSession()`.
- `ProtectedRoute` reads from the store. If no session: redirect to `/login`, preserve intended path in router `state`.
- After magic link: Supabase redirects back to the app. `onAuthStateChange` listener in `auth.service.ts` updates the store and navigates to the preserved path or `/dashboard`.
- JWT attached to every API request via Axios request interceptor. On 401 response: clear store, redirect to `/login`.

## Naming conventions

- Files: `PascalCase` for components (`Button.tsx`, `PixelCard.tsx`), `camelCase` for everything else (`usePixels.ts`, `pixel.service.ts`, `pixel.model.ts`).
- Component props interfaces: `ComponentNameProps` (e.g. `ButtonProps`, `DataTableProps`).
- Hooks: always prefixed with `use` (`usePixels`, `useToast`, `useClipboard`).
- Services: suffixed with `.service.ts`. Export named functions, not a class instance.
- Models: suffixed with `.model.ts`. Export interfaces and types, no runtime code.
- CSS module classes: `camelCase` (`styles.cardHeader`, `styles.activeRow`).
- Constants: `SCREAMING_SNAKE_CASE` for true constants (`ROUTES`, `QUERY_KEYS`).

## What not to do

- Do not use `React.FC` or `React.FunctionComponent`.
- Do not use default exports for anything except page components (pages are lazy-loaded via `React.lazy` which requires default exports).
- Do not use `useEffect` to sync state between two pieces of React state — use `useMemo` or derive during render.
- Do not fetch data in `useEffect` — use TanStack Query.
- Do not put business logic in UI components.
- Do not add comments explaining what the code does — write self-documenting code. Comments are for *why*, not *what*.
- Do not use `any` type.
- Do not hardcode API URLs — always use `import.meta.env.VITE_API_URL`.
- Do not import from `src/pages/` inside `src/components/` — that's a circular dependency waiting to happen.

## Design reference

The palette is a **neutral light grayscale** — `#F2F2F2`, `#D9D9D9`, `#888C8C`, `#40403F`, `#0D0D0D`. Full tokens (including chart and status colours) live in `src/styles/globals.css`. Single light theme only; `color-scheme: light` is set on `html`. **Type:** Rubik for interface copy; Libre Baskerville for titles, metrics, and brand moments; monospace via system fonts for snippets and URLs.

Key colours for quick reference:
- Page background: `#F2F2F2`
- Card / surface: `#D9D9D9`
- Muted text / borders: `#888C8C`
- Secondary text: `#40403F`
- Primary text / accent actions: `#0D0D0D`