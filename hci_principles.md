# HCI Principles

Apply these named HCI principles as binding implementation rules when designing, generating, or reviewing user interfaces, workflows, error states, accessibility features, and AI components.

## 1. Don Norman’s Interaction Principles & Error Model
- **Visibility:** Render active state, current navigation location, and primary actions prominently without requiring hover or hidden menus.
- **Feedback:** Trigger immediate visual, auditory, or tactile confirmation (loading indicators, optimistic updates, status toasts) after every user input.
- **Constraints:** Block invalid inputs and impossible states in the UI via disabled controls, input masks, bounded pickers, and step-gated forms.
- **Affordance:** Style interactive elements (buttons, links, sliders, drag handles) with clear visual depth, borders, or cursors signaling how they operate.
- **Consistency:** Enforce **internal consistency** (one label, icon, and layout pattern per action across all screens) and **external consistency** (standard OS/browser shortcuts, back behavior, and modal dismissal).
- **Mental & Navigation Models:** Align UI structure with the **user’s mental model**, calibrate timeouts and defaults to realistic human reaction speeds (**system’s user model**), and organize flows strictly as **linear**, **hierarchical**, or **webbed**.
- **Error Prevention (Gulfs of Execution & Evaluation):** Treat user errors as design defects. Prevent **slips** (right goal, wrong click/tap) with generous hit targets and spacing around destructive buttons; prevent **mistakes** (wrong goal) by pairing icons with text labels and displaying clear state summaries.

## 2. Steve Krug’s Usability Principle & Dimensions
- **Don’t Make Me Think:** Make every screen self-explanatory at a glance with clear visual hierarchy and unambiguous labels.
- **8 Usability Dimensions:** Validate every flow for **Usefulness**, **Learnability**, **Memorability**, **Effectiveness**, **Efficiency**, **Visibility**, **Error Recovery**, and **Satisfaction**.
- **User Tiers:** Surface guided prompts for **novices**, clear menu paths for **casual users**, and keyboard shortcuts or batch actions for **frequent/expert users**.

## 3. Jakob Nielsen’s 10 Usability Heuristics
- **H-1 Visibility of System Status:** Display real-time progress bars, loading skeletons, active markers, and save states.
- **H-2 Match Between System & Real World:** Use domain-familiar terms and natural ordering; hide raw database keys or internal jargon.
- **H-3 User Control & Freedom:** Provide visible `Undo`, `Redo`, `Cancel`, and `Back` exits; include a responsive cancel button on any operation exceeding 10 seconds.
- **H-4 Consistency & Standards:** Follow a shared style guide and platform conventions; never use two different labels for the same action.
- **H-5 Error Prevention:** Eliminate error-prone conditions and require explicit confirmation dialogs before destructive or irreversible actions.
- **H-6 Recognition Rather Than Recall:** Keep valid options, recent items, and formatting hints visible inline instead of relying on user memory.
- **H-7 Flexibility & Efficiency of Use:** Support keyboard shortcuts, customizable defaults, and progressive disclosure for power workflows.
- **H-8 Aesthetic & Minimalist Design:** Strip decorative clutter and low-value text that compete with primary actions.
- **H-9 Help Recognize, Diagnose & Recover from Errors:** Write plain-language error messages stating what failed and how to resolve it.
- **H-10 Help & Documentation:** Embed searchable, concise, step-by-step contextual help where complex tasks occur.

## 4. Ben Shneiderman’s Error Message Guidelines
- Never display alarming or blaming words (`FATAL`, `INVALID`, `BAD`), ALL-CAPS text, or raw numeric error codes.
- Use polite, neutral, actionable phrasing with inline field-level help, and validate inputs early on change/blur so users never fail at the end of multi-step workflows.

## 5. Emotional & Social Design
- **Norman, Ortony & Revelle’s Emotional Model:** Use calm layouts, clean typography, and reassuring transitions (positive affect broadens user tolerance and problem-solving); eliminate dead links, gimmicks, visual noise, and intrusive or patronizing pop-ups (the "Clippy" anti-pattern).
- **Reeves & Nass’s Social Etiquette:** Phrase prompts and failure notices with polite, respectful human etiquette without pretending the software is human.

