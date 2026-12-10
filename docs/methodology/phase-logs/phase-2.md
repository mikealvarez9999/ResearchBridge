# Phase 2 Log: Student Core Flows, Eligibility Engine & Revamped Idea Proposal

* **Date:** 2026-12-11
* **Issues Completed:** `#8` (Task 2.1), `#9` (Task 2.2), `#10` (Task 2.3), `#11` (Task 2.4)
* **Execution Method:** `superpowers:subagent-driven-development` (fresh task-scoped implementer subagent + independent code/HCI/typecheck reviewer gate per task)
* **Verification Gate:** `pnpm typecheck`, `pnpm lint`, `pnpm check:tokens`, `pnpm test` (`47/47`), `pnpm build`, `pnpm test:e2e` (`47/47`), `impeccable detect` (`0` findings)

---

## 1. Delivered Scope

1. **Task 2.1 (`#8`) - Deterministic Eligibility Engine & `https:` URL Validator:**
   * Implemented `evaluateEligibility()` in `src/lib/eligibility/evaluate.ts` evaluating CGPA (`minCgpa` boundary), required IUB CSE courses, required/preferred skills (with human-readable label mapping), and weekly hours commitment, returning `{ score, tier, criteria, missingRequired, summary, ... }`.
   * Implemented `validateSafeHttpsUrl()` in `src/lib/validators/url.ts` rejecting `javascript:`, `http://`, `data:`, malformed inputs, and embedded credentials while returning polite Shneiderman-compliant messages.
   * Built `src/components/patterns/EligibilityBreakdownCard.tsx` with `StatusBadge`, Lucide icons + text labels per criterion, semantic CSS tokens only, and viewer-aware copy (`student` vs. `faculty`).
   * Verified with TDD unit tests in `tests/unit/eligibility-evaluate.test.ts` (`7/7`) and `tests/unit/url-validator.test.ts` (`8/8`).

2. **Task 2.2 (`#9`) - Student Profile (`S14`), Browse (`S2`) & Project Details (`S3`):**
   * Added `src/lib/validators/profile.ts` and extended `StudentOnboardingPatch` + `DemoStoreRepository.updateStudentOnboarding` to persist `githubUrl`, `linkedinUrl`, `cvUrl`, and `emailNotificationsEnabled`.
   * Built `/student/profile` (`StudentProfileClient.tsx`) with a 4-item Profile Readiness meter, locked 7-digit IUB ID, `AppSkillMultiSelect`, level-grouped CSE courses, early on-blur HTTPS link validation, and hydration/reset-safe form keying.
   * Built reusable `PostingCard.tsx` and `FilterableList.tsx` (`aria-live="polite"` result count, `EmptyStateCard` reset fallback, `44x44px` mobile clear/bookmark targets).
   * Built `/student/browse` (`StudentBrowseClient.tsx` + `loading.tsx`) wired to `evaluateEligibility()`, multi-facet filters (type, all 3 eligibility tiers, funding, saved), sorting (`Best eligibility match`, `Deadline soon`, `Newest`), `Undo`-backed bookmarks, and pagination.
   * Built `/student/projects/[postingId]` (`ProjectDetailsClient.tsx` + `loading.tsx`) with full posting facts, `EligibilityBreakdownCard`, original **Circular PDF download card** generating a valid downloadable PDF blob in Demo Mode, Save toggle, `Apply now`, and Faculty card with `Propose your own idea`.

3. **Task 2.3 (`#10`) - Student Apply (`S4`) & My Applications (`S5`):**
   * Extended `ResearchBridgeRepository` & `DemoStoreRepository` with `submitApplication()` (duplicate active application guard, closed-posting guard, `evaluateEligibility()` scoring, audit event, faculty notification, and Demo Mail dispatch) and `withdrawApplication()` (ownership + pending-status guard).
   * Built `StatusTimeline.tsx` and `src/lib/applications/timeline.ts`.
   * Built `/student/projects/[postingId]/apply` (`ApplyProjectClient.tsx` + `loading.tsx`) with live `EligibilityBreakdownCard`, calm **Exceptional Enrolment** pre-flight notice when `tier !== "eligible"`, auto-attached profile preview, accessible `<p role="alert">` field validation, and confirmation view.
   * Built `/student/applications` (`StudentApplicationsClient.tsx` + `loading.tsx`) with WAI-ARIA filter tabs, responsive `AppTable`, `StatusTimeline` detail modal, `Open communication channel` (`/student#active-channel`), `See message` modal, and `Withdraw` gated by `ConfirmActionDialog`.

