# ResearchBridge: Final Implementation & Methodology Summary

* **Project:** ResearchBridge (IUB CSE Research Discovery, Eligibility Verification, Idea Proposal, Proxy-Posting & Communication Platform)
* **Institution Context:** Department of Computer Science & Engineering, Independent University, Bangladesh (IUB)
* **Completion Date:** 2026-12-11
* **Tech Stack:** Next.js 16.5.1 (App Router, React 19+, TypeScript `strict: true`), Tailwind CSS v4, HeroUI v3 (`@heroui/react` + `@heroui/styles`), `lucide-react`, `next-themes`, `motion/react` (`LazyMotion` + `MotionConfig reducedMotion="user"`), Drizzle ORM + Supabase PostgreSQL (Supavisor `port 6543`, `prepare: false`) + Supabase Storage, Better Auth (`@iub.edu.bd` Google OAuth), Vercel AI SDK (`gemini-2.5-flash`), Resend, Vitest + React Testing Library.

---

## 1. Engineering Methodology Narrative (Phases 0 to 5)

ResearchBridge was built using a **frontend-first, HCI-driven vertical delivery methodology** backed by a typed repository boundary (`ResearchBridgeRepository` in `src/lib/data/repository.ts`) and tracked end-to-end on GitHub Project #1 (`ResearchBridge Kanban`, Issues `#1` through `#21`):

1. **Phase 0 (Design System & Shell Foundation, `#1`-`#4`):** Established the 3-layer CSS token architecture (`primitive.css` -> `semantic.css` -> `component.css`) supporting `Light`, `Dark`, and `High-Contrast` (`2px` borders, zero shadows) themes, strict cascade order in `src/app/globals.css`, automated token enforcement (`scripts/check-tokens.mjs`), Shneiderman-compliant error mapping (`src/lib/errors/user-messages.ts`), thin HeroUI v3 wrappers (`src/components/ui/`), and the animated collapsible `AppShell` (`src/components/patterns/AppShell.tsx`) with `Cmd/Ctrl+K` quick-jump navigation.
2. **Phase 1 (Anti-Slop Landing, Auth UX & Editorial Dashboards, `#5`-`#7`):** Implemented `00 Landing` (`src/app/page.tsx`), `01 Sign in` (`/signin`), `01b Onboarding` (`/onboarding`), `/pending-verification`, Demo Mode role switcher + Mail Inspector (`src/components/demo/`), and attention-weighted editorial dashboards for Student (`/student`), Faculty (`/faculty`), and Staff (`/staff`) without generic 4-card KPI grids.
3. **Phase 2 (Student Flows, Eligibility Engine & Revamped Idea Proposal, `#8`-`#11`):** Built the deterministic eligibility engine (`src/lib/eligibility/evaluate.ts`), `https:`-only URL validator (`src/lib/validators/url.ts`), `EligibilityBreakdownCard`, Student Profile (`/student/profile`), Browse (`/student/browse`), Project Details with circular PDF download (`/student/projects/[postingId]`), criteria-aware Apply (`/student/projects/[postingId]/apply`), My Applications (`/student/applications`), and the 3-step single-faculty-targeted `Propose an Idea` wizard (`/student/proposals/new`) + `/student/proposals`.
4. **Phase 3 (Faculty, Staff, Ongoing Intake & Communication Channels, `#12`-`#15`):** Built Faculty Postings (`/faculty/postings/*`) with the Faculty-only AI PDF Circular Review Studio (`src/components/postings/PdfCircularImportPanel.tsx`), Applicant Review (`/faculty/applicants/*`) with `Exceptional Enrolment`, Proposal Scheduling (`/faculty/proposals/*`), Ongoing Research Students Intake (`/faculty/students`), Staff Proxy-Posting & Read-Only Tracking (`/staff/*`), Communication Channels (`/channels/[projectId]`), and Notifications (`/notifications`).
5. **Phase 4 (Production Backend, Auth, Storage & Live Gemini API, `#16`-`#19`):** Implemented environment safety guards (`src/lib/env.ts`), normalized Drizzle ORM schema (`src/db/schema/`) with Supavisor `port 6543` (`prepare: false`) and 99 curated IUB CSE catalog items (`69` skills + `30` courses), Better Auth (`@iub.edu.bd` Google OAuth + `2210345@iub.edu.bd` pre-invited auto-bind), line-1 RBAC guards (`src/lib/auth/guards.ts`), pure `assertNoSelfApproval` invariants (`src/lib/auth/invariants.ts`), HttpOnly `rb_demo_session` isolation, Supabase Storage + Gemini 2.5 Flash PDF extraction (`POST /api/postings/import-pdf`), and `DrizzleRepository` with `SELECT ... FOR UPDATE` atomic acceptance and Resend Demo-Mode hard-blocking.
6. **Phase 5 (Cross-Role Verification, Final `/impeccable` Audit & Report Package, `#20`-`#21`):** Executed live browser verification across all 5 cross-role journeys, 3 themes, and `390px` mobile viewports, resolved client-created Demo circular PDF download 404s, ran `/impeccable` static audit + browser-surface polish, and verified all CI gates (`typecheck`, `lint`, `check:tokens`, `test`, `build`).

