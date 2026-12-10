# Phase 0 Log: Spec Sync, Project Scaffold & Design System Foundation

* **Date:** 2026-12-11
* **Issues Completed:** `#1` (Task 0.1), `#2` (Task 0.2), `#3` (Task 0.3), `#4` (Task 0.4)
* **Verification Gate:** `pnpm typecheck`, `pnpm lint`, `pnpm check:tokens`, `pnpm test` (`11/11`), `pnpm build`, `pnpm test:e2e tests/e2e/design-system-audit.spec.ts` (`8/8`), `impeccable detect` (`0` findings)

---

## 1. Delivered Scope

1. **Task 0.1 (`#1`) - Project Scaffold & Tooling:**
   * Installed `pnpm` (`v12.28.0`) locally under `~/.local` and initialized Next.js `16.5.1` (App Router, React `19.3.1`, TypeScript `5.9.3` `strict: true`), Tailwind CSS `4.3.5` (`@tailwindcss/postcss`), HeroUI v3 (`@heroui/react` + `@heroui/styles` `3.2.9`), `lucide-react`, `next-themes`, `motion`, `zod`, `@internationalized/date`, Vitest `5.1.2`, Playwright `1.65.2`, and `@axe-core/playwright`.
   * Resolved `eslint-config-next` peer compatibility by pinning `eslint@^9` and `typescript@^5`.
2. **Task 0.2 (`#2`) - 3-Layer IUB Design Tokens & Token CI Guard:**
   * Implemented `src/styles/tokens/primitive.css`, `src/styles/tokens/semantic.css`, and `src/styles/tokens/component.css` for **Light**, **Dark**, and **WCAG AAA High-Contrast** (`2px` `#000000` borders, `3px` black focus rings, zero shadows) modes, preserving the strict `globals.css` cascade order (`tailwindcss` -> `@heroui/styles` -> `primitive` -> `semantic` -> `component`).
   * Configured `Newsreader`, `Manrope`, `JetBrains Mono`, and `Noto Sans Bengali` via `next/font/google` in `src/app/layout.tsx` with a skip-to-content link, and wired `ThemeProvider`, `RouterProvider`, `LazyMotion`, `MotionConfig reducedMotion="user"`, and `ToastRegion` in `src/app/providers.tsx`.
   * Built `scripts/check-tokens.mjs` + `tests/unit/check-tokens.test.ts` (`5/5` tests) enforcing zero hardcoded hex, RGB/OKLCH, or Tailwind palette classes in `src/app` and `src/components`.
3. **Task 0.3 (`#3`) - Shneiderman Error Mapper & HeroUI v3 HCI Wrappers:**
   * Built `src/lib/errors/user-messages.ts` (`mapUserError`) + `tests/unit/user-messages.test.ts` (`6/6` tests) mapping Zod, `401`, `403`, `404`, `409`, `413`, `422`, `429`, and Postgres constraint errors into polite, actionable copy with zero ALL-CAPS and zero numeric codes.
   * Built all 11 thin HeroUI v3 wrappers in `src/components/ui/`: `AppButton`, `AppModal`, `ConfirmActionDialog` (`16px+` `gap-4` destructive button separation + optional `requireReason` + inline async error alert), `AppTable` (desktop sortable table -> `<768px` stacked summary cards), `AppSelect`, `AppSkillMultiSelect` (alias matching + removable chips), `AppDatePicker` (`@internationalized/date` bounded dates), `StatusBadge` (color + Lucide icon + text label), `InlineHelpPopover` (click/keyboard only), `ToastRegion` (`Undo` support), and `Skeletons.tsx`.
4. **Task 0.4 (`#4`) - Animated Collapsible `AppShell`, `EmptyStateCard` & `/design-system-audit`:**
   * Built `src/components/patterns/AppShell.tsx` with `motion/react` collapsible desktop rail (`248px` / `68px`), prominent Current Role Indicator (`Student · CSE`, `Faculty Supervisor · CSE`, `Department Staff · CSE`), `Cmd/Ctrl+K` Quick Jump palette (destinations + theme switching with `ArrowUp`/`ArrowDown`/`Enter`), Light/Dark/High-Contrast switcher, accessible Tablet dialog drawer, and mobile bottom navigation (`4` primary items + `More` sheet with `>= 44px` hit targets).
   * Built `src/components/patterns/EmptyStateCard.tsx` and `src/app/design-system-audit/page.tsx`.

---

## 2. Playwright + `@axe-core/playwright` Matrix

