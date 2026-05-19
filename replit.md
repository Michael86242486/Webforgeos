# WebForge OS

A premium dark-mode SaaS platform where AI agents architect, generate, and deploy full-stack applications to OpenShift Kubernetes — in minutes.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/webforge-os run dev` — run the frontend (Vite, random port)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Optional env: `OPENSHIFT_API_URL`, `OPENSHIFT_TOKEN`, `OPENSHIFT_NAMESPACE` — enables real OpenShift cluster deployments

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS v4, shadcn/ui, wouter (routing), framer-motion, react-icons, @tanstack/react-query
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Auth: Bearer tokens (bcryptjs + crypto), stored in localStorage under `webforge_token`
- Validation: Zod (`zod/v4`), `drizzle-zod`
- AI: Mistral-7B via `https://aimodelapi.onrender.com/v1`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/db/src/schema/` — DB schema (users, projects, stepLogs, sessions)
- `lib/api-spec/` — OpenAPI spec (source of truth for API contracts)
- `lib/api-zod/src/generated/` — Zod schemas generated from spec
- `lib/api-client-react/src/generated/` — React Query hooks generated from spec
- `artifacts/api-server/src/` — Express backend
  - `routes/auth.ts` — register, login, logout, /me
  - `routes/projects.ts` — CRUD + generation pipeline
  - `routes/stats.ts` — dashboard stats + recent activity
  - `lib/auth.ts` — bcrypt + token sessions
  - `lib/generation.ts` — 3-agent LLM pipeline + OpenShift deployment
  - `lib/keepAlive.ts` — 20-min pinger for active deployments
- `artifacts/webforge-os/src/pages/` — All frontend pages
  - `home.tsx` — Landing page with hero, agent pillars, pricing
  - `login.tsx` / `register.tsx` — Auth forms
  - `dashboard.tsx` — Project management, stats, activity feed
  - `forge.tsx` — 3-step project wizard
  - `workspace.tsx` — Split-pane: pipeline logs + terminal emulator
  - `preview.tsx` — Iframe preview with viewport switcher + ping

## Architecture decisions

- Auth via Bearer tokens in localStorage (not cookies) — avoids CORS complications in proxied Replit environment
- Generation pipeline runs in-process with `setImmediate` (fire-and-forget) — keeps HTTP response fast while async work happens
- OpenShift deployment is optional: works end-to-end without credentials by simulating results locally
- Keep-alive pinger runs every 20 minutes to prevent free-tier Kubernetes pods from sleeping
- All CSS variables in `:root` and `.dark` are identical (dark-only design) — no light mode toggle

## Product

- Landing page with hero section, agent architecture overview, OpenShift pipeline visualization, and pricing
- Auth: email/password registration and login with session tokens
- Forge wizard: 3-step form to configure project name, system prompt, and tech stack (frontend/backend/database)
- Dashboard: real-time project cards with status badges, stats overview, and recent activity feed
- Workspace: split-pane console with live generation logs streamed from backend + interactive terminal emulator
- Preview: iframe-based deployment preview with desktop/tablet/mobile viewport switcher and HTTP ping tool

## User preferences

- Premium dark-mode only (no light mode)
- "Build. Forge. Deploy." as the core brand tagline
- Command center / developer hub aesthetic with grid pattern backgrounds and glow effects
- Font stack: Inter (sans) + JetBrains Mono (mono)

## Gotchas

- `lib/api-client-react/package.json` must export `"./custom-fetch": "./src/custom-fetch.ts"` for auth hook import to resolve
- Always run `pnpm --filter @workspace/api-spec run codegen` after changing the OpenAPI spec before touching route code
- Do not run `pnpm dev` at the workspace root — use workflows
- `@workspace/api-zod` Zod schemas use parameter names that include the route path — check generated file names carefully

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
