# ResearchBridge System Architecture, Domain Contracts & Requirements Specification

* **Version:** 1.1 (Updated 2026-12-11 - Frontend-First Prototype Scope + Faculty Review Additions)
* **Date:** 2026-12-09 (Addendum: 2026-12-11)
* **Status:** Approved Scope Addendum (See Section 9)
* **Author:** mikealvarez9999
* **Companion Documents:**
  * Visual Design Language & HCI Matrix: [2026-12-09-researchbridge-design-language.md](./2026-12-09-researchbridge-design-language.md)
  * Binding HCI Rules: [hci_principles.md](../../../hci_principles.md)
  * Original Proposal Excerpt: [project_overview.txt](../../../project_overview.txt)
  * Agent & Team Guardrails: [AGENTS.md](../../../AGENTS.md)
  * Figma Low-Fidelity Wireframes (Reference Layout/Flow): File key `U1F2E4rnWtverH2hOebm4Q` (32 app screens + Read Me)

---

## 1. Product Intent, Target Reality & Scope

ResearchBridge solves the fragmented discovery, application, supervision, and Senior Project (`CSE 498` / `CSE 499`) coordination problem in the **Department of Computer Science and Engineering (CSE) at Independent University, Bangladesh (IUB)**.

* **Target Deployment Reality:** A **production-first IUB CSE pilot** hosted on Vercel (`APP_ENV=pilot`, `DEMO_MODE=false`, real Supabase Postgres, Google OAuth, and Resend), with an **admin-only isolated Demo Sandbox** (`/admin/demo` passphrase gate -> `/admin/demo/select` persona picker) for safe QA and demonstrations without touching real pilot user data. Static catalogs and the IUB CSE faculty roster are seeded offline via `pnpm db:seed:pilot` rather than inside live page requests.
* **v1 In-Scope:**
  1. All 32 Figma wireframe screens (`00`-`01`, `S1`-`S15`, `F1`-`F9`, `A1`-`A6`) adapted for Google OAuth (`@iub.edu.bd`) + first-login onboarding + Demo Mode.
  2. Full design and functionality for the 4 workspace tabs lacking dedicated wireframe screens (`Milestones`, `Meeting notes`, `Files & links`, `Members`).
  3. Full functional workflows for all 4 **S13 Senior Project procedures** (Progress report submissions, Mid-term evaluation, Defence scheduling, Final report & clearance) using structured forms, validated external URLs (Overleaf/Google Drive), and existing Faculty accounts as committee/panel evaluators.
  4. Lightweight **Committee Evaluations** entry point on `F1 Faculty home` for Faculty assigned to defence panels.
  5. DB-backed in-app notification center + Resend transactional email for high-signal events (intercepted into Demo Mail Inspector in Demo Mode).
* **v1 Explicit Non-Goals (Deferred to v2):**
  * **AI-assisted recommendations** (mentioned in `project_overview.txt`): Intentionally deferred under [hci_principles.md](../../../hci_principles.md) Section 9 ("verify when to AI vs. not to AI"). Replaced in v1 with transparent, deterministic skill matching backed by a curated IUB CSE taxonomy.
  * **Side-by-side opportunity comparison** (mentioned in `project_overview.txt`): Explicitly deferred to v2 and documented in HCI evaluation notes.
  * **Binary file uploads / object storage**: All workspace artifacts, CVs, and S13 reports use validated `https:` external links (Drive, Overleaf, GitHub) in v1.
  * **Voice/speech commands & audio earcons** ([hci_principles.md](../../../hci_principles.md) Section 8): Explicitly deferred to v2; Midas Touch, keyboard navigation, and screen-reader ARIA live regions remain mandatory in v1.
  * **Multi-department tenancy & live IRAS/ERP grade-book sync**: Scoped strictly to IUB CSE in v1.
* **Anti-Goals (Failure Modes to Prevent):**
  * Allowing Demo Mode to contaminate the live pilot database or send real emails to `@iub.edu.bd` addresses.
  * Letting a Student-TA approve or mark-informed their own application or Senior Project.
  * Shipping 32 half-wired horizontal screens instead of complete, tested vertical slices.

---

## 2. Architectural Approaches Considered & Selected

| Approach | Summary | Trade-Offs | Decision |
| :--- | :--- | :--- | :--- |
| **Approach A: Single Next.js App + Better Auth + Drizzle in Supabase Postgres** | One Next.js App Router + TypeScript repo (`pnpm`). Better Auth stores users, Google OAuth accounts, and sessions in the same Drizzle Postgres schema as domain tables. Centralized server-side RBAC policy module (`src/lib/auth/guards.ts`). | Single schema of truth (zero `auth.users` sync triggers), cleanest Demo Mode switching, fast onboarding for teammates & AI agents. Requires disciplined guard enforcement and negative RBAC unit tests since Postgres RLS is not used. | **Selected** |
| **Approach B: Single Next.js App + Supabase Auth + Postgres RLS + Drizzle** | `@supabase/ssr` handles Google OAuth and JWTs; Postgres RLS enforces access at DB level; Supabase Realtime pushes notifications. | Strong DB-level defense-in-depth, but introduces `auth.users` -> `public.users` sync triggers, dual client setup, and friction with Demo Mode switching. | Rejected by author |
| **Approach C: Turborepo Monorepo (`packages/design-system`, `packages/db`, `apps/web`)** | Isolates HeroUI wrappers and Drizzle schema into separate workspace packages. | Hard import boundaries, but unnecessary build-graph and tooling overhead for a single web app built by a small student team. | Rejected by author |

---

## 3. Tech Stack & Runtime Architecture

