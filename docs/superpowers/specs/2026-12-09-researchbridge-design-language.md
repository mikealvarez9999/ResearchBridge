# ResearchBridge Design Language & UI Specification

* **Version:** 1.2 (Updated 2026-12-12 - Typography, Token Scale & Implemented Pattern Sync)
* **Date:** 2026-12-09 (Addendum: 2026-12-11, Synced: 2026-12-12)
* **Status:** Approved Design Addendum (See Section 9)
* **Author:** mikealvarez9999
* **Scope:** Visual identity, three-layer design token architecture, typography, HeroUI v3 + Tailwind CSS v4 component standards, responsive layout rules, and binding HCI compliance rules ([hci_principles.md](../../../hci_principles.md)).

---

## 1. Design Intent & Brand Personality

**Aesthetic Direction: Sleek Modern IUB Academic**

ResearchBridge lowers the psychological and logistical barrier between Independent University, Bangladesh (IUB) CSE students and faculty supervisors while carrying an unmistakable, modern resemblance to IUB's institutional colors (`https://iub.ac.bd/news-and-events/brand-kit`).

**Color DNA vs. Anti-Reference (Critical Distinction):**
* **What we adopt from IUB:** IUB's official **Royal Indigo (`#2F3391`)**, soft **Ice-Indigo tint (`#EDF1FF`)**, **Midnight Navy ink (`#04062D`)**, and restrained accents drawn from the IUB crest's **Torch Amber (`#F7941D`)** and **Torch Plum (`#812990`)**.
* **What we explicitly reject from the legacy `iub.ac.bd` site:** Heavy full-width solid `#2F3391` navigation bars and footers, flat boxy `#F7F7F7` gray containers, cluttered multi-row top headers, and small-caps `Alegreya` nav links. ResearchBridge looks like a sleek, contemporary product workspace (airy surfaces, sharp typography, crisp `1px` borders, quiet motion), never a legacy university portal.

Key visual pillars:
* **Airy indigo-tinted alabaster surfaces (`#F7F8FC`)** and pure white elevated cards (`#FFFFFF`) in Light mode, paired with a **sleek midnight-navy Dark mode (`#0B0D1C`)** derived from IUB's `#04062D` ink.
* **IUB Royal Indigo (`#2F3391`)** as the primary action, link, and active-navigation accent (scoring `10.48:1` WCAG AAA with white text), softened by `#EDF1FF` active pills and hover states.
* **Restrained crest warmth (`#F7941D` Torch Amber and `#812990` Torch Plum):** Amber provides subtle warmth for pending/attention indicators and duotone landing accents; Plum is strictly capped at `<= 5%` visual budget (reserved for Senior Project `CSE 498/499` track badges and minimal crest-inspired accents, never generic purple UI sprawl).
* **Crisp rounded geometry** (`10px`-`14px` cards and controls) paired with indigo-tinted `1px` hairline borders (`#E2E6F3`) and whisper-light shadows for clear affordance without clutter.
* **Geometric modern headings (`Plus Jakarta Sans`)** paired with clean, legible UI typography (`Inter`) and sharp monospace academic identifiers (`JetBrains Mono`), making long abstracts, meeting notes, and structured requirements calm and scannable.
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
| **IUB Slate (Indigo Neutrals)** | `50: #F7F8FC`, `100: #EEF1FA`, `150: #EDF1FF` (IUB `primary2`), `200: #E2E6F3`, `300: #CBD1E6`, `400: #9DA5C4`, `500: #6E7699`, `600: #464B6B`, `700: #272C4F`, `800: #1C203D`, `850: #13162B`, `900: #0B0D1C`, `950: #04062D` (IUB midnight ink) | Airy Light surfaces, hairline borders, crisp navy ink, and sleek midnight Dark surfaces |
| **IUB Royal Indigo (Primary)** | `50: #F5F7FF`, `100: #EDF1FF`, `200: #D8E0FF`, `300: #B4C1FF`, `400: #8A94FF`, `500: #5B63D6`, `600: #3D42B0`, `700: #2F3391` (IUB official primary), `800: #232673`, `900: #181B54`, `950: #07091F`, `hc: #1B1E6E` | Primary actions, active navigation markers, links, focus indicators |
| **IUB Torch Amber (Warmth)** | `50: #FFF6EB`, `200: #FDE0B6`, `400: #FBBF24`, `500: #F7941D` (IUB crest flame), `700: #9A4A00`, `900: #5C2B00`, `hc: #6E3200` | Pending, Awaiting sign-off, Unread >5 days, Returned for changes, restrained duotone warmth |
| **IUB Torch Plum (Track Accent)** | `50: #FAF0FC`, `200: #E9C6F0`, `400: #D98AE6`, `500: #812990` (IUB crest flame), `700: #6F1F7D`, `900: #3D1047`, `hc: #541261` | Strictly capped (`<= 5%` budget): Senior Project (`CSE 498/499`) track pill and subtle illustration accents |
| **Semantic Green** | `50: #F0FDF4`, `200: #BBF7D0`, `400: #4ADE80`, `700: #147236`, `900: #14532D`, `hc: #005221` | Accepted, Signed off, Approved, Active Senior Project |
| **Semantic Crimson** | `50: #FEF2F2`, `200: #FECACA`, `400: #F87171`, `700: #B91C1C`, `900: #7F1D1D`, `hc: #8B0000` | Declined, Destructive confirmation, Overdue deadline, Validation error |
| **Semantic Cobalt** | `50: #EFF6FF`, `200: #BFDBFE`, `400: #60A5FA`, `700: #1D4ED8`, `900: #1E3A8A`, `hc: #002D85` | Shortlisted, Appointment offered, Info banner, Admin-posted badge |