Every automated check in `tests/e2e/design-system-audit.spec.ts` passed after the final Phase 0 polish pass (`8/8` passing in `4.8s`):

| Check | Theme / Feature | Viewport | Result |
| :--- | :--- | :--- | :--- |
| `axe-core` WCAG 2.1 AA/AAA | Light | `1280x800` | `0` serious/critical violations, `0` horizontal overflow |
| `axe-core` WCAG 2.1 AA/AAA | Light | `390x844` | `0` serious/critical violations, `0` horizontal overflow |
| `axe-core` WCAG 2.1 AA/AAA | Dark | `1280x800` | `0` serious/critical violations, `0` horizontal overflow |
| `axe-core` WCAG 2.1 AA/AAA | Dark | `390x844` | `0` serious/critical violations, `0` horizontal overflow |
| `axe-core` WCAG 2.1 AA/AAA | High-Contrast | `1280x800` | `0` serious/critical violations, `0` horizontal overflow |
| `axe-core` WCAG 2.1 AA/AAA | High-Contrast | `390x844` | `0` serious/critical violations, `0` horizontal overflow |
| Sidebar & Quick Jump | Collapse/Expand + `Ctrl+K` / `Esc` | `1280x800` | Passed (`aria-expanded` & dialog verified) |
| Mobile Bottom Nav | `>= 44x44px` hit targets | `390x844` | Passed (all nav links & `More` trigger `>= 44px`) |

During early runs, `axe-core` surfaced three accessibility defects that were fixed immediately:
* Added `role="status"` to loading skeleton containers in `Skeletons.tsx` (`aria-prohibited-attr`).
* Replaced nested `<Button>` inside `<Popover.Trigger>` in `InlineHelpPopover.tsx` (`nested-interactive`).
* Replaced overriding `aria-label` on the notification bell link and Quick Jump trigger with `sr-only` labels (`label-content-name-mismatch`).

---

## 3. `/impeccable` Critique, Audit & Polish Summary

* **Assessment Method:** Dual-context synthesis combining an isolated Assessment A design review (`research` subagent against `reference/critique-rubric.md`) with Assessment B (`impeccable detect --json src/app src/components` returning `[]` and headless Chromium visual captures across all 3 themes and 2 viewports).
* **Hook Suppression Disclosed:** Added a narrow rule/file suppression in `.impeccable/config.json` (`gray-on-color=*` scoped strictly to `tests/unit/check-tokens.test.ts`), because line 29 is an intentional negative test fixture verifying `scripts/check-tokens.mjs` rejects `bg-indigo-800 text-gray-500`.
* **Key Findings Resolved in Phase 0 Polish Pass:**
  1. **Desktop Top Bar Single-Row Alignment & Role Deduplication (`AppShell.tsx`):** Removed the duplicate Role Indicator pill on expanded `lg+` screens (kept in the sidebar when expanded and surfaced in the header when `< lg` or collapsed) and enforced `lg:flex-nowrap` so the `1280px` top bar aligns on one `64px` row.
  2. **Mobile Bottom Nav Labels & Badges (`AppShell.tsx`, `design-system-audit/page.tsx`):** Added `shortLabel` (`Audit`, `Browse`, `Proposals`, `Channels`) and rendered `badgeCount` on mobile nav and the `More` sheet (with `aria-current="page"` and labeled theme options), eliminating `390px` label truncation.
  3. **Full Keyboard Quick Jump & Dialog-Compliant Tablet Drawer (`AppShell.tsx`):** Added theme-switch actions, `ArrowUp`/`ArrowDown`/`Enter` navigation, and `:focus-within` ring to Quick Jump; upgraded the tablet drawer to `role="dialog"` / `aria-modal="true"` with `Esc` dismissal and focus return.
  4. **Wrapper Focus & Accessible Disabled Reasons (`AppButton.tsx`, `AppSkillMultiSelect.tsx`, `AppTable.tsx`, `ConfirmActionDialog.tsx`):** Surfaced `disabledReason` via keyboard/touch-accessible `InlineHelpPopover`, restored focus rings on skill chip remove buttons (`36px` mobile target), fixed `AppTable` `textValue` to use row-specific text and added mobile `onRowAction` support, and added inline `mapUserError` recovery inside `ConfirmActionDialog`.
  5. **Audit Surface Specificity & Chunking (`AppShell.tsx`, `design-system-audit/page.tsx`):** Replaced `FlaskConical` with `BookMarked`, added `aria-pressed` to role preview buttons, chunked status badges into 3 domain groups, aligned `EmptyStateCard` CTA to Faculty context, and improved typography specimen heading phrasing.