| Layer | Technology | Binding Rules & Configuration |
| :--- | :--- | :--- |
| **Framework & Language** | Next.js (App Router, React 19+) + TypeScript (`strict: true`) | Server Components by default for reads; Server Actions (with Zod validation) for form mutations; Route Handlers for auth callbacks, webhooks, and Demo reset/mail APIs. Package manager: `pnpm`. |
| **UI & Styling** | Tailwind CSS v4 + HeroUI v3 (`@heroui/react` v3, `@heroui/styles`) + `lucide-react` + `next-themes` + `motion` (`motion/react`) | No legacy `framer-motion` (HeroUI v3 uses native CSS transitions); `motion/react` allowed selectively via `LazyMotion` + `<MotionConfig reducedMotion="user">` in `'use client'` leaf islands. CSS-first token layers (`primitive` -> `semantic` -> `component`). See [Design Language Spec](./2026-12-09-researchbridge-design-language.md). |
| **Database & ORM** | Supabase (PostgreSQL 15+) + Drizzle ORM (`drizzle-orm`, `drizzle-kit`) | Runtime Vercel Serverless queries MUST use Supabase Supavisor **Transaction Pooler (`port 6543`) with `prepare: false`**. Direct connection (`port 5432`) is used strictly for `drizzle-kit` migrations and seed scripts. |
| **Authentication** | Better Auth (`better-auth` Drizzle adapter) + Google OAuth | Server-side Google OAuth `hd` verification (`iub.edu.bd` default) + `emailVerified === true` + env-configurable `AUTH_ALLOWED_DOMAINS` / `AUTH_ALLOWED_EMAILS` allowlist (supports student subdomains or external defence examiners). Preserves `callbackURL` across OAuth for email deep links. |
| **Email & Notifications** | DB-backed in-app notifications + Resend (`resend`) | In Demo Mode (`DEMO_MODE=true` or `user.isDemo`), Resend delivery is hard-blocked and redirected to `demo_emails` table surfaced in the **Demo Mail Inspector** drawer. |
| **Hosting & Deployment** | Vercel (Production Pilot + Gated Admin Demo Sandbox) | **Production Pilot:** `APP_ENV=pilot`, `DEMO_MODE=false`, `ALLOW_DEMO_DEPLOYMENT=false`, production Supabase DB, live Resend API key, and offline seeding via `pnpm db:seed:pilot` (never in live request paths). **Admin Demo Sandbox:** Gated via `ADMIN_EMAILS` + `DEMO_ADMIN_SECRET` in two steps (`/admin/demo` -> `/admin/demo/select`), scoping all sandbox rows + `demo_emails` to an isolated `admin-demo-*` `demoSessionId` cookie with Demo Mail Inspector enabled and live Resend blocked. App refuses to start if `DEMO_MODE=true` while `APP_ENV=pilot`. |
| **Testing & Quality** | Vitest + React Testing Library + Playwright + `@axe-core/playwright` + ESLint + TypeScript | Negative RBAC tests + state-machine unit tests on every PR; Playwright E2E + `axe-core` on 5 critical cross-role journeys + dedicated `/design-system-audit` route checking Light, Dark, High-Contrast, and mobile breakpoints. |

---

## 4. Complete Screen Inventory & Route Map

All 32 Figma screens plus first-login onboarding, the 4 unwireframed workspace tabs, and the `F1` Committee Evaluations entry map to clean role-grouped App Router paths:

### 4.1 Public & Shared Routes
| Wireframe | Route | Purpose & Key Changes from Wireframe |
| :--- | :--- | :--- |
| `00 Landing` | `/` | Public overview ("Find research projects and supervisors at IUB"), 3 value pillars, CTA to Sign in or Browse open projects (read-only public preview of open postings optional; applying requires sign-in). |
| `01 Sign in` | `/signin` | **Replaces ID + Password form** with **"Continue with IUB Google Account"** (`@iub.edu.bd` OAuth with `prompt: "select_account"` so users can switch Google accounts cleanly). |
| *(New)* `01b Onboarding` | `/onboarding` | First-login gate for new `@iub.edu.bd` students. Numeric local-part emails (`^\d{7}@iub\.edu\.bd$`) auto-extract and lock the verified `iubId` directly from the Google OAuth email; students enter semester, CGPA, skills (from curated catalog), hours/week, and optional CV/GitHub/LinkedIn links before accessing `/student`. Pre-invited Faculty/Staff accounts auto-bind by email and skip student onboarding. Un-invited non-numeric `@iub.edu.bd` accounts (e.g., faculty/staff not yet provisioned) land on a polite **Pending Role Verification** screen instructing them to contact the CSE Office (preventing accidental student onboarding). |
| `S15 Notifications` | `/notifications` | Shared across all roles. Category filter tabs (`All`, `Applications`, `Proposals`, `Workspace`, `Senior project`), mark read / mark all read, direct deep-link action button on every item. |

