# ResearchBridge Frontend-First, HCI-Driven Phased Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` for **Phases 0-1 (Native)**, and `superpowers:subagent-driven-development` (with per-task fresh reviewer gates) for **Phases 2-5**. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build ResearchBridge, a Sleek Modern IUB Academic research discovery, application, idea-proposal, proxy-posting, and faculty-student communication platform for the Department of CSE at Independent University, Bangladesh (IUB), completely replacing the AI-slop Figma prototype visuals with a human-centered, `hci_principles.md`-compliant HeroUI v3 + Tailwind CSS v4 frontend.

**Architecture:** Frontend-first vertical delivery backed by a clean typed Repository Data & Action Contract (`src/lib/data/`). Phases 0-3 deliver and visually perfect 100% of the UI, interactive flows, and deterministic eligibility verification against an isolated stateful Demo Store in the browser; Phase 4 plugs in production Supabase PostgreSQL (Supavisor `port 6543`, `prepare: false`) via Drizzle ORM, Supabase Storage (`posting-circulars`), Better Auth (`@iub.edu.bd` Google OAuth + onboarding), Vercel AI SDK (`gemini-2.5-flash`) PDF circular extraction, and Resend email with zero UI rewrites. Phase 5 runs full cross-role Playwright + `@axe-core/playwright` verification and final `/impeccable` hardening.

**Tech Stack:** Next.js (App Router, React 19+, TypeScript `strict: true`), `pnpm`, Tailwind CSS v4, HeroUI v3 (`@heroui/react` v3 + `@heroui/styles`), `lucide-react`, `next-themes`, `motion` (`motion/react` via `LazyMotion` + `<MotionConfig reducedMotion="user">`), Drizzle ORM + Supabase Postgres + Supabase Storage, Better Auth (`@better-auth/drizzle-adapter`), Vercel AI SDK (`ai` + `@ai-sdk/google`), Resend, Vitest + React Testing Library, Playwright + `@axe-core/playwright`.

**Specs & Companion Docs:**
- Guardrails: [AGENTS.md](../../../AGENTS.md)
- Design Language (v1.1): [2026-12-09-researchbridge-design-language.md](../specs/2026-12-09-researchbridge-design-language.md)
- Architecture & Requirements (v1.1): [2026-12-09-researchbridge-architecture-and-requirements.md](../specs/2026-12-09-researchbridge-architecture-and-requirements.md)
- Binding HCI Contract: [hci_principles.md](../../../hci_principles.md)
- Faculty Review Brief: [ResearchBridge Proposed System for Faculty Review.pdf](../../../ResearchBridge%20Proposed%20System%20for%20Faculty%20Review.pdf)
- High-Fidelity Functional Reference: Figma file `aTWBkaIFdD4mvBjeV3qfXX`
- Living Methodology Log: [docs/methodology/00-methodology-overview.md](../../methodology/00-methodology-overview.md)

**Execution Strategy:**
- **Phases 0-1 (Native):** Implemented directly in-session to establish rock-solid shared CSS tokens, HeroUI v3 wrappers, animated `AppShell`, repository interfaces, and editorial dashboards, followed by a visual checkpoint with the user.
- **Phases 2-5 (Subagent-Driven):** Implemented via fresh task-scoped subagents with independent code/HCI/typecheck reviewer gates after every task, and a mandatory `/impeccable` critique + `docs/methodology/phase-logs/phase-N.md` log entry at the end of every phase.

---

## Locked Decisions Summary (2026-12-11)

1. **Scope:** Implement all 26 high-fidelity prototype functionalities (`aTWBkaIFdD4mvBjeV3qfXX`) plus a lightweight **Faculty-Student Communication Channel** created automatically upon acceptance, plus all faculty-review additions:
   - System-side Criteria Verification & Eligibility Display (CGPA, required courses, required/preferred skills, weekly hours)
   - Faculty **Exceptional Enrolment** override (requires explicit faculty rationale when criteria are unmet)
   - Faculty **Ongoing Research Students Intake** (bring midway students onto the platform by IUB ID / email with pre-login invite auto-bind)
   - Completely revamped, single-faculty-targeted **Propose an Idea** 3-step guided flow
   - **Faculty-only AI PDF Circular Auto-Import** (Gemini 2.5 Flash) with original PDF stored in Supabase Storage and downloadable by students
   - Anti-slop editorial dashboards (no 4-card KPI rows), prominent Role Indicator, animated collapsible sidebar, lazy/skeleton loading, and purposeful empty-state fillers
   - *Deferred to v2:* Full Shared Workspace tabs (Milestones, Kanban, Meeting Notes, Files) and Senior Project (`CSE 498/499`) 2-stage unlock + `S13` defence workflows. Schema (`projects`, `project_members`, `channel_messages`, `channel_links`) is structured so v2 tabs attach cleanly without breaking migrations.
2. **Authentication:** Better Auth + Google OAuth (`@iub.edu.bd` server-side `hd` check + `AUTH_ALLOWED_DOMAINS`/`AUTH_ALLOWED_EMAILS` allowlist + `/onboarding` numeric IUB ID auto-extraction) plus isolated HttpOnly `demoSessionId` Demo Mode with 1-click role switcher (`Student`, `Faculty`, `Staff`), Demo Mail Inspector, and 1-click Reset.
3. **AI PDF Circular Import:** Google Gemini 2.5 Flash (`gemini-2.5-flash`) via Vercel AI SDK (`ai` + `@ai-sdk/google`), native PDF ingestion (`type: 'file', mediaType: 'application/pdf'`), strict Zod structured output mapped against our curated IUB CSE skills and courses catalog, enabled for **Faculty only** (`403` for Staff and Students), governed by `hci_principles.md` Section 9 (`G1`-`G11`) with mandatory faculty review before publishing.
4. **Circular PDF Storage:** Uploaded circular PDFs (`<= 10 MB`, `%PDF-` magic-byte verified) are stored in Supabase Storage (`posting-circulars` bucket, isolated under `demo/<demoSessionId>/` in Demo Mode) and attached to postings (`circularPdfPath`, `circularPdfName`) so students can view/download the original circular on `S3 Project Details`.
5. **Frontend-First Priority & Skill Harmonization:** HeroUI v3 (`@heroui/react` v3 + `@heroui/styles`) + Tailwind CSS v4 + `lucide-react` + `next-themes` + scoped `motion/react` (`LazyMotion` + `<MotionConfig reducedMotion="user">`) + 3-layer CSS tokens (`primitive` -> `semantic` -> `component`). Visual direction combines `/brand` (Sleek Modern IUB Academic), `/ui-ux-pro-max`, `/design-taste-frontend`, and `/ui-styling` on HeroUI v3, with `/impeccable` as the mandatory review and audit gate after every phase.

---

## Global Constraints