## 6. Microsoft’s 3 Inclusive Design Principles
Design for permanent, temporary, and situational impairments:
1. **Recognize Exclusion:** Audit views for barriers (mouse-only hover, color-only status cues, audio-only alerts, cramped touch targets).
2. **Learn from Diversity:** Support varied vision, hearing, motor, cognitive, literacy, and environmental conditions (glare, noise, one-handed use).
3. **Solve for One, Extend to Many:** Build captions, full keyboard navigation, and high-contrast themes as core features benefiting all users.

## 7. The 7 Principles of Universal Design
1. **Equitable Use:** Deliver identical or equivalent functionality, privacy, and security to every user without segregation.
2. **Flexibility in Use:** Support mouse, keyboard, touch, and assistive input interchangeably, accommodating varied pacing.
3. **Simple & Intuitive Use:** Remove unnecessary steps, order content by importance, and confirm task completion clearly.
4. **Perceptible Information:** Pair color with icons/text, maintain strong contrast, and provide semantic HTML/ARIA labels for screen readers (VoiceOver, TalkBack, NVDA, JAWS) and Braille displays.
5. **Tolerance for Error:** Isolate hazardous controls, warn early, and provide fail-safe undo.
6. **Low Physical Effort:** Minimize repetitive clicks, pointer travel, and deep navigation trees.
7. **Size & Space for Approach & Use:** Ensure legible typography and well-spaced hit targets across viewports.

## 8. Multimodal, Cross-Device & Input Principles
- **Sensory Redundancy:** Prevent visual overload by pairing visual states with keyboard/screen-reader support and optional haptic or audio cues.
- **Non-Vocal Audio:** Use intuitive **Auditory Icons** (Bill Gaver) or brief synthesized **Earcons** (Blattner) for background alerts, paired with mute/volume controls.
- **Midas Touch Principle (Robert Jacob):** Separate passive hover or eye gaze from intentional activation so users never trigger accidental actions.
- **Voice & Speech (6 Required Stages):** Implement **(1) Initiation** (push-to-talk/wake trigger), **(2) Visible sample commands**, **(3) Noise/recognition error handling**, **(4) Fast text/tap correction**, **(5) Intent-to-action mapping**, and **(6) Confirmation dialogs** before high-impact actions.

## 9. Microsoft Research’s 18 Human-AI Interaction Guidelines (Amershi et al.)
Apply human-centered AI judgment first—verify *when to AI vs. not to AI*, and *when to automate vs. augment human control*:
- **Initially:**
  - **G1 Make clear what the system can do:** Display scope and capability boundaries on first use.
  - **G2 Make clear how well it performs:** Show confidence indicators, uncertainty ranges, or accuracy caveats.
- **During Interaction:**
  - **G3 Time services based on context:** Trigger AI suggestions at natural workflow pauses without interrupting active input.
  - **G4 Show contextually relevant information:** Ground outputs in the user’s current view, selection, and task state.
  - **G5 Match relevant social norms:** Align tone, formality, and phrasing with user and cultural context.
  - **G6 Mitigate social biases:** Audit defaults, labels, and generated outputs to prevent demographic or cultural bias.
- **When Wrong or Uncertain:**
  - **G7 Support efficient invocation:** Provide a single-click or shortcut trigger to invoke AI assistance.
  - **G8 Support efficient dismissal:** Allow one-click dismissal, hiding, or ignoring of unwanted AI outputs.
  - **G9 Support efficient correction:** Provide inline editing and direct manual overrides for every AI-generated result.
  - **G10 Scope services when in doubt:** Present top-N options, ask clarifying questions, or fall back to manual input when confidence is low.
  - **G11 Make clear why the system did what it did:** Surface concise rationale, key factors, or source citations alongside outputs.
- **Over Time:**
  - **G12 Remember recent interactions:** Retain short-term session context for seamless follow-up actions.
  - **G13 Learn from user behavior:** Adapt gradually to repeated user edits and explicit preferences.
  - **G14 Update and adapt cautiously:** Avoid abrupt layout shifts or silent behavior changes across model updates.
  - **G15 Encourage granular feedback:** Embed lightweight per-item feedback controls (thumbs up/down, flag).
  - **G16 Convey consequences of user actions:** Explain how edits, ratings, or toggles affect future AI behavior.
  - **G17 Provide global controls:** Expose a settings panel to customize, pause, or reset AI personalization and memory.
  - **G18 Notify users about changes:** Display clear changelogs or notices when AI models or capabilities update.