### 4.2 Student Routes (`/student/*`)
| Wireframe | Route | Purpose |
| :--- | :--- | :--- |
| `S1 Student home` | `/student` | 4 KPI cards (`Applications`, `Idea proposals`, `Active projects`, `Senior project`), deterministic skill-matched postings feed with transparent match pills (`3/3 skills matched`) and incomplete-profile CTA (HCI G1/G2/G11), Quick actions, Upcoming deadlines, Recent notifications. |
| `S2 Browse projects` | `/student/browse` | Search, sort (`Newest`, `Deadline soon`, `Best skill match`), multi-facet filters (type, curated skills, hours/week, duration, apply-before date, paid only, faculty accepting ideas, active semester), `Save` bookmark toggle, pagination. *(Side-by-side Compare deferred to v2.)* |
| `S3 Project details` | `/student/projects/[postingId]` | Full posting facts (openings, hours/week, duration, pay/funding, authorship, stage, deadline, responsibilities, required/preferred skills, courses/CGPA), Save, `Apply now`, and faculty card with `Propose your own idea instead`. |
| `S4 Apply` | `/student/projects/[postingId]/apply` | Auto-attached profile card preview (`Edit profile` shortcut), project-specific motivation & experience answers, validated `https:` CV/portfolio URL, hours/week picker, commitment checkbox. |
| `S5 My applications` | `/student/applications` | Filter tabs (`All`, `Pending`, `Accepted`, `Declined`, `Withdrawn`), responsive `AppTable`/cards, status timeline legend, `Open workspace` when Accepted, `See message` when Declined, and `Withdraw` exit while `Submitted`/`Under review` (Nielsen H-3). |
| `S6 Propose an idea` | `/student/proposals/new` | 3-step guided wizard with auto-saved `idea_drafts` (`1. Choose accepting faculty` -> `2. Describe idea, optional teammates by IUB ID, validated link, free slots` -> `3. Review & Send`). |
| `S7 My proposals` | `/student/proposals` | Proposal cards with 4-step tracker (`Sent` -> `Viewed` -> `Appointment offered` -> `Meeting held` -> terminal `Accepted` / `Declined`), `Confirm appointment` / `Ask for another time`, and `Send this idea to another faculty member` (clones a fresh `proposal_submission` from `idea_draft` without erasing decline history). |
| `S8 My projects` | `/student/projects` | Active workspaces (`Open workspace`) and Completed workspaces (`View workspace (read-only)`), showing milestone progress and Senior Project badge. |
| `S14 Profile` | `/student/profile` | Bio, avatar, curated multi-select skills + completed IUB CSE courses, research interests, validated GitHub/LinkedIn/CV links, weekly hours availability, plus Theme & Email notification preferences. |

### 4.3 Shared Workspace Routes (`/workspaces/[workspaceId]/*`)
Rendered with `WorkspaceTabFrame` for both Students (`S9`-`S13`) and Faculty Supervisors (`F8`-`F9`), plus scoped `panel_evaluator` access for Defence Committee members on `senior-project`:

| Wireframe | Route | Purpose & Permissions |
| :--- | :--- | :--- |
| `S9` / `F8` Overview | `/workspaces/[id]` | 4 KPI cards (`Progress %`, `Next deadline`, `Open tasks`, `Next meeting`), summary of Milestones, Meeting notes, Files & links, Members, and Defence checklist. Supervisor sees `Sign off`, `Add/remove members`, `Confirm defence readiness`, `Mark project complete`, and Stage 1 Senior Project banner. |
| *(New Tab)* Milestones | `/workspaces/[id]/milestones` | Full milestone list with add/edit due dates, student `Request sign-off`, `Remind supervisor` (enforced 48h server cooldown), and supervisor `Sign off` / `Reopen`. Signed-off milestones are immutable unless reopened by Supervisor. |
| `S10` Tasks | `/workspaces/[id]/tasks` | `AccessibleKanbanBoard` (`To do`, `In progress`, `Done`) with owner & milestone filters, `+ New task`, keyboard-first `Move to...` actions, `Undo` toast, and mobile status tabs. |
| *(New Tab)* Meeting notes | `/workspaces/[id]/notes` | Chronological meeting log (date, title, decisions, action items) editable by workspace members; threaded supervisor comments; read-only when project is `Completed`. |
| *(New Tab)* Files & links | `/workspaces/[id]/links` | Strictly **links-only** (`https:` validated Drive, GitHub, Overleaf, Figma URLs) with category tag, parsed domain badge, link-sharing permission reminder, and external-link accessibility cue. |
| *(New Tab)* Members | `/workspaces/[id]/members` | Lists Supervisor, optional Co-supervisor, Students (with IUB IDs), and assigned S13 Defence Panel Evaluators. Only Supervisor (or Admin override) can add/remove members; students cannot remove others. |
| `S11` / `S12` / `S13` / `F9` Senior Project | `/workspaces/[id]/senior-project` | State-driven 2-stage unlock + active `S13` hub: (1) `Locked` (`S11`) -> Student requests status -> Supervisor reviews checklist & approves/declines (`F9`); (2) `Applying` (`S12`) -> Students fill per-student `CSE 498`/`CSE 499` enrollment + shared abstract/co-supervisor -> Submit to Admin (`A5`/`A6`); (3) `Active` (`S13`) -> 4 interactive procedure panels (Progress Reports, Mid-Term Evaluation, Defence Scheduling, Final Report & Clearance). |

### 4.4 Faculty Routes (`/faculty/*`)
| Wireframe | Route | Purpose |
| :--- | :--- | :--- |
| `F1 Faculty home` | `/faculty` | Live availability switches (`Accepting students`, `Accepting idea proposals`), 4 KPIs, `Needs your attention` queue, `This week` schedule, `Projects I supervise`, and **`Committee Evaluations`** section linking directly to workspaces where this faculty is assigned as an S13 `panel_evaluator`. |
| `F2 My postings` | `/faculty/postings` | Tabs (`Open`, `Filled`, `Closed`, `Drafts`), `Posted by: You | Admin` badge, row menu (`Edit`, `Close`, `Reopen`, `Duplicate as new posting`). |
| `F3 Create posting` | `/faculty/postings/new` (+ `/[id]/edit`) | Full structured posting form with live student `PostingCard` preview, curated required/preferred skills, semester selector, and optional **Workspace Mode** toggle (`Shared workspace per posting` default vs. `Individual workspace per student`). |
| `F4 Applicants` | `/faculty/applicants` | Posting selector dropdown, status tabs (`All`, `New`, `Shortlisted`, `Accepted`), skill-match ratio (`3/3`), CGPA, hours/week, applied date. Viewing an applicant sets `firstViewedByFacultyAt`. |
| `F5 Applicant details` | `/faculty/applicants/[appId]` | Single-screen `ReviewChecklistPanel`: student profile snapshot, matched/missing skills, answers, validated links, optional message, and confirmed `Accept` (atomic transaction creating/joining workspace), `Shortlist`, or `Decline`. |
| `F6 Student proposals` | `/faculty/proposals` | Tabs (`New`, `Appointment offered`, `Meeting held`, `Accepted`, `Declined`). Review problem, approach, expected outcome, team size, student availability; actions: `Decline`, `Schedule appointment` (`F7`), and after meeting: `Mark meeting held`, `Accept & create workspace`, or `Decline after meeting`. |
| `F7 Schedule appointment` | `/faculty/proposals/[propId]/schedule` | Offer appointment slot (date, time, duration, in-person/online, room or validated meeting link, message). |
| `F8` / `F9` | `/workspaces/[id]` & `/workspaces/[id]/senior-project` | Supervisor view of shared workspace and Stage 1 Senior Project approval checklist. |

