# ResearchBridge: Engineering & AI Agent Guardrails

This file is the binding engineering contract for every human developer and AI coding agent (Antigravity, Claude Code, Cursor, Codex) working on ResearchBridge. Read this file and both specifications before writing code.

## 1. Authoritative Specifications

1. **Design Language, Tokens & HCI Compliance:** [docs/superpowers/specs/2026-12-09-researchbridge-design-language.md](./docs/superpowers/specs/2026-12-09-researchbridge-design-language.md)
2. **System Architecture, Routes, Schemas & Milestones:** [docs/superpowers/specs/2026-12-09-researchbridge-architecture-and-requirements.md](./docs/superpowers/specs/2026-12-09-researchbridge-architecture-and-requirements.md)
3. **Binding HCI Principles:** [hci_principles.md](./hci_principles.md)
4. **Figma Reference Wireframes:** File key `U1F2E4rnWtverH2hOebm4Q` (layout and workflow reference only; visual design follows the Design Language spec above).

## 2. Locked Tech Stack (Do Not Substitute)

* **App:** Next.js (App Router, React 19+) + TypeScript (`strict: true`), `pnpm`, Vercel hosting.
* **UI:** Tailwind CSS v4 + **HeroUI v3** (`@heroui/react` v3 + `@heroui/styles`) + `lucide-react` + `next-themes` + `motion` (`motion/react` for scoped choreography).
* **Database:** Supabase (PostgreSQL) + Drizzle ORM (Supavisor Transaction Pooler `port 6543` with `prepare: false` at runtime; direct `5432` for `drizzle-kit` migrations and offline seed scripts like `pnpm db:seed:pilot` only; never seed rosters in live page requests).
* **Auth:** Better Auth (Drizzle adapter) restricted to Google OAuth (`@iub.edu.bd` server-side `hd` check + `prompt: "select_account"` + env allowlist) as the production Pilot auth flow, plus an optional admin-gated Demo Sandbox (`/admin/demo` -> `/admin/demo/select`).
* **Email:** Resend (hard-blocked and redirected to `demo_emails` / Demo Mail Inspector when `DEMO_MODE=true`).
* **Testing:** Vitest + React Testing Library + Playwright + `@axe-core/playwright`.

## 3. Mandatory Skills & Live Documentation Rules

* **Live Documentation First (No Guessing APIs):** Before writing code touching HeroUI v3, Tailwind CSS v4, Next.js App Router, Drizzle ORM, Better Auth, Supabase, or Resend, agents MUST fetch current docs via **Context7 MCP** and **`@heroui/react-mcp`**. Never rely on stale training memory.
* **Required Engineering Skills:** Apply `react-best-practices` (Server Components first, eliminate request waterfalls, narrow `'use client'` leaf islands), `supabase-postgres-best-practices` (proper indexes, transactions, connection pooling), `design-system` (strict 3-layer CSS tokens), `test-driven-development`, and `verification-before-completion` (run typecheck, lint, unit, and Playwright/`axe-core` checks and read output before claiming completion).
* **UI/UX Skills Setup (Windows & Linux):** Teammates must install the shared UI/UX skill and MCP baseline for Antigravity, OpenCode, or Claude Desktop/Code following [docs/team/ui-ux-agent-skills-setup.md](./docs/team/ui-ux-agent-skills-setup.md).
* **Figma Sync:** Once M1 UI primitives freeze, keep Figma components synced via `figma-use` and Code Connect.

## 4. HeroUI v3 & Design Token Non-Negotiables

