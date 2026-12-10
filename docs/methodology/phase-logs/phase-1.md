# Phase 1 Log: Anti-Slop Landing, Auth UX & All 3 Editorial Dashboards

* **Date:** 2026-12-11
* **Issues Completed:** `#5` (Task 1.1), `#6` (Task 1.2), `#7` (Task 1.3)
* **Verification Gate:** `pnpm typecheck`, `pnpm lint`, `pnpm check:tokens`, `pnpm test` (`14/14`), `pnpm build`, `pnpm test:e2e` (`25/25`), `impeccable detect` (`0` findings)

---

## 1. Delivered Scope

1. **Task 1.1 (`#5`) - Domain Types, Repository Contract & Stateful IUB CSE Demo Store:**
   * Authored `src/lib/types/domain.ts`, `src/lib/data/repository.ts` (`ResearchBridgeRepository`), `src/lib/data/seed-fixtures.ts` (curated IUB CSE skills with aliases, CSE courses `CSE 203` through `CSE 499`, realistic personas Tahsin Ahmed, Dr. Farhana Hossain, Dr. Nusrat Jahan, Dr. Mahbub Alam, Nabila Islam, invited ongoing student Farhan Sadik, 5 Spring 2027 postings with attached circular PDF metadata, applications, proposals, active channels, notifications, audit events, and intercepted demo emails), `src/lib/data/demo-store.ts`, `src/lib/data/index.ts`, and `src/lib/data/use-demo-store.ts`.
   * Built `src/components/demo/DemoToolbar.tsx` (1-click `Student` / `Faculty` / `Staff` switcher, `Mail Inspector`, and `Reset` separated by `16px` `gap-4` behind `ConfirmActionDialog`) and `src/components/demo/DemoMailInspector.tsx` (keyboard listbox, mobile drill-in reading pane, formatted/plain toggle, and live deep links).
   * Verified session isolation, role switching, meeting confirmation, reminder generation, and 1-click reset in `tests/unit/demo-store.test.ts`.

2. **Task 1.2 (`#6`) - `00 Landing`, `01 Sign in`, `01b Onboarding`, and `/pending-verification`:**
   * Crafted `src/app/page.tsx` (`00 Landing`) with `PublicNavHeader.tsx` and `LandingInteractivePreview.tsx`: editorial `Newsreader` display hero, live interactive HTML `app-frame` preview with `motion/react` `layoutId` sliding tabs and roving keyboard arrow navigation across Student, Faculty, and Staff slices, 3 hairline-divided institutional workflow pillars, Spring 2027 open postings grid with transparent skill chips and circular PDF indicators, equal left/right edges, and zero template slop.
   * Built `src/app/signin/page.tsx` (`SignInClient.tsx`) with `@iub.edu.bd` Google OAuth entry and gated Demo Quick-Login rows, `src/app/onboarding/page.tsx` (`OnboardingClient.tsx`) with locked auto-extracted 7-digit IUB ID (`2111471`), sanitized decimal CGPA input with on-blur validation, alias-aware `AppSkillMultiSelect`, and level-grouped completed CSE courses with mobile-visible titles, plus `src/app/pending-verification/page.tsx`.

3. **Task 1.3 (`#7`) - All 3 Anti-Slop Editorial Dashboards & Loading Skeletons:**
   * Built shared patterns `RoleBannerHeader.tsx`, `DashboardSpotlight.tsx`, and `PortalShellClient.tsx` (binding `AppShell`, inline/modal `DemoToolbar`, and a live Notifications modal).
   * Delivered `/student`, `/faculty`, and `/staff` (each with `layout.tsx`, `page.tsx`, and geometry-matched `loading.tsx` skeletons) strictly banning 4-KPI-card rows:
     * **Student (`/student`):** Prominent `Student · CSE` indicator, warm focus spotlight for Dr. Nusrat Jahan's offered meeting slot (with live persisted `Confirm attendance`), deterministically ranked matched postings with filter pills (`All`, `Meets criteria`, `Saved`) and `Undo`-backed bookmarking, plus sticky right-rail fillers (Active Research Channel, Profile Readiness `4 / 4`, Upcoming Deadlines).
     * **Faculty (`/faculty`):** Prominent `Faculty Supervisor · CSE` indicator, live horizontal availability switches (`Accepting applicants`, `Open to idea proposals`) synced across roles with `Undo` toasts, `Needs your attention` queue highlighting Exceptional Enrolment requirements with `InlineHelpPopover`, active postings with truncated circular PDF indicators, and sticky right-rail fillers (Active & Ongoing Students including pre-login auto-bind `Invited` student Farhan Sadik, plus Weekly Supervision Schedule).
     * **Staff (`/staff`):** Prominent `Department Staff · CSE` indicator, `Waiting on faculty (5+ days)` follow-up queue with `ConfirmActionDialog`-gated `Mark faculty updated` logging live audit events and Demo Mail Inspector reminders while omitting Accept/Decline controls, department postings attribution list, live Faculty Intake Status directory, and Recent CSE Office Activity log.