### 2.2 Layer 2: Semantic Tokens Across All 3 Theme Modes

Theme state is controlled via `next-themes` with `attribute="data-theme"` on `<html>` (`light` default, `dark`, `high-contrast`), plus `suppressHydrationWarning` to prevent SSR hydration mismatch.

| Semantic Token | Light (`default`, WCAG AA+/AAA) | Dark (`[data-theme="dark"]`, WCAG AA+/AAA) | High-Contrast (`[data-theme="high-contrast"]`, WCAG AAA >= 7:1) |
| :--- | :--- | :--- | :--- |
| `--surface-canvas` | `#F7F8FC` (IUB Slate 50) | `#0B0D1C` (IUB Slate 900) | `#FFFFFF` |
| `--surface-card` | `#FFFFFF` | `#13162B` (IUB Slate 850) | `#FFFFFF` |
| `--surface-subtle` | `#EEF1FA` (IUB Slate 100) | `#1C203D` (IUB Slate 800) | `#F4F4F4` |
| `--surface-overlay` | `#FFFFFF` | `#1C203D` (IUB Slate 800) | `#FFFFFF` |
| `--ink-primary` | `#0B0E2E` (17.72:1 on canvas) | `#F3F5FC` (16.37:1 on card) | `#000000` (21:1) |
| `--ink-secondary` | `#464B6B` (7.98:1 on canvas) | `#B4B9D6` (9.22:1 on card) | `#1A1A1A` (17.4:1) |
| `--ink-muted` | `#5E6487` (5.42:1 on canvas) | `#8E95BA` (6.08:1 on card) | `#262626` (15.1:1) |
| `--border-default` | `#E2E6F3` (`1px`) | `#272C4F` (`1px`) | `#000000` (`2px`) |
| `--border-strong` | `#CBD1E6` (`1px`) | `#3C4373` (`1px`) | `#000000` (`2px`) |
| `--accent-primary` | `#2F3391` (10.48:1 w/ white) | `#8A94FF` (7.27:1 w/ `#07091F`) | `#1B1E6E` (14.41:1 w/ white) |
| `--accent-primary-hover` | `#232673` (13.16:1 w/ white) | `#A5AEFF` | `#11134D` |
| `--accent-primary-fg` | `#FFFFFF` | `#07091F` | `#FFFFFF` |
| `--accent-soft` | `#EDF1FF` (IUB `primary2`) | `#1C2152` | `#E8ECFF` (with `2px solid #1B1E6E`) |
| `--accent-soft-fg` | `#25287A` (11.20:1 on soft) | `#C4CCFF` (9.67:1 on soft) | `#141757` (13.86:1 on soft) |
| `--accent-warm-bg / fg` | `#FFF6EB` / `#9A4A00` (5.85:1) | `#2E1E0B` / `#FBBF24` | `#FFFFFF` / `#6E3200` (`2px` border) |
| `--accent-track-bg / fg` | `#FAF0FC` / `#6F1F7D` (8.73:1) | `#2B1433` / `#E5A8F0` | `#FFFFFF` / `#541261` (`2px` border) |
| `--status-success-bg / fg` | `#F0FDF4` / `#147236` | `#0E2918` / `#4ADE80` | `#FFFFFF` / `#005221` (`2px` border) |
| `--status-warning-bg / fg` | `#FFF6EB` / `#9A4A00` | `#2E1E0B` / `#FBBF24` | `#FFFFFF` / `#6E3200` (`2px` border) |
| `--status-danger-bg / fg` | `#FEF2F2` / `#B91C1C` | `#2F1012` / `#F87171` | `#FFFFFF` / `#8B0000` (`2px` border) |
| `--status-info-bg / fg` | `#EFF6FF` / `#1D4ED8` | `#0E1F3D` / `#60A5FA` | `#FFFFFF` / `#002D85` (`2px` border) |
| `--focus-ring` | `2px solid #2F3391` (`2px` offset) | `2px solid #8A94FF` (`2px` offset) | `3px solid #000000` (`2px` offset) |

