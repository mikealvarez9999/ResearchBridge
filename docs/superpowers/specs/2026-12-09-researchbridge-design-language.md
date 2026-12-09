# ResearchBridge Design Language & UI Specification

* **Version:** 1.0 (Baseline Specification)
* **Date:** 2026-12-09
* **Status:** Draft for Approval (Pre-Implementation)
* **Author:** mikealvarez9999
* **Scope:** Visual identity, three-layer design token architecture, typography, HeroUI v3 + Tailwind CSS v4 component standards, responsive layout rules, and binding HCI compliance rules ([hci_principles.md](../../../hci_principles.md)).

---

## 1. Design Intent & Brand Personality

**Aesthetic Direction: Warm Approachable Campus**

ResearchBridge lowers the psychological and logistical barrier between Independent University, Bangladesh (IUB) CSE students and faculty supervisors. Most university portals feel bureaucratic, cramped, or intimidating to junior students. ResearchBridge counters that with:

* **Calm warm-stone surfaces** instead of harsh stark-white clinical tables.
* **Deep Teal primary accents** that signal academic focus and trustworthiness without mimicking legacy university portal clichés.
* **Softer rounded geometry** (`10px`-`16px` cards and controls) paired with crisp `1px` borders for clear affordance without drop-shadow clutter.
* **Warm editorial serif headings (`Newsreader`)** paired with clean humanist UI typography (`Manrope`) and sharp monospace academic identifiers (`JetBrains Mono`), making long abstracts, meeting notes, and structured requirements calm and scannable.
* **Restrained duotone line-art illustrations** strictly for `00 Landing`, first-login onboarding, and empty states (zero decorative clutter inside active data workflows, satisfying Nielsen H-8 and Norman/Ortony/Revelle's Emotional Model).

### Voice, Tone & Microcopy (Reeves & Nass + Shneiderman Section 4)
* **Polite, neutral, human, never cutesy:** Never pretend the software is human ("Hi there! I'm your friendly research buddy!"). Never display patronizing pop-ups or animated tips ("Clippy" anti-pattern).
* **Zero blaming or alarming copy:** Never output `FATAL`, `INVALID`, `BAD REQUEST`, `ILLEGAL`, ALL-CAPS warnings, or raw numeric HTTP/SQL error codes (`Error 500`, `23505`).
* **Actionable error structure:** Every error message must state **(1) what happened in plain English** and **(2) the exact next step to fix it**, validated early on blur/change rather than failing at the end of a multi-step form.
  * *Bad:* `INVALID URL (ERR_422)`
  * *Good:* `Enter a full link starting with https:// (for example, https://drive.google.com/...).`
  * *Bad:* `UNAUTHORIZED ACCESS`
  * *Good:* `Only the project supervisor can sign off this milestone. Ask Dr. Faculty A to review it.`
* **Internal consistency (Norman & Nielsen H-4):** One term per concept across every role and screen:
  * Always **Posting** (never "Job", "Listing", or "Position" interchangeably).
  * Always **Idea Proposal** (never "Pitch" on one screen and "Request" on another).
  * Always **Workspace** (never "Board" or "Portal").
  * Always **Senior Project** (capitalized when referring to the CSE 498 / CSE 499 track).
  * Always **Sign off** (supervisor milestone approval) vs. **Approve** (Stage 1 supervisor or Stage 2 department Senior Project approval).

---

## 2. Three-Layer Design Token Architecture

All styling MUST follow a strict three-layer CSS variable hierarchy:

```text
Layer 1: Primitive tokens (raw palette, scale, font stacks)  -> src/styles/tokens/primitive.css
Layer 2: Semantic tokens  (purpose aliases per theme mode)   -> src/styles/tokens/semantic.css
Layer 3: Component tokens (HeroUI v3 & app wrapper bindings) -> src/styles/tokens/component.css
```

**Hard Rule:** Raw hex/RGB/OKLCH values and arbitrary pixel spacing/radii are **forbidden** inside JSX/TSX components. Components consume only semantic utility classes or CSS custom properties (`var(--...)`). A CI lint/script check validates zero hardcoded colors in `src/app/**` and `src/components/**`.

### 2.1 Layer 1: Primitive Color Palette

| Family | Scale & Values | Usage |
| :--- | :--- | :--- |
| **Warm Stone** | `50: #FAF8F5`, `100: #F2EFEA`, `200: #E5E0D8`, `300: #D1C9BE`, `400: #A8A095`, `500: #78716C`, `600: #57534E`, `700: #44403C`, `800: #282522`, `850: #1E1C1A`, `900: #141312`, `950: #0C0B0A` | Surfaces, hairline borders, and neutral ink across Light and Dark modes |
| **Deep Teal (Brand)** | `50: #F0FDFA`, `100: #E6F4F1`, `200: #B2E0D8`, `300: #5EEAD4`, `400: #2DD4BF`, `500: #14B8A6`, `600: #0D9488`, `700: #0F766E`, `800: #115E59`, `900: #134E4A`, `950: #042F2E`, `hc: #004447` | Primary actions, active navigation markers, links, focus indicators |
| **Semantic Green** | `50: #F0FDF4`, `200: #BBF7D0`, `400: #4ADE80`, `700: #15803D`, `900: #14532D`, `hc: #005221` | Accepted, Signed off, Approved, Active Senior Project |
| **Semantic Amber** | `50: #FFFBEB`, `200: #FDE68A`, `400: #FBBF24`, `700: #B45309`, `900: #78350F`, `hc: #6E3200` | Pending, Awaiting sign-off, Unread >5 days, Returned for changes |
| **Semantic Crimson** | `50: #FEF2F2`, `200: #FECACA`, `400: #F87171`, `700: #B91C1C`, `900: #7F1D1D`, `hc: #8B0000` | Declined, Destructive confirmation, Overdue deadline, Validation error |
| **Semantic Cobalt** | `50: #EFF6FF`, `200: #BFDBFE`, `400: #60A5FA`, `700: #1D4ED8`, `900: #1E3A8A`, `hc: #002D85` | Shortlisted, Appointment offered, Info banner, Admin-posted badge |

### 2.2 Layer 2: Semantic Tokens Across All 3 Theme Modes

Theme state is controlled via `next-themes` with `attribute="data-theme"` on `<html>` (`light` default, `dark`, `high-contrast`), plus `suppressHydrationWarning` to prevent SSR hydration mismatch.

| Semantic Token | Light (`default`, WCAG AA+) | Dark (`[data-theme="dark"]`, WCAG AA+) | High-Contrast (`[data-theme="high-contrast"]`, WCAG AAA >= 7:1) |
| :--- | :--- | :--- | :--- |
| `--surface-canvas` | `#FAF8F5` (Stone 50) | `#141312` (Stone 900) | `#FFFFFF` |
| `--surface-card` | `#FFFFFF` | `#1E1C1A` (Stone 850) | `#FFFFFF` |
| `--surface-subtle` | `#F2EFEA` (Stone 100) | `#282522` (Stone 800) | `#F4F4F4` |
| `--surface-overlay` | `#FFFFFF` | `#282522` (Stone 800) | `#FFFFFF` |
| `--ink-primary` | `#1C1917` (16.8:1 on canvas) | `#F5F3EF` (15.2:1 on card) | `#000000` (21:1) |
| `--ink-secondary` | `#57534E` (7.0:1 on canvas) | `#B8B2AA` (8.2:1 on card) | `#1A1A1A` (17.4:1) |
| `--ink-muted` | `#6B6560` (5.5:1 on canvas) | `#9C968E` (5.8:1 on card) | `#262626` (15.1:1) |
| `--border-default` | `#E5E0D8` (`1px`) | `#35312D` (`1px`) | `#000000` (`2px`) |
| `--border-strong` | `#C7BFB4` (`1px`) | `#524C46` (`1px`) | `#000000` (`2px`) |
| `--accent-primary` | `#0F766E` (5.47:1 w/ white) | `#2DD4BF` (10.7:1 w/ `#042F2E`) | `#004447` (11.1:1 w/ white) |
| `--accent-primary-hover` | `#115E59` (7.64:1 w/ white) | `#5EEAD4` | `#002D30` |
| `--accent-primary-fg` | `#FFFFFF` | `#042F2E` | `#FFFFFF` |
| `--accent-soft` | `#E6F4F1` | `#113230` | `#E0F2F1` (with `2px solid #004447`) |
| `--accent-soft-fg` | `#115E59` | `#5EEAD4` | `#002D30` |
| `--status-success-bg / fg` | `#F0FDF4` / `#15803D` | `#0E2918` / `#4ADE80` | `#FFFFFF` / `#005221` (`2px` border) |
| `--status-warning-bg / fg` | `#FFFBEB` / `#B45309` | `#2E2008` / `#FBBF24` | `#FFFFFF` / `#6E3200` (`2px` border) |
| `--status-danger-bg / fg` | `#FEF2F2` / `#B91C1C` | `#2F1012` / `#F87171` | `#FFFFFF` / `#8B0000` (`2px` border) |
| `--status-info-bg / fg` | `#EFF6FF` / `#1D4ED8` | `#0E1F3D` / `#60A5FA` | `#FFFFFF` / `#002D85` (`2px` border) |
| `--focus-ring` | `2px solid #0F766E` (`2px` offset) | `2px solid #5EEAD4` (`2px` offset) | `3px solid #000000` (`2px` offset) |

**Intentional Polarity Shift Rule:** Light mode delivers Warm Approachable Campus aesthetics at WCAG AA+. `[data-theme="high-contrast"]` swaps strictly through CSS variables to pure `#FFFFFF` surfaces, `#000000` ink, `2px` explicit borders on cards/inputs/badges, and `>= 9.4:1` status inks with **zero JSX branching**.

### 2.3 Layer 3: Component Tokens & CSS Cascade Order

Because HeroUI v3 ships standalone `@heroui/styles` on Tailwind CSS v4, `src/app/globals.css` MUST preserve this exact import order so custom tokens cleanly override library defaults without `!important` hacks:

```css
/* src/app/globals.css - MANDATORY IMPORT ORDER */
@import "tailwindcss";
@import "@heroui/styles";
@import "../styles/tokens/primitive.css";
@import "../styles/tokens/semantic.css";
@import "../styles/tokens/component.css";

@custom-variant dark (&:is([data-theme="dark"] *));
```

Key Layer 3 component bindings mapped in `component.css`:
* `--radius-control: 0.625rem` (`10px`, buttons/inputs/selects)
* `--radius-card: 0.875rem` (`14px`, cards/panels/modals)
* `--radius-pill: 9999px` (skill tags, status badges, filter chips)
* `--border-width-surface`: `1px` in Light/Dark, `2px` in High-Contrast
* `--shadow-card`: `0 1px 2px rgb(28 25 23 / 0.05)` in Light, `none` in Dark and High-Contrast
* `--shadow-overlay`: `0 12px 32px rgb(28 25 23 / 0.12)` in Light, `0 12px 32px rgb(0 0 0 / 0.45)` in Dark, `none` (with `2px solid #000000`) in High-Contrast

---

## 3. Typography & Iconography

All fonts load via `next/font/google` in `src/app/layout.tsx` and expose CSS variables (`--font-heading`, `--font-sans`, `--font-mono`, `--font-bengali`):

| Role | Font Family | Fallback Stack | Usage |
| :--- | :--- | :--- | :--- |
| **Display / Headings** | `Newsreader` (optical variable, weights 500, 600) | `Georgia, var(--font-bengali), serif` | Landing hero, page titles (`h1`), major section headers (`h2`), empty-state headlines |
| **UI & Body** | `Manrope` (weights 400, 500, 600, 700) | `var(--font-bengali), system-ui, sans-serif` | Navigation, buttons, labels, body copy, abstracts, tables, form inputs |
| **Code & Academic IDs** | `JetBrains Mono` (weights 400, 500) | `ui-monospace, monospace` | IUB IDs (`2111471`), course codes (`CSE 498`), semester codes, audit timestamps |
| **Bengali Script** | `Noto Sans Bengali` (weights 400, 500, 600) | `sans-serif` | Seamless rendering of Bangla project titles, student names, and meeting notes |

### Type Scale & Readability Rules

| Token | Size / Line-Height | Font / Weight | Usage |
| :--- | :--- | :--- | :--- |
| `--text-hero` | `clamp(2rem, 3.5vw, 2.75rem)` / `1.15` | `Newsreader` 600 | `00 Landing` headline only |
| `--text-page-title` | `1.75rem` (`28px`) / `1.25` | `Newsreader` 600 | Top-of-page screen title (`S1`-`A6`) |
| `--text-section` | `1.25rem` (`20px`) / `1.35` | `Newsreader` 500 | Major card/section headings |
| `--text-card-title` | `1.0625rem` (`17px`) / `1.4` | `Manrope` 600 | Project titles in cards, dialog titles |
| `--text-body` | `0.9375rem` (`15px`) / `1.6` | `Manrope` 400 | Descriptions, abstracts, meeting notes (max measure `68ch`) |
| `--text-ui` | `0.875rem` (`14px`) / `1.45` | `Manrope` 500 | Buttons, nav links, form labels, table cells |
| `--text-caption` | `0.8125rem` (`13px`) / `1.45` | `Manrope` 500 | Metadata rows, helper hints, badge text (minimum text size: never below `12px`) |
| `--text-mono-meta` | `0.8125rem` (`13px`) / `1.4` | `JetBrains Mono` 500 | `2111471`, `CSE 498`, `3/3`, `Dec 20` |

* **Numeric alignment:** Apply `font-variant-numeric: tabular-nums` to all KPI cards, CGPA values, skill-match ratios (`3/3`), table counts, and deadlines.
* **Iconography:** Standardize on **Lucide React (`lucide-react`)** (`1.75px` stroke width, `16px` inline with UI text, `20px` in sidebar nav/buttons). Every icon-only control MUST have an `aria-label`; primary workflow actions MUST pair icon + visible text label (Norman mistake prevention).

---

## 4. Spacing, Motion & Hit Targets

* **Spacing scale:** Strict `4px` base grid (`4, 8, 12, 16, 20, 24, 32, 40, 48px`).
  * Card internal padding: `20px` (`p-5`) desktop, `16px` (`p-4`) mobile.
  * Section vertical gap: `24px` (`gap-6`).
  * Grid gutter: `16px`-`20px`.
  * Destructive action isolation (Norman slip prevention / Universal Design #5): Minimum `16px` separation between primary confirm actions and destructive buttons (`Decline`, `Close posting`, `Remove member`, `Withdraw`), with destructive actions styled as secondary/outline crimson until inside the explicit confirmation modal.
* **Touch & pointer hit targets (Universal Design #7):** Every interactive control (buttons, tabs, sidebar links, checkboxes, chips, pagination) MUST meet a minimum `44x44px` hit target on touch/mobile viewports (and `>= 36px` height on dense desktop tables with `>= 8px` target spacing).
* **Motion (HeroUI v3 CSS-first + Scoped `motion/react`):**
  * Micro-interactions (`hover`, `focus`, tab switch, chip toggle): `150ms cubic-bezier(0.2, 0, 0, 1)`.
  * Modals, drawers, toasts: `200ms cubic-bezier(0.2, 0, 0, 1)`.
  * **Scoped `motion/react` choreography:** Use the `motion` package (`import * as m from "motion/react-m"` with `<LazyMotion features={domAnimation}>` and `<MotionConfig reducedMotion="user">` in `src/app/providers.tsx`) strictly inside narrow `'use client'` leaf islands for `00 Landing` staggered entrances, `layoutId` sliding tab indicators, `S10` Kanban card reflow, and mobile swipe sheets. Keep animations calm and purposeful (Norman/Ortony/Revelle); avoid bouncy springs on clinical data tables or forms.
  * Mandatory reduced-motion rule: `@media (prefers-reduced-motion: reduce)` collapses all CSS transitions/animations to `0.01ms` and disables smooth-scroll animations, while `<MotionConfig reducedMotion="user">` suppresses transform/layout motion in `motion/react`.

---

## 5. HeroUI v3 + Tailwind CSS v4 Component Standards

ResearchBridge pins **HeroUI v3** (`@heroui/react` v3 + `@heroui/styles`) on React 19 and Tailwind CSS v4. Because HeroUI v3 is a ground-up rewrite from v2, every contributor and AI agent MUST follow these rules:

1. **HeroUI v3 Native CSS + Scoped `motion/react`:** Do NOT install or import legacy `framer-motion`; HeroUI v3 animates its own overlays and controls via native CSS transitions. Use `motion/react` (`motion` package with `LazyMotion` and `<MotionConfig reducedMotion="user">`) selectively in `'use client'` leaf islands where CSS alone cannot express layout transitions (`layoutId`, Kanban reflow, landing choreography, swipe sheets).
2. **No `<HeroUIProvider>`:** Wire SPA navigation by wrapping the root app with `<RouterProvider navigate={router.push}>` from `@heroui/react` inside `src/app/providers.tsx` alongside `<ThemeProvider attribute="data-theme" defaultTheme="light" themes={["light", "dark", "high-contrast"]}>` from `next-themes`.
3. **React Aria Compound Components:** Use HeroUI v3 compound slots (`Modal.Backdrop`, `Modal.Container`, `Table.ScrollContainer`, `Table.Content`, `Tabs.List`, `Tabs.Tab`, `Tabs.Panel`) and `useOverlayState` (never deprecated v2 `useDisclosure`).
4. **Collection Item Identity:** In `Select`, `ListBox`, `Dropdown`, `Menu`, and `Table`, ALWAYS pass explicit `id` and `textValue` props separately from React's `key`. Never rely on `key` for selection state.
5. **Client Islands Only:** Keep Next.js App Router `page.tsx` and `layout.tsx` as Server Components. Put `'use client'` only on interactive leaf components and wrappers inside `src/components/`.

### 5.1 Thin App-Level Wrappers (`src/components/ui/`)
To prevent verbose compound boilerplate across 32+ screens and guarantee consistent HCI behavior, feature screens MUST import our thin wrappers rather than raw HeroUI primitives wherever a wrapper exists:

| Wrapper | Built On | Built-In HCI Guarantees |
| :--- | :--- | :--- |
| `AppButton` | HeroUI `Button` | Loading spinner + `aria-busy`, `44px` mobile hit target, disabled tooltip reason support |
| `AppModal` / `ConfirmActionDialog` | HeroUI `Modal` + `useOverlayState` | Focus trap, `Esc` dismissal, return focus to trigger, required consequence summary on destructive confirms (H-5) |
| `AppTable` | HeroUI `Table` | Automatic responsive switch: `Table` at `>= 768px`, stacked accessible summary cards at `< 768px`; sortable column ARIA announcements |
| `AppSelect` / `AppSkillMultiSelect` | HeroUI `Select` / React Aria `ComboBox` | Keyboard search, alias resolution (`ML` -> `Machine Learning`), removable skill chips with clear focus management |
| `AppDatePicker` | HeroUI `DateField` + `Calendar` | Bounded dates (e.g., cannot set posting deadline in the past), keyboard date entry + calendar popover |
| `StatusBadge` | HeroUI `Chip` + Lucide icon | Mandatory **color + distinct icon + text label** (never color-only); canonical status palette mapping |
| `InlineHelpPopover` | HeroUI `Popover` | Click and keyboard (`Enter`/`Space`/`Esc`) triggered contextual help (never hover-only, honoring Midas Touch & H-10) |
| `ToastRegion` | HeroUI `Toast` / ARIA live | Polite status announcements (`role="status"`), optional `Undo` action button for reversible actions (H-3) |

### 5.2 Eight Polymorphic Core Layout Primitives (`src/components/patterns/`)
All 32 wireframe screens + 4 workspace tabs + `F1` Committee Evaluations compose from these 8 shared patterns:

1. **`AppShell`**: Collapsible desktop sidebar (`240px` expanded / `64px` icon rail) with a compact **Role View Switcher pill** at the top of the sidebar for dual-role accounts (e.g., Student-TA switching cleanly between `Student view` and `Admin / TA view`, or Faculty Coordinator switching between `Faculty view` and `Department Admin view`, keeping each nav list focused) + sticky top bar (page title, `Cmd/Ctrl+K` quick-jump button, Theme switcher `[Light / Dark / High-Contrast]`, Notification bell with unread count, Profile menu, plus isolated Demo Role Switcher + Demo Mail Inspector + per-session Reset banner when `DEMO_MODE=true`) + mobile bottom navigation bar (4 primary routes + "More" drawer).
2. **`PostingCard`**: Used identically across `S1` matched feed, `S2` Browse, `F3` Live Preview, and `A2` Proxy-Posting Live Preview so faculty/admins see the exact student rendering. Displays deterministic skill-match pill (`4/5 skills matched`) when viewed by a student.
3. **`FilterableList`**: Shared shell for `S2`, `S5`, `F2`, `F4`, `A3`, `A4`, `A5` combining search input, status tabs with counts, faceted filter drawer/sidebar, active filter chips with one-click `Clear filters`, empty state, and accessible pagination.
4. **`StatusTimeline`**: Accessible horizontal (desktop) / vertical (mobile) numbered stepper used for `S5` application states, `S6` 3-step idea proposal wizard, `S7` proposal & appointment progress, and `S11`-`S13` / `F9` / `A6` 4-step Senior Project unlock tracker.
5. **`ReviewChecklistPanel`**: Two-column review surface (evidence on left, sticky decision card + checklist + optional message + confirm buttons on right) reused across `F5` Applicant details, `F9` Stage 1 Senior Project request, `A6` Stage 2 Department review, and `S13` Mid-term/Defence evaluation.
6. **`WorkspaceTabFrame`**: Shared workspace header (title, status + Senior Project stage badges, supervisor & member summary, read-only freeze banner if `Completed`) + horizontally scrollable 7-tab pill bar (`Overview`, `Milestones`, `Tasks`, `Meeting notes`, `Files & links`, `Members`, `Senior project`).
7. **`LinkAttachmentList`**: Validated external URL list (`https:` only) showing parsed host badge (`overleaf.com`, `drive.google.com`, `github.com`), access-permission reminder copy, and `rel="noopener noreferrer"` external-link icon + screen-reader cue ("opens in new tab").
8. **`AccessibleKanbanBoard`** (`S10`): Keyboard-first task board (`To do`, `In progress`, `Done`) where every task card exposes explicit keyboard-accessible `Move to...` actions + owner/milestone filters + `aria-live="polite"` move announcements; switches to 3 status tabs on mobile (`< 768px`) with zero horizontal scroll trap.

---

## 6. Responsive Breakpoint Contract

| Breakpoint | Width | Navigation | Grid & Tables | Workspace & Kanban |
| :--- | :--- | :--- | :--- | :--- |
| **Desktop** | `>= 1024px` | Collapsible left sidebar (`240px` / `64px`) + top bar + `Cmd/Ctrl+K` palette | 2-column split (main + sticky right sidebar); full `AppTable` | 7 tabs visible inline; 3-column Kanban board |
| **Tablet** | `768px - 1023px` | Slide-over drawer sidebar + top bar + `Cmd/Ctrl+K` | Single-column main flow; 2-column KPI grid; compact `AppTable` | Horizontally scrollable tab bar with edge fade; 3-column compact Kanban |
| **Mobile** | `< 768px` | Sticky compact top bar + fixed bottom nav bar (4 primary tabs + "More" drawer) | Single-column stack; `AppTable` transforms into stacked summary cards; filters open in bottom/side sheet | Scrollable tab pills; `S10` Kanban switches to `To do` / `In progress` / `Done` segmented tabs |

---

## 7. Binding HCI Principles Compliance Matrix

Every pull request and screen review MUST verify compliance against [hci_principles.md](../../../hci_principles.md):

| HCI Framework | Specific Principle | Mandatory ResearchBridge Implementation |
| :--- | :--- | :--- |
| **1. Don Norman** | Visibility, Feedback, Constraints, Affordance, Consistency, Error Prevention | Active nav & current tab highlighted with border + fill + `aria-current="page"`; optimistic/skeleton loading on every async action; bounded date/hours pickers & step-gated `S6`/`S12` forms; `16px+` isolation around destructive buttons; icons always paired with labels on primary actions. |
| **2. Steve Krug** | Don't Make Me Think; 8 Dimensions; Novice/Casual/Expert tiers | Guided inline checklists & contextual popovers for **novices** (`S1` incomplete-profile prompt, `S11` unlock roadmap); clear sidebar/tab hierarchy for **casual users**; `Cmd/Ctrl+K` command palette + keyboard shortcuts (`/` to search, `n` for new task in workspace, `Esc` to close) for **frequent/expert users**. |
| **3. Jakob Nielsen** | H-1 through H-10 | **H-1:** Skeletons, progress bars (`4 of 10 milestones`), auto-save timestamps (`Draft saved 12s ago`). **H-2:** IUB CSE domain terminology (`CSE 498/499`, `Supervisor`, `SoD`, `Defence`), zero raw DB UUIDs in UI. **H-3:** Student `Withdraw application`, `Cancel`/`Back` on all forms, `Undo` toast on task moves & draft discards, cancel trigger on any operation >10s. **H-4:** Shared vocabulary & HeroUI v3 wrappers. **H-5:** Explicit `ConfirmActionDialog` before Accept, Decline, Close Posting, Remove Member, Mark Complete, Approve/Return Stage 2. **H-6:** Visible filter chips, auto-attached profile preview on `S4`, inline formatting hints. **H-7:** `Cmd/Ctrl+K`, keyboard shortcuts, posting duplication (`F2`). **H-8:** Zero decorative noise or wireframe yellow NOTE banners in production UI. **H-9:** Centralized Shneiderman error mapper with recovery actions. **H-10:** Click/focus `InlineHelpPopover` on `CSE 498/499`, `Authorship`, `Stage 1/2 unlock`, and `Link sharing`. |
| **4. Ben Shneiderman** | Error Message Guidelines | Centralized `src/lib/errors/user-messages.ts` maps all Zod, Better Auth, Postgres, and network failures to polite, neutral, actionable copy; on-blur validation on all forms; auto-saved drafts on `S6` and `S12`. |
| **5. Emotional & Social** | Calm affect & Social etiquette | Warm stone + Deep Teal calm palette, generous whitespace, zero dead links, zero patronizing pop-ups, respectful institutional phrasing. |
| **6. Microsoft Inclusive** | Permanent, temporary, situational barriers | Zero mouse-only hover interactions; zero color-only indicators; `44px` touch targets for one-handed mobile use; full keyboard navigation; built-in WCAG AAA High-Contrast mode (`data-theme="high-contrast"`). |
| **7. Universal Design** | All 7 Principles | Identical capability across mouse, keyboard, touch, and screen readers (VoiceOver, NVDA, TalkBack via React Aria); semantic landmarks (`<header>`, `<nav>`, `<main>`, `<h1>`-`<h3>`), skip-to-content link, `aria-live` status updates. |
| **8. Multimodal & Input** | Midas Touch, Sensory Redundancy, Voice/Audio Scope | Passive hover/focus never triggers state changes (Midas Touch); visual states paired with ARIA live announcements and icons. **Explicit v1 Scope Boundary:** Voice/speech 6-stage controls and non-vocal audio earcons are intentionally deferred to v2 (documented in HCI evaluation notes); if added in v2, all 6 stages and mute/volume controls are mandatory. |
| **9. Human-AI (G1-G18)** | Verify when to AI vs. not to AI | **Intentional v1 Decision:** Following Section 9's opening rule, v1 uses **transparent deterministic skill matching** on `S1` rather than opaque LLM recommendations, while honoring **G1** (state how matching works), **G2** (surface caveat + CTA when student profile has <3 skills), and **G11** (show exact matched/missing skill chips, e.g., `3/3 matched: Python, PyTorch, OpenCV`). If AI recommendations are enabled in v2, full `G1`-`G18` controls (confidence badge, one-click dismiss, granular thumbs feedback, global AI opt-out/reset panel) are required before release. |

---

## 8. What Is Left to the Implementer

* Exact SVG paths for the restrained duotone illustrations on `00 Landing`, onboarding, and empty states (must use `var(--accent-primary)` and `var(--surface-subtle)` CSS variables so they adapt across Light, Dark, and High-Contrast themes).
* Micro-layout spacing fine-tuning inside card interiors, provided the `4px` grid, `44px` mobile hit targets, `16px+` destructive spacing, and WCAG contrast invariants pass automated `axe-core` checks.