* **Scoped Motion (`motion/react`):** Do NOT install the legacy `framer-motion` package. HeroUI v3 components use native CSS transitions out of the box. You MAY use `motion/react` (from the `motion` package) wrapped in `<LazyMotion features={domAnimation}>` and root `<MotionConfig reducedMotion="user">` inside narrow `'use client'` leaf islands for `00 Landing` entrances, `layoutId` sliding tab indicators, `S10` Kanban card reflow, and mobile swipe sheets.
* **NO `<HeroUIProvider>`:** Wire SPA navigation with `<RouterProvider navigate={router.push}>` from `@heroui/react` and `<ThemeProvider attribute="data-theme" defaultTheme="light" themes={["light", "dark", "high-contrast"]}>` from `next-themes`.
* **HeroUI v3 Compound APIs:** Use `useOverlayState` (never v2 `useDisclosure`), compound slots (`Modal.Backdrop`, `Table.Content`, `Tabs.List`), and ALWAYS pass `id` + `textValue` separately from React `key` on collection items (`Select`, `Dropdown`, `ListBox`, `Table`).
* **Use App Wrappers:** Prefer `src/components/ui/` wrappers (`AppButton`, `AppModal`, `ConfirmActionDialog`, `AppTable`, `AppSelect`, `AppDatePicker`, `StatusBadge`, `InlineHelpPopover`) over repeating raw HeroUI boilerplate.
* **Zero Hardcoded Colors in JSX:** Never write raw hex/RGB values or Tailwind palette colors (`bg-indigo-800`, `text-gray-500`) directly in feature components. Use only Layer 2/3 semantic tokens (`bg-[var(--surface-card)]`, `text-[var(--ink-primary)]`, or mapped Tailwind theme tokens) so Light, Dark, and WCAG AAA High-Contrast modes stay consistent.
* **Mandatory CSS Cascade Order in `src/app/globals.css`:** `@import "tailwindcss";` -> `@import "@heroui/styles";` -> `primitive.css` -> `semantic.css` -> `component.css`.

## 5. Security, RBAC & Data Integrity Non-Negotiables

* **Line-1 Auth Guards:** Every Server Action, Route Handler, and private Server Component loader MUST call `requireSession`, `requireRole`, `requireCapability`, or `requireWorkspaceRole` from `src/lib/auth/guards.ts` before reading or mutating data.
* **No Self-Approval:** Any action reviewing, approving, returning, clearing, declining, or marking-informed an application, proposal, or Senior Project MUST call `assertNoSelfApproval(actorId, { studentIds, supervisorIds })`.
* **Atomic Acceptance:** `F5` Applicant Accept MUST run inside a Postgres transaction with `SELECT ... FOR UPDATE` on the posting row.
* **URL Sanitization:** Profile GitHub and LinkedIn links validate `github.com` and `linkedin.com` domains (`https:` or host path), CV/Resume is an unchecked optional field, and external workspace/proposal/report links are validated server-side with `new URL()` allowing strictly `https:` and rendered with `rel="noopener noreferrer"`.
* **Production Pilot & Demo Sandbox Isolation:** `APP_ENV=pilot` with `DEMO_MODE=false` is the primary production mode. `DEMO_MODE` MUST be a server-only env var (never `NEXT_PUBLIC_DEMO_MODE`), and the app MUST refuse to start if `DEMO_MODE=true` and `APP_ENV=pilot`. In Pilot Mode, only `ADMIN_EMAILS` / `DEMO_ADMIN_SECRET` holders can enter the two-step Admin Demo Sandbox (`/admin/demo` -> `/admin/demo/select`), which scopes all reads/writes to an isolated `admin-demo-*` `demoSessionId` cookie and blocks live Resend delivery.

## 6. Mandatory PR Checklist Against `hci_principles.md`

Before opening or approving any UI PR, verify every item against [hci_principles.md](./hci_principles.md):
- [ ] **Visibility & Feedback (Norman / H-1):** Active route/tab highlighted (`aria-current`); skeleton/loading state and confirmation toast on every async mutation.
- [ ] **Error Prevention & Recovery (Norman / H-3 / H-5 / Shneiderman):** Confirmation modal on irreversible actions; `16px+` separation around destructive buttons; early on-blur validation; polite, actionable copy via `src/lib/errors/user-messages.ts` (zero ALL-CAPS, zero raw error codes, zero blaming words).
- [ ] **Sensory Redundancy & Contrast (Sections 6 & 7):** Every status badge pairs color + icon + text label; verified in Light, Dark, and WCAG AAA High-Contrast themes; `44x44px` minimum mobile hit targets.
- [ ] **Keyboard & Assistive Access (Sections 6, 7 & 8):** Full keyboard operation (`Tab`, `Enter`, `Space`, `Esc`, `Cmd/Ctrl+K`); zero hover-only controls (Midas Touch); keyboard-first Kanban moves with `aria-live` announcements; `prefers-reduced-motion` respected.
- [ ] **Responsive Transformation:** Wide tables switch to stacked cards and Kanban switches to status tabs below `768px`.
- [ ] **Verification Evidence:** `pnpm typecheck`, `pnpm lint`, `pnpm test`, and Playwright + `axe-core` pass with zero serious/critical violations.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