**Intentional Polarity Shift Rule:** Light mode delivers Sleek Modern IUB Academic aesthetics at WCAG AA+/AAA (`#2F3391` on white exceeds 10:1). `[data-theme="high-contrast"]` swaps strictly through CSS variables to pure `#FFFFFF` surfaces, `#000000` ink, `2px` explicit borders on cards/inputs/badges, and `>= 9.4:1` status inks with **zero JSX branching**.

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
* `--shadow-card`: `0 1px 3px rgb(4 6 45 / 0.05), 0 1px 2px rgb(4 6 45 / 0.03)` in Light, `none` in Dark and High-Contrast
* `--shadow-elevated`: `0 16px 40px -12px rgb(4 6 45 / 0.14), 0 4px 12px -2px rgb(4 6 45 / 0.05)` in Light, `0 18px 44px -12px rgb(0 0 0 / 0.55)` in Dark, `none` in High-Contrast
* `--shadow-overlay`: `0 12px 32px rgb(4 6 45 / 0.12)` in Light, `0 12px 32px rgb(0 0 0 / 0.5)` in Dark, `none` (with `--overlay-shadow: 0 0 0 2px var(--pure-black)`) in High-Contrast

---

## 3. Typography & Iconography

All fonts load via `next/font/google` in `src/app/layout.tsx` and expose CSS variables (`--font-heading`, `--font-sans`, `--font-mono`, `--font-bengali`):

| Role | Font Family | Fallback Stack | Usage |
| :--- | :--- | :--- | :--- |
| **Display / Headings** | `Plus Jakarta Sans` (weights 500, 600, 700) | `var(--font-sans), var(--font-bengali), system-ui, sans-serif` | Landing hero, page titles (`h1`), major section headers (`h2`), `.font-heading` (`letter-spacing: -0.02em`), empty-state headlines |
| **UI & Body** | `Inter` (weights 400, 500, 600, 700) | `var(--font-bengali), system-ui, sans-serif` | Navigation, buttons, labels, body copy, abstracts, tables, form inputs |
| **Code & Academic IDs** | `JetBrains Mono` (weights 400, 500, 600) | `ui-monospace, monospace` | IUB IDs (`2111471`), course codes (`CSE 498`), semester codes, audit timestamps |
| **Bengali Script** | `Noto Sans Bengali` (weights 400, 500, 600) | `sans-serif` | Seamless rendering of Bangla project titles, student names, and meeting notes |