---

## 2. Faculty Review Traceability Evidence

Every requirement surfaced in `ResearchBridge Proposed System for Faculty Review.pdf` is traced directly to implemented modules and tests:

| Faculty Review Addition | Implementation Evidence | Verification Evidence |
|---|---|---|
| **System-side Criteria Verification & Eligibility Display** | `src/lib/eligibility/evaluate.ts`, `src/components/patterns/EligibilityBreakdownCard.tsx`, `/student/projects/[postingId]` & `/apply` | `tests/unit/eligibility-evaluate.test.ts` (`7/7`), Journey 1 & 2 browser checks |
| **Faculty Exceptional Enrolment Override** | `acceptApplication` rationale gate in `src/lib/data/drizzle-repository.ts` & `src/components/faculty/FacultyApplicantDetailClient.tsx` | `tests/unit/application-accept-tx.test.ts` (`5/5`), `tests/unit/faculty-review.test.ts` (`13/13`), Journey 2 browser check |
| **Ongoing Research Students Intake (Midway + Pre-Login Invite)** | `src/components/faculty/AddOngoingStudentDrawer.tsx`, `/faculty/students`, `resolveUserLifecycleOnSignIn` in `src/lib/auth/onboarding.ts` | `tests/unit/ongoing-student-and-staff.test.ts` (`8/8`), `tests/unit/ongoing-student-bind.test.ts` (`4/4`), Journey 5 browser check |
| **Revamped 3-Step Single-Faculty Propose an Idea** | `src/app/(portal)/student/proposals/new/page.tsx` & `StudentProposalNewClient.tsx` (single target faculty lock, draft auto-save, private summary) | `tests/unit/proposal-targeting.test.ts` (`5/5`), Journey 4 browser check |
| **Faculty-Only AI PDF Circular Auto-Import & Student Download** | `POST /api/postings/import-pdf`, `GET /api/postings/[postingId]/circular`, `src/lib/ai/extract-circular.ts`, `src/lib/storage/circulars.ts`, `PdfCircularImportPanel.tsx` | `tests/unit/extract-circular.test.ts` (`6/6`), `tests/unit/circular-schema.test.ts` (`6/6`), Journey 3 browser check |
| **Lightweight Faculty-Student Communication Channel** | `src/app/(portal)/channels/[projectId]/page.tsx`, `src/components/channels/ChannelDetailClient.tsx` (origin badge, thread, `https:` links, meeting notes) | `tests/unit/channel-repository.test.ts` (`6/6`), `tests/unit/channels-and-notifications.test.tsx` (`4/4`), Journeys 1, 2, 4, 5 |
| **Staff Proxy-Posting & Read-Only Tracking** | `/staff/post-for-faculty`, `/staff/postings`, `/staff/applicants` (Accept/Decline omitted; `Mark faculty updated` audit action) | `tests/unit/staff-portal.test.tsx` (`2/2`), `tests/unit/rbac-guards.test.ts` (`6/6`), Journey 5 browser check |

---

## 3. HCI Compliance Matrix (`hci_principles.md`)

