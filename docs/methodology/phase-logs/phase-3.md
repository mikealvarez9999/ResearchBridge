# Phase 3 Log: Faculty, Staff & Communication Channel Frontend Flows

* **Date:** 2026-12-11
* **Issues Completed:** `#12` (Task 3.1), `#13` (Task 3.2), `#14` (Task 3.3), `#15` (Task 3.4)
* **Execution Method:** `superpowers:subagent-driven-development` (fresh task-scoped implementer subagent + independent code/HCI/typecheck reviewer gate per task, plus controller-led `/impeccable` and `@axe-core/playwright` audit)
* **Verification Gate:** `pnpm typecheck`, `pnpm lint`, `pnpm check:tokens`, `pnpm test` (`17` files, `102/102`), `pnpm build`, `pnpm test:e2e tests/e2e/phase-3-surfaces.spec.ts` (`46/46`), `impeccable detect` (`0` findings), em-dash check (`0` U+2014 occurrences)

---

## 1. Delivered Scope

1. **Task 3.1 (`#12`) - Faculty Postings (`F2`, `F3`) & AI PDF Circular Import Review Studio:**
   * Implemented `CircularExtractionResult` Zod v4 schema (`src/lib/ai/circular-schema.ts`), curated IUB CSE skill/course normalizers (dropping unknown items into `unmatched`), and `src/lib/validators/posting.ts`.
   * Built `PostingEditorForm.tsx` (side-by-side live `PostingCard` preview, early on-blur validation, draft save and publish gate) and `PdfCircularImportPanel.tsx` (Faculty-only `.pdf` <= 10 MB uploader, cancelable progress via `AbortController` per Nielsen H-3, HCI G1 scope banner, G2 per-field confidence pills + "Not found in circular" highlights, G11 keyboard-accessible source-quote popovers, G8 1-click discard, G9 inline editable fields, mandatory review checkbox before Publish, wired to deterministic `src/lib/ai/demo-extractor.ts` until Phase 4).
   * Built `/faculty/postings` (`F2`), `/faculty/postings/new`, and `/faculty/postings/[postingId]/edit` (`F3`) with ownership scoping, `ConfirmActionDialog` on close, `loading.tsx` skeletons, and repository methods (`createPosting`, `updatePosting`, `closePosting`).
   * Verified with TDD unit tests in `tests/unit/circular-schema.test.ts`, `tests/unit/demo-extractor.test.ts`, `tests/unit/posting-validator.test.ts`, and `tests/unit/faculty-postings.test.tsx`.