### Type Scale & Readability Rules

| Token | Size / Line-Height | Font / Weight | Usage |
| :--- | :--- | :--- | :--- |
| `--text-hero` | `clamp(2.25rem, 4.2vw, 3.25rem)` / `1.15` | `Plus Jakarta Sans` 600/700 | `00 Landing` headline only |
| `--text-page-title` | `1.875rem` (`30px`) / `1.25` | `Plus Jakarta Sans` 600 | Top-of-page screen title (`S1`-`A6`) |
| `--text-section` | `1.3125rem` (`21px`) / `1.35` | `Plus Jakarta Sans` 500/600 | Major card/section headings |
| `--text-card-title` | `1.0625rem` (`17px`) / `1.4` | `Inter` 600 | Project titles in cards, dialog titles |
| `--text-body` | `0.96875rem` (`15.5px`) / `1.6` | `Inter` 400 | Descriptions, abstracts, meeting notes (max measure `68ch`) |
| `--text-ui` | `0.90625rem` (`14.5px`) / `1.45` | `Inter` 500 | Buttons, nav links, form labels, table cells |
| `--text-caption` | `0.84375rem` (`13.5px`) / `1.45` | `Inter` 500 | Metadata rows, helper hints, badge text (minimum text size: never below `12px`) |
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

1. **`AppShell`**: Collapsible desktop sidebar (`248px` expanded / `68px` icon rail) with a compact **Role View Switcher pill** at the top of the sidebar for dual-role accounts (e.g., Student-TA switching cleanly between `Student view` and `Admin / TA view`, or Faculty Coordinator switching between `Faculty view` and `Department Admin view`, keeping each nav list focused) + sticky top bar (page title, `Cmd/Ctrl+K` quick-jump button, Theme switcher `[Light / Dark / High-Contrast]`, Notification bell with unread count, Profile menu, plus isolated Demo Role Switcher + Demo Mail Inspector + per-session Reset banner when `DEMO_MODE=true`) + mobile bottom navigation bar (4 primary routes + "More" drawer).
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
| **Desktop** | `>= 1024px` | Collapsible left sidebar (`248px` / `68px`) + top bar + `Cmd/Ctrl+K` palette | 2-column split (main + sticky right sidebar); full `AppTable` | 7 tabs visible inline; 3-column Kanban board |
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
| **5. Emotional & Social** | Calm affect & Social etiquette | Airy alabaster + IUB Royal Indigo (`#2F3391`) + restrained Torch Amber calm palette, generous whitespace, zero dead links, zero patronizing pop-ups, respectful institutional phrasing. |
| **6. Microsoft Inclusive** | Permanent, temporary, situational barriers | Zero mouse-only hover interactions; zero color-only indicators; `44px` touch targets for one-handed mobile use; full keyboard navigation; built-in WCAG AAA High-Contrast mode (`data-theme="high-contrast"`). |
| **7. Universal Design** | All 7 Principles | Identical capability across mouse, keyboard, touch, and screen readers (VoiceOver, NVDA, TalkBack via React Aria); semantic landmarks (`<header>`, `<nav>`, `<main>`, `<h1>`-`<h3>`), skip-to-content link, `aria-live` status updates. |
| **8. Multimodal & Input** | Midas Touch, Sensory Redundancy, Voice/Audio Scope | Passive hover/focus never triggers state changes (Midas Touch); visual states paired with ARIA live announcements and icons. **Explicit v1 Scope Boundary:** Voice/speech 6-stage controls and non-vocal audio earcons are intentionally deferred to v2 (documented in HCI evaluation notes); if added in v2, all 6 stages and mute/volume controls are mandatory. |
| **9. Human-AI (G1-G18)** | Verify when to AI vs. not to AI | **Intentional v1 Decision:** Following Section 9's opening rule, v1 uses **transparent deterministic skill matching** on `S1` rather than opaque LLM recommendations, while honoring **G1** (state how matching works), **G2** (surface caveat + CTA when student profile has <3 skills), and **G11** (show exact matched/missing skill chips, e.g., `3/3 matched: Python, PyTorch, OpenCV`). If AI recommendations are enabled in v2, full `G1`-`G18` controls (confidence badge, one-click dismiss, granular thumbs feedback, global AI opt-out/reset panel) are required before release. |