---

## 2. Playwright + `@axe-core/playwright` Matrix

Every automated check across `tests/e2e/design-system-audit.spec.ts` (`8/8`) and `tests/e2e/phase-1-surfaces.spec.ts` (`17/17`) passed (`25/25` in `16.2s`):

| Surface / Journey | Themes Tested | Viewports Tested | Result |
| :--- | :--- | :--- | :--- |
| `00 Landing` (`/`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `01 Sign in` (`/signin`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| `01b Onboarding` & `/pending-verification` | Light, Dark, High-Contrast | `1440x900` | `0` serious/critical `axe-core` violations |
| Student Dashboard (`/student`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| Faculty Dashboard (`/faculty`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| Staff Dashboard (`/staff`) | Light, Dark, High-Contrast | `1440x900`, `768x1024`, `390x844` | `0` serious/critical `axe-core` violations, `0px` horizontal overflow |
| Cross-Role E2E Journey | Light (Demo Store) | `1440x900` | Landing tabs, Quick-Login, Student meeting confirm + bookmark, Faculty switch toggle, Staff live availability sync + reminder -> Demo Mail Inspector passed |
| Phase 0 Regression (`/design-system-audit`) | Light, Dark, High-Contrast | `1280x800`, `390x844` | `8/8` passed including Mobile `More` theme controls & `>= 44px` hit targets |

---

## 3. `/impeccable` Gate Summary (`critique`, `typeset`, `layout`, `polish`, `adapt`)

* **Assessment Method:** Dual-agent synthesis pairing an isolated Assessment A design director review (`research` subagent `763ebbd3-11dc-443b-bfcc-1adad8a6c825` scored against `critique-rubric.md`) with Assessment B (`impeccable detect --json src/app src/components` returning `[]`, Playwright + `@axe-core/playwright` across all 3 themes and 3 viewports, and visual inspection of rendered Light/Dark/High-Contrast screenshots).
* **Critical & High Findings Resolved in Phase 1 Polish Pass:**
  1. **Zero 404 Navigation & Live Notification Drawer (F1, F4):** Routed all Phase 1 sidebar, bottom-nav, Quick Jump, and Demo Mail deep links to live in-portal anchors/pages, replaced the dead `/notifications` bell link with an interactive Notifications modal (`Mark read` / `Mark all read`), and persisted Student meeting confirmation inside `DemoStoreRepository`.
  2. **Mobile Overflow, Chrome Stacking & Single-Row Headers (F5, F6, F7, Assessment B):** Added `grid-cols-1` + `min-w-0` on dashboard right rails and truncated long circular PDF filenames, cutting `390px` horizontal overflow from `94px` (`/student`) and `29px` (`/faculty`) to `0px`. Consolidated Demo Controls (`md+` inline toolbar, `<md` top-bar modal trigger), moved `<md` theme switching into Mobile `More` (and a single `44x44px` cycle button in `PublicNavHeader`), widened `Reset` spacing to `16px` (`gap-4`), and upgraded all mobile interactive targets to `>= 44px`.
  3. **Typography, Warm Spotlight & Dark-Mode Polish (F3, F8, F10, F12, F13):** Fixed invalid Tailwind v4 `StatusBadge` sizing (`text-[length:var(--text-caption)]`), loaded `JetBrains Mono` weight `600` (eliminating faux-bold), added `text-wrap: balance/pretty` and global `tabular-nums` on `.font-mono-id`, unified posting title scale, added `.rb-card-warm` with open hairline-divided `highlightFigure` (eliminating card-in-card nesting), separated Dark Mode `--surface-card-hover` (`#202545`) from `--border-default` (`#272c4f`), and added `src/lib/format.ts` so all dates, audit actions, email triggers, and `"Dr."` email paragraphs render in natural academic English with zero roadmap leaks.
  4. **Keyboard & Form Hardening (F9, F11, F15, F16, F18, F19):** Added ARIA roving arrow keys to `LandingInteractivePreview` tabs and `DemoMailInspector` listbox, focus-trapped the Tablet drawer, switched `DemoMailInspector` to mobile list-or-detail drill-in, rebuilt Faculty availability switches as crisp horizontal `role="switch"` buttons with `Undo` toasts, kept Onboarding course titles visible on mobile in 2 level groups, switched CGPA to `type="text" inputMode="decimal"`, bound `FieldError` inside `AppSkillMultiSelect`, and added `InlineHelpPopover` on Exceptional Enrolment and Staff read-only scope.