### 4.5 Admin / CSE Office / SoD / TA Routes (`/admin/*`)
| Wireframe | Route | Purpose |
| :--- | :--- | :--- |
| `A1 Admin home` | `/admin` | 4 KPIs (`Postings managed`, `New applicants`, `Faculty to remind` [unread >5 days], `Senior project applications`), To-do queue, Quick actions, Recent activity log (fed from `audit_events`). |
| `A2 Post for faculty` | `/admin/post-for-faculty` | Select any Faculty member (including pre-invited faculty who have not yet signed in), intake channel (`Email` / `In person`), optional reference note, full posting form + live `PostingCard` preview, and `Email the faculty member a copy when published` checkbox. |
| `A3 All postings` | `/admin/postings` | Department-wide postings filterable by Faculty, Semester, Status, Search; Admin can edit/close postings they created on behalf of faculty. |
| `A4 Applicants (all)` | `/admin/applicants` | Read-only applicant overview per posting showing `Oldest unread` age and `Faculty informed` state; `Mark informed` logs to `audit_events`. Accept/Decline actions are strictly disabled for Admins. |
| `A5 Senior project apps` | `/admin/senior-projects` | Tabs (`Pending`, `Approved`, `Active & Clearance`, `Returned`), filterable by semester and course (`CSE 498` / `CSE 499`). `Active & Clearance` surfaces active S13 tracks awaiting defence confirmation or final `departmentClearedAt` sign-off. |
| `A6 Application review` | `/admin/senior-projects/[trackId]` | Stage 2 `ReviewChecklistPanel`: shared project details + per-student `CSE 498`/`CSE 499` eligibility table + required manual department attestation checkboxes (`Credit requirement met`, `Team size within limit`, `Supervisor load within limit`, verified against IRAS externally; live active-Senior-Project count badge shown as an informational hint) + `Approve application` (unlocks `S13`) or `Return for changes` (with mandatory comment). Enforces `assertNoSelfApproval` so neither a Student-TA nor a supervising Faculty-Admin can review their own project. |

---

## 5. Core Domain Schemas, State Machines & Contracts

### 5.1 Relational Drizzle Schema Blueprint (`src/db/schema/`)

1. **Identity, Capabilities & Provisioning (`auth.ts` + `users.ts`):**
   * `users`: `id`, `demoSessionId` (nullable indexed text; always `NULL` in pilot), `email` (unique per `demoSessionId`, lowercase), `name`, `avatarUrl`, `iubId` (unique per `demoSessionId`, auto-extracted from numeric `@iub.edu.bd` emails for students), `primaryRole` (`student | faculty | admin`), `status` (`invited | pending_verification | onboarding | active | suspended`), `isDemo` (bool), `canProxyPost` (bool, for Student-TAs/SoDs), `canReviewDeptApps` (bool, for CSE Office Admins / Faculty Coordinators), `acceptingStudents` (bool), `acceptingProposals` (bool), `department` (`CSE`), `createdAt`.
   * **Live-Pilot Staff Provisioning (Builder Call):** Faculty, CSE Office Admins, Student-TAs (`canProxyPost`), and external defence examiners are provisioned via an idempotent maintainer CLI script (`pnpm db:provision-staff` reading a JSON/CSV roster) rather than expanding v1 scope with a new `/admin/users` screen. Suspended accounts are blocked in `requireSession()`.
   * `student_profiles`: `userId` (PK/FK), `bio`, `cgpa`, `semesterNumber`, `hoursPerWeek`, `researchInterests`, `githubUrl`, `linkedinUrl`, `cvUrl`, `emailNotificationsEnabled` (bool).
   * `skills_catalog`: `id`, `slug` (unique), `label`, `category` (`AI/ML | Systems | HCI | Web/Mobile | IoT/Hardware | Theory | Tools`), `aliases` (`text[]`, e.g., `["ML", "Machine Learning"]`), `isCurated` (bool). Seeded with ~80-120 canonical IUB CSE skills.
   * `courses_catalog`: `code` (PK, e.g., `CSE 317`), `title`.
   * `student_skills` (`userId`, `skillId`) & `student_courses` (`userId`, `courseCode`).
   * Better Auth tables (`sessions`, `accounts`, `verifications`) managed in the same Drizzle schema.

2. **Postings & Discovery (`postings.ts`):**
   * `postings`: `id`, `facultyId` (FK `users`), `postedByAdminId` (nullable FK `users`), `proxyChannel` (`email | in_person | null`), `proxyReference`, `semester` (e.g., `Spring 2027`), `title`, `type` (`thesis | senior_project | research_assistant | volunteer`), `stage` (`just_starting | literature_review | data_collection | implementation | writing`), `description`, `responsibilities`, `openings`, `workspaceMode` (`shared_per_posting | individual_per_student`, default `shared_per_posting`), `hoursPerWeek`, `duration`, `fundingType` (`unpaid_credit | paid | volunteer`), `authorshipPlan`, `requiredCourses`, `minCgpa`, `applyBy`, `status` (`draft | open | filled | closed`), `createdAt`, `updatedAt`.
   * `posting_skills`: `postingId`, `skillId`, `requirementLevel` (`required | preferred`).
   * `saved_postings`: `studentId`, `postingId`, `createdAt` (composite PK).

