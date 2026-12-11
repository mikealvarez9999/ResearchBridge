# Phase 4 Log: Production Backend, Supabase Postgres/Storage, Better Auth & Gemini PDF API

* **Date:** 2026-12-11
* **Issues Completed:** `#16` (Task 4.1), `#17` (Task 4.2), `#18` (Task 4.3), `#19` (Task 4.4)
* **Execution Method:** Native in-session TDD vertical implementation (per task: failing unit tests first, minimal production modules, green unit/typecheck/lint/token gates, commit + `Closes #N` push) + live `http://localhost:3000` end-to-end verification via Antigravity browser subagent
* **Verification Gate:** `pnpm typecheck`, `pnpm lint` (`0` errors, `0` warnings), `pnpm check:tokens`, `pnpm test` (`23` files, `132/132`), `pnpm build` (`36` routes compiled, `30/30` static pages generated), live browser verification across 7 user journeys (`0` HTTP 500s, `0` application console errors), em-dash check (`0` U+2014 occurrences)

---

## 1. Delivered Scope

1. **Task 4.1 (`#16`) - Env Safety Guard, Drizzle ORM Schema (Supavisor `6543`) & IUB CSE Seeders:**
   * Implemented `src/lib/env.ts` (`validateEnv`, `isDemoMode`, `parseAllowedDomains`, `parseAllowedEmails`), refusing startup when `DEMO_MODE=true && APP_ENV=pilot` or when `APP_ENV=demo && DEMO_MODE=true` lacks `ALLOW_DEMO_DEPLOYMENT=true`.
   * Configured `src/db/index.ts` for Supabase Supavisor Transaction Pooler (`port 6543`, `prepare: false`) and `drizzle.config.ts` for direct migration access (`DIRECT_DATABASE_URL`, `port 5432`).
   * Created full normalized schema in `src/db/schema/` (`users.ts`, `auth.ts`, `catalog.ts`, `postings.ts`, `applications.ts`, `proposals.ts`, `projects.ts`, `system.ts`, `index.ts`) including partial unique indexes (`applications_active_posting_student_uidx`, `proposal_submissions_one_active_per_draft_uidx`, `users_pilot_email_uidx`, `users_demo_email_uidx`).
   * Created `src/db/seed/catalog.ts` (`69` curated IUB CSE skills + `30` CSE courses = `99` catalog items), `src/db/seed/demo-fixtures.ts` (`seedDemoSessionInDb` with `demoSessionId`-scoped primary keys), and `scripts/provision-staff.ts` (`pnpm db:provision-staff`).
   * Verified in `tests/unit/env-safety.test.ts` (`7/7`).

2. **Task 4.2 (`#17`) - Better Auth (`@iub.edu.bd` Google OAuth), Line-1 RBAC Guards & Isolated Demo Sessions:**
   * Implemented `src/lib/auth/onboarding.ts` (`extractIubStudentId`, `isAllowedGoogleAccount`, `resolveUserLifecycleOnSignIn`) enforcing `@iub.edu.bd` hosted domain + `AUTH_ALLOWED_DOMAINS`/`AUTH_ALLOWED_EMAILS` allowlist, extracting 7-digit IUB IDs for new students (`/onboarding`), routing un-invited non-numeric accounts to `/pending-verification`, and auto-binding pre-invited ongoing students (e.g. `2210345@iub.edu.bd`) and faculty/staff to `active`.
   * Configured `src/lib/auth/auth.ts` (Better Auth Drizzle adapter with `usePlural: true`, `nextCookies()`, Google `hd` hint/enforcement, and `databaseHooks.user.create.before`), `src/lib/auth/client.ts`, and `src/app/api/auth/[...all]/route.ts`.
   * Split pure isomorphic invariants (`AuthGuardError`, `SelfApprovalError`, `assertNoSelfApproval`) into `src/lib/auth/invariants.ts` and implemented server-only line-1 guards (`requireSession`, `requireRole`, `requireCapability`, `requireProjectMember`) in `src/lib/auth/guards.ts`.
   * Built isolated HttpOnly `rb_demo_session` cookie helpers (`src/lib/demo/session.ts` with 24h TTL cleanup) and API routes (`/api/demo/switch-role`, `/api/demo/reset`, `/api/demo/emails`), synchronized with `DemoToolbar.tsx` and `SignInClient.tsx`.
   * Verified in `tests/unit/rbac-guards.test.ts` (`6/6`), `tests/unit/demo-isolation.test.ts` (`2/2`), and `tests/unit/ongoing-student-bind.test.ts` (`4/4`).