4. **Task 2.4 (`#11`) - Revamped 3-Step `Propose an Idea` (`S6`) & `My Proposals` (`S7`):**
   * Verified proposal targeting rules via TDD in `tests/unit/proposal-targeting.test.ts` (`5/5`): single-faculty `acceptingProposals === true` lock, duplicate `draftId` block, declined-only cloning (`cloneDeclinedProposal`), HTTPS URL + 7-digit IUB ID validation, and `requestProposalReschedule()`.
   * Built `/student/proposals/new` (`ProposeIdeaClient.tsx` + `loading.tsx`) as a 3-step guided flow:
     * **Step 1:** Searchable, filterable Faculty Directory locked to ONE accepting faculty supervisor (`?facultyId=` and `?cloneFrom=` pre-fill support).
     * **Step 2:** Progressive Idea Composer with early on-blur validation, 7-digit IUB ID teammate chips, validated HTTPS supporting link, accessible 15-slot weekly availability grid (`aria-label` per day/window), and SSR-safe `localStorage` auto-saved draft indicator (`Draft saved`).
     * **Step 3:** Explicit private recipient review (`"This proposal will be sent privately to [Faculty Name] only"`) and confirmation view.
   * Built `/student/proposals` (`StudentProposalsClient.tsx` + `loading.tsx`) with WAI-ARIA filter tabs, `StatusTimeline`, `Confirm meeting`, `Ask for another time` (`ConfirmActionDialog` with `requireReason`), `Open communication channel`, and `Send to another faculty member` clone CTA on declined proposals.

---

## 2. Playwright + `@axe-core/playwright` Matrix

Every automated check across `tests/e2e/design-system-audit.spec.ts` (`8/8`), `tests/e2e/phase-1-surfaces.spec.ts` (`17/17`), and `tests/e2e/phase-2-student-surfaces.spec.ts` (`22/22`) passed (`47/47` in `23.5s`):

| Surface / Journey | Themes Tested | Viewports Tested | Result |
| :--- | :--- | :--- | :--- |
| `/student/profile` (`S14`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/student/browse` (`S2`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/student/projects/[postingId]` (`S3`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/student/projects/[postingId]/apply` (`S4`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/student/applications` (`S5`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/student/proposals/new` (`S6`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `/student/proposals` (`S7`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| Student E2E Interactive Flow | Light (Demo Store) | `1440x900` | Browse -> Details w/ Circular PDF -> Apply -> Applications -> 3-Step Proposal passed |

---

## 3. `/impeccable` & Subagent Reviewer Gate Summary

* **Automated Detector:** `impeccable detect --json src/app src/components/student src/components/patterns` returned `[]` (`0` findings).
* **Subagent Reviewer Gates:** Independent reviewers caught and resolved:
  1. `evaluateEligibility()` `"unmet"` tier edge case when `minCgpa` and `requiredSkillIds` are omitted (`Task 2.1`).
  2. `<FieldError>` returning `null` outside HeroUI `<TextField>` on S4, fixed with `<p role="alert">` + `aria-describedby` (`Task 2.3`).
  3. `SSR_SNAPSHOT` hydration sync in `StudentProfileClient` and `localStorage` hydration sync in `ProposeIdeaClient` (`Tasks 2.2 & 2.4`).
  4. Mobile `>= 44x44px` hit targets, 15-slot availability `aria-label`s, WAI-ARIA `role="tablist"` semantics, and route-accurate top-bar titles in `PortalShellClient.tsx`.