3. **Applications (`applications.ts`):**
   * `applications`: `id`, `postingId`, `studentId`, `motivation`, `relevantExperience`, `portfolioUrl`, `hoursPerWeek`, `status` (`submitted | under_review | shortlisted | accepted | declined | withdrawn`), `facultyMessage`, `firstViewedByFacultyAt`, `decidedAt`, `createdAt`. Unique constraint on `(postingId, studentId)` for non-withdrawn applications.
   * **Atomic Accept Rule (`F5`):** Executed inside a Postgres transaction with `SELECT * FROM postings WHERE id = $1 FOR UPDATE`. Verifies `acceptedCount < openings` (unless faculty explicitly confirms over-capacity override), sets `status = 'accepted'`, creates or joins the linked `workspace`, auto-sets posting `status = 'filled'` when `acceptedCount === openings`, and inserts notification + Resend/Demo email.

4. **Student Idea Proposals & Appointments (`proposals.ts`):**
   * `idea_drafts`: `id`, `demoSessionId`, `authorStudentId`, `title`, `problem`, `approach`, `expectedOutcome`, `supportingUrl`, `availabilitySlots` (`jsonb`), `updatedAt`.
   * `idea_team_members`: `ideaDraftId`, `invitedEmail` (normalized `@iub.edu.bd`, e.g., derived from verified 7-digit IUB ID `<iubId>@iub.edu.bd`), `resolvedUserId` (nullable until teammate signs in), `inviteStatus` (`pending | accepted | declined`). Students may submit `S6` while invites are `pending`; only `accepted` teammates are auto-added to the workspace upon faculty acceptance (pending teammates can accept later or be added by the Supervisor in `Members`).
   * `proposal_submissions`: `id`, `demoSessionId`, `ideaDraftId`, `facultyId`, `parentSubmissionId` (nullable, links re-sent attempts), `status` (`sent | viewed | appointment_offered | appointment_confirmed | reschedule_requested | meeting_held | accepted | declined`), `facultyMessage`, `workspaceId` (nullable), `createdAt`, `updatedAt`. **Partial unique constraint:** at most ONE active (`status NOT IN ('accepted', 'declined')`) submission per `ideaDraftId` at a time (prevents shotgun-submitting one idea to multiple faculty simultaneously; re-sending unlocks once declined).
   * `proposal_appointments`: `id`, `submissionId`, `proposedDate`, `proposedTime`, `durationMinutes`, `meetingType` (`in_person | online`), `locationOrUrl`, `note`, `status` (`offered | confirmed | reschedule_requested | completed | cancelled`).

5. **Workspaces & Collaboration (`workspaces.ts`):**
   * `workspaces`: `id`, `postingId` (nullable), `proposalSubmissionId` (nullable), `title`, `type`, `semester`, `status` (`in_progress | completed`), `defenceReportReady` (bool), `defenceSlidesReady` (bool), `defenceSupervisorConfirmed` (bool), `completedAt`, `createdAt`.
   * `workspace_members`: `workspaceId`, `userId`, `role` (`student | supervisor | co_supervisor | panel_evaluator`), `addedBy`, `createdAt`. Composite PK `(workspaceId, userId)`.
   * `milestones`: `id`, `workspaceId`, `position`, `title`, `dueDate`, `status` (`upcoming | in_progress | awaiting_signoff | signed_off`), `requestedSignoffAt`, `lastRemindedAt` (enforces 48h cooldown), `signedOffAt`, `signedOffBy`.
   * `tasks`: `id`, `workspaceId`, `milestoneId` (nullable), `assigneeId` (nullable), `title`, `status` (`todo | in_progress | done`), `dueDate`, `position`, `createdAt`.
   * `meeting_notes`: `id`, `workspaceId`, `authorId`, `meetingDate`, `title`, `decisions`, `actionItems`, `createdAt`, `updatedAt`.
   * `meeting_note_comments`: `id`, `noteId`, `authorId`, `body`, `createdAt`.
   * `workspace_links`: `id`, `workspaceId`, `addedBy`, `label`, `url` (`https:` validated), `hostDomain`, `category` (`code | dataset | document | design | other`), `createdAt`.