1. **Tech Stack Lock:** HeroUI v3 + Tailwind CSS v4 + `lucide-react` + `next-themes` + scoped `motion/react` (`LazyMotion` + `<MotionConfig reducedMotion="user">`). Never install `framer-motion` or `shadcn/ui`. Never use `<HeroUIProvider>` or HeroUI v2 `useDisclosure`; use `<RouterProvider navigate={router.push}>`, `useOverlayState`, compound slots (`Modal.Backdrop`, `Table.Content`, `Tabs.List`), and explicit `id` + `textValue` props on every collection item (`Select`, `ListBox`, `Dropdown`, `Table`).
2. **Design Token Lock:** Exact CSS import order in `src/app/globals.css`: `@import "tailwindcss";` -> `@import "@heroui/styles";` -> `primitive.css` -> `semantic.css` -> `component.css`. Zero hardcoded hex/RGB values or Tailwind palette utility classes (`bg-indigo-800`, `text-gray-500`) in JSX. All three themes (`light`, `dark`, `high-contrast`) must pass WCAG contrast via CSS custom properties only.
3. **Anti-Slop Dashboard & Visual Rules:**
   - **No 4-card KPI rows** on dashboards. Use attention-weighted editorial layouts (prominent role badge, 1-2 high-signal focus cards with clear `Newsreader` + `Manrope` hierarchy, live action queues).
   - **Prominent Role Display** in both the `AppShell` and every dashboard header (`Student · CSE`, `Faculty Supervisor · CSE`, `Department Staff · CSE`).
   - **Animated Collapsible Sidebar** (`motion/react` slide-in/out on desktop/tablet, mobile bottom nav + sheet, honoring `prefers-reduced-motion`).
   - **No awkward large empty spaces:** Always pair empty or sparse regions with purposeful contextual fillers (profile readiness guide, upcoming deadlines/schedule strip, active-semester spotlight via `EmptyStateCard`).
   - **Lazy & Skeleton Loading:** Route-level `loading.tsx`, `<Suspense>` streaming boundaries, geometry-matched shimmer skeletons, and `next/dynamic` for heavy overlays/drawers.
4. **Security & Data Integrity:** Line-1 RBAC guard (`requireSession`, `requireRole`, `requireProjectMember`) in every Server Action, Route Handler, and private Server Component; `assertNoSelfApproval` on all review/decision actions; `SELECT ... FOR UPDATE` transaction on Accept; `https:`-only URL validation (`new URL()`); `%PDF-` magic-byte + `<= 10 MB` check on circular uploads; server-only `DEMO_MODE` refusing startup if `DEMO_MODE=true && APP_ENV=pilot`; strict `demoSessionId` scoping in Demo Mode; Resend hard-blocked in Demo Mode.
5. **HCI & Human-AI Rules:** Polite, neutral, actionable errors via `src/lib/errors/user-messages.ts` (zero ALL-CAPS, zero raw error codes, zero blaming words); color + distinct icon + text label on every `StatusBadge`; `44x44px` minimum mobile hit targets; `16px+` separation around destructive buttons; explicit `ConfirmActionDialog` before Accept, Exceptional Enrolment, Decline, Close Posting, and Withdraw; HCI Section 9 (`G1`-`G11`) transparency and mandatory human review on Gemini PDF extraction.
6. **Mandatory Phase Gate:** Every phase ends with `pnpm typecheck`, `pnpm lint`, `pnpm check:tokens`, `pnpm test`, relevant Playwright + `@axe-core/playwright` checks, an **`/impeccable` critique/audit pass**, and a dated methodology log in `docs/methodology/phase-logs/phase-N.md`.
7. **Environment Constraint:** Node `v26.14.0` is installed without `pnpm` or `corepack` on `PATH`. Phase 0 Task 1 installs `pnpm` into `~/.local/bin` via `npm install -g --prefix ~/.local pnpm` (no `sudo`).

---

## Review Focus

1. **Exceptional Enrolment without rationale or accidental regular Accept:** When `evaluateEligibility()` returns `tier !== 'eligible'`, the server must reject any `enrolmentType: 'standard'` Accept call (`422` mapped politely) and require `enrolmentType: 'exceptional'` with a non-empty `exceptionalReason`.
2. **Malicious, corrupted, oversized, or unauthorized PDF circular upload:** `POST /api/postings/import-pdf` must return `403` for Staff and Students, `413` for files `> 10 MB`, `400` for files lacking `%PDF-` magic bytes, and degrade politely on Gemini `429`/timeout so faculty can continue manually.
3. **Concurrent last-slot acceptance race:** Two simultaneous `Accept` mutations on a posting with `openings: 1` must serialize via `SELECT ... FOR UPDATE`; the second must fail politely with capacity feedback unless faculty confirms an explicit over-capacity override.
4. **Demo Mode cross-session contamination and live email leak:** Concurrent sessions in `DEMO_MODE=true` must receive distinct HttpOnly `demoSessionId` cookies so mutations, uploaded circulars, and Reset Demo Data never leak across testers, and Resend is never called.
5. **Midway Ongoing Student who has not signed in yet:** Adding an ongoing student by 7-digit IUB ID (`2210345`) before their first login must create an `invited` user record, project membership, and communication channel, then auto-bind seamlessly when `2210345@iub.edu.bd` signs in via Google OAuth.

---

## Phase 0: Spec Sync, Project Scaffold & Design System Foundation *(Execution: Native)*

**Deliverable:** Runnable Next.js App Router + HeroUI v3 + Tailwind v4 app with 3-layer CSS tokens (`Light`, `Dark`, `High-Contrast`), all thin `src/components/ui/` wrappers + geometry-matched skeletons, animated collapsible `AppShell` with prominent Role Indicator, `EmptyStateCard`, and passing `/design-system-audit` `axe-core` checks.