2. **Task 3.2 (`#13`) - Faculty Applicants (`F4`, `F5`) with Exceptional Enrolment & Proposals (`F6`, `F7`):**
   * Built `src/components/patterns/ReviewChecklistPanel.tsx` reused on both `F5` and `F7`.
   * Built `/faculty/applicants` (`F4`: posting filter, WAI-ARIA status tabs, sortable by Eligibility Match % via `evaluateEligibility()`, explicit tier badges `Meets criteria` / `Partial` / `Missing required`, responsive `AppTable` to mobile cards `< 768px`) and `/faculty/applicants/[appId]` (`F5`: `EligibilityBreakdownCard`, `Shortlist`, `Decline` `ConfirmActionDialog`, standard `Accept` gated to `tier === "eligible"`, and **"Accept via Exceptional Enrolment"** modal requiring non-empty faculty rationale when `tier !== "eligible"`).
   * Implemented repository acceptance/rejection rules (`shortlistApplication`, `declineApplication`, `acceptApplication`, `assertNoSelfApproval`, openings capacity guard + explicit over-capacity override, automatic channel + notification + Demo Mail creation) verified in `tests/unit/faculty-review.test.ts`.
   * Built `/faculty/proposals` (`F6`: strictly scoped to target faculty) and `/faculty/proposals/[propId]/schedule` (`F7`: highlights student's free days, meeting schedule form with `https:` validation for online links, post-meeting `Accept & open channel` / `Decline`).

3. **Task 3.3 (`#14`) - Ongoing Research Students Intake (`/faculty/students`) & Staff Portal (`/staff/*`):**
   * Built `/faculty/students` unified active research student roster (`Accepted Application`, `Exceptional Enrolment`, `Accepted Proposal`, `Ongoing Research` origin badges) plus lazy-loaded **"Add Ongoing Student"** drawer (`7-digit` IUB ID or `@iub.edu.bd` email, optional name, project title, type, stage, start semester, notes) creating an active `ResearchChannel` immediately and modeling `invited` user auto-bind on first sign-in (`addOngoingStudent`, `bindInvitedUserOnSignIn`).
   * Built `/staff/post-for-faculty` (faculty selector including pre-invited faculty, intake channel `Email`/`In person`, reference note, email-copy toggle, live `PostingCard` preview via `PostingEditorForm mode="staff"`, with `PdfCircularImportPanel` strictly omitted), `/staff/postings`, and `/staff/applicants` (read-only waiting-age list + `Mark faculty updated` audit action; Accept/Decline strictly omitted).
   * Verified with TDD unit tests in `tests/unit/ongoing-student-and-staff.test.ts` and `tests/unit/staff-portal.test.tsx`.

4. **Task 3.4 (`#15`) - Faculty-Student Communication Channels & Shared Notifications Center:**
   * Extended repository with member-scoped `getChannel`, `listChannelMessages`, `sendChannelMessage`, `markChannelRead`, `addChannelLink`, `removeChannelLink`, and `saveChannelScratchpad` (per-user `unreadByUserId` tracking and `https:` URL validation).
   * Built `/student/channels`, `/faculty/channels`, and `/channels/[projectId]` (origin badge header, chronological message thread with optimistic send + rollback + refresh, collapsible side panel with Pinned External Links and Quick Meeting Decisions scratchpad, plus clean v2 Workspace expansion note).
   * Built `/notifications` (`S15`: WAI-ARIA category tabs `All`, `Applications`, `Proposals`, `Channels`, mark read / mark all read, non-color-only unread indicator, direct deep links to `/channels/[projectId]` and role routes, wired into `PortalShellClient` bell and sidebar).
   * Verified with TDD tests in `tests/unit/channel-repository.test.ts` and `tests/unit/channels-and-notifications.test.tsx`.

---

## 2. Playwright + `@axe-core/playwright` Matrix

Every automated check in `tests/e2e/phase-3-surfaces.spec.ts` passed (`46/46` in `34.3s`) against a fresh production build (`pnpm build`):

| Surface / Journey | Themes Tested | Viewports Tested | Result |
| :--- | :--- | :--- | :--- |
| `/faculty/postings` (`F2`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/faculty/postings/new` (`F3`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/faculty/postings/[postingId]/edit` (`F3`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/faculty/applicants` (`F4`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/faculty/applicants/[appId]` (`F5`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/faculty/proposals` (`F6`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/faculty/proposals/[propId]/schedule` (`F7`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/faculty/students` | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/faculty/channels` | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/staff/post-for-faculty` | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/staff/postings` | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/staff/applicants` | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/student/channels` | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/channels/[projectId]` | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/notifications` (`S15`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| Interactive Smoke Flow | Light (Demo Store) | `1440x900` | Channel message send + Notifications mark all read passed |

---

## 3. `/impeccable` & Subagent Reviewer Gate Summary

* **Automated Detector:** `impeccable detect --json src/app src/components` returned `[]` (`0` findings).
* **Audit Fixes Applied:**
  1. `PostingCard.tsx`: Added `role="group"` to the `aria-label="Skill match indicators"` container, resolving `axe-core` `aria-prohibited-attr` across `/faculty/postings/new` and `/staff/post-for-faculty`.
  2. `AppTable.tsx` & `FacultyPostingsClient.tsx`: Added `shrink-0` on mobile card labels, `min-w-0` on mobile card value wrappers, and `break-all` on circular PDF filenames, eliminating the `3px` horizontal overflow at `390px` on `/faculty/postings`.
* **Subagent Reviewer Gates & Deferred Phase 4 Notes:**
  1. Task 3.1: Deferred server-side `"use server"` / `requireRole` guards, session-derived `actorId`, and server-enforced `aiImported` / `reviewedAt` validation to Phase 4 (`#17`, `#18`, `#19`), where `DrizzleRepository` and Better Auth replace Demo Mode.
  2. Task 3.2: Fixed stale `pendingOverride` closure in `FacultyApplicantDetailClient.tsx` so `overCapacityDialog` never stacks over `exceptionalModal`, plus `44px` mobile hit target on `FacultyApplicantsClient.tsx` links.
  3. Task 3.4: Fixed per-user channel unread tracking (`unreadByUserId`) so sending a message no longer increments the sender's own unread badge, and updated `faculty-review.ts`, `ongoing-students.ts`, and `seed-fixtures.ts` deep links to `/channels/[projectId]`.