6. **Senior Project 2-Stage Unlock & S13 Procedures (`senior_projects.ts`):**
   * `senior_project_tracks` (workspace-term level): `id`, `demoSessionId`, `workspaceId`, `semester`, `stage` (`locked | supervisor_requested | supervisor_approved | dept_submitted | dept_returned | active | cleared`), `studentRequestMessage`, `supervisorChecklist` (`jsonb`: `{ scopeSufficient, creditsVerified, teamSizeValid }`), `supervisorComment`, `supervisorApprovedAt`, `coSupervisorId` (nullable; notified on `S12` submission and added as `co_supervisor` upon `A6` approval without blocking pre-approval state), `abstract`, `deptChecklist` (`jsonb`: `{ creditsMet, teamSizeWithinLimit, supervisorLoadWithinLimit }`), `deptComment`, `deptReviewedBy`, `deptReviewedAt`. **Composite unique key `(workspaceId, semester)`** so a single workspace cleanly supports `CSE 498` -> `CSE 499` continuation across semesters without overwriting prior semester history.
   * `senior_project_enrollments` (per-student): `id`, `trackId`, `studentId`, `courseCode` (`CSE 498 | CSE 499`), `selfReportedCredits` (nullable integer for informational display), `creditsVerified` (bool), `enrollmentStatus` (`pending | approved | returned | cleared`), `clearanceSignedOffAt`, `clearanceSignedOffBy`. Mixed `CSE 498`/`CSE 499` teammates in one workspace receive independent per-student clearance without forcing the workspace to freeze; `workspaces.status = 'completed'` happens strictly when the primary Supervisor clicks `Mark project complete` on `F8`.
   * **S13 Workflow Ownership, Gating & Visibility:** Once `stage === 'active'`, all 4 `S13` procedure panels are accessible independently (soft visual guidance, not rigid blocking locks, except `Final Clearance` requires at least one submitted final report link and `supervisorClearedAt` before Admin signs `departmentClearedAt`).
   * **S13 Procedure 1 (`s13_progress_reports`):** `id`, `trackId`, `reportNumber` (1..N), `periodLabel`, `summary`, `reportUrl` (`https:` validated Drive/Overleaf), `submittedBy`, `submittedAt`, `status` (`submitted | reviewed | revision_requested`), `supervisorFeedback`, `reviewedAt`.
   * **S13 Procedure 2 (`s13_evaluations`):** `id`, `trackId`, `phase` (`midterm | defence`), `evaluatorId` (Supervisor, Co-supervisor, or `panel_evaluator`), `rubricScores` (`jsonb`: `{ problemDefinition, methodology, implementation, presentation, total }`), `recommendation` (`pass | minor_revisions | major_revisions`), `comments`, `submittedAt`. **Visibility Rule (User Decision):** Full rubric scores and comments are visible to workspace students as soon as an evaluation is submitted (no private faculty-only notes field).
   * **S13 Procedure 3 (`s13_defence_schedules`):** `id`, `trackId`, `scheduledDate`, `startTime`, `durationMinutes`, `mode` (`in_person | online`), `roomOrUrl`, `scheduledBy`, `status` (`proposed | confirmed | completed | rescheduled`). Supervisor proposes slot and nominates `panel_evaluator` Faculty members; CSE Office Admin (`canReviewDeptApps`) can edit/confirm slot and assign/update `panel_evaluator` members via `A5` (`Active & Clearance`) or the workspace `Senior project` tab.
   * **S13 Procedure 4 (`s13_final_clearances`):** `id`, `trackId`, `finalReportUrl`, `slidesUrl`, `codeRepoUrl`, `supervisorClearedAt`, `departmentClearedAt`, `departmentClearedBy`, `notes`. Primary Supervisor signs `supervisorClearedAt`; CSE Office Admin discovers pending clearances in `A5` (`Active & Clearance` tab) and signs `departmentClearedAt` (and per-student `clearanceSignedOffAt`).

7. **Notifications, Audit & Isolated Demo Sessions (`system.ts`):**
   * `notifications`: `id`, `demoSessionId`, `userId`, `category` (`applications | proposals | workspace | senior_project`), `title`, `body`, `actionUrl`, `isRead`, `createdAt`.
   * `audit_events` (append-only): `id`, `demoSessionId`, `actorId`, `action` (e.g., `proxy_posting.created`, `admin.marked_faculty_informed`, `senior_project.stage2_approved`), `targetType`, `targetId`, `metadata` (`jsonb`), `createdAt`.
   * `demo_sessions` (Demo deployment only): `id` (UUID stored in HttpOnly cookie), `createdAt`, `lastActiveAt` (periodic/opportunistic cleanup purges expired sessions older than 24 hours).
   * `demo_emails` (Demo deployment only): `id`, `demoSessionId` (FK cascade delete), `toEmail`, `subject`, `htmlBody`, `textBody`, `deepLinkUrl`, `triggeredByEvent`, `createdAt`. Every domain query and mutation in `DEMO_MODE=true` is scoped strictly to the active `demoSessionId` so concurrent HCI testers have fully isolated sandboxes and per-session `Reset Demo Data`.

### 5.2 Deterministic Skill-Matching Formula (`S1` & `F4`)
* Match compares canonical `skillId` sets between `student_skills` and `posting_skills`:
  * `requiredMatched = |studentSkills ∩ postingRequiredSkills|`
  * `preferredMatched = |studentSkills ∩ postingPreferredSkills|`
  * Score: `requiredRatio = requiredTotal > 0 ? requiredMatched / requiredTotal : 1`, weighted `80%` required + `20%` preferred, with ties broken by newest posting date.
* **Transparency (HCI G1, G2, G11):**
  * On `S1` & `S2`, show exact chips: e.g., `Matches 3 of 3 required skills (Python, PyTorch, OpenCV)`.
  * If a student has `< 3` skills in their profile, display a calm inline banner on `S1` explaining why matches are generic with a 1-click `Add skills to your profile` CTA.

### 5.3 Centralized RBAC Guards & Capability Matrix (`src/lib/auth/guards.ts`)
Every Server Action, Route Handler, and private Server Component loader MUST call one of these guards on line 1 (and automatically bind `demoSessionId` when `DEMO_MODE=true`):
* `requireSession()`: Validates Better Auth session (or active `demoSessionId` persona in Demo Mode) and `status === 'active'`. Redirects `onboarding` users to `/onboarding`, `pending_verification` users to `/pending-verification`, and rejects `suspended` accounts.
* `requireRole(allowedRoles)` / `requireCapability(flag)`:
  * `canProxyPost` (Student-TAs / SoDs, plus all `primaryRole === 'admin'`): grants access strictly to `A1` (scoped to proxy postings & unread reminders), `A2` (Post for faculty), `A3` (All postings; edit/close own proxy posts only), and `A4` (read-only applicants + `Mark informed`). Does **not** grant access to `A5`/`A6`.
  * `canReviewDeptApps` (CSE Office Admins / Dept Coordinators, plus `primaryRole === 'admin'`): grants access to `A5` (`Pending`, `Approved`, `Active & Clearance`, `Returned`), `A6` (Stage 2 Approve/Return), S13 defence schedule confirmation/panel edits, and S13 `departmentClearedAt` sign-off.