### File Structure (Phase 0)
- `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `.env.example`
- `src/styles/tokens/primitive.css`, `src/styles/tokens/semantic.css`, `src/styles/tokens/component.css`, `src/app/globals.css`
- `src/app/layout.tsx`, `src/app/providers.tsx`
- `src/lib/errors/user-messages.ts`
- `src/components/ui/AppButton.tsx`, `AppModal.tsx`, `ConfirmActionDialog.tsx`, `AppTable.tsx`, `AppSelect.tsx`, `AppSkillMultiSelect.tsx`, `AppDatePicker.tsx`, `StatusBadge.tsx`, `InlineHelpPopover.tsx`, `ToastRegion.tsx`, `Skeletons.tsx`
- `src/components/patterns/AppShell.tsx`, `EmptyStateCard.tsx`
- `src/app/design-system-audit/page.tsx`
- `scripts/check-tokens.mjs`
- `tests/unit/user-messages.test.ts`, `tests/e2e/design-system-audit.spec.ts`
- `docs/methodology/phase-logs/phase-0.md`

### Interfaces Produced (Phase 0)
- `mapUserError(error: unknown): { title: string; action: string; field?: string }` in `src/lib/errors/user-messages.ts`
- `AppShell({ role, userName, userSubtitle, navItems, unreadCount, isDemoMode, onOpenDemoDrawer?, children })` in `src/components/patterns/AppShell.tsx`
- `StatusBadge({ status, size? }: { status: CanonicalStatus; size?: 'sm' | 'md' })` in `src/components/ui/StatusBadge.tsx`
- `ConfirmActionDialog({ isOpen, onOpenChange, title, consequence, confirmLabel, intent, requireReason?, reasonLabel?, onConfirm })` in `src/components/ui/ConfirmActionDialog.tsx`
- `EmptyStateCard({ icon, title, description, actionLabel?, actionHref?, secondaryLabel?, secondaryHref? })` in `src/components/patterns/EmptyStateCard.tsx`

### Tasks (Phase 0)

- [ ] **Task 0.1: Install `pnpm` and scaffold Next.js + HeroUI v3 + Tailwind CSS v4 + Testing Tooling**
  - Step 1: Install `pnpm` locally via `npm install -g --prefix ~/.local pnpm` and verify `pnpm -v`.
  - Step 2: Create `package.json`, `tsconfig.json` (`strict: true`, `@/*` path alias), `next.config.ts`, `postcss.config.mjs` (`@tailwindcss/postcss`), `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `.env.example`, and install dependencies (`next`, `react`, `react-dom`, `@heroui/react`, `@heroui/styles`, `lucide-react`, `next-themes`, `motion`, `zod`, `tailwind-variants`, `vitest`, `@testing-library/react`, `@playwright/test`, `@axe-core/playwright`, `typescript`).
  - Step 3: Verify `pnpm typecheck` and `pnpm build` succeed on a minimal placeholder root page.
  - Step 4: Commit scaffold (`chore: initialize Next.js, HeroUI v3, Tailwind v4, and test tooling`).

- [ ] **Task 0.2: Implement 3-Layer Design Tokens & Token Audit Script**
  - Step 1: Write `tests/unit/check-tokens.test.ts` testing that `scripts/check-tokens.mjs` rejects raw hex (`#2F3391`) and Tailwind palette classes (`bg-indigo-800`) inside JSX/TSX while allowing CSS token variables (`var(--surface-card)`).
  - Step 2: Run test to verify failure (`Cannot find module`).
  - Step 3: Author `src/styles/tokens/primitive.css`, `src/styles/tokens/semantic.css` (Light `#F7F8FC`/`#FFFFFF`/`#2F3391`, Dark `#0B0D1C`/`#13162B`/`#8A94FF`, High-Contrast `#FFFFFF`/`#000000` `2px` borders), `src/styles/tokens/component.css` (radii, shadows, reduced-motion collapse rule), `src/app/globals.css` (strict cascade order), `src/app/layout.tsx` (`Newsreader`, `Manrope`, `JetBrains Mono`, `Noto Sans Bengali` + skip-to-content link), `src/app/providers.tsx` (`ThemeProvider`, `RouterProvider`, `LazyMotion`, `MotionConfig reducedMotion="user"`), and `scripts/check-tokens.mjs`.
  - Step 4: Run `pnpm test` and `pnpm check:tokens` -> PASS.
  - Step 5: Commit (`feat: add 3-layer IUB design tokens and WCAG AAA theme modes`).

- [ ] **Task 0.3: Build Shneiderman Error Mapper & Thin HeroUI v3 Wrappers (`src/components/ui/`)**
  - Step 1: Write `tests/unit/user-messages.test.ts` asserting `mapUserError` maps Zod errors, `FORBIDDEN`, `413`, `429`, and unknown errors into polite, actionable copy with zero ALL-CAPS and zero numeric SQL/HTTP codes.
  - Step 2: Run test to verify failure.
  - Step 3: Implement `src/lib/errors/user-messages.ts` and all wrappers in `src/components/ui/`: `AppButton`, `AppModal`, `ConfirmActionDialog` (with `16px+` destructive spacing and optional `requireReason` field), `AppTable` (desktop table -> `<768px` stacked cards), `AppSelect`, `AppSkillMultiSelect` (alias search + removable chips), `AppDatePicker`, `StatusBadge` (mandatory color + Lucide icon + label), `InlineHelpPopover` (click/keyboard, never hover-only), `ToastRegion` (with `Undo` support), and `Skeletons.tsx` (geometry-matched card/list/detail/channel shimmers).
  - Step 4: Run `pnpm test && pnpm typecheck && pnpm check:tokens` -> PASS.
  - Step 5: Commit (`feat: add HeroUI v3 HCI wrappers, skeletons, and error mapper`).

- [ ] **Task 0.4: Build Animated Collapsible `AppShell`, `EmptyStateCard`, and `/design-system-audit`**
  - Step 1: Write `tests/e2e/design-system-audit.spec.ts` verifying `/design-system-audit` renders cleanly and passes `@axe-core/playwright` (`0` serious/critical violations) in `light`, `dark`, and `high-contrast` modes at `1280x800` and `390x844`, plus sidebar collapse/expand toggle and `Cmd/Ctrl+K` quick-jump dialog.
  - Step 2: Implement `AppShell.tsx` featuring:
    - Animated collapsible desktop sidebar (`motion/react` spring/tween collapsed when `reducedMotion`, `248px` expanded / `68px` icon rail) with explicit toggle button and `aria-expanded`
    - Prominent **Current Role Indicator** pill + header label (`Student · CSE`, `Faculty Supervisor · CSE`, `Department Staff · CSE`)
    - Top bar with `Cmd/Ctrl+K` quick-jump palette, Theme switcher (`Light` / `Dark` / `High-Contrast`), Notification bell badge, and mobile bottom nav (`4` primary items + `More` sheet with `44x44px` hit targets)
    - `EmptyStateCard.tsx` for purposeful fillers
    - `/design-system-audit` showcasing every wrapper, badge state, typography specimen, skeleton, and dialog.
  - Step 3: Run `pnpm typecheck && pnpm lint && pnpm check:tokens && pnpm test && pnpm test:e2e tests/e2e/design-system-audit.spec.ts` -> PASS.
  - Step 4: Run **`/impeccable` critique & audit** on `/design-system-audit` and `AppShell`, fix any visual polish or contrast findings, re-verify, and write `docs/methodology/phase-logs/phase-0.md`.
  - Step 5: Commit (`feat: add animated AppShell, design system audit route, and Phase 0 log`).

---

## Phase 1: Anti-Slop Landing, Auth UX & All 3 Editorial Dashboards *(Execution: Native)*

**Deliverable:** Clickable browser prototype of the public Landing page, Sign-in, Onboarding, Demo Mode role switcher + Mail Inspector, and all 3 Editorial Dashboards (`Student`, `Faculty`, `Staff`) completely free of 4-card AI slop, wired to a typed Repository Contract (`src/lib/data/`).

### File Structure (Phase 1)
- `src/lib/types/domain.ts`
- `src/lib/data/repository.ts`, `src/lib/data/demo-store.ts`, `src/lib/data/seed-fixtures.ts`
- `src/components/demo/DemoToolbar.tsx`, `src/components/demo/DemoMailInspector.tsx`
- `src/components/patterns/RoleBannerHeader.tsx`, `src/components/patterns/DashboardSpotlight.tsx`
- `src/app/page.tsx` (`00 Landing`)
- `src/app/signin/page.tsx` (`01 Sign in`), `src/app/onboarding/page.tsx` (`01b Onboarding`), `src/app/pending-verification/page.tsx`
- `src/app/(portal)/student/layout.tsx`, `src/app/(portal)/student/page.tsx`, `src/app/(portal)/student/loading.tsx`
- `src/app/(portal)/faculty/layout.tsx`, `src/app/(portal)/faculty/page.tsx`, `src/app/(portal)/faculty/loading.tsx`
- `src/app/(portal)/staff/layout.tsx`, `src/app/(portal)/staff/page.tsx`, `src/app/(portal)/staff/loading.tsx`
- `tests/unit/demo-store.test.ts`
- `docs/methodology/phase-logs/phase-1.md`

### Interfaces Produced (Phase 1)
- `ResearchBridgeRepository` interface in `src/lib/data/repository.ts` (typed async methods for profiles, postings, eligibility inputs, applications, proposals, ongoing students, channels, notifications, and demo mail; backed by `DemoStoreRepository` in Phases 1-3 and `DrizzleRepository` in Phase 4)
- `getRepository(): Promise<ResearchBridgeRepository>` in `src/lib/data/index.ts`

### Tasks (Phase 1)

- [ ] **Task 1.1: Define Domain Types, Repository Contract & Stateful Demo Fixtures**
  - Step 1: Write `tests/unit/demo-store.test.ts` testing isolated demo state reads, role switching (`student` / `faculty` / `staff`), and 1-click reset restoring deterministic IUB CSE fixtures.
  - Step 2: Run test to verify failure.
  - Step 3: Create `src/lib/types/domain.ts`, `src/lib/data/repository.ts`, `src/lib/data/seed-fixtures.ts` (curated IUB CSE skills w/ aliases, courses, realistic faculty Dr. Farhana Hossain, Dr. Nusrat Jahan, Dr. Mahbub Alam, student Tahsin Ahmed, staff Nabila Islam, sample postings w/ attached circular PDF metadata, applications, proposals, channels), and `src/lib/data/demo-store.ts` + `DemoToolbar.tsx` + `DemoMailInspector.tsx`.
  - Step 4: Run `pnpm test && pnpm typecheck` -> PASS.
  - Step 5: Commit (`feat: add repository contract and stateful IUB CSE demo store`).

- [ ] **Task 1.2: Craft `00 Landing`, `01 Sign in`, and `01b Onboarding`**
  - Step 1: Apply `/design-taste-frontend` + `/brand` rules to build `src/app/page.tsx` (`00 Landing`): editorial `Newsreader` hero ("Find your next research project, or the student to build it with"), real live `app-frame` preview of ResearchBridge workspace/matching UI (never generic stock slop), 3 concise IUB workflow pillars, live open-postings teaser cards, clear `Continue with IUB Google Account` and `Browse open projects` CTAs, equal content edges, zero em dashes.
  - Step 2: Build `src/app/signin/page.tsx` (`Continue with IUB Google Account` `@iub.edu.bd` primary button + gated Demo Quick-Login cards for `Student`, `Faculty`, `Staff`), `src/app/onboarding/page.tsx` (auto-extracted 7-digit IUB ID preview, semester, CGPA, curated skills, weekly hours), and `src/app/pending-verification/page.tsx`.
  - Step 3: Verify `pnpm typecheck && pnpm check:tokens && pnpm build`.
  - Step 4: Commit (`feat: build editorial landing, sign-in, and onboarding screens`).

- [ ] **Task 1.3: Build All 3 Anti-Slop Editorial Dashboards (`Student`, `Faculty`, `Staff`)**
  - Step 1: Design `RoleBannerHeader.tsx` and dashboard layouts strictly **banning 4-KPI-card grids**:
    - **Student Home (`/student`):** Prominent `Student · CSE` role badge + greeting; 1 primary Focus Spotlight card (e.g., active channel / pending meeting offer, or for a new student a guided Next Step card); 1 compact Skill-Matched Highlights band; live matched opportunities list with skeleton `<Suspense>` boundaries; right-rail purposeful fillers (Profile Readiness checklist + Upcoming Deadlines so zero awkward voids appear).
    - **Faculty Home (`/faculty`):** Prominent `Faculty Supervisor · CSE` role badge; live availability switches (`Accepting applicants`, `Open to idea proposals`); high-signal `Needs your attention` priority queue (grouped unread applicants + pitched ideas with clear large typography); active ongoing & accepted student channels preview + upcoming meetings filler.
    - **Staff Home (`/staff`):** Prominent `Department Staff · CSE Office` role badge; priority `Waiting on faculty (5+ days)` follow-up list; recent faculty requests & proxy-posting activity; quick `Post for a faculty member` CTA.
  - Step 2: Add `loading.tsx` skeleton routes for `/student`, `/faculty`, and `/staff`.
  - Step 3: Run `pnpm typecheck && pnpm lint && pnpm check:tokens && pnpm test` -> PASS.
  - Step 4: Run **`/impeccable` (`critique`, `typeset`, `layout`, `polish`, `adapt`)** across Landing, Sign-in, and all 3 Dashboards at `1440px`, `768px`, and `390px` in Light, Dark, and High-Contrast modes; fix all findings; record `docs/methodology/phase-logs/phase-1.md`.
  - Step 5: Commit (`feat: add anti-slop editorial dashboards and Phase 1 impeccable audit`).
  - **User Visual Checkpoint:** Present rendered Landing and all 3 Dashboards to the user for visual approval before Phase 2 subagent fan-out.

---

## Phase 2: Student Core Flows, Eligibility Engine & Revamped Idea Proposal *(Execution: Subagent-Driven)*

**Deliverable:** Every Student workflow functional in-browser with transparent system-side criteria verification and a completely redesigned single-faculty-targeted `Propose an Idea` wizard.

### File Structure (Phase 2)
- `src/lib/eligibility/evaluate.ts`, `src/lib/validators/url.ts`, `src/lib/validators/profile.ts`
- `src/components/patterns/PostingCard.tsx`, `EligibilityBreakdownCard.tsx`, `FilterableList.tsx`, `StatusTimeline.tsx`
- `src/app/(portal)/student/profile/page.tsx`, `actions.ts`
- `src/app/(portal)/student/browse/page.tsx`, `loading.tsx`
- `src/app/(portal)/student/projects/[postingId]/page.tsx`, `loading.tsx`
- `src/app/(portal)/student/projects/[postingId]/apply/page.tsx`, `actions.ts`
- `src/app/(portal)/student/applications/page.tsx`, `actions.ts`
- `src/app/(portal)/student/proposals/new/page.tsx`, `actions.ts`
- `src/app/(portal)/student/proposals/page.tsx`, `actions.ts`
- `tests/unit/eligibility-evaluate.test.ts`, `tests/unit/url-validator.test.ts`, `tests/unit/proposal-targeting.test.ts`
- `docs/methodology/phase-logs/phase-2.md`

### Interfaces Produced (Phase 2)
- `evaluateEligibility(student: StudentEligibilityInput, posting: PostingEligibilityInput): EligibilityResult` returning `{ score: number; tier: 'eligible' | 'partial' | 'unmet'; criteria: EligibilityCriterion[]; missingRequired: string[]; summary: string }`
- `validateSafeHttpsUrl(raw: string): { ok: true; url: string; host: string } | { ok: false; message: string }`
- `<EligibilityBreakdownCard result={EligibilityResult} viewer="student" | "faculty" />`

### Tasks (Phase 2 - Subagent-Driven)

- [ ] **Task 2.1: Deterministic System-Side Eligibility Engine & URL Validator**
  - Step 1: Write `tests/unit/eligibility-evaluate.test.ts` (testing exact CGPA boundary `3.00`, missing required course `CSE 317`, `2/3` required skills + `1` preferred skill, weekly hours shortfall, and unconstrained postings) and `tests/unit/url-validator.test.ts` (rejecting `javascript:`, `http:`, malformed strings; accepting `https://drive.google.com/...`).
  - Step 2: Run tests -> FAIL.
  - Step 3: Implement `src/lib/eligibility/evaluate.ts`, `src/lib/validators/url.ts`, and `EligibilityBreakdownCard.tsx` (color + Lucide icon + crisp text breakdown per criterion).
  - Step 4: Run `pnpm test && pnpm typecheck` -> PASS.
  - Step 5: Commit (`feat: add deterministic eligibility engine and URL validator`).

- [ ] **Task 2.2: Student Profile (`S14`), Browse (`S2`) & Project Details w/ Circular Download (`S3`)**
  - Step 1: Build `src/lib/validators/profile.ts`, `/student/profile` (`AppSkillMultiSelect`, courses multi-select, CGPA/semester/hours/availability, validated links, profile readiness meter), `PostingCard.tsx`, `FilterableList.tsx`, `/student/browse` (search, multi-facet filters, sort by `Best eligibility match` / `Deadline soon` / `Newest`, bookmark toggles, pagination, `loading.tsx`), and `/student/projects/[postingId]` (full facts, `EligibilityBreakdownCard`, original **Circular PDF download card** when attached, Save, `Apply now`, Faculty card with `Propose your own idea`).
  - Step 2: Run `pnpm typecheck && pnpm lint && pnpm check:tokens` -> PASS.
  - Step 3: Commit (`feat: build student profile, browse filters, and project details`).

- [ ] **Task 2.3: Student Apply (`S4`) w/ Criteria Pre-Flight & My Applications (`S5`)**
  - Step 1: Build `/student/projects/[postingId]/apply` showing live `EligibilityBreakdownCard` (if `tier !== 'eligible'`, displays a calm inline notice explaining which criteria are unmet and that the application can still be submitted for faculty **Exceptional Enrolment** consideration), auto-attached profile preview, motivation, relevant experience, validated CV URL, weekly hours, commitment checkbox -> confirmation view.
  - Step 2: Build `StatusTimeline.tsx` and `/student/applications` (filter tabs, responsive `AppTable`/cards, `Open communication channel` when Accepted, `See message` when Declined, `Withdraw` with `ConfirmActionDialog` while pending).
  - Step 3: Run `pnpm typecheck && pnpm lint && pnpm check:tokens` -> PASS.
  - Step 4: Commit (`feat: build student application flow and status timeline`).

- [ ] **Task 2.4: Completely Revamped `Propose an Idea` (`S6`) & `My Proposals` (`S7`)**
  - Step 1: Write `tests/unit/proposal-targeting.test.ts` verifying a proposal locks to exactly ONE chosen faculty who has `acceptingProposals === true`, blocks duplicate active submissions for the same draft, and unlocks cloning to another faculty only after decline.
  - Step 2: Build `/student/proposals/new` as a completely reimagined 3-step guided composer:
    - **Step 1 (Choose Target Faculty):** Searchable, filterable Faculty Directory cards (research interests, availability badge `Open to ideas` / `Not taking ideas right now`, typical reply cue) enforcing single-faculty selection.
    - **Step 2 (Craft Your Idea):** Clean progressive form (title, problem, approach, expected outcome, optional teammates by 7-digit IUB ID, validated supporting link, interactive weekly availability grid) with auto-saved draft indicator (`Draft saved` per Nielsen H-1).
    - **Step 3 (Review & Send):** Clear summary showing exact recipient ("This proposal will be sent privately to Dr. Nusrat Jahan only") + `Send to [Faculty]`.
  - Step 3: Build `/student/proposals` (`StatusTimeline`, `Confirm meeting` / `Ask for another time`, `Open communication channel` on acceptance, `Send to another faculty member` clone flow on decline).
  - Step 4: Run `pnpm test && pnpm typecheck && pnpm lint && pnpm check:tokens` -> PASS.
  - Step 5: Run **`/impeccable` critique & `axe-core` audit** across all Phase 2 Student screens; fix all findings; write `docs/methodology/phase-logs/phase-2.md`.
  - Step 6: Commit (`feat: revamp idea proposal flow and complete Phase 2 impeccable audit`).

---

## Phase 3: Faculty, Staff & Communication Channel Frontend Flows *(Execution: Subagent-Driven)*

**Deliverable:** All Faculty, Staff, Ongoing Student Intake, Communication Channel, and Notification interfaces built and verified in-browser, including the Faculty-only AI PDF Circular Import Review Studio (HCI Section 9 `G1`-`G11`).

### File Structure (Phase 3)
- `src/lib/ai/circular-schema.ts`, `src/lib/validators/posting.ts`
- `src/components/postings/PostingEditorForm.tsx`, `src/components/postings/PdfCircularImportPanel.tsx`
- `src/components/patterns/ReviewChecklistPanel.tsx`
- `src/app/(portal)/faculty/postings/page.tsx`, `new/page.tsx`, `[postingId]/edit/page.tsx`, `actions.ts`
- `src/app/(portal)/faculty/applicants/page.tsx`, `[appId]/page.tsx`, `actions.ts`
- `src/app/(portal)/faculty/proposals/page.tsx`, `[propId]/schedule/page.tsx`, `actions.ts`
- `src/app/(portal)/faculty/students/page.tsx`, `actions.ts` (Ongoing Research Students Intake)
- `src/app/(portal)/staff/post-for-faculty/page.tsx`, `actions.ts`
- `src/app/(portal)/staff/postings/page.tsx`, `src/app/(portal)/staff/applicants/page.tsx`, `actions.ts`
- `src/app/(portal)/student/channels/page.tsx`, `src/app/(portal)/faculty/channels/page.tsx`
- `src/app/(portal)/channels/[projectId]/page.tsx`, `loading.tsx`, `actions.ts`
- `src/app/(portal)/notifications/page.tsx`, `actions.ts`
- `tests/unit/circular-schema.test.ts`
- `docs/methodology/phase-logs/phase-3.md`

### Interfaces Produced (Phase 3)
- `CircularExtractionResult` Zod schema in `src/lib/ai/circular-schema.ts` (extracted posting fields + per-field `confidence: 'high' | 'medium' | 'low' | 'not_found'` and `sourceQuote`)
- `<PostingEditorForm mode="faculty" | "staff" initialData? onSubmit />`
- `<PdfCircularImportPanel onApplyDraft={(result, circularFile) => void} />` (Faculty-only)

### Tasks (Phase 3 - Subagent-Driven)

- [ ] **Task 3.1: Faculty Postings (`F2`, `F3`) + AI PDF Circular Import Review Studio**
  - Step 1: Write `tests/unit/circular-schema.test.ts` validating `CircularExtractionResult` schema parsing, missing-field handling (`not_found`), and curated skill/course normalization.
  - Step 2: Build `PostingEditorForm.tsx` (shared form with live `PostingCard` preview), `PdfCircularImportPanel.tsx` (Faculty-only drag/click `.pdf` uploader `<= 10 MB`, cancelable progress UI per Nielsen H-3, HCI `G1` scope banner, `G2` per-field confidence pills & "Not found in circular" prompts, `G11` source-quote popover, `G8` 1-click discard/reset, `G9` inline editable fields before Publish, wired to demo sample extractor until Phase 4 connects live Gemini), `/faculty/postings` (`F2`), and `/faculty/postings/new` + `[postingId]/edit` (`F3`).
  - Step 3: Run `pnpm test && pnpm typecheck && pnpm lint && pnpm check:tokens` -> PASS.
  - Step 4: Commit (`feat: add faculty posting editor and HCI-compliant PDF circular import UI`).

- [ ] **Task 3.2: Faculty Applicants (`F4`, `F5`) w/ Exceptional Enrolment & Faculty Proposals (`F6`, `F7`)**
  - Step 1: Build `ReviewChecklistPanel.tsx`, `/faculty/applicants` (posting filter, status tabs, sort by **Eligibility Match %**, explicit tier badge `Meets criteria` / `Partial` / `Missing required`), and `/faculty/applicants/[appId]` (`EligibilityBreakdownCard`, profile + answers + links, `Shortlist`, `Decline` confirm dialog, standard `Accept` confirm dialog when `tier === 'eligible'`, and **"Accept via Exceptional Enrolment"** dialog requiring non-empty faculty rationale when `tier !== 'eligible'`).
  - Step 2: Build `/faculty/proposals` (`F6`: strictly showing proposals addressed to this faculty) and `/faculty/proposals/[propId]/schedule` (`F7`: highlights student's free days, date/time/duration/in-person-or-online/room-or-URL, message, post-meeting `Accept & open channel` / `Decline`).
  - Step 3: Run `pnpm typecheck && pnpm lint && pnpm check:tokens` -> PASS.
  - Step 4: Commit (`feat: build faculty applicant review, exceptional enrolment, and proposal scheduling`).

- [ ] **Task 3.3: Faculty Ongoing Research Students Intake (`/faculty/students`) & Staff Portal (`/staff/*`)**
  - Step 1: Build `/faculty/students`: unified roster of active research students (`Accepted Application`, `Exceptional Enrolment`, `Accepted Proposal`, `Ongoing Research`) plus **"Add Ongoing Student"** drawer (7-digit IUB ID or `@iub.edu.bd` email, optional name if not yet signed in, project title, type, current stage, start semester, notes) creating an active `projects` channel immediately.
  - Step 2: Build `/staff/post-for-faculty` (Faculty selector including pre-invited faculty, intake channel `Email`/`In person`, reference note, email-copy toggle, live `PostingCard` preview; **no AI PDF import**), `/staff/postings`, and `/staff/applicants` (read-only waiting-age list + `Mark faculty updated` audit action; Accept/Decline strictly omitted).
  - Step 3: Run `pnpm typecheck && pnpm lint && pnpm check:tokens` -> PASS.
  - Step 4: Commit (`feat: add ongoing research student intake and staff proxy portal`).

- [ ] **Task 3.4: Lightweight Communication Channel & Shared Notifications Center**
  - Step 1: Build `/student/channels`, `/faculty/channels`, and `/channels/[projectId]` (participant header w/ origin badge e.g. `Exceptional Enrolment`, chronological message thread with optimistic send + refresh, collapsible side panel with **Pinned External Links** [`https:` validated] and **Quick Meeting Decisions** scratchpad, plus clean placeholder card noting v2 Workspace Milestones/Tasks expansion).
  - Step 2: Build `/notifications` (`S15`: category tabs `All`, `Applications`, `Proposals`, `Channels`, mark read / mark all read, direct deep links).
  - Step 3: Run `pnpm typecheck && pnpm lint && pnpm check:tokens && pnpm test` -> PASS.
  - Step 4: Run **`/impeccable` critique & `axe-core` audit** across all Phase 3 screens (Faculty, Staff, Channels, Notifications); fix all findings; write `docs/methodology/phase-logs/phase-3.md`.
  - Step 5: Commit (`feat: add faculty-student communication channel, notifications, and Phase 3 audit`).

---

## Phase 4: Production Backend, Supabase Postgres/Storage, Better Auth & Live Gemini PDF API *(Execution: Subagent-Driven)*

**Deliverable:** Live Supabase Postgres + Drizzle ORM, Better Auth (`@iub.edu.bd` Google OAuth + invited ongoing student auto-bind), centralized RBAC guards, isolated `demoSessionId` Demo Mode, Supabase Storage (`posting-circulars`), live Gemini 2.5 Flash PDF Circular API (Faculty-only), and Resend email dispatcher.

### File Structure (Phase 4)
- `src/lib/env.ts`
- `src/db/index.ts`, `drizzle.config.ts`
- `src/db/schema/`: `auth.ts`, `users.ts`, `catalog.ts`, `postings.ts`, `applications.ts`, `proposals.ts`, `projects.ts`, `system.ts`, `index.ts`
- `src/db/seed/catalog.ts`, `src/db/seed/demo-fixtures.ts`, `scripts/provision-staff.ts`
- `src/lib/auth/auth.ts`, `src/lib/auth/client.ts`, `src/lib/auth/guards.ts`, `src/lib/demo/session.ts`
- `src/lib/storage/circulars.ts`, `src/lib/ai/extract-circular.ts`
- `src/lib/notifications/dispatch.ts`, `src/lib/email/resend.ts`
- `src/lib/data/drizzle-repository.ts`
- `src/app/api/auth/[...all]/route.ts`, `src/app/api/demo/switch-role/route.ts`, `src/app/api/demo/reset/route.ts`, `src/app/api/demo/emails/route.ts`, `src/app/api/postings/import-pdf/route.ts`, `src/app/api/postings/[postingId]/circular/route.ts`
- `tests/unit/env-safety.test.ts`, `tests/unit/rbac-guards.test.ts`, `tests/unit/application-accept-tx.test.ts`, `tests/unit/extract-circular.test.ts`, `tests/unit/ongoing-student-bind.test.ts`, `tests/unit/demo-isolation.test.ts`
- `docs/methodology/phase-logs/phase-4.md`

### Interfaces Produced (Phase 4)
- `requireSession(): Promise<SessionContext>`
- `requireRole(allowedRoles: UserRole[]): Promise<SessionContext>`
- `requireProjectMember(projectId: string): Promise<{ session: SessionContext; member: ProjectMember }>`
- `assertNoSelfApproval(actorId: string, participants: { studentIds: string[]; supervisorIds?: string[] }): void`
- `POST /api/postings/import-pdf` -> `200 { draft, fieldMeta, circularFile: { path, name } }` | `400 | 403 | 413 | 429`
- `GET /api/postings/[postingId]/circular` -> `302` signed URL or streamed PDF (`401`/`403`/`404`)

### Tasks (Phase 4 - Subagent-Driven)

- [ ] **Task 4.1: Env Guard, Drizzle Schema (`port 6543` runtime / `5432` migrations) & Catalog/Demo Seeders**
  - Step 1: Write `tests/unit/env-safety.test.ts` asserting `validateEnv()` throws immediately when `DEMO_MODE=true` and `APP_ENV=pilot`.
  - Step 2: Run test -> FAIL.
  - Step 3: Implement `src/lib/env.ts`, `src/db/index.ts` (`prepare: false`), `drizzle.config.ts`, all `src/db/schema/*.ts` tables, `src/db/seed/catalog.ts` (~90 canonical IUB CSE skills + courses), `src/db/seed/demo-fixtures.ts`, and `scripts/provision-staff.ts`.
  - Step 4: Run `pnpm test && pnpm typecheck` -> PASS.
  - Step 5: Commit (`feat: add Drizzle schema, Supavisor pooling, and IUB CSE seeders`).

- [ ] **Task 4.2: Better Auth (`@iub.edu.bd`), Line-1 RBAC Guards & Isolated Demo Session Middleware**
  - Step 1: Write `tests/unit/rbac-guards.test.ts`, `tests/unit/demo-isolation.test.ts`, and `tests/unit/ongoing-student-bind.test.ts` (testing Staff `403` on Faculty endpoints, `assertNoSelfApproval` rejection, distinct `demoSessionId` isolation, and auto-binding pre-invited `2210345@iub.edu.bd` ongoing student on first OAuth sign-in).
  - Step 2: Run tests -> FAIL.
  - Step 3: Implement `src/lib/auth/auth.ts`, `src/lib/auth/client.ts`, `src/lib/auth/guards.ts`, `src/lib/demo/session.ts`, and `/api/auth/[...all]`, `/api/demo/switch-role`, `/api/demo/reset`, `/api/demo/emails`.
  - Step 4: Run `pnpm test && pnpm typecheck` -> PASS.
  - Step 5: Commit (`feat: wire Better Auth Google OAuth, RBAC guards, and isolated demo sessions`).

- [ ] **Task 4.3: Supabase Storage (`posting-circulars`) & Live Gemini 2.5 Flash PDF Extraction API**
  - Step 1: Write `tests/unit/extract-circular.test.ts` (mocking `@ai-sdk/google` `generateObject`, verifying `%PDF-` magic-byte check, `> 10 MB` -> `413`, Staff/Student -> `403`, and Gemini `429` graceful fallback).
  - Step 2: Run test -> FAIL.
  - Step 3: Implement `src/lib/storage/circulars.ts`, `src/lib/ai/extract-circular.ts`, `src/app/api/postings/import-pdf/route.ts`, and `src/app/api/postings/[postingId]/circular/route.ts`, and connect `PdfCircularImportPanel` + `S3 Project Details` download card to the live endpoints.
  - Step 4: Run `pnpm test && pnpm typecheck` -> PASS.
  - Step 5: Commit (`feat: integrate Gemini 2.5 Flash PDF extraction and Supabase Storage circulars`).

- [ ] **Task 4.4: Production `DrizzleRepository`, Atomic Transactions & Resend / Demo Mail Dispatcher**
  - Step 1: Write `tests/unit/application-accept-tx.test.ts` verifying `SELECT ... FOR UPDATE` atomic openings lock, automatic `filled` transition, and server-side rejection of Exceptional Enrolment without `exceptionalReason`.
  - Step 2: Implement `src/lib/data/drizzle-repository.ts`, `src/lib/notifications/dispatch.ts`, and `src/lib/email/resend.ts` (hard-blocked when `DEMO_MODE=true`, writing HTML + plain-text + deep links into `demo_emails`), and wire `getRepository()` to switch cleanly from demo store to Drizzle.
  - Step 3: Run `pnpm typecheck && pnpm lint && pnpm check:tokens && pnpm test` -> all green.
  - Step 4: Write `docs/methodology/phase-logs/phase-4.md`.
  - Step 5: Commit (`feat: wire production Drizzle repository, atomic accept, and Resend/Demo mail`).

---

## Phase 5: Cross-Role E2E Verification, Final `/impeccable` Polish & Report Package *(Execution: Subagent-Driven)*

**Deliverable:** Full Playwright + `@axe-core/playwright` verification across all 5 cross-role user journeys, Light/Dark/High-Contrast + mobile breakpoints, final `/impeccable` pass, and report-ready methodology summary.

### File Structure (Phase 5)
- `tests/e2e/student-apply-accept-channel.spec.ts`
- `tests/e2e/exceptional-enrolment.spec.ts`
- `tests/e2e/pdf-circular-import.spec.ts`
- `tests/e2e/idea-proposal-targeting.spec.ts`
- `tests/e2e/staff-proxy-and-ongoing.spec.ts`
- `docs/methodology/phase-logs/phase-5.md`
- `docs/methodology/FINAL-REPORT-SUMMARY.md`

### Tasks (Phase 5 - Subagent-Driven)

- [ ] **Task 5.1: Write & Run All 5 Cross-Role Playwright + `@axe-core/playwright` Suites**
  - Step 1: Implement all 5 E2E specs covering Demo Mode isolation, Student Apply + Eligibility + Faculty Accept + Channel messaging, Exceptional Enrolment rationale flow, Faculty PDF upload + review + Student download, Revamped Idea Proposal -> Meeting -> Channel, and Staff Proxy-Post (w/ Demo Mail Inspector) + Ongoing Student Intake.
  - Step 2: Run each suite against `light`, `dark`, `high-contrast`, desktop (`1280px`) and mobile (`390px`) with `@axe-core/playwright` asserting `0` serious/critical WCAG violations.
  - Step 3: Fix any functional, keyboard-focus, or contrast regressions and re-run until green.
  - Step 4: Commit (`test: add 5 cross-role Playwright and axe-core E2E suites`).

- [ ] **Task 5.2: Final `/impeccable` Audit, Polish, Harden & Report Compilation**
  - Step 1: Run `/impeccable` (`audit`, `polish`, `harden`, `optimize`) across all key routes (`00 Landing`, `Student/Faculty/Staff Home`, `Propose an Idea`, `Applicant Details`, `PDF Import Studio`, `Communication Channel`).
  - Step 2: Run full CI gate: `pnpm typecheck && pnpm lint && pnpm check:tokens && pnpm test && pnpm test:e2e` -> verify `0` failures.
  - Step 3: Write `docs/methodology/phase-logs/phase-5.md` and compile `docs/methodology/FINAL-REPORT-SUMMARY.md` (methodology narrative, HCI compliance matrix with concrete file/test evidence, `/impeccable` iteration log, and test metrics).
  - Step 4: Commit (`docs: finalize Phase 5 verification and academic report methodology summary`).

---

## Re-Plan If

Stop execution and hand back to re-plan if any of the following occur:
1. HeroUI v3 (`@heroui/react` v3) compound component behavior or `@heroui/styles` Tailwind v4 cascade conflicts with `src/styles/tokens/` overrides in Phase 0.
2. User requests visual direction changes at the Phase 1 Dashboard & Landing checkpoint before Phase 2 subagent fan-out.
3. Supabase project credentials, Storage bucket permissions, or `GOOGLE_GENERATIVE_AI_API_KEY` are unavailable when entering Phase 4 (in which case we decide between provisioning via Supabase MCP vs. keeping Demo Mode active while deferring live cloud bindings).
4. Any `/impeccable` gate surfaces a cross-cutting structural defect requiring updates to `AppShell` or shared layout primitives.

---

## GitHub Tracking Map (Milestones, Issues & Kanban)

* **Kanban Board:** [ResearchBridge Kanban](https://github.com/users/mikealvarez9999/projects/1) (`Project ID: PVT_kwHOBIB8A84BvYup`)
* **Status Field:** `PVTSSF_lAHOBIB8A84BvYupzhtZIt0` (`Todo: f75ad846`, `In Progress: 47fc9ee4`, `Done: 98236657`)
* **Workflow Convention:** Move an issue to `In Progress` via `gh project item-edit` when starting the task, and include `Closes #N` in the final commit message for that task so GitHub closes the issue and moves the Kanban card to `Done` automatically.

| Task ID | Issue | Milestone | Summary |
| :--- | :--- | :--- | :--- |
| `0.1` | `#1` | Phase 0: Foundation & Design System | Install `pnpm` & scaffold Next.js, HeroUI v3, Tailwind v4, and test tooling |
| `0.2` | `#2` | Phase 0: Foundation & Design System | Implement 3-layer IUB design tokens (Light, Dark, High-Contrast) & token CI check |
| `0.3` | `#3` | Phase 0: Foundation & Design System | Build Shneiderman error mapper, HeroUI v3 HCI wrappers & geometry-matched skeletons |
| `0.4` | `#4` | Phase 0: Foundation & Design System | Build animated collapsible `AppShell`, `EmptyStateCard`, `/design-system-audit` & Phase 0 gate |
| `1.1` | `#5` | Phase 1: Landing, Auth UX & Editorial Dashboards | Define domain types, `ResearchBridgeRepository` contract & stateful IUB CSE demo store |
| `1.2` | `#6` | Phase 1: Landing, Auth UX & Editorial Dashboards | Craft editorial `00 Landing`, `01 Sign in` & `01b Onboarding` screens |
| `1.3` | `#7` | Phase 1: Landing, Auth UX & Editorial Dashboards | Build all 3 anti-slop editorial dashboards (Student, Faculty, Staff) & Phase 1 gate |
| `2.1` | `#8` | Phase 2: Student Flows, Eligibility & Idea Proposal | Implement deterministic system-side eligibility engine & `https:` URL validator |
| `2.2` | `#9` | Phase 2: Student Flows, Eligibility & Idea Proposal | Build Student Profile (`S14`), Browse (`S2`) & Project Details w/ Circular Download (`S3`) |
| `2.3` | `#10` | Phase 2: Student Flows, Eligibility & Idea Proposal | Build Student Apply (`S4`) w/ eligibility pre-flight & My Applications (`S5`) |
| `2.4` | `#11` | Phase 2: Student Flows, Eligibility & Idea Proposal | Revamp 3-step faculty-targeted Propose an Idea (`S6`), My Proposals (`S7`) & Phase 2 gate |
| `3.1` | `#12` | Phase 3: Faculty, Staff & Communication Channel | Build Faculty Postings (`F2`/`F3`) & Faculty-only AI PDF Circular Import Studio (`HCI G1-G11`) |
| `3.2` | `#13` | Phase 3: Faculty, Staff & Communication Channel | Build Faculty Applicants (`F4`/`F5`) w/ Exceptional Enrolment & Faculty Proposals (`F6`/`F7`) |
| `3.3` | `#14` | Phase 3: Faculty, Staff & Communication Channel | Build Faculty Ongoing Research Students Intake & Staff Proxy-Posting Portal |
| `3.4` | `#15` | Phase 3: Faculty, Staff & Communication Channel | Build Faculty-Student Communication Channel, Notifications Center (`S15`) & Phase 3 gate |
| `4.1` | `#16` | Phase 4: Production Backend, Auth, Storage & Gemini PDF | Configure env safety guard, Drizzle ORM schema (Supavisor `6543`) & IUB CSE seeders |
| `4.2` | `#17` | Phase 4: Production Backend, Auth, Storage & Gemini PDF | Wire Better Auth (`@iub.edu.bd` Google OAuth), line-1 RBAC guards & isolated `demoSessionId` |
| `4.3` | `#18` | Phase 4: Production Backend, Auth, Storage & Gemini PDF | Integrate Supabase Storage (`posting-circulars`) & live Gemini 2.5 Flash PDF extraction API |
| `4.4` | `#19` | Phase 4: Production Backend, Auth, Storage & Gemini PDF | Wire production `DrizzleRepository`, atomic `SELECT ... FOR UPDATE` accept & Resend/Demo Mail |
| `5.1` | `#20` | Phase 5: E2E Verification, Impeccable Polish & Report | Implement & pass all 5 cross-role Playwright + `axe-core` E2E suites (3 themes + mobile) |
| `5.2` | `#21` | Phase 5: E2E Verification, Impeccable Polish & Report | Run final `/impeccable` audit/polish pass & compile `FINAL-REPORT-SUMMARY.md` |