3. **Task 4.3 (`#18`) - Supabase Storage (`posting-circulars`) & Live Gemini 2.5 Flash PDF Extraction API:**
   * Implemented `src/lib/storage/circulars.ts` (`uploadCircularPdf`, `getCircularDownloadResponse`, `%PDF-` magic-byte validation, `<= 10 MB` cap, `demo/<demoSessionId>/` vs `pilot/` path isolation, Supabase Storage signed URL redirect or local Demo Mode stream fallback).
   * Implemented `src/lib/ai/extract-circular.ts` using `generateObject` from `ai` + `google("gemini-2.5-flash")` from `@ai-sdk/google` with `type: "file", mediaType: "application/pdf"`, normalizing results through `normalizeCircularExtraction`.
   * Built `POST /api/postings/import-pdf` (Faculty-only `requireRole(["faculty"])` returning `403` for Staff/Students, `400` on missing `%PDF-` magic bytes, `413` on `> 10 MB`, `429` graceful manual-entry fallback while preserving uploaded PDF metadata, and deterministic fallback in local Demo Mode without an API key) and `GET /api/postings/[postingId]/circular`.
   * Wired `PdfCircularImportPanel.tsx` and `ProjectDetailsClient.tsx` to the live endpoints.
   * Verified in `tests/unit/extract-circular.test.ts` (`6/6`).

4. **Task 4.4 (`#19`) - Production `DrizzleRepository`, Atomic `SELECT ... FOR UPDATE` & Resend / Demo Mail:**
   * Implemented `src/lib/email/resend.ts` (hard-blocking Resend whenever `DEMO_MODE=true` or `demoSessionId !== null`, generating HTML + plain-text + deep links into `demo_emails`) and `src/lib/notifications/dispatch.ts`.
   * Implemented full `ResearchBridgeRepository` in `src/lib/data/drizzle-repository.ts`, including `acceptApplicationInTransaction` with `SELECT ... FOR UPDATE` row locking on `postings`, automatic `filled` transition when `filledCount === openings`, over-capacity guard, server-side rejection of standard accept when `eligibilityTier !== "eligible"` and mandatory non-empty `exceptionalReason` for Exceptional Enrolment, automatic `projects` + `project_members` channel provisioning, and `audit_events` logging.
   * Updated `src/lib/data/index.ts` (`getRepository`) to route dynamically to `DrizzleRepository` on the server when `DATABASE_URL` is configured (or when `DEMO_MODE=false` in pilot mode) while keeping `@/db` and `postgres` strictly out of client bundles.
   * Verified in `tests/unit/application-accept-tx.test.ts` (`5/5`).

---

## 2. Live Browser Verification & Fixes Applied (`http://localhost:3000`)

The Antigravity `browser` subagent exercised all 7 live user journeys against the running dev server (`http://localhost:3000`):

1. **Client/Server Import Boundary Fixes:**
   * Isolated `assertNoSelfApproval` and `AuthGuardError` into `src/lib/auth/invariants.ts` so `faculty-review.ts` (used by `useDemoStore` in client components) no longer imports `next/headers` or `postgres`.
   * Switched `src/lib/data/index.ts` to server-only dynamic imports for `@/db` and `drizzle-repository.ts`, verified by `pnpm build` compiling all `36` routes cleanly.
2. **End-to-End Flow Results:**
   * `00 Landing` (`/`): HTTP 200, hero, interactive preview tabs, open postings teaser, `0px` horizontal overflow.
   * `01 Sign in` (`/signin`) -> Student Demo Quick-Login (`/student`): HTTP 200, all 3 persona cards and role switch worked.
   * Student Browse & Apply (`/student/browse` -> `/student/projects/post-retinal-screening` -> `/student/projects/post-retinal-screening/apply` & `/student/projects/post-graph-scheduling/apply`): HTTP 200, Eligibility Breakdown Card, Circular PDF download card, and criteria pre-flight rendered cleanly.
   * Faculty PDF Circular Import (`/faculty/postings/new`): HTTP 200, loading sample circular PDF extracted confidence badges, `Not found in circular` alert, interactive `Source quote` popover, and applied draft to form.
   * Faculty Exceptional Enrolment (`/faculty/applicants` -> `/faculty/applicants/app-mehedi-retinal`): HTTP 200, empty rationale validation and modal interaction worked cleanly.
   * Communication Channel (`/channels/chan-retinal-screening`): HTTP 200, sent message rendered immediately in thread (`2` -> `3 messages`).
   * Demo Mail Inspector: Rendered all 3 intercepted emails across `Formatted` and `Plain text` modes.
3. **Visual & Accessibility Fixes Verified on Re-Check:**
   * Added `variant="opaque"` on `Modal.Backdrop` (`src/components/ui/AppModal.tsx`) and confirmed solid `#ffffff` modal surfaces once HeroUI's 250ms entrance animation settles.
   * Added `.rb-modal-wide` (`min(56rem, calc(100vw - 2rem))`) in `src/styles/tokens/component.css` and updated `DemoMailInspector.tsx` (`whitespace-nowrap` toggles, `min-w-0 break-all` email wrapping, pinned `Close inspector` footer) eliminating horizontal overflow and button wrapping.
   * Added a top-level `<h1>` heading to the existing-application guard state in `src/components/student/ApplyProjectClient.tsx`.