* `requireWorkspaceRole(workspaceId, allowedWorkspaceRoles)`: Checks `workspace_members.role` and rejects mutations if `workspace.status === 'completed'`.
  * **Co-supervisor permissions (`co_supervisor`):** Can view all workspace tabs, add/comment on meeting notes, review progress reports, and submit S13 rubric evaluations. Primary `supervisor` retains exclusive authority over milestone `Sign off`/`Reopen`, member removal, Stage 1 `F9` approval, `defenceSupervisorConfirmed`, `supervisorClearedAt`, and `Mark project complete` (`F8`).
* `assertNoSelfApproval(actorId, { studentIds, supervisorIds })`: Hard invariant blocking any actor (Student-TA or supervising Faculty-Admin) from reviewing, approving, returning, clearing, or marking-informed any application, proposal, or Senior Project where they are a listed student OR (for Stage 2 department review / clearance) a listed supervisor/co-supervisor.

### 5.4 Notification & Resend Email Trigger Matrix
Every email deep-links directly to `actionUrl` with Better Auth preserving `callbackURL` through Google OAuth:

| Event | Recipient(s) | In-App Notification | Resend Email (or Demo Mail Inspector) |
| :--- | :--- | :--- | :--- |
| `A2` Proxy posting published (if checkbox checked) | Target Faculty | Yes (`workspace`) | Yes (copy + deep link to `/faculty/postings`) |
| `S4` Application submitted | Posting Faculty | Yes (`applications`) | No (batched in-app to avoid inbox spam) |
| `F5` Application Shortlisted / Accepted / Declined | Student | Yes (`applications`) | Yes (Accepted / Declined; deep link to `/workspaces/[id]` or `/student/applications`) |
| `S6` Proposal sent / Teammate invited | Faculty / Teammate | Yes (`proposals`) | Yes (Faculty gets deep link to `/faculty/proposals`) |
| `F7` Appointment offered / `S7` Confirmed or Reschedule | Student / Faculty | Yes (`proposals`) | Yes (deep link to `/student/proposals` or `/faculty/proposals`) |
| `S9` Milestone `Remind supervisor` (48h cooldown) | Supervisor | Yes (`workspace`) | Yes (deep link to `/workspaces/[id]/milestones`) |
| `F8` Milestone signed off | Workspace Students | Yes (`workspace`) | No (in-app only) |
| `S11` Stage 1 Request / `F9` Stage 1 Decision | Supervisor / Students | Yes (`senior_project`) | Yes (deep link to `/workspaces/[id]/senior-project`) |
| `S12` Stage 2 Submitted / `A6` Stage 2 Approved or Returned | CSE Admins / Students + Supervisor | Yes (`senior_project`) | Yes (deep link to `/admin/senior-projects/[id]` or `/workspaces/[id]/senior-project`) |
| `S13` Defence scheduled or Final Clearance granted | Students + Supervisor + Panel | Yes (`senior_project`) | Yes (deep link to `/workspaces/[id]/senior-project`) |

---

## 6. Phased Vertical Delivery Milestones (M1 - M4)

Build vertically so every milestone ships a working, tested end-to-end slice:

1. **M1: Foundation, Design System & Discovery**
   * Next.js App Router + Tailwind v4 + HeroUI v3 + 3-layer CSS tokens (`Light`, `Dark`, `High-Contrast`) + thin wrappers (`src/components/ui/`) + `/design-system-audit` route.
   * Drizzle schema + Supabase Supavisor pooling + Better Auth (`@iub.edu.bd` Google OAuth + allowlist + Onboarding) + Twin-Deployment Demo Mode + Demo Mail Inspector + 1-click Reset + seeded CSE Skills/Courses catalog.
   * Screens: `00`, `01`, `01b`, `S1`, `S2`, `S3`, `S14`, `F1` (shell), `F2`, `F3`, `A1` (shell), `A2`, `A3`.
2. **M2: Intake, Matching & Notifications**
   * Applications (`S4`, `S5`, `F4`, `F5` atomic Accept transaction + Student `Withdraw`, `A4` read-only + `Mark informed`).
   * Proposals & Appointments (`S6` 3-step wizard w/ auto-saved drafts & teammate invites, `S7`, `F6`, `F7`, plus post-meeting `Accept -> Create Workspace` / `Decline`).
   * Notifications (`S15`) + Resend integration + `audit_events`.
3. **M3: Shared Collaboration Workspace**
   * `S8` My projects + `S9`/`F8` Workspace Overview + all 4 newly specified tabs (`Milestones` w/ sign-off & 48h reminder cooldown, `Meeting notes` w/ comments, `Files & links` validated URLs, `Members`) + `S10` Accessible Kanban + Defence checklist & read-only `Completed` freeze.
4. **M4: Senior Project Lifecycle, Hardening & Figma Sync**
   * 2-stage unlock (`S11`, `F9`, `S12`, `A5`, `A6` with per-student `CSE 498/499` enrollments & `assertNoSelfApproval`).
   * Full `S13` procedures (Progress reports, Mid-term & Defence evaluations, Defence scheduling, Final clearance) + `F1` Committee Evaluations entry point.
   * Full Playwright E2E + `axe-core` WCAG suite across 5 critical journeys + `/design-system-audit` (all 3 themes & mobile) + Figma high-fidelity sync / Code Connect mapping.

---

## 7. Verification, CI & Figma Sync Strategy

