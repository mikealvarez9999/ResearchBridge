# ResearchBridge Development Methodology & Design Log

This document records the engineering and Human-Computer Interaction (HCI) methodology used to design, build, verify, and refine **ResearchBridge** for the Department of Computer Science and Engineering (CSE) at Independent University, Bangladesh (IUB). It serves as the living methodological record for our final project report.

---

## 1. Overall Development Methodology: Frontend-First, HCI-Driven Vertical Slicing

ResearchBridge follows an **iterative, frontend-first, HCI-driven vertical methodology** organized into six verifiable phases:

1. **Design Language & HCI Contract First:** Before writing application code, we locked a binding three-layer design token system (`primitive` -> `semantic` -> `component`), institutional IUB Academic visual identity, and formal HCI compliance rules in [hci_principles.md](../../hci_principles.md) covering Don Norman, Steve Krug, Jakob Nielsen (H-1 to H-10), Ben Shneiderman, Emotional & Social Design, Microsoft Inclusive Design, Universal Design, Multimodal Input, and Amershi et al.'s 18 Human-AI Guidelines.
2. **Repository-Abstracted Frontend Delivery (Phases 0-3):** Rather than building backend plumbing in the dark, Phases 0-3 implement the entire user experience against a strictly typed `ResearchBridgeRepository` interface backed by deterministic, stateful IUB CSE demo fixtures. This enables early visual inspection, faculty feedback alignment, and browser accessibility auditing at full fidelity.
3. **Hybrid Native-to-Subagent Execution:**
   * **Phases 0-1 (Native):** Implemented directly in-session to establish consistent design tokens, thin HeroUI v3 wrappers, the animated collapsible `AppShell`, and the three flagship editorial dashboards (`Student`, `Faculty`, `Staff`), followed by a human visual approval checkpoint.
   * **Phases 2-5 (Subagent-Driven):** Implemented via focused, task-scoped subagents with independent code, type-safety, and HCI review gates after every task, accelerating parallel feature delivery without sacrificing architectural consistency.
4. **Drop-In Production Backend Binding (Phase 4):** Replaces the demo store behind `ResearchBridgeRepository` with Supabase PostgreSQL (Drizzle ORM via Supavisor transaction pooler), Better Auth (`@iub.edu.bd` Google OAuth + onboarding), Supabase Storage (`posting-circulars`), Google Gemini 2.5 Flash PDF circular extraction, and Resend transactional email with zero UI rewrites.
5. **Continuous Quality & `/impeccable` Gates:** Every phase concludes with automated checks (`pnpm typecheck`, `pnpm lint`, `pnpm check:tokens`, `Vitest`), `@axe-core/playwright` accessibility scans across Light, Dark, and WCAG AAA High-Contrast modes, a structured `/impeccable` visual critique, and a dated phase log recorded under `docs/methodology/phase-logs/`.

---

## 2. Design & Engineering Toolchain Precedence

To prevent conflicting patterns across UI skill libraries, we enforce a strict precedence hierarchy:

| Layer | Authoritative Standard | Role in ResearchBridge |
| :--- | :--- | :--- |
| **1. Binding Contract** | [AGENTS.md](../../AGENTS.md), [Design Language Spec](../superpowers/specs/2026-12-09-researchbridge-design-language.md), [hci_principles.md](../../hci_principles.md) | Overrides generic skill defaults; mandates HeroUI v3 + Tailwind CSS v4 + `lucide-react` + scoped `motion/react`, zero hardcoded JSX colors, and 3 theme modes. |
| **2. Brand Identity** | `/brand` + IUB Brand Kit | Enforces Sleek Modern IUB Academic identity (`#2F3391` Royal Indigo, `#EDF1FF` Ice-Indigo, `#0B0D1C` Midnight Dark, `#F7941D` Torch Amber, `#812990` Torch Plum `<= 5%`), `Newsreader` + `Manrope` + `JetBrains Mono` + `Noto Sans Bengali`, and calm institutional microcopy. |
| **3. Anti-Slop Layout & UI Craft** | `/design-taste-frontend`, `/ui-ux-pro-max`, `/ui-styling` | Guides editorial layout restraint, visual hierarchy, responsive grids, lazy/skeleton loading, and purposeful empty-state composition (adapted to HeroUI v3 primitives rather than `shadcn/ui`). |
| **4. Continuous Visual Audit** | `/impeccable` (`critique`, `audit`, `polish`, `harden`, `adapt`, `typeset`, `layout`, `animate`) | Evaluates rendered pages at desktop (`1440px`/`1280px`), tablet (`768px`), and mobile (`390px`) after every phase and records concrete before/after refinements. |

---

## 3. Faculty Review Feedback Traceability Matrix

Every critique gathered during faculty review of the initial high-fidelity prototype (`aTWBkaIFdD4mvBjeV3qfXX`) maps directly to an architectural or UI requirement:

| Faculty Feedback Item | Root Issue in Initial Prototype | ResearchBridge v1.1 Solution | Target Phase |
| :--- | :--- | :--- | :--- |
| Avoid generic 4-card KPI dashboard displays | Dense, uniform 4-card rows with small text and generic copy get ignored | Editorial attention-weighted dashboards with 1-2 high-signal focus cards, large scannable figures, and live action queues | Phase 1 |
| Clearly display the current user's role | Role context was buried in tiny sidebar metadata | Prominent Role Indicator badge + header (`Student · CSE`, `Faculty Supervisor · CSE`, `Department Staff · CSE`) in `AppShell` and dashboard headers | Phase 0-1 |
| Add subtle, premium animations (collapsible sidebar) | Static, always-open sidebar felt rigid | Smooth `motion/react` (`LazyMotion` + `reducedMotion="user"`) collapsible sidebar rail + refined transitions | Phase 0 |
| Eliminate large empty spaces | Sparse screens left awkward blank canvas regions | Purposeful fillers (`EmptyStateCard`, Profile Readiness checklist, Upcoming Deadlines/Meetings strip) | Phase 0-1 |
| Add lazy loading & skeleton loading | Abrupt content swaps without progress feedback | `loading.tsx` routes, `<Suspense>` boundaries, geometry-matched shimmer skeletons, and `next/dynamic` overlays | Phase 0-3 |
| System-side criteria verification & match display | Only raw skill tags/percentages shown without checking CGPA, courses, or hours | Deterministic `evaluateEligibility` engine + `EligibilityBreakdownCard` showing per-criterion Pass/Partial/Gap status | Phase 2 |
| Allow faculty to bring midway ongoing students onto the platform | Only supported recruiting new students via postings/proposals | Faculty **Ongoing Research Students Intake** (`/faculty/students`) supporting pre-login IUB ID invites that auto-bind on first OAuth sign-in | Phase 3-4 |
| Allow faculty Exceptional Enrolment override | Rigid requirement matching would block worthy edge-case students | Explicit **Accept via Exceptional Enrolment** workflow requiring documented faculty rationale and audit logging | Phase 3-4 |
| Clarify Staff role (post for busy professors) | Staff purpose and permission boundaries needed explicit scoping | Dedicated `/staff/*` portal for proxy-posting and waiting-applicant follow-ups, with Accept/Decline and AI PDF import blocked server-side | Phase 3-4 |
| Scope Shared Workspace down to a Communication Channel for now | Full workspace (Milestones, Kanban, Defence) exceeds immediate v1 scope | Auto-created lightweight Faculty-Student **Communication Channel** (`/channels/[projectId]`) on acceptance/intake, extensible to v2 workspace tabs | Phase 3-4 |
| Revamp single-faculty-targeted `Propose an Idea` UI | Prototype's single-page proposal UI felt cramped and unclear | Redesigned 3-step guided composer with visual Faculty Directory Picker locked to one chosen faculty, auto-saved drafts, and clear review step | Phase 2 |
| Auto-generate postings from uploaded PDF circulars via AI | Manual re-typing of existing PDF recruitment circulars | Faculty-only **Gemini 2.5 Flash** native PDF extraction + Supabase Storage circular attachment + HCI `G1`-`G11` review-before-publish workflow | Phase 3-4 |

---

## 4. Architectural Decision Records (ADRs)

* **ADR-01 (Frontend-First Repository Abstraction):** Isolating UI from persistence behind `ResearchBridgeRepository` (`src/lib/data/`) lets us iterate on HCI, typography, and `/impeccable` polish immediately in Phases 0-3 without blocking on live cloud credentials, while preserving identical TypeScript contracts for Drizzle in Phase 4.
* **ADR-02 (Google Gemini 2.5 Flash over Groq `openai/gpt-oss-120b` for PDF Circulars):** Groq's `openai/gpt-oss-120b` has no native PDF endpoint and requires external text extraction (failing on scanned or Canva-designed flyers) alongside a tight 8,000 TPM free limit. Gemini 2.5 Flash via `@ai-sdk/google` natively ingests raw PDF binaries (text + tables + layout + scans) on a free tier with `generateObject` Zod schema enforcement. Faculty circulars are non-PII recruitment notices, making the free tier appropriate for v1 while remaining a 1-line provider swap to Vertex AI later.
* **ADR-03 (Supabase Storage for Circular PDFs):** Storing uploaded circular PDFs (`<= 10 MB`, `%PDF-` verified) in `posting-circulars` lets students inspect the original circular on `S3 Project Details`, while scoping Demo Mode uploads under `demo/<demoSessionId>/` preserves strict tester isolation.
* **ADR-04 (Communication Channel as v2 Workspace Foundation):** Modeling `projects`, `project_members`, `channel_messages`, and `channel_links` now satisfies immediate faculty-student coordination while allowing v2 Milestones, Kanban, Meeting Notes, and Senior Project (`CSE 498/499`) tables to attach directly to `projects.id`.
* **ADR-05 (Better Auth Google OAuth + Isolated `demoSessionId` Demo Mode):** Enforces `@iub.edu.bd` domain verification in pilot mode while enabling zero-friction grading and HCI usability testing through an isolated HttpOnly `demoSessionId` sandbox where Resend emails are intercepted into the Demo Mail Inspector.

---

## 5. Phase Logs Index

* **Phase 0:** [phase-logs/phase-0.md](./phase-logs/phase-0.md) *(Completed 2026-12-11: Next.js + HeroUI v3 + Tailwind v4 scaffold, 3-layer IUB tokens, Shneiderman error mapper, 11 UI wrappers, animated `AppShell`, `/design-system-audit` + `axe-core` & `/impeccable` gate passed)*
* **Phase 1:** `docs/methodology/phase-logs/phase-1.md` *(Pending completion of Phase 1)*
* **Phase 2:** `docs/methodology/phase-logs/phase-2.md` *(Pending completion of Phase 2)*
* **Phase 3:** `docs/methodology/phase-logs/phase-3.md` *(Pending completion of Phase 3)*
* **Phase 4:** `docs/methodology/phase-logs/phase-4.md` *(Pending completion of Phase 4)*
* **Phase 5:** `docs/methodology/phase-logs/phase-5.md` *(Pending completion of Phase 5)*
* **Final Report Summary:** `docs/methodology/FINAL-REPORT-SUMMARY.md` *(Compiled at Phase 5)*