| Principle Group | Binding Rule Applied | Concrete Implementation |
|---|---|---|
| **Norman (Visibility, Feedback, Constraints, Consistency)** | Active route highlighted (`aria-current`), immediate loading/toast feedback, step-gated forms, `ConfirmActionDialog` with `16px+` destructive spacing | `AppShell.tsx`, `ToastRegion.tsx` (with `Undo`), `ConfirmActionDialog.tsx`, `PostingEditorForm.tsx` |
| **Krug (Don't Make Me Think & User Tiers)** | Role-tailored dashboards with prominent Role Indicator (`Student · CSE`, `Faculty Supervisor · CSE`, `Department Staff · CSE`) and `Cmd/Ctrl+K` quick-jump | `RoleBannerHeader.tsx`, `AppShell.tsx` command palette, `EmptyStateCard.tsx` |
| **Nielsen H-1 to H-10** | Progress stages (`H-1`), domain terms (`H-2`), cancelable PDF import (`H-3`), unified wrappers (`H-4`), confirm modals (`H-5`), inline checklists (`H-6`), keyboard shortcuts (`H-7`), editorial density (`H-8`), recovery copy (`H-9`), contextual popovers (`H-10`) | `PdfCircularImportPanel.tsx` (AbortController cancel), `InlineHelpPopover.tsx`, `StatusTimeline.tsx` |
| **Shneiderman Error Guidelines** | Zero ALL-CAPS, zero raw HTTP/SQL codes, zero blaming words; early on-blur validation | `src/lib/errors/user-messages.ts` (`tests/unit/user-messages.test.ts`, `6/6`) |
| **Inclusive & Universal Design (Sections 6 & 7)** | Color + Lucide icon + label on every `StatusBadge`; Light/Dark/High-Contrast themes; `44x44px` mobile hit targets; `AppTable` -> `<768px` stacked cards | `StatusBadge.tsx`, `AppTable.tsx`, `src/styles/tokens/semantic.css`, `component.css` |
| **Multimodal & Midas Touch (Section 8)** | Zero hover-only controls; keyboard-accessible popovers and modal focus management | `InlineHelpPopover.tsx`, `AppModal.tsx` (`variant="opaque"`) |
| **Human-AI Interaction `G1`-`G11` (Section 9)** | `G1` scope banner, `G2` per-field confidence + `Not found in circular`, `G3`-`G4` curated catalog mapping, `G7`-`G9` 1-click discard & inline edits, `G10` `429` manual fallback, `G11` `Source quote` popover + mandatory faculty review gate | `PdfCircularImportPanel.tsx`, `src/lib/ai/circular-schema.ts`, `src/app/api/postings/import-pdf/route.ts` |

---

## 4. `/impeccable` Refinement Highlights

* **Phase 0-1:** Eliminated 4-card KPI AI-slop dashboards; established `Newsreader` + `Manrope` + `JetBrains Mono` typographic hierarchy and purposeful right-rail fillers (Profile Readiness & Upcoming Deadlines).
* **Phase 2-3:** Audited student and faculty flows for mobile (`390px`) overflow, keyboard focus visibility, and `StatusBadge` sensory redundancy.
* **Phase 4:** Hardened `AppModal` backdrop opacity (`variant="opaque"`), added `.rb-modal-wide` and `break-all` wrapping in `DemoMailInspector.tsx`, and added top-level `<h1>` landmarks on guard states (`ApplyProjectClient.tsx`).
* **Phase 5:** Verified `impeccable detect --root . --json` returned `0` findings, added `caret-color: var(--accent-primary)` and `color-scheme: dark` browser-surface bindings in `src/styles/tokens/component.css`, and resolved the client-created Demo circular PDF download 404.

---

## 5. Final Verification Metrics

| Check | Command / Tool | Result |
|---|---|---|
| TypeScript Strict Check | `pnpm typecheck` (`tsc --noEmit`) | **PASS** (`0` errors) |
| ESLint | `pnpm lint` (`eslint .`) | **PASS** (`0` errors, `0` warnings) |
| Design Token Audit | `pnpm check:tokens` (`scripts/check-tokens.mjs`) | **PASS** (`0` hardcoded colors in `src/app` and `src/components`) |
| Unit & Component Tests | `pnpm test` (`vitest run`) | **PASS** (`23` test files, `132/132` tests) |
| Production Build | `pnpm build` (`next build` Turbopack) | **PASS** (`36` routes compiled, `30/30` static pages) |
| Static Design Audit | `impeccable detect --root . --json` | **PASS** (`0` findings) |
| Live Cross-Role E2E | Antigravity `browser` subagent on `http://localhost:3000` | **PASS** (5/5 journeys, 3 themes, `390x844` mobile `0px` overflow, `0` HTTP 500s) |
| Em-Dash Compliance | `rg -n "\x{2014}" src/ docs/methodology/` | **PASS** (`0` U+2014 occurrences) |