---

## 8. What Is Left to the Implementer

* Exact SVG paths for the restrained duotone illustrations on `00 Landing`, onboarding, and empty states (must use `var(--accent-primary)` and `var(--surface-subtle)` CSS variables so they adapt across Light, Dark, and High-Contrast themes).
* Micro-layout spacing fine-tuning inside card interiors, provided the `4px` grid, `44px` mobile hit targets, `16px+` destructive spacing, and WCAG contrast invariants pass automated `axe-core` checks.

---

## 9. v1.1 Visual & Interaction Addendum (2026-12-11)

Incorporating faculty review feedback on the initial high-fidelity prototype (`aTWBkaIFdD4mvBjeV3qfXX`), the following visual and interaction standards are binding across all v1.1 screens:

1. **Anti-Slop Editorial Dashboards (No 4-KPI-Card Grids):**
   * Generic 4-card KPI metric rows (`Applications | Proposals | Active | Saved`) are **banned** on `Student Home`, `Faculty Home`, and `Staff Home`.
   * Dashboards use attention-weighted editorial layouts: a prominent **Current Role Header/Badge** (`Student · CSE`, `Faculty Supervisor · CSE`, `Department Staff · CSE`), 1-2 high-impact priority focus cards with clear `Plus Jakarta Sans` + `Inter` typography (large scannable figures and decisive next actions, never dense generic prose), and live action queues.
2. **Animated Collapsible Navigation:**
   * `AppShell` uses `motion/react` (`LazyMotion` + `<MotionConfig reducedMotion="user">`) to smoothly animate desktop sidebar collapse/expansion (`248px` expanded / `68px` icon rail) and mobile drawer transitions, honoring `prefers-reduced-motion`.
3. **Zero Awkward Empty Spaces (Purposeful Fillers):**
   * Sparse or empty regions must never leave large blank canvas voids. Use `EmptyStateCard` and contextual side-rail modules (Profile Readiness checklist, Upcoming Deadlines/Meetings strip, Active Semester Spotlight) to keep every viewport balanced and helpful.
4. **Lazy Loading & Geometry-Matched Skeletons:**
   * Every async route and data panel must pair `<Suspense>` streaming boundaries and `loading.tsx` with geometry-matched shimmer skeletons (`Skeletons.tsx`), and lazy-load heavy secondary drawers/modals via `next/dynamic`.
5. **Active Human-AI Interaction Compliance (`hci_principles.md` Section 9, `G1`-`G11`):**
   * Because v1.1 introduces Faculty AI PDF Circular Auto-Import (`gemini-2.5-flash`), the import studio must display: `G1` clear capability scope, `G2` per-field confidence badges and "Not found in circular" prompts, `G8` 1-click discard/reset, `G9` mandatory inline faculty review/editing before publishing, `G11` source-quote citations explaining why each field was populated, and a cancelable progress indicator (Nielsen H-3).
6. **Mandatory `/impeccable` Phase Gates:**
   * Every implementation phase concludes with an `/impeccable` critique, layout/typography/contrast audit, and `@axe-core/playwright` verification across Light, Dark, and High-Contrast themes at desktop and mobile (`390px`) viewports.