* **Every PR (Fast CI Gate):**
  * `pnpm typecheck` + `pnpm lint` (includes zero-hardcoded-hex token validator and `src/lib/auth/guards.ts` usage check).
  * `pnpm test` (Vitest unit tests covering deterministic skill matching, URL sanitization, state-machine transitions, and negative 403 RBAC / self-approval tests).
* **Critical E2E & Accessibility CI Gate (Playwright + `@axe-core/playwright`):**
  * 5 end-to-end cross-role journeys: (1) Browse -> Apply -> Atomic Accept -> Workspace, (2) 3-Step Idea Proposal -> Appointment -> Post-Meeting Workspace, (3) Admin Proxy-Post -> Demo Mail Inspector -> Mark Informed, (4) Workspace Milestone Sign-off + Keyboard Kanban Move, (5) Full 2-Stage Senior Project Unlock -> S13 Defence & Clearance (including Student-TA self-approval rejection).
  * Dedicated `/design-system-audit` page checked by `axe-core` across `light`, `dark`, and `high-contrast` themes at desktop (`1280px`) and mobile (`390px`) viewports with zero serious/critical WCAG violations.
* **Figma Sync & Code Connect:**
  * Deferred until M1 wrappers (`src/components/ui/`) stabilize so rapid early iteration does not fight Figma churn; in M4 (or after M1 primitives freeze), bind `src/components/ui/` wrappers via Figma Code Connect and keep high-fidelity Figma screens aligned using `figma-use`.

---

## 8. What Is Left to the Builder

* Exact Drizzle migration filenames, seed dataset personas/titles for Demo Mode, and Zod schema file decomposition inside `src/lib/validators/`.
* Choice of email template library (`react-email` vs. typed HTML string builders) for Resend templates, provided both HTML and plain-text versions include the direct deep link and pass Demo Mail Inspector rendering.
* Internal folder grouping for Server Actions (`actions.ts` colocated per route vs. `src/server/actions/`), provided every action starts with a guard from `src/lib/auth/guards.ts` and maps errors through `src/lib/errors/user-messages.ts`.

---

## 9. v1.1 Scope & Architecture Addendum (2026-12-11)

Following faculty prototype review and inspection of the high-fidelity Figma reference (`aTWBkaIFdD4mvBjeV3qfXX`), the following refinements take precedence over conflicting v1.0 baseline items:

1. **v1.1 Scope Alignment (Prototype + Lightweight Communication Channel):**
   * v1.1 delivers all functionalities from the 26-screen prototype plus a **lightweight Faculty-Student Communication Channel** (`/channels/[projectId]`, `/student/channels`, `/faculty/channels`) automatically provisioned when a faculty accepts an applicant, accepts an idea proposal, or adds an ongoing student.
   * Full Shared Workspace tabs (`Milestones`, `Tasks` Kanban, `Meeting notes`, `Files & links`, `Members`) and the 2-stage **Senior Project (`CSE 498/499`)** unlock and `S13` defence workflows are deferred to v2.
   * Database tables (`projects`, `project_members`, `channel_messages`, `channel_links`) are structured so v2 workspace tabs attach to `projects.id` without breaking migrations.
2. **Role Naming Alignment (`Staff`):**
   * The third user role is consistently labeled **Staff** (`/staff/*`, CSE Office personnel posting on behalf of busy faculty and nudging faculty on waiting applicants).
   * Staff accounts retain read-only visibility into applicants (`Mark faculty updated` audit logging) and are strictly blocked from Accept/Decline decisions and from the Faculty-only AI PDF Circular Import endpoint.
3. **System-Side Criteria Verification & Exceptional Enrolment:**
   * `evaluateEligibility(student, posting)` deterministically evaluates Minimum CGPA, Required Courses, Required & Preferred Skills, and Weekly Hours Availability, surfacing a transparent match score, tier (`eligible | partial | unmet`), and per-criterion breakdown on `S3`, `S4`, `F4`, and `F5`.
   * When an applicant has `tier !== 'eligible'`, Faculty may still admit them via **Exceptional Enrolment** (`enrolmentType: 'exceptional'`), which requires an explicit non-empty `exceptionalReason` captured in a confirmation modal and logged to `audit_events`.
4. **Faculty Ongoing Research Students Intake (`/faculty/students`):**
   * Faculty can onboard students who are already midway through ongoing research by 7-digit IUB ID or `@iub.edu.bd` email, topic, type, current stage, and start semester.
   * If the student has not yet signed in, an `invited` user record and active project channel are created and auto-bind to the real Google OAuth account on first `@iub.edu.bd` sign-in.
5. **Faculty-Only AI PDF Circular Auto-Import & Supabase Storage (`posting-circulars`):**
   * `POST /api/postings/import-pdf` is strictly gated to `faculty` (`403` for Staff and Students), validates `%PDF-` magic bytes and `<= 10 MB` size, stores the original PDF in Supabase Storage (`posting-circulars` bucket, isolated under `demo/<demoSessionId>/` in Demo Mode), and invokes **Google Gemini 2.5 Flash (`gemini-2.5-flash`)** via Vercel AI SDK (`ai` + `@ai-sdk/google`) with `generateObject` + Zod schema validation.
   * Postings store `circularPdfPath` and `circularPdfName` so students can view/download the original circular from `S3 Project Details` via an authenticated route (`GET /api/postings/[postingId]/circular`).
6. **Frontend-First 6-Phase Delivery Order:**
   * Supersedes the backend-first M1-M4 sequence in Section 6. Execution proceeds through **Phases 0-1 (Native)** -> **Phases 2-5 (Subagent-Driven)** using a typed `ResearchBridgeRepository` abstraction (`src/lib/data/`) so all UI/HCI flows are verified in-browser before production Supabase/Better Auth/Gemini wiring in Phase 4. See [2026-12-11-researchbridge-phased-implementation.md](../plans/2026-12-11-researchbridge-phased-implementation.md).
