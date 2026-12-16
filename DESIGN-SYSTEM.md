# CraftHQ design system

**Version 0.5 · 16 Dec 2026**
A shared file: change it only in its own pull request, approved by the other owner (see `CLAUDE.md`).

**One file for the whole design system.** The principles, the foundations and every token, the shell, the views, the patterns and the components, the content rules, accessibility, the rules for code and the token check, where the code still differs, and the decisions behind it all are here. Two files make it work: `src/styles/globals.css` defines the tokens this file names (§3), and `scripts/check-tokens.mjs` checks the code against them (§12). Until 16 Dec 2026 this file was called `DESIGN.md`: a code comment that cites `DESIGN.md §3.1` means §3.1 here, and the section numbers haven't changed.

## Contents

0. How this document works
1. What we're designing
2. Principles
3. Foundations: colour, type, spacing, layout, shape, icons, motion
4. App shell and navigation
5. Views: list, board, calendar, timeline, tables, dashboard
6. Workflows and patterns
7. Components
8. Interaction and micro-interactions
9. Content and voice
10. Responsive behaviour
11. Accessibility
12. Implementation rules
13. Review checklist
14. Known deviations in the current code
15. Decisions
16. Changelog

---

## 0. How this document works

- **This document is the authority.** When code, a screenshot or a mock-up disagrees with it, the document wins. Fix the code, or change the document first in its own pull request.
- **Scope.** Every screen inside the signed-in CraftHQ app. The login page and other *brand surfaces* (§1.3) share the colours, type family and voice, but use their own scale.
- **How rules are marked.** Everything is a rule unless it says **(Proposed)**, which means "do this unless you have a reason, and say why in the PR". §15 records the decisions made so far. A new open question goes there too, and is decided together before anyone builds the parts it blocks.
- **How patterns are written.** Each pattern says *Use when*, *Don't use when* and *Why*. Big decisions also have **In plain words**: one sentence you can say to a client or a stakeholder.
- **Changing it.** Open a small PR that touches only this file, plus `src/styles/globals.css` if tokens change, so the two never drift apart. The other owner approves it.
- **For Claude.** Before any UI work, read the sections that apply. Use tokens only, and run `npm run lint`, which includes the token check (§12). If a screen needs a pattern that isn't here, stop and ask; don't invent one silently. If existing code breaks a rule, say so, and fix it only if it's in your owner's area. Run the checklist in §13 before proposing a commit.

### 0.1 The short version

If you read nothing else, follow these:

1. Whatever needs a person comes first on every screen (§2.1).
2. Never ask for an approval without showing the evidence in the same view (§2.2).
3. At most two rows of page chrome above the content (§4.5).
4. Blue means "you can act here", "selected" or "focused". Nothing else is blue, not even a status (§3.1).
5. A status is an icon plus a label plus a tone, never colour alone. Amber: a person must act. Red: stuck or failed. Green: done or merged. Ink and motion: an agent at work (§7.12).
6. Agents show their plush faces; people are initials in circles (§7.13).
7. Body text is 14 px (`text-body`). Nothing is smaller than 12 px (§3.2).
8. Tokens only: no hex values and no `[arbitrary]` values. `npm run lint` checks (§12).
9. Buttons are 32 px pills, rows 36 px, and touch targets 44 px (§3.3, §7.1).
10. One click, then Undo. Confirm, inline, only what can't be undone (§6.11).
11. No drop shadows. Depth comes from surfaces, hairline rings and the scrim (§3.5).
12. Details open beside the list; the list stays where it is and the URL updates (§4.7).
13. Only agents bounce. Interface motion is quick, never overshoots, and has a reduced-motion version (§3.7).
14. Use sentence case, verb-plus-object buttons and no em dashes. Errors say what happened and what to do next (§9).
15. The keyboard reaches everything, and Esc closes the top layer (§8.1).

---

## 1. What we're designing

### 1.1 The product

CraftHQ is a command centre for a team of AI agents that builds software. A team connects GitHub and Claude, then writes or imports stories the way it already writes tickets. The agents plan, build and check each story: the **PM** plans the work and answers questions, the **Developer** writes the change, the **Designer** offers directions to pick from, the **Tester** checks the change against what the story asked for, and the **Debugger** picks up anything that failed. People step in where the agents need them: approving a plan, answering a decision, reviewing a pull request. Nothing merges without a person.

### 1.2 Who works in it

| Person | Comes to CraftHQ to… | So the interface must… |
|---|---|---|
| Engineer or engineering lead | answer the agents' decisions, review pull requests, see what's in flight | put what's waiting on them first, and show requirement → checks → results before any approval |
| Product owner | write stories, follow progress, see what shipped | make writing a story fast, and show progress without jargon |
| Workspace admin | connect accounts and repositories, invite people | make setup short, guided and safe to leave halfway |

### 1.3 Two kinds of surface

| | Work surfaces | Brand surfaces |
|---|---|---|
| Where | lists, story pages, panels, forms, settings: about 95% of the app | login, onboarding, welcome screens, celebrations |
| Feel | dense, calm, fast | spacious, warm, playful |
| Type | 12–20 px (§3.2) | Display (`text-display`) and the login's `.hero-title` |
| Controls | 28–32 px pills; 32 px filled fields | up to 54 px fields and pill buttons |
| Agents | small faces and statuses only | plush renders and video loops |

Never bring brand-surface scale into a work surface.
**Why:** people spend hours a day in work surfaces. Big controls waste space and slow down scanning.

### 1.4 Asana as the benchmark

Asana is our bar for clarity, workflow speed and polish. It's a benchmark, not a template: we study why its patterns work and then solve the same problems our own way. (v0.4: where this table says ticket and robot, read story and agent, §4.1.)

| Asana does | Why it works | CraftHQ does |
|---|---|---|
| One persistent sidebar: Home, My tasks and Inbox at the top, then Starred, Projects (filled automatically by recent use) and Teams | Orientation never changes, your own work is one click away, and a list ranked by use needs almost no upkeep. | The same shape. **Needs you** sits near the top because robots wait on people, and Projects lists the ones you used recently (§4.3). |
| Search "front and center" in a top bar, with **+ Create** at the top left | Search and create are reachable from anywhere. | Search and New live in the sidebar. There's no top bar on desktop, so the content gets the height (§4.2). |
| A project's views (Overview, List, Board, Timeline, Calendar, Dashboard) are tabs over the same tasks, and saved views become extra tabs | One set of data, many lenses, and the views never diverge. | The same, but we only offer views that fit the data (§4.5). |
| Task details open in a right pane while the list stays visible; full screen is one click away; the title stays pinned as you scroll | You never lose your place. | The same panel, plus a URL that updates, with the content ordered as an evidence trail (§4.7, §6.2). |
| Every task has exactly one assignee | Ownership is never ambiguous. | Every ticket shows who holds it right now: a robot (by its stage) or the person it's waiting for (§4.7, §7.17). |
| Enter adds the next task, unnamed tasks remove themselves, and fields edit in place | Capture first, add detail later. | The same (§6.1, §6.13). |
| Sections are groups in List and columns in Board | One mental model across views. | Stages group the list and form the board's columns (§5.1, §5.2). |
| Inbox is one triage queue, and archiving (not deleting) clears it | Reaching inbox zero is safe. | **Needs you** holds only what a person must act on (§6.5). |
| Undo toasts at the bottom left instead of "Are you sure?", with an adjustable duration | Fast and forgiving, and accessible. | The same (§6.5, §6.11). |
| Saving a view makes it the default for everyone in the project | Everyone sees the same thing, though personal views are a frequent request. | A shared default for each view, plus your own changes saved just for you, and Reset to go back (§6.3). |
| A neutral canvas, with colour kept for state and user-chosen project colours, plus a colour-blind mode | The work stands out. | Stricter: blue only for action, and tones only for status. Colour never carries meaning alone, so no separate colour-blind mode is needed (§3.1, §11). |
| An occasional, random celebration creature when a task is completed | A rare, unpredictable reward. | Not copied. Our Builder marks real milestones (a project's first merge, then its 10th, 50th and 100th), and it can be turned off (§8.6). |
| Tab+letter shortcuts for most actions | Power users move fast. | `⌘K` and single keys that can be turned off. Tab keeps its normal job of moving focus (§8.1). |
| Phone apps built around My tasks, Inbox, search and adding tasks | The desktop is for dense work. | On phones, the job is triage and capture: answer questions, check status, write a ticket (§10). |

**Never copy:**
- the Asana name, wordmark and three-dot logo
- its coral brand colour and its coral create button
- its illustration style and empty-state art
- the celebration creatures and the random-creature mechanic
- its brand line and coined names ("My tasks", "Recently assigned", "Portfolios", "Goals", "Bundles", "AI Teammates")
- its help-centre and interface copy, and its icons
- its Tab+letter shortcut scheme
- its exact layouts and measurements

Sources: help.asana.com, developers.asana.com, asana.com/inside-asana and forum.asana.com, checked in November 2026.

---

## 2. Principles

### 2.1 Whatever needs a person comes first

Agents stop when they need an answer or an approval, so the time people take to respond is what limits how fast work ships. Every screen shows what's waiting on the current person before anything else: the **Needs you** count in the sidebar, the Needs you deck on the dashboard, and the callout at the top of a story.
**In plain words:** "The app always shows you first what the agents need from you, so work never stalls."

### 2.2 Evidence before approval

Never ask anyone to approve, merge or close a change without showing, in the same view, the requirement, the checks written for it, their results and the risk tier.
**In plain words:** "You never approve anything blind. The proof is right next to the button."

### 2.3 Work first, chrome second

The content gets the space. There are at most two rows of chrome above it, no decoration on work surfaces, and every control has to earn its place.
**In plain words:** "The screen is for your work, not for our buttons."

### 2.4 Edit where you see it

Click a title to rename it, and click a field to change it. Changes save automatically. There's no separate edit mode and no Save button for a single field.

### 2.5 Never lose your place

Details open beside the list. The URL always describes what's on screen, so links, reloading and Back all work. Filters and sorting stay as you left them.

### 2.6 Fast and forgiving

Every input gets visible feedback within 100 ms. Edits apply immediately and roll back if they fail. Reversible actions offer Undo instead of a confirmation. Anything people do often has a shortcut.

### 2.7 Colour means something

The interface is neutral by default. Blue means you can act, something is selected, or something has focus. Status tones mean state, and each tone means one thing everywhere (§3.1). An agent's coat means which agent. Nothing else gets colour.
**In plain words:** "When something is coloured, it's telling you something."

### 2.8 Warm crew, exact work

The plush agents bring warmth on brand surfaces and in small, rare moments. Work surfaces stay precise and quiet. Only agents bounce.
**In plain words:** "The agents have personality; your data doesn't need any."

---

## 3. Foundations

All values are CSS custom properties in `src/styles/globals.css`, in two layers, which is Tailwind 4's own model:

1. **Primitives** in `:root`: the colour scales (§3.1). Tailwind makes no classes from them, so components can't use them directly.
2. **Semantic tokens** in `@theme inline`, which point at the primitives. Each one becomes a class (`bg-card`, `text-muted-foreground`, `text-body`, `rounded-card`). Components use these classes and nothing else (§12).

Tailwind has no theme for durations and layers, so those are plain variables, used through Tailwind's variable syntax: `duration-(--duration-instant)`, `z-(--z-modal)`.

### 3.1 Colour

#### Primitives

The scales the semantic tokens are made from. Components never use them directly; Tailwind makes no classes from them.

| Scale | 25 | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `--neutral-*` | `#fcfcfc` | `#f7f7f7` | `#f4f4f5` | `#e8e8e8` | `#e3e3e3` | `#cbcbcb` | `#b5b5b5` | `#8e8f94` | `#6d6e6f` | `#4a4b4d` | `#1e1f21` | `#111112` |
| `--blue-*` | `#f7faff` | `#eef3fd` | `#e6edfc` | `#c6dafe` | `#9bbeff` | `#6095fa` | `#2f6fed` | `#2459d6` | `#1c4dc1` | `#143a95` | `#0f2a69` | `#091b43` |
| `--green-*` | `#f8fef9` | `#f0fdf4` | `#dcfce7` | `#bbf7d0` | `#86efac` | `#4ade80` | `#22c55e` | `#16a34a` | `#15803d` | `#166534` | `#14532d` | `#052e16` |
| `--amber-*` | `#fffdf5` | `#fffbeb` | `#fef3c7` | `#fde68a` | `#fcd34d` | `#fbbf24` | `#f59e0b` | `#d97706` | `#b45309` | `#92400e` | `#78350f` | `#451a03` |
| `--red-*` | `#fff8f8` | `#fef2f2` | `#fee2e2` | `#fecaca` | `#fca5a5` | `#f87171` | `#ef4444` | `#dc2626` | `#b91c1c` | `#991b1b` | `#7f1d1d` | `#450a0a` |

`--neutral-0` is white.

- **Neutrals:** every step is a grey the app already shows: the dashboard's measured set, the login canvas (25) and v0.3's ink (950).
- **Blue:** 50, 100, 500 and 600 are the blues already in the code. The other steps are generated in OKLCH on 500's hue. White text passes 4.5:1 from 500 up.
- **Green, amber and red:** Tailwind v3's scales, which the status tokens have used since v0.1. The 25 steps are generated halfway between 50 and white.
- Tailwind's own palette classes (`bg-blue-500`, `text-gray-600`) are a different set of colours. Never use them (§12).

#### Surfaces, text and edges

| Token | Class | Value | Use |
|---|---|---|---|
| `--bg` | `bg-background` | neutral-25 | The canvas of brand surfaces, such as the login page |
| `--card` | `bg-card` | white | The frame, sheets, cards, menus, modals |
| `--text` | `text-foreground` | neutral-900 `#1e1f21` | Primary text, and icons when active (16.5:1 on white) |
| `--muted` | `text-muted-foreground` | neutral-700 `#6d6e6f` | Secondary text, placeholders, default icons (5.1:1 on white, 4.6:1 on `bg-field` and on the wash) |
| `--faint` | `text-faint` | neutral-600 `#8e8f94` | Disabled text, the outlines of checkboxes and radios, empty status dots (3.2:1). Never for text people need to read |
| `--border` | `border-border` | neutral-200 `#e8e8e8` | Dividers, row rules, the sheet's edge |
| `--border-card` | `border-border-card`, `shadow-card` | neutral-300 `#e3e3e3` | The edge of a white card that sits on white |
| `--border-strong` | `border-border-strong` | black at 14% | Hovered cards, the rule under table headers |
| `--border-control` | `border-border-control` | neutral-400 `#cbcbcb` | Outlined controls: secondary buttons, the top-bar search |
| `--border-control-hover` | `border-border-control-hover` | neutral-500 `#b5b5b5` | Their hover |
| `--inverse` | `bg-inverse` | neutral-900 | Tooltips, toasts, the GitHub button, the Core risk tag |
| `--on-inverse` | `text-on-inverse` | white | Text and icons on the inverse surface |
| `--on-inverse-link` | `text-on-inverse-link` | blue-300 `#9bbeff` | Links on the inverse surface |
| `--on-inverse-success` | `text-on-inverse-success`, `bg-on-inverse-success` | green-400 `#4ade80` | A pass or a merge on the inverse surface, such as a dark code card |
| `--on-inverse-danger` | `text-on-inverse-danger`, `bg-on-inverse-danger` | red-400 `#f87171` | A failure on the inverse surface |
| `--scrim` | `bg-scrim` | `rgb(17 17 18 / 0.32)` | Behind modals |

**Why these values:** they're what the app already shows on every screen except the docs articles and the login page, which used v0.3's `#111112` ink and translucent greys. One ink and one muted grey everywhere (§15, decision 13).

#### State layers

Translucent, so they work on white, on the wash and on tints.

| Token | Class | Value | Use |
|---|---|---|---|
| `--hover` | `bg-hover` | black 4% | Hover on rows, menu items, ghost and icon buttons |
| `--field-bg` | `bg-field` | black 5% | Filled fields, chips, the neutral status tint, skeletons |
| `--field-bg-hover` | `bg-field-hover` | black 7% | A hovered field |
| `--pressed` | `bg-pressed` | black 7% | Pressed controls, the current nav item, the open row |
| `--selected` | `bg-selected` | blue-500 at 8% (blue-50 on white) | Selected rows and cards |
| `--selected-hover` | `bg-selected-hover` | blue-500 at 12% (blue-100 on white) | A hovered selected row |

#### Action blue

| Token | Class | Value | Use |
|---|---|---|---|
| `--cta` | `bg-primary` | blue-500 `#2f6fed` | Primary button fill, checked controls, progress, drop indicators. White text on it is 4.55:1 |
| `--cta-hover` | `bg-primary-hover` | blue-600 `#2459d6` | Primary hover |
| `--cta-active` | `bg-primary-active` | blue-700 `#1c4dc1` | Primary pressed |
| `--cta-hover` | `text-primary-strong` | blue-600 | Every piece of blue text, such as links (6.0:1 on white). `bg-primary-strong` is v0.3's name for the hover |
| `--focus` | `outline-focus` | blue-500 | The focus outline |
| `--focus-ring` | (in `shadow-focus`) | blue-500 at 16% | The halo around a focused field |

Rules:
- Blue appears only where you can act (primary buttons, links, switches, checked controls), on selected items and on focus. The one exception is charts, where categorical slot 1 is blue.
- Blue is never a status, a "your turn" chip, a heading, decoration, an info banner, a recommendation box or the current-location marker.
- Blue text always uses `text-primary-strong`. `bg-primary` is for fills.

Current, selected and focused look different:

| State | Look | Example |
|---|---|---|
| Current (where you are) | `bg-pressed`, `text-foreground`, medium weight | The active nav item, the active tab (foreground underline), the row whose panel is open |
| Selected (what you picked) | `bg-selected` and a checked blue checkbox | Rows picked for a bulk action |
| Focused (where the keyboard is) | 2 px `--focus` outline with a 2 px offset | Any focusable element |

#### Status tones

| Tone | Mark: dots, icons, bars | Ink: text | Tint: backgrounds | Means |
|---|---|---|---|---|
| Positive | `success` green-600 (3.3:1) | `success-ink` green-800 (7.1:1) | `success-tint` green-600 at 10% | done, merged, passed, connected |
| Attention | `warning` amber-600 (3.2:1) | `warning-ink` amber-800 (7.1:1) | `warning-tint` amber-600 at 10% | a person must act: their turn, a decision, a review, a stalled run, an expiring connection |
| Negative | `danger-ink` red-700 (6.5:1) | `danger-ink` red-700 | `danger-tint` red-700 at 8% | stuck, failed, error, destructive |
| Neutral | `muted-foreground` | `foreground` | `field` | new, queued, waiting on a teammate, closed, cancelled, information |
| Active | `foreground`, plus motion | `foreground` | none | an agent is at work |

All contrast figures are measured on white. Each ink on its own tint is at least 5.6:1.

Rules:
- **One meaning per colour** (§15, decision 17). Amber always means a person must act. Red means stuck or failed. Green means done or merged. An agent at work is ink plus motion, never green. A person's turn is amber, never blue.
- The marks (green-600, amber-600) are 3.2–3.3:1: icons, dots and bars only, never text. Text uses the ink.
- There's no blue "info" tone. Information is neutral, with the `Info` icon.
- Status colour is never used on its own (§7.12).
- Marks sit on `bg-card` or `bg-background`, not on top of fills.

#### Provider connection buttons

A provider's connection button may wear that provider's own colours, but only that one button, only while it's the next step (§6.6), and only where the provider's brand rules allow it. Everything else stays in CraftHQ's colours.

| Provider | Button | Text and mark | Why |
|---|---|---|---|
| GitHub | `bg-inverse` (`#1e1f21`) | white text, GitHub's official white mark | GitHub allows its mark only in white, black, grey or green, unmodified |
| Claude | `bg-brand-claude` `#c4522c`, hover `bg-brand-claude-hover` `#af4928` | white text, no logo | Claude's orange (`#d97757`, Anthropic's brand guidelines) deepened in the same hue so white text passes 4.5:1. The Claude logo needs Anthropic's approval and its own supplied files |

#### Agent identity

| Agent | Coat | Tint | Role |
|---|---|---|---|
| PM | `agent-pm` `#f1ba3a` | `agent-pm-tint` `#fdf3d6` | plans the work, answers, hands it out |
| Developer | `agent-developer` `#2b88f1` | `agent-developer-tint` `#e3eefd` | writes the change and opens the pull request |
| Designer | `agent-designer` `#8952ea` | `agent-designer-tint` `#efe8fd` | offers directions to pick from |
| Tester | `agent-tester` `#2fc565` | `agent-tester-tint` `#e1f7e8` | checks the change against what the story asked for |
| Debugger | `agent-debugger` `#e93f3e` | `agent-debugger-tint` `#fde6e6` | picks up anything that failed |

The coats are measured from the plush renders (`design/blender/crafthq_team_v002.blend`; faces in `public/images/bots/team/`).

**Checked as a set on 16 Dec 2026, they don't pass the way v0.3's three robot hues did** (CIEDE2000 between each pair, with colour blindness simulated by Machado et al. 2009; the categorical palette's bar is ΔE 9):
- With deuteranopia, Developer and Designer fall to ΔE 5.4. With protanopia, PM and Tester fall to 7.1. Their tints can't be told apart under either (ΔE 0.5 to 1.4).
- PM (1.8:1) and Tester (2.3:1) are under 3:1 on white.
- Each sits close to a colour that means something else: Developer to action blue (ΔE 9.2), Tester to success green (9.7), Debugger to danger red (13.1).

So:
- A coat or tint appears only together with that agent's face and name, as its avatar's backdrop. The face and the name carry identity; the colour adds warmth.
- Never use a coat for text, a status, a button, a chart series, or as the only way to tell two agents apart.
- Changing the coats means re-rendering the agents: open question C (§15).

**Deprecated:** `--bot-asker`, `--bot-builder`, `--bot-checker` and their `-bg` tints, v0.3's three robots. They stay, unchanged, until no code uses them. New code uses the agent tokens.

#### Categorical colours: projects, labels, chart series

| Slot | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Hue | blue | orange | aqua | yellow | magenta | green | violet | red |
| Value | `#2f6fed` | `#eb6834` | `#1baf7a` | `#eda100` | `#e87ba4` | `#008300` | `#6250d6` | `#e34948` |

The palette was validated in this order on white. Neighbouring slots stay distinguishable with red–green colour blindness (ΔE ≥ 9.1) and with normal vision (ΔE ≥ 19.6). Slots 3, 4 and 5 are under 3:1 on white, so a text label must always accompany them.

Rules:
- Assign the slots in order and never cycle back. A ninth category becomes "Other".
- Show the colour as an 8 px dot or a 16 px rounded square beside a text label, never as a fill behind text.
- Agents never get series in their coat colours (see Agent identity).

#### Charts

- Pick the form first. Sometimes the answer is a single number, not a chart.
- One y-axis per chart; never two.
- Two or more series get a legend. Up to four series also get direct labels. Text uses the ink tokens, never the series colour.
- Sequential (magnitude): one blue ramp, `#cde2fb` `#9ec5f4` `#6da7ec` `#3987e5` `#256abf` `#184f95` `#0d366b` (light to dark). Ordered steps start no lighter than `#86b6ef`.
- Diverging: blue ↔ red with a grey midpoint (`#f0efec`).
- Status in a chart uses the status marks, with an icon and a label.
- Every chart has a hover tooltip and a table view of the same data.
- Gridlines use `--border`; axis labels are `text-caption` and muted.

#### Dark mode

Dark mode is the same tokens with a second value. `html[data-theme="dark"]` in `globals.css` overrides only the semantic tokens that change; light (`:root`) is the base, so anything that's the same in both, such as the Claude button and the chart colours, is written once. Components never change for it: no `dark:` classes, no theme checks in code. Anything a component types by hand (a hex, `bg-white`, a black shadow) stays light, which is why the token check (§12) comes first.

**Principles** (from the research behind the plan: Linear, Vercel Geist, Radix, Apple, Material, GitHub Primer, Atlassian, Slack and Figma):

- **Near-black, never black.** The darkest grey is `#0e0f11`; pure black glows and smears light text.
- **Higher is lighter.** The wash, then the canvas, then cards and sheets, then menus each step up a little in lightness.
- **Rings, not shadows.** Shadows don't show on dark. Every edge is a white ring at 8 to 16%, which also keeps v0.4's "no drop shadows" in both themes.
- **Off-white text in three tiers,** checked with WCAG and with APCA, which judges light-on-dark text more truthfully. Secondary text reaches APCA Lc 60.
- **Hues move to their lighter steps** for text and marks. The primary fill stays blue-500, so white text on it keeps 4.55:1.
- **State layers stay translucent** (white instead of black), so one value works on every surface.

**Night greys**, the only new primitives (`--night-*`, numbered like the neutrals: higher is darker):

| Step | 950 | 900 | 850 | 800 | 750 | 400 | 300 | 50 |
|---|---|---|---|---|---|---|---|---|
| Value | `#0e0f11` | `#121316` | `#18191c` | `#1f2024` | `#26272b` | `#868990` | `#b0b3ba` | `#ecedef` |

**Dark values.** Contrast is on a card (`#18191c`); on the canvas it's slightly higher, on a menu slightly lower.

| Token | Light | Dark | Dark contrast |
|---|---|---|---|
| `--wash-base` | `#f0f0f3` | night-950 | the darkest layer |
| `--bg` | neutral-25 | night-900 | |
| `--card` | white | night-850 | |
| `--overlay` (*new*, `bg-overlay`) | white | night-800 | menus, popovers, modals: one step above a card |
| `--inverse` / `--on-inverse` | neutral-900 / white | night-750 / night-50 | 12.7:1. Tooltips and toasts stay a dark surface, so code cards keep their green and red |
| `--text` | neutral-900 | night-50 | 15.0:1 |
| `--muted` | neutral-700 | night-300 | 8.4:1, APCA Lc 60 |
| `--faint` | neutral-600 | night-400 | 5.0:1, still never for text people need to read |
| `--link` (*new*, `text-primary-strong`) | blue-600 | blue-300 | 9.4:1. Blue text no longer shares the primary hover's token |
| `--border`, `--border-card`, `--border-strong` | as above | white 8%, 10%, 18% | |
| `--border-control` / hover | neutral-400 / 500 | white 20% / 30% | |
| `--ring` / `--ring-drag` (*new*, in the shadow tokens) | black 8% / 12% | white 10% / 16% | |
| `--hover`, `--pressed`, `--field-bg`, `--field-bg-hover` | black 4%, 7%, 5%, 7% | white 5%, 8%, 6%, 9% | |
| `--field-bg-focus` | white | night-900 | |
| `--selected` / hover | blue-500 8% / 12% | blue-400 16% / 22% | |
| `--focus` / `--focus-ring` | blue-500 / 16% | blue-400 / 28% | 6.0:1 |
| `--scrim` | `rgb(17 17 18 / 0.32)` | black 60% | |
| `--cta`, hover, active | blue-500, 600, 700 | the same | white on it 4.55:1 |
| Positive: mark, ink, tint | green-600, 800, 600 at 10% | green-500, 300, 500 at 15% | ink 9.7:1, mark 6.0:1 on the tint |
| Attention: mark, ink, tint | amber-600, 800, 600 at 10% | amber-400, 300, 500 at 15% | ink 9.3:1, mark 8.0:1 |
| Negative: ink (and mark), tint | red-700, 700 at 8% | red-300, 500 at 16% | 7.8:1 |
| Agent tints | each agent's tint | the coat at 18% in night-850 | the coats stay |
| The wash, Manual | `#f2f2f4`, `#ececef` | night-900, night-950 | a barely lighter top left |
| The wash, Auto | `#e9eefa`, `#fbe3d6` | the Auto light's blue at 10%, orange at 8%, in night-950 | |

**Choosing it.** An inline script in `BaseLayout.astro` sets `data-theme` on `<html>` before the first paint, so no page flashes the wrong theme. The choice is "light", "dark" or "system" in `localStorage` (`crafthq.theme`); `?theme=dark`, `light` or `system` in the address sets it. "System" follows the device live. Until every area passes the token check, the default is light, so nobody lands in a half-dark app; then it becomes "system", with Light, Dark and System in the account menu.

**Art.** Pages whose art is rendered on white pass `lightOnly` to `BaseLayout` and stay light whatever was picked: today the login (its Builder clip is blended with `darken`). The agents' stills and loops are rendered on white and blended with `multiply`, which turns them dark on a dark page. Until they're re-rendered with transparent backgrounds and a soft rim light (WebP and WebM with alpha), an agent in dark sits on its own tint (`bg-agent-*-tint`), where `multiply` still works. People's own screenshots and previews are never filtered; they get a hairline frame.

**Still to do:** the chart colours are validated on dark before any chart ships; the PM's glow gets its dark version (its own warm amber, blended with `screen` so it adds light) when Ask PM moves to tokens.

**In plain words:** "Dark mode is the same app at night: the same colours mean the same things, the layers are told apart by light instead of shadow, and nothing glares."

**In plain words:** "We use colour sparingly, so when something is coloured it means something: blue is for things you can click, amber means it's your turn, red means something's stuck and green means it's done."

### 3.2 Typography

- **Family:** Inter (variable, with optical sizing), self-hosted and loaded once in `src/layouts/BaseLayout.astro`.
- **Mono:** the system mono stack (`font-mono`), for IDs such as `hq-43`, branch names, paths and code.
- **Serif** (`font-serif`): not used in the app.

| Role | Class | Size / line height | Weight | Tracking | Use |
|---|---|---|---|---|---|
| Caption | `text-caption` | 12 / 16 | 400 (500 for emphasis) | 0 | badges, timestamps, meta, column headers, tooltips |
| Body | `text-body` | 14 / 20 | 400 | 0 | the default: rows, menus, inputs, panels |
| Reading | `text-reading` | 16 / 24 | 400 | 0 | story descriptions, chat messages, decisions, docs articles; inputs on touch screens |
| Label | `text-label` | 14 / 20 | 500 | 0 | buttons, form labels, nav items, tabs |
| Heading | `text-heading` | 14 / 20 | 600 | 0 | card and panel section titles, form groups |
| Subtitle | `text-subtitle` | 16 / 24 | 600 | 0 | modal and popover titles, sections of a page |
| Title | `text-title` | 20 / 28 | 600 | −0.01em | page titles, the story title |
| Display | `text-display` | 34 / 40 | 600 | −0.02em | the greeting on Ask PM and on a story's welcome, first-use empty states |
| Metric | `text-metric` | 30 / 36 | 500 | 0 | KPI values |

Each class sets the size, the line height, and the role's weight and tracking. A weight class after it still wins (`text-caption font-medium`). Tailwind's `text-xs`, `text-sm`, `text-base`, `text-xl` and `text-3xl` have the same sizes and line heights as Caption, Body, Reading, Title and Metric, so v0.3 code using them doesn't have to change.

**Headings in the page outline.** Pick the level from the outline and the look from this table; never skip a level to get a smaller size.

| Element | Look | Where |
|---|---|---|
| `h1` | Title (Display on welcome screens) | one per page: the page or story title |
| `h2` | Subtitle | sections of a page, modal titles |
| `h3` | Heading | card and panel titles, form groups |
| `h4` to `h6` | Heading, or Caption in `font-medium text-muted-foreground` for small group labels | rare: prefer fewer levels |

**Other names for the same roles:** body large, regular and small are Reading, Body and Caption. An overline is Caption in `font-medium text-muted-foreground`, in sentence case (no all-caps). Button and nav text is Label. Input text is Body, or Reading on touch screens so iOS doesn't zoom.

Rules:
- Use weights 400, 500 and 600 only.
- Nothing is smaller than 12 px, and there are no other sizes: `text-[13px]` and `text-[15px]` aren't roles.
- Tracking comes with the role (Title, Display). Don't type letter-spacing by hand.
- Use `tabular-nums` for anything that lines up or updates: numbers in tables, counts, durations, timers. Large KPI numbers can stay proportional.
- Use sentence case. No all-caps, except acronyms such as PR, ID and UI.
- Long text runs at most about 70 characters per line (`max-w-prose`); reading columns are `max-w-reading` (720 px).
- In rows, titles truncate to one line. On cards they truncate to two lines (`line-clamp-2`). Either way the full text shows in a tooltip. Panels and pages never truncate titles.
- Links inside sentences are underlined. Standalone links, in lists and navigation, aren't.

**Why 14 px body text:** it's dense enough to scan long lists and large enough to read for hours, and it fits the 4 px grid with a 20 px line.

### 3.3 Spacing and sizing

The base unit is 4 px: Tailwind's spacing scale, where `1` is 4 px. These are the steps, from 2 to 96 px:

| Class step | 0.5 | 1 | 1.5 | 2 | 2.5 | 3 | 3.5 | 4 | 5 | 6 | 8 | 10 | 12 | 16 | 20 | 24 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| px | 2 | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 20 | 24 | 32 | 40 | 48 | 64 | 80 | 96 |

- 10 and 14 px (`2.5`, `3.5`) are for padding inside controls only: buttons, chips and fields. Layout spacing uses the other steps.
- No arbitrary values (`p-[18px]`). Every Tailwind step works, not only the ones in the table: a step is 4 px times its number, in quarters (`w-70` is 280 px, `pl-6.5` is 26 px). A component's own sizes and offsets that aren't in the table use those steps, rounded to an even number of pixels. Widths and heights of layout regions are layout tokens (§3.4).
- Grid templates and aspect ratios may be written out (`grid-cols-[44px_minmax(0,1fr)]`, `aspect-[4/3]`) when their sizes come from this section or §3.4.

| Spacing | Value | Where |
|---|---|---|
| Icon to label, inside a control | 6 px (`gap-1.5`) | buttons, chips |
| Between items in a row or a menu | 8 px (`gap-2`) | row cells, menu icon to label |
| Related items | 4–8 px | label to field, stacked meta |
| Groups | 16–24 px | form sections, card stacks |
| Sections | 32–48 px | page sections, dashboard rows |
| Sheet padding | 24 px from 768 px, 16 px below | the content sheet, panels, modal bodies |
| Card padding | 16 px, or 24 px for large cards | cards and the right-hand boxes |

Control heights:

| Size | Height | Class | Use |
|---|---|---|---|
| xs | 24 | `h-6` | controls inside rows and cards |
| sm | 28 | `h-7` | toolbars, filter chips, dense forms |
| md | 32 | `h-8` | the default for buttons, fields, selects and menu items |
| lg | 40 | `h-10` | the main action in onboarding and first-use empty states |
| touch | 44 | `h-11` | the minimum on touch screens (`pointer-coarse:`); brand surfaces |

- **Density:** list and table rows are 36 px (`h-9`). Group headers, rail items and menu items are 32 px. Board cards have 12 px padding and an 8 px gap.
- **Targets:** everything clickable is at least 24 × 24 px, and at least 44 × 44 px on touch screens. A control that looks smaller grows its hit area, not its look.

### 3.4 Layout and breakpoints

The app is a white frame holding one sheet. The top bar runs the full width, the rail sits on the left, and the content sheet beside them curves at its top-left corner. This is the shell as built for the dashboard (`docs/design/dashboard-plan.md` §7), recorded in v0.4 (§15, decision 20).

| Region | Size | Token | Notes |
|---|---|---|---|
| Top bar | 48 px, full width | `h-bar` | the CraftHQ mark, search (`⌘K`), Manual or Auto, Notifications and the account menu |
| Rail | 56 px; opens to 176 px | `w-rail`, `w-rail-open` | the destinations, with their names |
| Content sheet | the rest of the width | `rounded-tl-sheet` (40 px) | white, with a hairline ring, from 1024 px; it scrolls inside |
| Detail panel | 480 px | `w-panel` | a second sheet; how it opens depends on width (§4.7) |
| Reading column | 720 px | `max-w-reading` | the story chat, docs articles |
| Forms | 672 px | `max-w-form` | settings |
| Content | 1344 px | `max-w-content` | the dashboard and lists |

**The wash.** Behind white cards on the dashboard, story pages and Ask PM, the sheet holds a soft gradient: cool at the top left, warm at the bottom right. On Manual it's soft greys; on Auto it's blue and orange (§4.9). Cards on the wash have no ring (§3.5). Work that isn't in cards (lists, settings, docs) sits on plain white.

Its colours are tokens, used only for the wash and the Auto light, never for a status:

| Token | Value | Use |
|---|---|---|
| `--wash-base` (`bg-wash-base`) | `#f0f0f3` | under the gradient |
| `--wash-manual-cool`, `--wash-manual-warm` | `#f2f2f4`, `#ececef` | the top left and the bottom right on Manual |
| `--wash-auto-cool`, `--wash-auto-warm` | `#e9eefa`, `#fbe3d6` | the same corners on Auto |
| `--auto-light-blue`, `--auto-light-orange` | `#7aa0ff`, `#ff9a62` | the Auto light around the edge of the screen (§4.9), mixed in oklch |

The breakpoints are Tailwind's defaults: `sm` 640, `md` 768, `lg` 1024, `xl` 1280, `2xl` 1536. No one-off breakpoints (`min-[900px]`). Design at 1440 and 1280, then check 1024, 768 and 390 before every PR.

### 3.5 Shape: radius, borders, elevation, opacity, layers

**Radius:**

| Class | Size | Use |
|---|---|---|
| `rounded-sm` | 4 px | checkboxes, keyboard hints |
| `rounded-md` | 6 px | menu items, tooltips, ID chips, skeleton lines |
| `rounded-lg` | 8 px | fields, menus, toasts, inline alerts, segmented controls |
| `rounded-xl` | 12 px | a box inside a card |
| `rounded-2xl` | 16 px | modals, the top corners of bottom sheets |
| `rounded-card` | 24 px | cards, the right-hand boxes on a story, the Needs you deck |
| `rounded-sheet` | 40 px | the content sheet's top-left corner |
| `rounded-full` | | buttons, icon buttons, chips, status pills, filters, the top-bar search, people's avatars, switches |
| `rounded-agent` | 30% | an agent's face on a square backdrop (§7.13). `rounded-robot` is v0.3's name |

Nested corners: the inner radius is the outer radius minus the padding (a 24 px card with 12 px padding holds 12 px boxes), and never less than 4 px. Menus are the one exception: an 8 px container with 6 px items.

**Borders:** 1 px hairlines (`border-border`, `border-border-card`). 1.5 px for the outlines of checkboxes and radios and for empty status dots. 2 px for the focus outline and the current tab's underline. Separate things with one method at a time: space, a hairline or a fill, never all three. Focus is shown with an outline, never by changing a border.

**Elevation.** There are no drop shadows (§15, decision 16). Depth is a white surface, a hairline ring and, for modals, the scrim:

| Layer | Made of | Token | Use |
|---|---|---|---|
| Flat | nothing | | everything resting on a sheet |
| Card | a white surface; a hairline ring only when the card sits on white | `shadow-card` or `border-border-card` | cards and boxes. A white card on the wash has no ring |
| Floating | a white surface and a black 8% ring | `shadow-floating` | menus, popovers, the bulk bar. Toasts and tooltips are inverse, with no ring |
| Modal | a white surface and a black 8% ring, over the scrim | `shadow-modal`, `bg-scrim` | modals, bottom sheets |
| Drag | a black 12% ring, and scale 1.02 | `shadow-drag` | an item being dragged |

`shadow-raised`, `shadow-popover` and `shadow-overlay` are v0.3's names. They now draw the same rings and are deprecated. `shadow-focus` is the filled field's focus ring (§7.3).
**In plain words:** "Nothing floats on a fake shadow. Things sit on white, edged by a hairline, and a dimmed backdrop says when something needs your answer first."

**Opacity:**

| Use | Value |
|---|---|
| Disabled controls | `opacity-50` |
| Scrim | 32% (`bg-scrim`) |
| State layers | hover 4%, field 5%, pressed and field hover 7%, all black |
| Selected | 8%, hovered 12%, blue |
| Status tints | 8–10% of the tone's mark |
| Focus halo | 16% blue |

Use the tokens; don't add opacities to colours by hand (`bg-black/[0.06]`).

**Layers:**

| Layer | Token | Class |
|---|---|---|
| Content | | `z-0` |
| Sticky headers | `--z-sticky` (10) | `z-(--z-sticky)` |
| The shell: top bar and rail | `--z-shell` (20) | `z-(--z-shell)` |
| The overlay panel | `--z-panel` (30) | `z-(--z-panel)` |
| Menus and popovers | `--z-popover` (40) | `z-(--z-popover)` |
| Modals | `--z-modal` (50) | `z-(--z-modal)` |
| Popovers inside modals | `--z-modal-popover` (60) | `z-(--z-modal-popover)` |
| Toasts | `--z-toast` (70) | `z-(--z-toast)` |
| Tooltips | `--z-tooltip` (80) | `z-(--z-tooltip)` |

Never use other values (`z-[54]`, `z-[999]`). Two exceptions:
- Inside a component, `z-1` and `-z-1` order its own parts (a ring over an image, a fill behind a label).
- Something that has to sit just above a layer is computed from that layer's token, with the reason beside it: the Auto light is `calc(var(--z-modal) + 4)`, so it stays visible over a modal's scrim and under a menu opened from the modal.

### 3.6 Iconography

- Use lucide-react only (1.75 is installed). Some names changed in 1.x: use `CircleExclamationPoint`, not `CircleAlert`, and `CircleQuestionMark`, not `CircleHelp`.
- **Sizes and strokes:**

| Size | Stroke | Use |
|---|---|---|
| 12 | 2 | inside status pills and badges |
| 14 | 1.75 | beside caption text, in meta lines |
| 16 | 1.75 | the default: buttons, menus, rows |
| 20 | 1.75 | empty states, phone bars |
| 24 | | outside services' logos |

  No other sizes or strokes (13 or 18 px; 1.5, 2.5 or 3 strokes).
- **Colour:** `currentColor`. Icons are muted by default, and foreground when hovered, active or selected. Status icons use the tone's mark colour, and icons inside primary buttons are white.
- Pair icons with a label by default. Use icon-only buttons just for universal actions (close, more, search, add, back, copy, expand), and always give them an `aria-label` and a tooltip.

One icon per concept:

| Concept | Icon |
|---|---|
| Chats (the dashboard) | `MessageCircle` |
| Stories | `ListTodo` |
| Docs | `BookOpen` |
| Notifications | `Bell` |
| Search | `Search` |
| New | `Plus` |
| Filter / Sort / Group | `ListFilter` / `ArrowUpDown` / `Rows3` |
| More | `Ellipsis` |
| Close / Back | `X` / `ArrowLeft` |
| Opens outside CraftHQ | `ArrowUpRight` |
| Copy | `Copy` |
| Expand the panel | `Maximize2` |
| Settings | `Settings` |
| Connections | `Plug` |
| Decision | `MessageCircleQuestionMark` |
| Stages: Planning / Building / In review / Pull request / Done | `ClipboardList` / `Hammer` / `Eye` / `GitPullRequest` / `CircleCheck` (drawn and animated by `StageIcon`) |
| New / Queued | `CircleDashed` / `Clock` |
| Merged / Closed without merging / Cancelled | `GitMerge` / `GitPullRequestClosed` / `CircleSlash` |
| Passed / Failed, stuck | `CircleCheck` / `CircleX` |
| Needs a person | `CircleExclamationPoint` |
| Agent working | `LoaderCircle` |
| Requirement | `FileText` |
| Information | `Info` |
| Drag handle | `GripVertical` |
| Locked | `Lock` |
| Help | `CircleQuestionMark` |

- **Custom icons:** only when lucide has nothing suitable. Draw them on a 24-unit grid with round caps and joins and the 1.75 stroke, as `StageIcon` does.
- **Outside services:** use the official logo from each company's brand guidelines, unmodified, at 20–24 px. Never redraw or recolour a logo, and never use one as decoration.
- **The CraftHQ mark** appears once in the app, at the left of the top bar. Agents' faces are covered in §7.13.

### 3.7 Motion

Tokens:

| Token | Value | Use |
|---|---|---|
| `--duration-instant` | 120 ms | hover, press, colour changes |
| `--duration-fast` | 150 ms | fades, tooltips, exits |
| `--duration-base` | 200 ms | menus, popovers, toasts, list inserts |
| `--duration-slow` | 300 ms | modals, panels, sheets, folds and height glides |
| `--duration-playful` | 450 ms | agent moments only |
| `--duration-highlight` | 600 ms | the highlight after a live update; a status's colours fading to the new ones |
| `--ease-out` | `cubic-bezier(0.2, 0, 0, 1)` | things entering |
| `--ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | things leaving |
| `--ease-in-out` | `cubic-bezier(0.4, 0, 0.2, 1)` | things moving across the screen |
| `--ease-plush` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | agents only (it overshoots) |
| `--ease-ambient` | `cubic-bezier(0.45, 0, 0.55, 1)` | slow ambient motion: the wash, the Auto edge light, breathing faces |

In classes: `duration-(--duration-instant)` and `ease-out`. In CSS files: `var(--duration-instant)` and `var(--ease-out)`. In framer-motion, use the same numbers. Tailwind's own durations (`duration-150`) aren't tokens, even where the number matches.

A bar or meter that follows a live value (a voice level, an upload, a countdown) moves linearly: `ease-linear` over `--duration-instant`. The Auto light (§4.9) keeps its own longer timings: it's a one-off moment, not interface motion.

| Element | Enter | Exit |
|---|---|---|
| Menu, popover | fade, a 4 px slide from the trigger and scale 0.98 → 1; 200 ms, ease-out | fade; 150 ms, ease-in |
| Tooltip | fade, 150 ms, after a 500 ms delay | fade, 120 ms |
| Modal | fade and scale 0.98 → 1, 200 ms; the scrim fades in over 200 ms | 150 ms |
| Panel, sheet | slides in from its edge; 300 ms, ease-out | 200 ms, ease-in |
| Toast | slides up 8 px and fades in, 200 ms | fade, 150 ms |
| Row insert, remove, reorder | height and fade (framer-motion `layout`), 200 ms | 150 ms |
| Fold (a section opening or closing) | the height glides, 300 ms, ease-out | 200 ms |
| Status change | colours fade to the new tone over 600 ms; the words cross-fade; the height glides | |
| Streamed text | each word fades in and glides up | |

Rules:
- Exits are faster than entrances.
- Nothing pops or jumps: a change of size glides, a swap cross-fades.
- Animate `transform` and `opacity`, and use framer-motion `layout` or the fold components for size. Don't animate width, height, top or left directly in CSS.
- Only agents bounce (`--ease-plush`). Interface motion never overshoots.
- Nothing loops on a work surface except an agent at work (the stage icon's loop, the live line), the skeleton pulse and the PM's breathing face. Ambient loops longer than a second may set their own duration, with `--ease-ambient`.
- Page content doesn't animate in when a page loads. The exceptions are the login intro (§8.8) and a story's first-visit welcome.
- **Reduced motion** (`prefers-reduced-motion: reduce`): movement becomes a fade of 150 ms or less, or nothing. Loops stop, and agent videos show their posters.
- **Pause animations:** a setting stops every loop for people who find motion distracting (WCAG 2.2.2).

---

## 4. App shell and navigation

### 4.1 Objects and vocabulary

A workspace contains projects. Projects contain stories. A story gets a plan, decisions, checks, a preview and a pull request. People and agents are members of a workspace, and connections link it to outside services.

| Word in the UI | Means | Don't say |
|---|---|---|
| Workspace | a company's CraftHQ | instance, org, tenant |
| Project | one product or repository the agents work on | repo (in labels), board |
| Story | one piece of requested work | ticket, task, issue, job |
| Plan | the PM's steps for a story, approved before anything is built | spec, proposal |
| Decision | something the agents need a person to decide | blocker, clarification |
| Check | a test the Tester runs against what the story asked for | eval, test case (in labels) |
| Preview | the running build of a story's change | staging, deploy |
| Pull request (PR) | the change handed to engineers | MR, patch, diff |
| Risk tier | UI-only, Logic or Core | severity, priority |
| Fitting | the one-time step where CraftHQ learns a repository's architecture, conventions and tests | onboarding, indexing, training |
| Ledger | a project's recorded rules | memory, knowledge base |
| Connection | a linked outside account or tool | integration, plugin |
| Agent | the PM, the Developer, the Designer, the Tester or the Debugger | AI, bot, robot, model names |

The statuses' own words are in §7.12.

### 4.2 Shell

```
┌────────────────────────────────────────────────────────────────────────────┐
│ ◉ CraftHQ    ⌕ Search  ⌘K               Manual | Auto     bell   (avatar) │  top bar, 48
├──────┬─────────────────────────────────────────────────┬───────────────────┤
│ rail │ ╭ content sheet                                 │ detail panel 480  │
│ 56   │ │ title row                                     │ (sheet)           │
│  ◌   │ │ tabs and view controls                        │                   │
│  ◌   │ │ content, on the wash where it's in cards      │                   │
│  ◌   │ │                                               │                   │
└──────┴─┴───────────────────────────────────────────────┴───────────────────┘
```

The top bar holds the global actions: search (`⌘K`), Manual or Auto, Notifications, and the account menu (the avatar, top right, with Settings and Sign out). The rail holds the destinations.
**Why:** search and your own menus sit where people expect them on every screen, and the rail keeps the content wide. This replaces v0.3's shell without a top bar (§15, decision 20).

### 4.3 Rail

- **Items:** Chats (the dashboard), Stories, and Docs at the foot. Each is an icon with its name.
- **Width:** 56 px with icons; it opens to 176 px with names.
- **Names:** shown as CSS labels, so they appear at once and before any script loads (open question D, §15).
- **States:** hover `bg-hover`; the current item is `bg-pressed` with foreground text.
- **Not here:** Settings and Sign out live in the account menu.
- **Keep it short:** don't add a destination without updating this document.

### 4.4 Workspaces and projects

- The workspace name is always visible at the top of the sidebar. Switching workspace reloads everything in the new context and lands on its Home.
- Switch projects from the sidebar or from `⌘K`, where recent projects come first.
- A new project takes the next unused categorical colour, shown as a 16 px rounded square.
- Teams (Proposed, later): if a workspace needs teams, they become a sidebar section above Projects, like Starred.

### 4.5 Page header

- **Row 1, the title row (48 px):** the project's colour square and its name (`text-xl font-semibold`, editable in place). On the right: a facepile of members (people as circles, agents as rounded squares), Share, the page's primary action (such as New story) and More (⋯).
- **Row 2, tabs and view controls (40 px):** view tabs on the left (List, Board, Calendar, Timeline, Dashboard, offering only the views that fit the data). On the right: Filter, Sort, Group, Display (⋯, for columns and density) and search-in-view (`Search`, which expands into a field).
- **Filter chips:** active filters add a 32 px chip bar under row 2 until they're cleared.
- The header stays fixed while the content scrolls, and it holds at most one primary button.

### 4.6 Main content

- Lists, boards, calendars and timelines use the full width of the sheet.
- Reading pages, such as a story's chat and docs articles, center a column of `max-w-reading` (720 px).
- Settings pages have a 200 px subnav on the left (`w-50`) and forms of `max-w-form` (672 px).
- Scrolling happens inside the content sheet, not the window, so the sidebar and the header stay put.

### 4.7 Detail panel

**Use when:** viewing or editing one item while keeping the list in view.
**Don't use when:** a multi-step setup (use a modal), comparing two items (use the full page), or settings (use a page).

Behaviour:
- It opens on a click, or on Enter when a row or card has focus. The open row shows `bg-pressed`.
- The URL updates (for example `?story=hq-142`, or a nested route), so reloading, sharing and Back all reopen the same state.
- Esc or ✕ closes it and returns focus to the row. With the panel open, `J` and `K` move to the next or previous story in the current view's order.
- It's 480 px wide (`w-panel`). Resizing it from its left edge, from 440 to 760 px, is Proposed. Expand (`Maximize2`) opens the full page.
- Its placement depends on the window width:
  - 1536 px and wider: it docks beside the list, and the list narrows.
  - 1024 to 1535 px: it floats over the right side of the list with `shadow-floating` and no scrim, and the list stays usable.
  - Below 1024 px: it goes full screen, with Back.
- It isn't modal, so focus isn't trapped inside it. `F6` moves between the sidebar, the content and the panel (Proposed).

Anatomy, from top to bottom:
1. **Bar (48 px):** the story ID (mono; click to copy) and the status pill. On the right: Copy link, Expand, More, Close.
2. **Title:** `text-xl font-semibold`, editable in place, wraps. When it scrolls out of view, the bar shows it instead.
3. **Needs-you callout,** when the person viewing has something to do: an attention tint that says exactly what's needed and offers the action ("Answer 2 questions", "Review pull request"). When the story is waiting on someone else, a neutral line says who it's waiting for.
4. **Pipeline strip:** PM → Developer → Tester → Review → Merged (§7.17).
5. **Properties:** two columns. Each label is 120 px wide in muted `text-sm`; each value is `text-sm` and editable on click. The properties are Status, Project, Requested by, Risk tier, Labels, Created and Updated.
6. **Description:** `text-base`, editable in place.
7. **Evidence trail** (§6.2).
8. **Activity and comments,** with the composer pinned to the bottom (`⌘Enter` sends).

### 4.8 URLs and state

- Every view, filter set, sort order and open item has a URL. Copy link copies exactly what you're looking at.
- Your changes to a view (filters, sort, grouping, columns, density) are saved just for you, on top of that view's shared default (§6.3).
- Unsent comments and answers are kept per story until they're sent or discarded.


### 4.9 Manual and Auto

- **The control:** Manual | Auto, a segmented control in the top bar (in the account menu below 768 px). On Manual, every decision waits for a person. On Auto, the PM takes the decisions that wait on you and says what it decided ("Decided on Auto"), and Undo still works.
- **The look:** on Auto the wash turns blue and orange (§3.4), and a thin blue-to-orange line rests around the edge of the screen. Choosing Auto draws that light around the edge once. On Manual the wash is soft greys.
- **The one blue that isn't an action:** the Auto light marks the mode. The control says it in words, so the colour never carries the meaning alone.

---

## 5. Views

### 5.1 List, the default view for stories

**Use when:** scanning, sorting and editing many stories. It's the default view.
**Don't use when:** the question is about flow across stages (use the board) or about dates (use the calendar or timeline).

Anatomy:
- **Column header (32 px, sticky):** muted `text-xs font-medium` labels. Sortable columns show `ArrowUpDown` on hover and the sort direction when active.
- **Group header (32 px):** a chevron, the group name, a count, and `+` on hover. Lists group by stage by default.
- **Row (36 px),** from left to right:
  - a checkbox, shown on hover, on focus, or whenever any row is selected
  - the status icon
  - the ID, in muted mono `text-xs`
  - the title, which fills the space and truncates
  - labels
  - the risk tag
  - the agent's or person's avatar
  - the time it was updated, in muted `text-xs`, right-aligned

  People choose the columns in Display.
- **Add row** at the end of each group: `+ New story`.

Behaviour:
- A click or Enter opens the panel. A right-click opens the same menu as ⋯.
- **Inline add:** type a title and press Enter to create the story and start a new blank row. Esc on an empty row cancels.
- **Manual order:** a drag handle (`GripVertical`) appears on hover, but only when the sort is Manual.
- **Live updates:** agent updates change rows in place with a 600 ms highlight. A row never moves while it's under the pointer or has keyboard focus. If an update would re-sort it, it moves when the pointer leaves the list.
- **Filters:** the open item stays visible until the panel closes, even if an edit means it no longer matches the filters.
- **Finished work** (Proposed): Merged and Closed stories older than 14 days are hidden by default. Display → Show all brings them back.
- **Collapsed groups** stay collapsed until you open them again.
- **Keyboard:** ↑/↓ or `J`/`K` move, Enter opens, `X` selects, Shift with ↑/↓ extends the selection, `⌘A` selects everything in the view, and Esc clears.
- **Empty:** empty groups are hidden by default (Display → Show empty groups). For an empty view, see §6.7.
- **Loading:** 8 skeleton rows with the same columns.
- **Phone:** two-line rows (the title, then status, ID and avatar), with no columns.

### 5.2 Board

**Use when:** seeing how work flows through the stages, with up to about 50 cards per column.
**Don't use when:** comparing many fields (use a list or table), or when the grouping field has more than 8 values.

Anatomy:
- **Columns:** 288 px wide (`w-72`) with a 12 px gap and no fill. Each has a sticky header with its name, a count, `+` (if people may add cards there) and ⋯.
- **Card:** `bg-card`, a hairline border, `rounded-xl`, 12 px padding, and an 8 px gap between cards.
  - Top line: the ID and the risk tag (`text-xs`).
  - Title: `text-sm`, two lines at most.
  - Footer, with no more than four items: labels, the avatar (with its working ring), the checks summary ("11/12" with a tone icon), and the count of open questions (attention).
- **Hover:** `border-border-strong` with `shadow-raised`.

Behaviour:
- **Dragging cards:** people can drag a card into a column only when they're allowed to set that stage, such as Closed. The stages CraftHQ sets itself (Asking, Building, Checking, Merged) aren't drop targets: they dim and show a not-allowed cursor.
  **Why:** agents own their stages, so nobody can drag a card to "Merged" and fake progress.
- **Collapsing:** a column collapses to a 40 px strip showing its name vertically and its count, and stays collapsed until you open it again.
- **Scrolling:** the board scrolls horizontally. Shift with the mouse wheel scrolls sideways, and dragging near an edge scrolls automatically.
- **Phone:** one column per screen (85% of the width) with snapping, and a column switcher at the top.

### 5.3 Calendar

**Use when:** items have a date that people set, such as a target date or a release.
**Don't use when:** showing when agents did things (use Activity), or items without dates.

- **Month and week views,** month by default. Today's date number sits in an inverse circle, not a blue one, and weekend day numbers are muted.
- **Cells:** up to three chips, then "+N more". A chip is a 20 px `text-xs` line: status icon, title (truncated), project colour dot.
- **Unscheduled:** a drawer on the right holds items without a date. Drag one onto a day to set its date, or use "Set date…" in its menu.
- **Adding:** click an empty part of a day to add a story with that date. Weekends can be hidden (Display).
- **Keyboard:** the arrow keys move between days, and Enter opens that day's list.
- **Phone:** an agenda list, grouped by day.

### 5.4 Timeline (Proposed, later)

**Use when:** planned work with start dates, end dates and dependencies.
**Don't use when:** items lack dates, or there are fewer than about five of them (use a list).

- **Names:** a list on the left, scrolling in step with the chart.
- **Bars:** 24 px tall, `rounded-md`, neutral (`bg-field`), with the status icon. A selected bar is `bg-selected`.
- **Today:** a 1 px `--text` line labelled "Today". Zoom levels are weeks, months and quarters.
- **Dependencies:** 1 px muted lines with arrowheads. A conflicting dependency turns the line negative.
- **Milestones:** 12 px diamonds.
- **Editing:** drag a bar to move it, or drag its edges to resize it. Both also work from the item's menu ("Change dates…").
- **Unscheduled:** a tray on the right, as on the calendar.
- **Phone:** not offered. Show a list sorted by date, with a note.

### 5.5 Tables

For settings, admin lists, connections and the detail tables on dashboards.

**Use when:** comparing several fields across many rows.
**Don't use when:** there are fewer than about five rows (use a list), or the content is narrative (use cards).

- **Header row:** 32 px, muted `text-xs font-medium` in sentence case, with a `border-border-strong` rule underneath.
- **Rows:** 36 px with 12 px cell padding and a hairline between rows. No zebra stripes.
- **Alignment:** text and dates on the left, numbers on the right with `tabular-nums`. Statuses show as pills, and actions sit in a final ⋯ column.
- **Sorting:** click a header to cycle through ascending, descending and none.
- **Wide tables:** the first column stays put when scrolling sideways.
- **Long tables:** with more than about 100 rows in a work view, virtualise the rows. Numbered pages are only for audit and admin tables.
- **Selection:** a checkbox column (§6.10).
- **Phone:** horizontal scrolling with the first column fixed, or a stacked card per row when there are four fields or fewer.

### 5.6 Dashboard and Home

The dashboard area owns these screens; these are the shared patterns.

The purpose is to answer three questions within five seconds: what needs me, what's moving and what shipped.

- **Grid:** 12 columns with a 16 px gap (24 px at 1280 px and wider). Order: Needs you, Working now, Recently merged, Project health.
- **Widget:** `bg-card`, a hairline border, `rounded-xl`, 16 px padding, no shadow. The header has the title (`text-sm font-semibold`), an optional "View all" and ⋯. Each widget loads on its own, with its own skeleton and its own error state.
- **KPI tile:**
  - a label in muted `text-xs`
  - the value in `text-3xl font-medium`
  - the change: an arrow icon with text, in the positive or negative ink only when "up" has an agreed meaning, and neutral otherwise
  - an optional sparkline

  Never colour the value. No more than six tiles.
- **Charts:** follow §3.1 Charts. Each chart's title names the one question it answers ("Checks passing, last 30 days").
- **New workspace:** the first-use state is a setup checklist with the Developer: Connect your accounts, Connect a repository, Write your first story. The first step opens `ConnectAccountsModal`.

**Don't:** use decorative charts or auto-rotating content, use more than one chart type for the same question, or show numbers without a unit or a time range.

---

## 6. Workflows and patterns

### 6.1 Creating a story

**Entry points:** New story in the sidebar (`C` from anywhere), the primary action in the page header, `+ New story` at the end of a list group or board column, and "New story" in `⌘K`.

- **Quick-create modal** (`max-w-xl`):
  - **Fields:** Title (required), Description (`text-base`, grows as you type), Project (defaults to the current one), Labels (optional).
  - **Footer:** a "Create more" toggle that keeps the modal open, then Cancel and **Create story** (`⌘Enter`).
- **Defaults come from context:** the current project, the group or column the story was started from (if people may set it), or the calendar day.
- **Inline create** in a list takes a title only. Enter creates the story and starts the next row. An empty new row disappears when you leave it. Pasting several lines creates one story per line (Proposed).
- **After creating,** a toast says "hq-142 created" with **Open**.
- **Validation:** only the title is required. Errors appear next to the field when the form is submitted, and nothing typed is ever lost.

**Don't:** use a wizard, require more than the title, or open a full page just to create a story.

### 6.2 Story details: the evidence trail

The panel and the story page show the work in the order it happens, so the proof always sits above any approval:

1. **Requirements:** one row each, with the ID chip, the statement, a result icon (passed, failed or not run) and the number of checks.
2. **Questions** from the PM: one card each.
   - Each card shows the PM's avatar, the question (`text-base`), the options if the PM offered any (as a radio list), an answer field and **Send answer**.
   - An unanswered question shows an attention mark and "Needs your answer".
   - An answered question collapses to the answer, who gave it and when. It can be reopened.
3. **Change:** the Developer's status, the branch (mono) and the elapsed time while building.
4. **Checks:** a summary line ("11 passed · 1 failed"), then the checks grouped by requirement ID, failed ones first. Each shows its result, its duration and "View log".
5. **Pull request:** the title, the repository and branch (mono), the risk tier tag, the state (Open, Approved, Merged or Closed) and **Review on GitHub** (`ArrowUpRight`; opens a new tab).
6. **Activity:** agent events as compact one-line entries (muted `text-xs` with a small agent avatar), and people's comments as full entries. A toggle switches to "Comments only".

Any approve, merge or "mark done" control sits next to the checks summary and the risk tier (§2.2).

### 6.3 Filter, sort, group and saved views

- **Filter:** the Filter button opens a popover.
  - Quick filters sit at the top: Needs me, Mine, Failed checks, Updated this week.
  - Below them, "Add filter" builds a filter from a field, a condition and a value.
  - Active filters appear as chips under the header, the button shows a count, and "Clear" removes them all.
- **Sort:** one field and a direction, chosen from a menu. "Manual" is offered where drag ordering exists.
- **Group:** by one field. Groups collapse, and empty groups are hidden by default.
- **Persistence:** every view has a shared default. Your own changes to its filters, sort, grouping and columns are saved just for you, on the server. Changing the default for everyone is a separate, deliberate action ("Save as default for everyone"). Filters are also in the URL, so a link shows the same thing.
  **Why:** a shared default keeps a team looking at the same thing, and personal changes stop people fighting over it.
- **Saved views** (Proposed): "Save as view" adds a named tab.
- **Reset:** Display → Reset view returns you to the shared default.
- **No results:** "No stories match these filters", with **Clear filters**.

**Don't:** put filter controls inside column headers (filters live in one place), or silently hide the item that's open.

### 6.4 Search and the command palette

- **Opening it:** `⌘K` or `Ctrl K` opens the palette (`max-w-2xl`, 20% from the top, `shadow-overlay`, with the scrim). `/` focuses search-in-view instead.
- **Before typing:** it shows recent items and common actions.
- **While typing:** results are grouped as Stories, Projects, People and agents, and Actions (New story, Connect GitHub, Settings…).
- **Result rows (40 px):** an icon or avatar, the title with the matching text in `font-semibold`, muted meta (project · ID), and ↵ or a shortcut on the right.
- **IDs:** typing an exact story ID puts that story first.
- **Keys:** ↑/↓ move, Enter opens, `⌘Enter` opens in a new tab, Esc closes.
- **Speed:** results arrive within about 150 ms of a pause in typing, with skeleton rows after 300 ms.
- **No results:** "No results for "…"", with suggestions: check the spelling, or try a story ID.

Search-in-view filters the current list as you type. It's separate from global search.

### 6.5 Notifications

Pick the channel by what the person has to do:

| Channel | For | Lasts | Example |
|---|---|---|---|
| Needs you | anything that's blocked until a person acts | until it's done or archived | "PM has 2 questions on hq-142" · "PR ready for review" · "GitHub connection expired" |
| Toast | the result of your own action | 5 s by default (errors 8 s), paused on hover or focus; Preferences can make toasts last 10 s or stay until dismissed | "Story closed · Undo" |
| Banner | a state of the page or workspace that persists | until it's resolved | "Claude isn't connected, so agents can't start work. · Connect Claude" |
| Inline message | feedback on one field or section | until it's fixed | a field error; a section that failed to load |
| Modal | a decision needed before going on | until it's answered | "Disconnect GitHub?" |
| Badge | a count | live | Needs you 3 |
| Browser notification | Needs you items only, and only if people opt in | until seen | none |

Rules:
- Agent events never show as toasts, because toasts interrupt. They update in place, and they go to Needs you only when a person must act.
- One toast at a time; the rest queue.
- One banner per page. Negative beats attention, which beats neutral.

**Needs you items:**
- Each item shows the avatar, a summary (`text-sm`, with the story title in medium), the project, the time, and one inline action (Answer, Review or Reconnect). Archive appears on hover (`E`).
- Items are grouped by story, newest first.
- Unread items have a 6 px foreground dot and a medium-weight title.
- "Archive all" offers Undo.

**Toasts:** their look, place, timing and Undo rules are in §7.14.

### 6.6 Connections

Follow this pattern in onboarding, in Settings → Connections and in `ConnectAccountsModal`.

- **Row:** the top line has the official logo (24 px), the name (`text-sm font-semibold`) and a status pill (§7.12), with the action on the right. Under the name, one muted line says what CraftHQ does with the connection. It runs the full width of the row and wraps with `text-pretty`, so no line ends on a single word. Once something has happened, that line shows the detail that matters instead: the account, or the reason it needs attention.
- **States:**

| State | Shows | Action |
|---|---|---|
| Not connected | a grey "Not connected" pill, and the purpose line | **Connect**: primary for the next required one, secondary otherwise |
| Connecting | a "Connecting" pill with a spinner, and "Approve CraftHQ in the GitHub window that opened." | Cancel |
| Connected | a green "Connected" pill, and the account under the name ("@name · 3 repositories") | ⋯ → Manage, Disconnect |
| Needs attention | an amber "Needs attention" pill, and the reason under the name ("Access expired", "No repositories yet") | **Reconnect** |
| Failed | a negative inline message: what happened and what to do next | Try again |

- **Order:** required connections first, then optional ones. Show progress in words ("1 of 2 connected").
- **Required is the default:** don't label every row "Required". Say once, in the modal's description, that all of them are needed, and tag only an optional service "Optional" (the same rule as optional form fields, §6.14).
- **Before connecting,** say in up to three plain bullets what CraftHQ will be able to do, with a link to the details.
- **OAuth:** open the provider in a popup (or redirect, on phones).
  - If the popup is blocked, show "No window? Open GitHub" as a link.
  - Cancelling or failing returns to Not connected with an inline message. It's never a dead end.
- **Connect, then paste a code** (how Claude connects):
  - **Connect Claude ↗** opens Claude's page in a new tab, where the person signs in. The row then shows a "Code from Claude" field with the helper text "Claude opened in a new tab. Sign in there, then paste the code it shows.", in mono with pasting allowed, and **Connect**. Enter also submits.
  - The code is the one the provider's page shows after the person signs in. Never ask for a sign-in code from an email: that belongs on the provider's own page, and asking for it looks like phishing.
  - A wrong code says "That code didn't work. Check it, or get a new one from Claude." An expired code says "That code has expired. Get a new one from Claude." Both offer **Open Claude again**.
- **Button wording:** people are already signed in to CraftHQ when they connect accounts, so the buttons say **Connect GitHub ↗** or **Connect Claude ↗**, never "Sign in with…". "Sign in" appears only where it's literally true, on the provider's own page. The ↗ marks a button that opens a page outside CraftHQ.
- **Connection buttons** follow §3.1 Provider connection buttons: GitHub's is black with its white mark, Claude's is Claude orange with white text.
- **Keys,** if a service uses one:
  - Use a password-style mono field, and allow pasting.
  - After saving, show only the last four characters ("•••• 9fA2"), with **Replace key**.
  - Validate the key on save, and give a specific error if it fails.
  - Never show the full key again, and never put it in logs, URLs or analytics.
- **Disconnect:** a confirm modal that names the consequence ("Agents will stop opening pull requests in this workspace").
- **The modal:**
  - It takes `open` and `onClose`, and can be closed at any time. Finished connections stay connected.
  - A scrim click closes it only when nothing is in progress.
  - Width: `max-w-xl`, or `max-w-3xl` for more than four services.
  - Footer: **Skip for now** closes it (the dashboard then reminds people to finish setup), and **Go to dashboard** appears once the required connections are made.

### 6.7 Empty states

| Type | When | Shows |
|---|---|---|
| First use | nothing here yet | an agent's face (96 px, on its coat's tint), a title, one sentence, one primary action |
| All clear | a queue is empty because the work is done | a small agent face (64 px), a title, a sentence, no action |
| No results | filters or search hide everything | a muted 20 px `Search` or `ListFilter` icon, a title, **Clear filters** |
| Blocked | a prerequisite is missing | an icon, what's missing and why, and the action (**Connect Claude**) |
| No access | permissions | `Lock`, and who can give access |
| Error | loading failed | see §6.9 |

Examples:
- **First use:** "No stories yet" / "Write a story the way you usually do. The PM reads it first and asks about anything that's unclear." / **New story**
- **All clear, on Needs you:** "Nothing needs you" / "The agents will ask here when they need you."

Rules:
- Centre the empty state in its area, at most 360 px wide (`max-w-90`).
- Never leave a dead end, and never show fake data.
- Agent faces appear only in first-use and all-clear states, and on welcome screens.

### 6.8 Loading

- **Under 300 ms:** show nothing new, and keep the previous content on screen.
- **Over 300 ms:** show skeletons shaped like the final layout (`bg-field`, `rounded-md`, pulsing over 1.5 s, and static with reduced motion).
- **Buttons that are waiting:** a spinner replaces the leading icon, the width stays the same, the button is disabled, and it has `aria-busy="true"`.
- **Edits are optimistic:** apply them straight away. If one fails, roll it back and show a toast with **Retry**.
- **Agent work** takes minutes or hours, so it's a status, not loading. Show the stage and the elapsed time ("Building · 4m"), and the steps when they're known. No spinner may run unlabelled for more than 10 seconds.
- **The shell** (sidebar and header) never disappears; content streams in.
- **Revisits** (Proposed) show the last data straight away from a local cache, then refresh it in place.

**Don't:** use full-page spinners, block the screen with an overlay for non-destructive actions, or show skeletons for things that load in under 300 ms.

### 6.9 Errors and offline

- **Field:** a message under the field (`text-sm`, danger ink, `CircleExclamationPoint`), linked with `aria-describedby`. On submit, focus moves to the first invalid field.
- **Section:** "Couldn't load checks." with **Retry**, inside that section. The rest of the page keeps working.
- **Page:** a message with **Retry** and "Go to Home", inside the content sheet. The shell stays.
- **Offline:** a banner saying "You're offline. Changes will sync when you're back." Actions that need the server are disabled, with a tooltip saying why.
- **Agent failures** are product states, not errors. Show the status (Failed), what failed and the next step ("Retry build", "Edit requirement").
- **Technical detail,** such as error codes and request IDs, goes in a "Details" disclosure with **Copy details**, never in the headline.

### 6.10 Selecting many

- The checkbox appears on a row or card on hover and on focus, and on every row once one is selected.
- **Keys:** `X` toggles the focused row, Shift-click selects a range, `⌘`- or `Ctrl`-click toggles one, `⌘A` selects everything in the view, and Esc clears.
- **Selected items** are `bg-selected` with a checked blue checkbox.
- **Bulk bar:** a floating bar appears at the bottom centre (`shadow-popover`, `rounded-xl`): "3 selected", then Status, Labels, Move, Close, ⋯ and ✕.
- Reversible bulk actions give a toast with Undo. Destructive ones ask for confirmation, with the count ("Delete 3 stories?").

### 6.11 Undo or confirm

| Action | Pattern |
|---|---|
| Reversible: move a story, change its status, relabel, close, archive, reorder | Do it on one click, with a toast offering **Undo**. No confirm step. |
| Can't be undone, or reaches outside CraftHQ: disconnect a service, revoke a token, delete | An inline confirm in place of the control: one sentence of consequence, a danger button with the same verb, and **Cancel** ("Revoke this token? Anything using it stops working. [Revoke token] [Cancel]"). Focus moves to Cancel. |
| Permanent and large: delete a project or a workspace | The same inline confirm, with a field where the person types the name to turn the button on. |

A form that collects something before acting (a reason for cancelling a story) isn't a confirmation: it can stay a modal (§7.9).

**Never:** use "Are you sure?", or ask for confirmation when Undo could handle it.
**In plain words:** "One click does it, and Undo takes it back. We only ask first when there's no way back."

### 6.12 Drag and drop

- **What you grab:** in lists, a `GripVertical` handle that appears on hover; on boards, the whole card. The cursor shows `grab`, then `grabbing`.
- **Lifted item:** `shadow-drag` and scale 1.02, with no rotation. Its old place holds a `bg-field` placeholder of the same height.
- **Drop indicator:** a 2 px blue line with a 6 px circle at its start. Invalid targets dim and show a not-allowed cursor.
- **Auto-scroll:** within 48 px of an edge.
- **Without dragging:** every drag has a menu alternative ("Move to…", "Move up", "Move down", "Set date…").
- **Screen readers:** announce the result ("Moved hq-142 to Closed").

### 6.13 Inline editing and autosave

- **Click to edit:** editable text shows `bg-hover` and a text cursor on hover.
- **Single line:** Enter saves, Esc reverts, and leaving the field saves.
- **Multiple lines:** `⌘Enter` saves and Esc reverts.
- **Saving:** changes save automatically. Show "Saving…" then "Saved" in the panel bar only when saving takes more than a second.
- **Conflicts** (Proposed): if someone else changed the same field in the meantime, show both versions and let the person choose.
- **Explicit Save:** use Save and Cancel buttons only for forms whose fields must apply together, such as a settings section or a connection's setup.

### 6.14 Forms

- **Layout:** one column, with labels above the fields. Page forms are `max-w-2xl`.
- **Groups:** related fields sit under a `text-sm font-semibold` heading, with 24 px between groups.
- **Optional fields:** mark them "(optional)", and don't mark the required ones.
- **Buttons:** in modals, at the bottom right (Cancel, then the primary). In page forms, the primary sits at the bottom left, under the fields.
- **Browser behaviour:** use the browser's `autocomplete` values, and never block pasting.

---

## 7. Components

These are the shared building blocks. They live in `src/components/ui/`, a shared folder: each new component or change goes in its own PR that the other owner approves (§15, decision 5). Until a component moves there, each area keeps its own copy, built to the spec below. **In code** says where each one is today.

**How to read a spec.** Every component has the same parts, and leaves out the ones that don't apply:
- **Use when** and **Don't use when:** where it belongs, and what to use instead.
- **Anatomy:** its parts, in order.
- **Spec:** sizes, tokens and spacing. Every value is a token (§3, §12).
- **States:** only what differs from the defaults in §8.2.
- **Keyboard:** the keys, following the ARIA Authoring Practices Guide (APG) pattern it names. Radix UI builds these for menus, popovers, tooltips, selects and switches; native elements build the rest (§15, decision 4).
- **Accessibility:** roles, names and announcements, with the WCAG 2.2 criterion where one applies (§11).
- **Content:** how to word it (§9).
- **In code:** where it's built today, and what it becomes in `ui/`.

Every component also follows the global rules: tokens only (§12), a visible focus outline (§11), 44 px targets where the pointer is a finger (§3.3), and no drop shadows (§3.5).

### 7.1 Button

**Use when:** an action happens on this screen: save, move, connect, send.
**Don't use when:** it goes somewhere (use a link), it turns a setting on or off straight away (a switch, §7.5), or it picks one of a few modes (a segmented control, §7.11).

| Variant | Look | Use |
|---|---|---|
| Primary | `bg-primary` with white text; hover `bg-primary-hover`; pressed `bg-primary-active` | the one main action in a view or modal |
| Secondary | `bg-card`, a 1 px `border-border-control` edge, foreground text; hover `border-border-control-hover` and `bg-hover` | most actions |
| Ghost | transparent with muted text; hover `bg-hover` with foreground text | toolbars, low-emphasis actions |
| Danger | `bg-danger` with white text; hover `bg-danger-hover` | only the button in an inline confirm (§6.11) |
| Link | `text-primary-strong`, underlined on hover | navigation inside text |
| GitHub, Claude | §3.1 Provider connection buttons | connecting those services |

**Anatomy:** an optional 16 px leading icon, the label, and a trailing `ChevronDown` when it opens a menu.

**Spec:**
- Shape: pills (`rounded-full`), on work and brand surfaces alike (§15, decision 14).
- Sizes: sm 28 px (`h-7 px-3`), md 32 px (`h-8 px-3.5`), the default, and lg 40 px (`h-10 px-4`). On touch screens a filled or outlined button keeps its look and gains an invisible 44 px tap area (`TAP`).
- Text: `text-label`, with a 16 px icon at a 1.75 stroke and `gap-1.5`. A button with only an icon is an icon button (§7.2).
- Buttons in a row sit 8 px apart (`gap-2`). In a footer, Cancel comes before the primary (§6.14).

**States:**
- Hover changes the fill over `--duration-instant`. Pressed moves the button down 1 px (`active:translate-y-px`).
- Disabled: `opacity-50`, no hover, and a reason. A disabled button can't be focused or hovered, so the reason goes in a `Tip` on a focusable wrapper around it (the story page's Pull request box does this), or in helper text beside it.
- Loading: the spinner (§7.17) replaces the leading icon, the width stays the same, and the button is disabled with `aria-busy="true"` (§6.8).

**Keyboard:** Tab reaches it, and Enter or Space presses it (APG Button). `⌘Enter` presses a modal's primary (§8.1).

**Accessibility:** a native `<button>`: `type="button"`, or `type="submit"` in a form. The visible label is its name. A toggle has `aria-pressed`. Text on every variant passes 4.5:1. Disabled controls are exempt (WCAG 1.4.3), which is one more reason a disabled button says why.

**Content:** a verb plus an object, in sentence case: "Move to Planning", "Connect Claude", "Revoke token". Never "OK", "Yes" or "Submit". A danger button repeats the verb of its question: "Revoke this token? … Revoke token".

**In code:** `connect-accounts/Button.tsx` (pills on the demo, still v0.3's 8 px corners on main), `BTN_PRIMARY` and `BTN_SECONDARY` in `stories/controls.ts`, and `dashboard/classes.ts`. They become `ui/Button`, with `variant` and `size` props and a `buttonClasses()` helper for a link that has to look like a button.

**Rules:**
- One primary per view.
- A button that opens a menu ends with `ChevronDown`.
- Full width only on phones and on brand surfaces.

**Don't:** put two primary buttons side by side, make secondary buttons blue, use a button to navigate (use a link), or disable a button without saying why.

### 7.2 Icon button

**Use when:** a common action with a well-known icon, where space is tight: More (⋯), Copy link, Close, Search, Attach.
**Don't use when:** the icon isn't obvious without words (a button with a label), or it's the view's main action (a primary button).

**Anatomy:** one 16 px icon at a 1.75 stroke, centred in a circle.

**Spec:**
- 24, 28 or 32 px (`size-6`, `size-7`, `size-8`, the default), `rounded-full`, in the ghost style: a muted icon; hover `bg-hover` with the foreground ink.
- On touch screens it grows to 44 px (`pointer-coarse:size-11`). One placed absolutely over something keeps its size and gains a 44 px tap area instead (`ICON_BTN_FIXED`).
- On the inverse surface (toasts): the dimmed inverse ink (`text-on-inverse/70`); hover `bg-on-inverse/10` with `text-on-inverse`.

**States:** a toggle (pin, mute, follow) shows `bg-pressed` with the foreground ink while it's on, and has `aria-pressed="true"`.

**Keyboard:** as a button: Tab, then Enter or Space (APG Button).

**Accessibility:** `aria-label` names it, and its `Tip` shows the same name with the shortcut: "Close (Esc)" (§7.8). The icon is `aria-hidden`. 24 px is the smallest target WCAG 2.5.8 allows with a mouse; on touch screens it's 44 px.

**Content:** the name is what it does: "Copy link", "Close", "More actions".

**In code:** `ICON_BTN` and `ICON_BTN_FIXED` in `stories/controls.ts`, `IconButton` in `connect-accounts/Button.tsx` (which still uses `title` on main), and `dashboard/classes.ts`. They become `ui/IconButton`, with `Tip` built in.

**Don't:** leave an icon button without a tooltip, use colour alone to show a toggle is on, or put two icon buttons with the same icon in one view.

### 7.3 Text field and text area

**Use when:** people type a short value (a field) or a few sentences (a text area).
**Don't use when:** the answer is one of a few known options (a select, radios or a segmented control), or a setting is on or off (a switch or a checkbox).

**Anatomy:** the label above; the field; then help text, or the error in its place. A text area can add a counter at its bottom right.

**Spec:**
- Fields are filled, which is CraftHQ's signature: `bg-field` with no border, `rounded-lg`, 32 px tall (md) or 28 px (sm), with `px-3`.
- Text is `text-body`, or `text-reading` on touch screens (`pointer-coarse:text-reading`) so iOS doesn't zoom in. Fields are 44 px tall there.
- The label is `text-label`, 6 px above the field (`gap-1.5`). Help text sits below it in muted `text-body`.
- A text area starts at 3 lines, grows to 12, then scrolls.
- **The one outlined field** is the search in the top bar: an outlined pill (`border-border-control`), as built (§15, decision 15). Every other field is filled, including searches inside pages and dialogs.

**States:**
- Hover: `bg-field-hover`.
- Focus: a white fill, a 1.5 px `--focus` ring and a 4 px `--focus-ring` halo (`focus:shadow-focus`): the login field's focus, scaled down.
- Error: the message replaces the help text, in `text-danger-ink` after a 16 px `CircleExclamationPoint`, and the field gets a 1 px danger ring (`ring-1 ring-danger`) until it's fixed (Proposed).
- Disabled: `text-faint`, with no hover. Read-only: no fill, and the text can still be selected.
- Validation: validate on submit, then live while the person fixes the problem. Don't flag an empty field the moment someone tabs past it.

**Keyboard:** normal text editing. In a form, Enter in a field submits the form. In a text area, Enter adds a line and `⌘Enter` sends (§8.1). Chat boxes are the exception, as in chat apps: Enter sends, Shift+Enter adds a line, and Enter does nothing while an input method is still composing (`StoryComposer` does all three).

**Accessibility:** every field has a `<label>` (a search may hide its label visually). Help and error text are tied to the field with `aria-describedby`, and an invalid field has `aria-invalid="true"`. An error that appears after submit is announced (`role="alert"`) (WCAG 3.3.1). Use `autocomplete` values, and never block pasting. The fill isn't 3:1 against the page, so the visible label and the 4.5:1 focus ring identify the field (WCAG 1.4.11).

**Content:** the label is a noun ("Story title"). The placeholder is an example ("What should change?"), never the label. Errors say what happened and what to do: "Add a title so the PM knows what to plan." Mark optional fields "(optional)" and not the required ones (§6.14).

**In code:** `FIELD` in `settings/ui.tsx`, the story composer, and the dashboard's own fields. They become `ui/TextField` and `ui/TextArea`.

**Don't:** use outlined fields (outside the top bar), floating labels, a placeholder as the label, or a colour as the only sign of focus or of an error.

### 7.4 Select, combobox and pickers

**Use when:** people choose from a list. A select sets a value in a form, saved with the form. A combobox does the same for long lists or remote data.
**Don't use when:** there are two or three options that fit on screen (a segmented control or radios), or the choice changes something straight away, like a story's owner: that's a menu with radio items (§7.6), as `OwnerPicker` is.

**Anatomy:** a trigger that looks like a field (`bg-field`, `rounded-lg`, 32 px) showing the current value and `ChevronDown`, then a list in the menu's container (§7.6), with a 16 px check column marking the current value.

**Kinds:**
- **Select,** for up to about 7 options: the trigger opens a listbox.
- **Combobox,** for more options or remote data: type to filter, then ↑/↓ and Enter. It shows "No matches", and "Create '…'" where creating is allowed.
- **Multi-select:** chips sit inside the field, and Backspace removes the last one. Show three chips, then "+2".
- **Date picker:** a popover (§7.7) with quick choices (Today, Tomorrow, Next week, No date) above a month grid. Typed dates are accepted, and the week starts according to the locale.
- **People picker:** avatar, name and email, with you listed first.

**States:** the trigger behaves like a text field (hover `bg-field-hover`, focus `shadow-focus`, disabled `text-faint`), and keeps its focus ring while the list is open. Options highlight with `bg-hover`. A disabled option stays in the list at `opacity-50`.

**Keyboard:**
- Select (APG Select-Only Combobox): Enter, Space or ↓ opens it with the current option highlighted. ↑/↓ move, typing jumps to the first match, Enter chooses, and Esc closes without changing anything.
- Combobox (APG Combobox): typing filters, ↓ moves into the list, Enter chooses, and Esc closes the list. A second Esc clears the text.

**Accessibility:** the trigger has `role="combobox"`, `aria-expanded` and `aria-controls`. Options are `role="option"` with `aria-selected`. A combobox keeps focus in its input and points at the highlighted option with `aria-activedescendant`. The number of results is announced politely ("4 people", WCAG 4.1.3).

**Content:** the trigger shows the value ("Josh Patel"), not a prompt ("Select owner"). An empty one shows a muted placeholder that says what empty means ("No owner").

**In code:** there's no select yet. The top bar's `SearchBox` (shell) is the one combobox, and the pickers are menus (`stories/OwnerPicker`, `stories/StatusMenu`). The first select or combobox in a form goes straight into `ui/` on Radix (§15, decision 4).

**Don't:** use a select for two or three options that would fit as a segmented control or radios, or for a choice that acts straight away (a menu).

### 7.5 Checkbox, radio and switch

**Use when:** a checkbox for an on-or-off choice saved with a form, or several independent choices. A radio group for one choice out of two to six, all visible. A switch for a setting that takes effect straight away.
**Don't use when:** a radio group would need more than about six options (a select). A switch's change waits for a Save button (a checkbox). A checkbox starts an action (a button).

**Spec:**
- **Checkbox:** 16 px, `rounded-sm`, with a 1.5 px `--faint` outline. When checked or indeterminate: `bg-primary` with a white `Check` or dash.
- **Radio:** a 16 px circle with the same outline. When selected: `bg-primary` with a white 6 px dot.
- **Switch:** 32 × 18 px with a 14 px `bg-card` thumb. Off is a `bg-faint` track; on is `bg-primary`, and the thumb slides over `--duration-instant` (no slide with reduced motion).
- **Labels** sit to the right in `text-body`, 8 px away, and are clickable. A description sits under the label in muted `text-caption`.
- **Hit area:** at least 24 px; 44 px on touch screens (`TAP_AREA`).
- **Groups:** a `fieldset` with a `legend` in `text-label`, and 8 px between options.

**States:** the focus outline goes around the box, circle or track. Disabled: `opacity-50`, and the label stays readable.

**Keyboard:**
- Checkbox: Space toggles it (APG Checkbox).
- Radio group: Tab moves into the group, onto the selected option. The arrow keys move and select (APG Radio Group).
- Switch: Space or Enter toggles it (APG Switch).

**Accessibility:** native `<input type="checkbox">` and `<input type="radio">` inside a `<label>`; the switch is Radix's `Switch` (`role="switch"`, `aria-checked`). A switch whose description is a status that changes ("On", "Blocked") announces it (`aria-live="polite"`, as `SwitchRow` does). The 1.5 px `--faint` outline is 3.3:1, above the 3:1 that WCAG 1.4.11 asks for.

**Content:** a label says what's true when it's on: "Sync every hour", not "Don't sync". A switch's label never changes with its state; the switch shows the state.

**In code:** `RADIO` and `SwitchRow` in `settings/ui.tsx`. Checkboxes are native, tinted with `accent-primary`, so the browser draws them close to this spec. They become `ui/Checkbox`, `ui/RadioGroup` and `ui/Switch`.

**Don't:** use a switch inside a form that has a Save button, a checkbox for a choice between two opposite values (radios), or a lone radio.

### 7.6 Menu (dropdown and context menu)

**Use when:** a list of actions or choices for one object or view: the ⋯ menu, "Move to…", an owner, sort and display options.
**Don't use when:** it's navigation (links, tabs or the rail), it sets a form value (a select, §7.4), or it would hold more than about 12 items (a combobox or a page).

**Anatomy:** the trigger (a button ending in `ChevronDown`, or the ⋯ icon button); the container; optional group labels; the items; hairlines between groups; destructive items last.

**Spec:**
- **Container:** `bg-card`, `rounded-lg`, `shadow-floating`, 4 px padding, 180 to 320 px wide, at most 60vh tall (then it scrolls), `z-(--z-popover)`, or `z-(--z-modal-popover)` inside a modal. It sets the foreground ink, so items inherit it.
- **Items (32 px, 44 px on touch screens):** `rounded-md`, 8 px padding, a muted 16 px icon, the label in `text-body`, and a shortcut hint (Kbd) or `ChevronRight` on the right. Menus where you pick an option keep a 16 px check column on the left.
- **Groups** are split by a hairline with 4 px of space, and can have a muted `text-caption` label.
- **Destructive items** go last, after a divider, in danger ink with their icon.
- **Placement:** below the trigger, aligned to its start, with a 4 px gap. It flips when there's no room, and keeps 8 px from the screen's edges.

**States:** the hover and keyboard highlight is `bg-hover`. A disabled item stays at `opacity-50` and can't be chosen. A chosen option shows `Check` in its column.

**Keyboard (APG Menu Button):**
- On the trigger, Enter, Space or ↓ opens the menu with the first item highlighted. ↑ opens it with the last item highlighted.
- ↑/↓ and Home/End move, and typing a letter jumps to the matching item.
- Enter or Space chooses.
- → opens a submenu; ← or Esc closes it.
- Esc closes the menu and returns focus to the trigger. Tab stays inside: Radix holds focus in an open menu, so Esc is the way out.

**Accessibility:** Radix's `DropdownMenu` and `ContextMenu` give `role="menu"`, `menuitem`, `menuitemradio` and `menuitemcheckbox`, and the trigger's `aria-haspopup` and `aria-expanded`. An icon-only trigger has its own name ("More actions").

**Content:** items are verbs or choices in sentence case: "Copy link", "Move to Planning". A destructive item says what it removes: "Cancel story".

**In code:** `MENU_CONTENT`, `MENU_ITEM` and `MENU_SEPARATOR` in `stories/controls.ts`; `StatusMenu`; `dashboard/classes.ts` (36 px items, §14). They become `ui/Menu`. The item class sets no text colour, so a muted or destructive item adds its own without a clash: when two text colours meet on one element, the stylesheet's order decides, not the class order.

**Rules:** right-click menus for an object have the same items as its ⋯ menu. No action exists only in a right-click menu.

**Don't:** put more than about 12 items in a menu, nest submenus more than one level, or use a menu as navigation.

### 7.7 Popover

**Use when:** a small task anchored to its trigger that needs more than a list: saving a message as a decision, the notifications list, filters, the date and people pickers.
**Don't use when:** it's a list of actions (a menu), it only explains (a tooltip), or the task has more than one step or needs more room than about 420 × 600 px (a modal or the panel).

**Anatomy:** an optional header (a title in `text-heading`, with one action on the right); the content; optional buttons at the bottom right (Cancel, then the primary).

**Spec:** the menu's container (`bg-card`, `rounded-lg`, `shadow-floating`, `z-(--z-popover)`), with 12 to 16 px padding. It's at most 420 px wide, and never wider than the screen less 16 px. It sits 6 to 8 px from its trigger, aligned to the trigger's start, or its end for triggers near the right edge, and keeps 8 px from the screen's edges.

**Behaviour:** focus moves to the first field, or the first control. Esc or a click outside closes it, and focus returns to the trigger. A popover with a form reopens fresh: closing it drops the draft.

**Keyboard:** Tab moves through it, and when focus leaves it, it closes, because a popover isn't modal (Radix `Popover`). Esc closes it and returns focus to the trigger.

**Accessibility:** `role="dialog"`, named by its title (`aria-labelledby`) or an `aria-label`. The trigger has `aria-expanded`. A popover renders in a portal, outside the app shell, so it needs the shell's control reset (`CONTROL_RESET`): without it, a button inside shows the browser's grey border and system font.

**In code:** the save-as-decision form in `StoryThread.tsx`, `notifications/Notifications.tsx` and `ask/ChatsMenu.tsx`, on Radix's `Popover`. `ui/Popover` wraps Radix with the container and the reset.

**Don't:** open a popover from inside another one, put a page's worth of content in one, or open one on hover.

### 7.8 Tooltip

**Use when:** naming an icon button, showing a shortcut, saying why something is disabled, or showing a cut-off value in full.
**Don't use when:** people need the information to do the task (put it on the page), it would hold a link or a button (a popover), or on touch screens (there's no hover, so the words must be visible).

**Anatomy:** one line, two at most, then the shortcut in brackets: "Close (Esc)", "Send (Enter)", "Search (/)".

**Spec:** inverse (`bg-inverse`, `text-on-inverse`, `text-caption`), `rounded-md`, with 4 × 8 px padding, at most 260 px wide, `z-(--z-tooltip)`. It sits 6 px from its trigger, above it by default; `side` moves it when above would cover what it explains.

**Timing:** it appears after 500 ms on hover, and straight away on keyboard focus. Moving to the next trigger within 300 ms skips the wait. It fades in over `--duration-fast` and out over `--duration-instant`.

**Keyboard:** it opens when its trigger gets keyboard focus, and closes on blur or Esc.

**Accessibility:** the tooltip has `role="tooltip"` and describes its trigger (`aria-describedby`), so a screen reader reads the name, then the tooltip. An icon button still needs its own `aria-label`: the tooltip doesn't name it. The pointer can move onto the tooltip without it closing, and Esc dismisses it without moving focus (WCAG 1.4.13). Never use the `title` attribute: browsers show it late, never on keyboard focus and never on touch (§11).

**Content:** sentence case, with no full stop in a short label. The shortcut uses the key's name: Esc, Enter, Tab, ⌘K.

**In code:** `stories/Tip.tsx` (tokens only, with its own provider so it works in any island; props `label` and `side`) and `dashboard/Tip.tsx` (needs a provider above it, §14). One `ui/Tip` replaces both.

**Don't:** repeat words that are already visible, use a tooltip for errors, or make it the only place important information lives.

### 7.9 Modal (dialog)

**Use when:** a short, focused task has to be finished or dismissed before going on: quick create, connecting accounts, a form that collects a reason.
**Don't use when:** people need to see it while they work (use the panel), for long settings (use a page), to confirm something (use an inline confirm or Undo, §6.11), or from inside another modal. Never stack modals; switch steps inside one modal instead.

| Size | Class | Use |
|---|---|---|
| Small | `max-w-sm` (384 px) | one question with a short answer: the reason for cancelling a story |
| Form | `max-w-xl` (576 px) | quick create, connect accounts, short forms |
| Reader and palette | `max-w-2xl` (672 px) | story details; `⌘K` |
| Wide | `max-w-3xl` (768 px) | two-column content, many services |

**Anatomy:**
- **Surface:** `bg-card`, `rounded-2xl`, `shadow-modal`, over `bg-scrim`, at `z-(--z-modal)`. Its own menus and popovers use `z-(--z-modal-popover)`.
- **Header:** the title (`text-subtitle`), an optional muted description, and ✕.
- **Body:** 24 px padding; it scrolls inside the modal.
- **Footer:** 16 × 24 px padding, with the buttons on the right: Cancel, then the primary. A hairline sits above the footer only when the body scrolls.

**Behaviour:**
- It's centred on the scrim.
- Focus goes to the first field.
- Esc closes it, asking first if typed content would be lost. A scrim click closes it only if nothing would be lost.
- Focus returns to the trigger when it closes, and the page behind doesn't scroll.

**Keyboard (APG Dialog (Modal)):** Tab and Shift+Tab cycle inside it, Esc closes it, and `⌘Enter` presses the primary (§8.1).

**Accessibility:** it's labelled by its title (`aria-labelledby`), and described by its description when it has one (`aria-describedby`). `showModal()` makes the page behind inert, so screen readers stay inside.

**Content:** the title names the task ("New story", "Connect your accounts"), and the primary finishes it with the same words ("Create story").

**Motion and phones:** motion follows §3.7. On phones, a modal becomes a bottom sheet (full width, `rounded-2xl` top corners, at most 90dvh, with a fixed footer), or goes full screen for long forms.

**In code:** the native `<dialog>` with `showModal()`, which gives focus containment, Esc and the top layer for free (§15, decision 4), in `NewStoryDialog`, `CancelStoryDialog`, `StoryDetails`, `ConnectAccountsModal` and `settings/ui.tsx`. The dashboard's dialog uses `rounded-[20px]` (§14). They become `ui/Modal`, with the props `open` and `onClose`.

### 7.10 Panel and drawer

**Use when:** the detail panel shows one item beside the list without leaving it (§4.7). A drawer holds the sidebar, or filters, on small screens.
**Don't use when:** the task has to be finished before anything else (a modal), or it's a page's worth of settings (a page).

**The detail panel** follows §4.7: 480 px wide (`w-panel`), docked or floating by window width, and not modal, so focus isn't trapped. Esc or ✕ closes it and returns focus to the row that opened it. It's an `aside`, labelled by the item's title.

**Drawers** are modal:
- **Spec:** they slide in from the edge they belong to (the sidebar from the left, filters from the right), over `bg-scrim`, as a `bg-card` surface with no ring. On phones they're full width less 48 px, so the page still shows (Proposed).
- **Motion:** in over `--duration-slow` with `--ease-out`, out over `--duration-fast` with `--ease-in` (§3.7). With reduced motion they fade.
- **Keyboard (APG Dialog (Modal)):** focus moves into the drawer and stays there. Esc or a scrim click closes it, and focus returns to the trigger.
- **Accessibility:** `aria-modal="true"`, labelled by its title.

**In code:** the story page's right-hand boxes (stories) and `dashboard/SidePanel`. They become `ui/Panel` and `ui/Drawer`.

### 7.11 Tabs and segmented control

**Tabs. Use when:** switching between views of the same thing on one page: List and Board, or the sections of a panel.
**Don't use when:** the steps are sequential (one form, or steps inside a modal), or the choice changes a setting (a segmented control or radios).

- **Spec:** `text-label`, muted, turning foreground for the current tab, which gets a 2 px foreground underline on the row's bottom edge. 24 px between tabs (`gap-6`). Extra tabs go under "More".
- **Keyboard (APG Tabs):** Tab reaches the current tab. ←/→ move between tabs and Home/End jump to the ends; Enter or Space opens the focused tab.
- **Accessibility:** `role="tablist"` with a name, `role="tab"` with `aria-selected` and `aria-controls`, and `role="tabpanel"` labelled by its tab. A tab that changes the view also updates the URL (§4.8).

**Segmented control. Use when:** two to four short modes of one thing, applied straight away: Manual or Auto, desktop or phone preview, Month or Week.
**Don't use when:** there are more than four options or long labels (a select), or the options are independent (checkboxes or icon toggles).

- **Spec:** a `bg-field` track, `rounded-lg`, with 2 px padding. Segments are 28 px tall (`h-7`), `rounded-md`, `px-3`, in `text-label`, and 44 px on touch screens. The chosen segment is `bg-card` with the card hairline (`shadow-card`) and foreground text; the others are muted and turn foreground on hover.
- **Motion:** the chosen tile may slide between segments over `--duration-base` with `--ease-out`. With reduced motion it jumps.
- **Keyboard (APG Radio Group) (Proposed):** Tab reaches the chosen segment, and ←/→ move and choose.
- **Accessibility (Proposed):** `role="radiogroup"` with an `aria-label` ("Preview size"), and segments with `role="radio"` and `aria-checked`, so a screen reader says "1 of 2". `PreviewControl` is built this way.

**In code:** view tabs in `stories/StoriesToolbar`, and in the dashboard, Ask PM and activity panels; segmented controls in `mode/ModeSwitch` and `stories/PreviewControl` (each differs from this spec, §14). They become `ui/Tabs` and `ui/SegmentedControl`.

**Don't:** use tabs for sequential steps, show more than seven tabs, or put more than four segments in a segmented control.

### 7.12 Status, risk, IDs, labels and counts

A story has one **status**, which says where it is in the flow, and sometimes a **need**, which says a person must act. Both use the five tones of §3.1, and nothing else (§15, decision 17).

**Story statuses** (`StoryStatus` in `src/types/dashboard.ts`), in the order of the flow's five columns:

| Status | Label | Column | Tone | Icon | Means |
|---|---|---|---|---|---|
| `new` | New | Planning | Neutral | `CircleDashed` | written; not planned yet |
| `planning` | Planning | Planning | Active | `LoaderCircle` | the PM is planning the work |
| `approved` | Queued | Building | Neutral | `Clock` | the plan is approved; waiting for the Developer |
| `in_progress` | In progress | Building | Active | `LoaderCircle` | the Developer is building, then the Tester checks |
| `in_review` | In review | In review | Neutral | `Eye` | checked; people try the preview |
| `pull_request` | Pull request | Pull request | Neutral, or Active while agents keep it mergeable | `GitPullRequest` | waiting for the one person who merges it on GitHub |
| `done` | Merged, Closed or Done | Done | Positive when merged, otherwise Neutral | `GitMerge`, `GitPullRequestClosed` or `CircleCheck` | finished, with when ("Merged · 9d ago") |
| `cancelled` | Cancelled | Done | Neutral | `CircleSlash` | stopped on purpose |

**Needs** (`NeedKind`), the second axis, worded for the person looking:

| Need | Tone | Icon | Words |
|---|---|---|---|
| `review`, `planning`, `triage`, `next` | Attention | `CircleExclamationPoint` | "Ready for you to review", "Approve the plan", "Decide whether to plan it", "Tell Developer what to do next" |
| `decision` | Attention | `MessageCircleQuestionMark` | "2 questions for you" |
| a run that went quiet (`estimate.ts`) | Attention | `CircleExclamationPoint` | what's late, and since when |
| `stuck` | Negative | `CircleX` | "Stuck: not being picked up" |
| someone else's turn | Neutral | `Circle` | "Waiting on Sam" |

Rules:
- Every status and need belongs to one of the five tones. Blue is never a tone, and green never means work in progress.
- A status never says "you": its meaning can't depend on who's looking. Needs may, because each person sees their own.
- An agent at work shows no colour: ink text with the working indicator or the live line.
- A failure is a need on top of the status ("Building" stays Building; "Stuck" is added in red), not a red status.

**Status pill:** the tone's icon (12 px) and a label (`text-caption font-medium`) on the tone's tint, in the tone's ink. `rounded-full`, 20 px tall, `px-2`. Active and quiet statuses are text without a pill: a dot or the stage icon, and the words in `text-body`. In dense rows the icon can stand on its own, because every status has a distinct shape, an accessible name and a tooltip with the label.

**Risk tier tag:** `text-caption font-medium`, `rounded-md`, 20 px tall. Emphasis comes from weight, not colour, so a risk tag never competes with a status:

| Tier | Look |
|---|---|
| UI-only | a hairline outline with muted text |
| Logic | `bg-field` with foreground text |
| Core | `bg-inverse` with white text |

Its tooltip explains how much review each tier needs.

**ID chip:** `font-mono text-caption`, `bg-field`, `rounded-md`, `px-1.5`. Clicking it copies the ID and shows a "Copied" tooltip. IDs look like `hq-43`.

**Labels:** an 8 px categorical dot and foreground `text-caption` text, `rounded-full`, on `bg-field`, 20 px tall.

**Count badge:** `text-caption font-medium tabular-nums`, at least 18 × 18 px, `rounded-full`, muted on `bg-field`. The count of what needs you uses the attention tint and ink.

**Accessibility:** a status is words, so it never relies on its colour (WCAG 1.4.1). An icon standing alone has an `aria-label` with the status and a `Tip`. A count badge is read with its noun ("3 need you"), not as a bare number.

**In code:** `ui/StatusPill` (on the dashboard branches, not on main yet), `stories/StageLabel` and `stories/RowStatus`. One status component in `ui/` replaces them.

**Don't:** colour a status word without its icon, put more than three badges on a row, or make a badge act as a button.

### 7.13 Avatars

**Use when:** showing who did something or whose turn it is: an agent or a person.
**Don't use when:** a name alone is clearer, as in a list of names to choose from without their faces.

**Spec:**
- **Agents** show their plush face: the render, cut out on its own (`Mascot`), or on its coat's tint as a backdrop (`BotAvatar`). The face always goes with the agent's name, nearby or in a tooltip.
- **People** are circles with two initials (`font-medium`, foreground) on `bg-pressed`, or their photo. Initials are `text-caption` from 24 px up; at 16 and 20 px a person shows one initial, because nothing is smaller than 12 px (Proposed).
- **Telling them apart:** an agent is a face and a person is letters, so they're recognisable without colour. v0.3 also made agents rounded squares (`rounded-agent`); whether that stays is open question A (§15).
- **Sizes:** 16, 20, 24, 28, 32, 40, 64 and 96 px. Story chat uses 32 px faces.
- **Online:** a calm `bg-success` dot at the bottom right with a 2 px `--card` ring, and no pulse: a person online isn't an agent at work.
- **At work:** the live line (the agent's face and its running lines) or the stage icon's loop shows it. Nothing else spins.
- **Facepile:** up to four avatars, then "+N". They overlap by 4 px, with a 2 px `--card` ring.

**Accessibility:** next to the name, an avatar is decorative (`alt=""` or `aria-hidden`). On its own, its `alt` or `aria-label` is the name ("Developer"). "Online" is said in words too, not only by the dot. A facepile is named as a whole ("Josh, Mia and 2 more").

**In code:** `ask/BotAvatar`, `stories/AgentAvatar` and `stories/Mascot` for agents, and `dashboard/PersonAvatar` for people (six hex tints and text under 12 px, §14). They become `ui/Avatar`, for agents and people.

### 7.14 Toast

**Use when:** confirming the result of your own action, with Undo where it can be undone: "Moved to Planning · Undo".
**Don't use when:** an agent did something (it updates in place, or goes to Needs you), a state lasts (a banner, §7.15), a form field is wrong (an inline message), or a decision is needed (a modal) (§6.5).

**Anatomy:** the message, one optional action (Undo, Retry or View), and ✕.

**Spec:**
- `bg-inverse` with `text-on-inverse` in `text-body`, `rounded-lg`, no ring, at least 44 px tall (`min-h-11`), with 8 px of padding top and bottom, 16 px on the left and 8 px on the right (`py-2 pl-4 pr-2`). At most 360 px wide (`max-w-90`).
- The action is `font-medium` in `text-on-inverse-link`, underlined on hover. ✕ is a 28 px icon button on the inverse surface (§7.2).
- **Place:** the bottom left of the content sheet, 24 px in, so it never covers the sidebar. On phones: at the bottom, full width less 16 px, above the safe area. `z-(--z-toast)`.
- **Motion:** in over `--duration-base`, out over `--duration-fast` (§3.7). With reduced motion it only fades.

**Behaviour:**
- It lasts 5 s, or 8 s for an error, and pauses while hovered or focused. Preferences can make toasts last 10 s or stay until dismissed (WCAG 2.2.1).
- One toast at a time; the rest queue.
- A new toast with Undo replaces any earlier one with Undo, shown or waiting: undoing an older step after a newer one would undo both. A teammate's change to the same story removes a waiting Undo too.

**Keyboard:** a toast never takes focus. `⌘Z` (`Ctrl Z`) runs its Undo while it shows, unless focus is in a text field (Proposed).

**Accessibility:** `role="status"`, so it's announced politely, and `role="alert"` for errors (WCAG 4.1.3). ✕ is named "Dismiss".

**Content:** what happened, in the past tense: "Moved to Planning", "Token revoked". The action is one word.

**In code:** `dashboard/Toast.tsx`, with its queue in `stories/toasts.ts` (6 s, centred, up to 560 px wide, `z-[60]` and hex values: §14); `mode/ModeSwitch` draws its own copy. They become `ui/Toast`, with one queue.

**Don't:** show agent events as toasts, put two actions in one, or use a toast for something people must read to carry on.

### 7.15 Banner and inline alert

**Banner. Use when:** a state of the page or workspace that lasts until it's resolved: Claude isn't connected; a teammate is changing this story.
**Don't use when:** it's the result of your own action (a toast), it's about one field or section (an inline alert), or it's good news (a toast).

**Anatomy:** the tone's 16 px icon in its ink, the message, an optional action, and ✕ if it can be dismissed.

**Spec:**
- At the top of the content sheet, or of the section it's about, full width, at least 40 px tall (`min-h-10`), `rounded-lg`.
- The tone's tint (`bg-warning-tint` for attention, `bg-danger-tint` for negative, `bg-field` for neutral), with 6 px of padding top and bottom, 12 px on the left and 6 px on the right (`py-1.5 pl-3 pr-1.5`), and 10 px gaps.
- The message is foreground `text-body`. The action is a 28 px ghost pill in `text-caption font-medium`, and ✕ a 28 px icon button.
- One banner per page. Negative beats attention, which beats neutral (§6.5).

**Inline alert.** **Use when:** a problem inside a form or section: a sync that failed, a connection that needs attention. **Spec:** the banner's anatomy inside the section, `rounded-lg`, with 8 × 12 px padding (`px-3 py-2`), the tone's tint, and the action after the message. The login page's error block is the brand-scale version.

**Accessibility:** a banner or alert that appears while the page is open is announced once: `role="status"` for attention and neutral, `role="alert"` for negative (WCAG 4.1.3). One that's there when the page loads needs no live role. ✕ is named "Dismiss".

**Content:** what's wrong, what it means, then the action: "Claude isn't connected, so agents can't start work. · Connect Claude" (§6.5).

**In code:** `stories/TeammateBanner` (on tokens), `dashboard/SetupBanner` (a hex tint, 13 px text and 16 px corners, §14), and the `role="alert"` blocks in `connect-accounts/` and `settings/GitHubSettings`. They become `ui/Banner` and `ui/InlineAlert`.

### 7.16 Card

**Use when:** grouping one object (a story, a decision) or one part of a page (the boxes on the right of a story).
**Don't use when:** it's a list of similar rows (rows with hairlines, §5.1), or it's only there for emphasis (a banner, or the type).

**Spec:**
- `bg-card`, `rounded-card` (24 px), with 16 px padding, or 24 px for large cards. A title in `text-heading`.
- On the wash a card has no edge. On white it gets the hairline (`shadow-card`, or `border-border-card`).
- **A box inside a card** is `rounded-xl`, on `bg-field` or with a hairline.

**Interactive cards:**
- Hover darkens the edge (`border-border-strong`), or adds `bg-hover` on the wash.
- The whole card is one link: the link is on the title, and stretches over the card. Other actions inside it are real buttons, raised above the link (`z-1`, §3.5).

**Keyboard:** Tab reaches the card's link, then its buttons; Enter opens it.

**Accessibility:** the link's name is the card's title, so a screen reader doesn't read the whole card as one link. A list of cards is a list (`ul`).

**In code:** written per screen with `rounded-card`; it stays a set of classes rather than a component.

**Don't:** put cards inside cards, give any card a drop shadow, or put more than one link in a card's title.

### 7.17 Progress

**Use when:** something takes longer than 300 ms and people wait for it: a spinner while a control waits, a bar when the amount is known, the status strip for a story's stages.
**Don't use when:** an agent's work takes minutes or hours: that's a status, with the stage and the elapsed time (§6.8).

**Spinner:**
- `LoaderCircle`, 16 px (12 px in badges, 20 px on its own), turning once a second (`animate-spin`). It's white inside primary buttons.
- It appears only inside the control that's waiting, or next to a label ("Connecting…"). It never runs unlabelled for more than 10 seconds (§6.8).
- With reduced motion it stands still, and the label says what's happening.

**Progress bar:** 4 px (`h-1`), `rounded-full`, with a `bg-field` track and a `bg-primary` fill (`bg-danger` when it failed). Determinate only, with a label ("3 of 5").

**Status strip:** the story's five stages (Planning, Building, In review, Pull request, Done) as five small steps in the Status box. A finished step is filled, the current one carries the stage's icon (looping while an agent works on it), and a step still to come is muted.

**Skeleton:** see §6.8.

**Accessibility:** a bar has `role="progressbar"`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and a name ("Build"). When the same numbers are written next to it, the bar can be `aria-hidden` instead. A waiting button has `aria-busy="true"`.

**In code:** `LoaderCircle` with `animate-spin` in both areas; the bars in `stories/OutputCards` and `stories/StoryActivity`; the strip in the story page's Status box; `SKELETON` in `stories/controls.ts`. They become `ui/Spinner`, `ui/ProgressBar` and `ui/Skeleton`.

### 7.18 Keyboard hint (Kbd)

**Use when:** showing a shortcut beside its action: in menus, in the shortcut sheet (`?`), and in hints such as "Press C to create a story".
**Don't use when:** inside a tooltip, where the shortcut is plain text in brackets ("Search (/)", §7.8).

**Spec:** `text-caption font-medium`, at least 18 × 18 px (`h-4.5 min-w-4.5`), `px-1`, `rounded-sm`, muted on `bg-field`. Each key gets its own box, 2 px apart (`gap-0.5`): "⌘" "K". It shows ⌘ on a Mac and Ctrl elsewhere.

**Accessibility:** a `<kbd>`. A symbol also has its name for screen readers, as visually hidden text: ⌘ is "Command".

**In code:** `StoryComposer`, `shell/Sidebar` and `dashboard/DecisionCard` each draw their own. One `ui/Kbd` replaces them.

### 7.19 Divider

**Use when:** space alone can't separate groups: menu groups, a footer under a scrolling body, groups in a toolbar.
**Don't use when:** space or a fill already separates them. Use one method at a time (§3.5).

**Spec:** 1 px of `border-border` (`h-px bg-border`, or `border-t border-border`). In menus, 4 px of space above and below (`my-1`). In toolbars, vertical and 16 px tall (`h-4 w-px`), with 8 px on each side.

**Accessibility:** a decorative divider is hidden from screen readers. One between menu groups is `role="separator"` (Radix's `DropdownMenu.Separator`). Use `<hr>` only between sections of text.

---

## 8. Interaction and micro-interactions

### 8.1 Keyboard

| Keys | What they do |
|---|---|
| `⌘K` / `Ctrl K` | command palette and search |
| `/` | search in this view |
| `C` | new story |
| `G` then `H` | go to Home |
| `G` then `N` | go to Needs you |
| `[` | collapse or expand the sidebar |
| `?` | show every shortcut |
| Esc | close the top layer; clear the selection |
| ↑ ↓ or `J` `K` | move through a list or board |
| Enter | open |
| `X` | select |
| Shift + ↑ ↓ | extend the selection |
| `⌘A` | select everything in the view |
| `E` | archive (in Needs you) |
| `J` / `K` with the panel open | next / previous story |
| `⌘Enter` | send a comment or answer; submit a modal |

Rules:
- Single-key shortcuts never fire while you're typing, and people can turn them off in Preferences (WCAG 2.1.4).
- Every shortcut has a visible control that does the same thing.
- Menus and tooltips show the shortcuts.
- Never override browser or operating-system shortcuts.

### 8.2 States every control defines

Default, hover (on pointer devices only), pressed, focus-visible, selected or checked (where it applies), disabled and loading. Hover and press change fills over `--duration-instant`, not borders or shadows (cards are the exception).

### 8.3 Actions revealed on hover

Hover can reveal secondary actions on rows and cards (the checkbox, ⋯, the drag handle) only if those actions also:
- appear on keyboard focus (`focus-within`)
- are always visible on touch screens
- exist in the ⋯ menu

### 8.4 Live updates

Agents change things while people are watching:
- Update items in place, with a 600 ms highlight (`bg-hover`, fading out).
- Never move a row under the pointer or under focus, and never steal focus.
- Announce changes to screen readers (politely) only for the item that's open in the panel.

### 8.5 Agents at work

The live line (the agent's face and its running lines), the stage icon's loop and the elapsed or remaining time show that an agent is busy. Idle agents don't move. Video loops are for brand surfaces and the PM's welcome.

### 8.6 Moments of completion

- **When a pull request merges:** the status icon morphs into `GitMerge` (150 ms), and the row or card gets a 600 ms positive-tint highlight.
- **Celebration:** at real milestones only (a project's first merged pull request, then its 10th, 50th and 100th), the Developer hops up from the bottom-right corner (`--ease-plush`, 1.2 s at most) and leaves again. It plays for whoever is looking at that project or at Home at the time.
  **Why milestones, not chance:** a celebration should mark something that actually happened. Random surprise rewards are Asana's mechanic, not ours.
  - It never covers anything you need to click (`pointer-events: none`).
  - It's off with reduced motion, and people can turn it off in Preferences.
  - It's ours: no borrowed creatures.
- **Sound:** none.

### 8.7 Response times

Show visible feedback within 100 ms of any input. Show progress for anything that takes more than a second. After 10 seconds, explain what's happening, and let the person leave and come back later.

### 8.8 The login intro

The first time someone opens the login page in a browser tab, the Builder introduces itself. The page starts blank, the Builder pops in at the centre and hops, then flies into its place in the headline while the rest of the page fades in around it.

- **Timing:** about 2 s in all.
  - The Builder pops in over 450 ms (`--ease-plush`) and hops.
  - At 1.1 s it flies home over 700 ms (`--ease-in-out`) and lands at 1.8 s, on its hop clip's squash, then stands up into the idle loop.
  - The headline, then the subtitle, then the form and header fade in from 1.7 s (300 ms each, `--ease-out`), once the Builder has passed the text. Its clip is blended with `darken`, so dark text under it would show through its body.
- **The Builder that lands is the headline's own** (`RebusBot`), moved with a FLIP transform, so nothing is swapped at the end.
- **Once per tab:** it plays on the first visit in a browser tab (`sessionStorage`), not on reloads. Adding `?intro` to the URL replays it.
- **Never in the way:**
  - Any click, tap or key press skips to the end.
  - It doesn't play with reduced motion.
  - If the clip or the font isn't ready within 1.2 s, the page appears without it.
  - It isn't a loading screen (§6.8): it never waits on data.
- **Don't use it elsewhere.** It's the brand's hello, on the brand surface people see before they sign in. Inside the app, page content doesn't animate in (§3.7).
- **Why:** the first thing people see should be the crew they're hiring, not a form.
  **In plain words:** "Our Builder says hello once, then gets out of your way."

---

## 9. Content and voice

### 9.1 Voice

Calm, precise and plain. Write like a senior engineer helping a colleague: be specific, be honest about uncertainty, and skip the hype. Agents report facts ("Tester ran 12 checks. 1 failed."), not feelings.

### 9.2 Rules

- **Case:** sentence case everywhere: titles, buttons, tabs, menu items and labels.
- **Buttons:** a verb plus an object, such as "Connect GitHub", "Send answer" or "Create story". Never "OK", "Yes", "Submit" or "Click here".
- **Words:** one word per concept, taken from §4.1.
- **Agents:** use their names, capitalised and without "the": "Developer is working on this." The general word is "agent". Never use "AI", "bot", "agent" or model names in the UI.
- **Punctuation:** no em dashes. Use a colon, a comma, brackets or a full stop instead.
- **Never in the UI:** internal tool or method names, AI model names, other customers' names, or internal IDs and codenames.
  - Outside services go by their public names, such as Claude and GitHub.
  - If you're not sure a word is public, ask before shipping it.
- **Errors:** say what happened, why (if you know), and what to do next. No blame, no "Oops", never "Something went wrong" on its own, and no error codes in the headline.
- **Empty states:** say what this place is for and how to start.
- **Confirmations:** "Revoke this token?", then one sentence of consequence, then a "Revoke token" button (§6.11).
- **Numbers:** numerals, plural-aware ("1 question", "3 questions"), formatted with `Intl`.
- **Time:**
  - "just now", "5 min ago" and "2 h ago" for the last day
  - then "Yesterday"
  - then a weekday within the past week ("Mon")
  - then "Nov 12", or "Nov 12, 2025" for another year

  The full date and time are in a tooltip. Durations look like "4m 12s" and "2h 5m".
- **Spelling:** US English in the UI.
- **No exclamation marks,** except in a celebration.

### 9.3 Examples

| Don't | Do |
|---|---|
| Oops! Something went wrong. | Couldn't load checks. Check your connection and try again. |
| sign-in failed | Sign-in failed. Check your email and password. |
| Submit | Create story |
| Are you sure? | Revoke this token? Anything using it stops working. |
| The AI is generating code… | Developer is writing the change · 4m |
| No data | No stories yet. Write one the way you usually do. |

---

## 10. Responsive behaviour

Desktop first: design at 1440 and 1280 px, then make 1024, 768 and 390 px work before the PR. On phones, the job is triage and capture: answering questions, checking status and writing stories. Planning views stay on bigger screens.

| | Phone (< 768) | Tablet (768–1023) | Small desktop (1024–1535) | Desktop (≥ 1536) |
|---|---|---|---|---|
| Rail | a drawer with a scrim | a drawer, or the rail in landscape | the rail | the rail |
| Top bar (48 px) | menu, title, search, account | the same | full | full |
| Detail panel | full screen, with Back | a full-screen sheet | overlay | docked |
| Modal | a bottom sheet, or full screen | centred | centred | centred |
| List | two-line rows | fewer columns | all columns | all columns |
| Board | one column per screen, snapping | 2–3 columns | all | all |
| Calendar | agenda | month | month | month, with Unscheduled |
| Timeline | not offered | read-only | full | full |
| Tables | first column fixed, or cards | scrolling | full | full |

On touch screens:
- Targets are 44 px.
- Nothing is hover-only.
- Field text is 16 px.
- Respect the safe-area insets.
- No gesture works without a button that does the same thing.

---

## 11. Accessibility

The target is WCAG 2.2 AA.

- **Contrast:** text needs at least 4.5:1 (3:1 at 24 px and up). Controls, meaningful icons and focus indicators need at least 3:1. The token pairs in §3.1 are verified; check any new pairing. Status marks (3.2–3.3:1) are for icons, never text.
- **Never colour alone:** status is an icon plus a label, risk uses words, agents and people differ by face and name, and links inside text are underlined.
- **Text size:** nothing under 12 px. WCAG sets no floor; this one is ours.
- **Keyboard:**
  - Everything works without a mouse, and the tab order is logical.
  - Focus is always visible: never remove the outline without a replacement.
  - There's a "Skip to content" link.
  - Arrow keys move inside lists, menus and tabs (roving focus, following the ARIA Authoring Practices).
- **Focus management:** overlays take focus and give it back. After an item is deleted, focus moves to the next one.
- **Tooltips:** `Tip`, which shows on hover and on focus. The `title` attribute never stands in for one (§7.8).
- **Semantics:**
  - Use landmarks: `nav`, `main`, and `aside` for the panel.
  - Headings go in order (§3.2).
  - Buttons do things and links go places.
  - Status updates go through `aria-live="polite"`.
- **Targets:** at least 24 × 24 px (2.5.8), and 44 × 44 px on touch screens.
- **Alternatives:** dragging always has a non-drag alternative (2.5.7), and single-key shortcuts can be turned off (2.1.4).
- **Timing:** toasts pause on hover and focus, and people can make them last longer or stay until dismissed (2.2.1).
- **Scrolling:** scrollbars are hidden (27 Nov). Where a panel's content overflows, an edge fade shows that it scrolls.
- **Colour blindness:** there's no separate colour-blind mode, because colour never carries meaning alone. The agents' coats don't pass as a set (§3.1), so they never appear without the face and the name.
- **Motion:** `prefers-reduced-motion` is respected everywhere, Pause animations stops every loop (2.2.2), and nothing flashes more than three times a second.
- **Zoom:** the app is usable at 200%, and the shell reflows at 320 px wide (wide tables may scroll).
- **Forms:** visible labels, errors tied to their fields, `autocomplete` values, and pasting allowed.
- **Media:** agent videos are muted and `aria-hidden`, with posters for reduced motion.
- **Test every UI PR:**
  - keyboard only
  - a quick VoiceOver pass
  - axe (or Lighthouse) with no violations
  - 200% zoom

---

## 12. Implementation rules

- **Tokens only.** Components contain no hex or `rgb()` colours, no arbitrary values (`h-[54px]`, `text-[13px]`, `rounded-[10px]`, `duration-[120ms]`, `z-[999]`), no hand-made shadows and no Tailwind palette classes (`bg-blue-500`). The login page was built before this document, so it's exempt until its owner migrates it (§14).
- **Classes to use:**
  - surfaces: `bg-background`, `bg-card`, `bg-inverse`, `bg-scrim`
  - state layers: `bg-field`, `bg-field-hover`, `bg-hover`, `bg-pressed`, `bg-selected`, `bg-selected-hover`
  - text: `text-foreground`, `text-muted-foreground`, `text-faint`, `text-on-inverse`, `text-on-inverse-link`, `text-on-inverse-success`, `text-on-inverse-danger`, `text-primary-strong`
  - edges: `border-border`, `border-border-card`, `border-border-strong`, `border-border-control`, `border-border-control-hover`
  - action: `bg-primary`, `bg-primary-hover`, `bg-primary-active`, `outline-focus`
  - status: `success`, `warning`, `danger`, each with `-ink` and `-tint`, and `bg-danger-hover`
  - agents: `bg-agent-pm`, `bg-agent-pm-tint` and the same for `developer`, `designer`, `tester` and `debugger`
  - type: `text-caption`, `text-body`, `text-reading`, `text-label`, `text-heading`, `text-subtitle`, `text-title`, `text-display`, `text-metric`, `font-mono`, `tracking-title`
  - shape: `rounded-sm` to `rounded-2xl`, `rounded-full`, `rounded-card`, `rounded-sheet`, `rounded-agent`
  - elevation: `shadow-card`, `shadow-floating`, `shadow-modal`, `shadow-drag`, `shadow-focus`
  - motion: `duration-(--duration-instant)` and the other durations, `ease-out`, `ease-in`, `ease-in-out`, `ease-plush`, `ease-ambient`
  - layers: `z-(--z-sticky)` and the others in §3.5
  - layout: `max-w-reading`, `max-w-form`, `max-w-content`, `h-bar`, `w-rail`, `w-rail-open`, `w-panel`, and the spacing steps in §3.3
- **CSS files** (`*.module.css` and other `.css` in an area) use the same tokens as variables: `var(--text)`, `var(--muted)`, `var(--card)`, `var(--border)`, `var(--hover)`, `var(--cta)`, `var(--scrim)`, `var(--duration-base)`, `var(--ease-out)`, `var(--z-toast)`. Never the primitives (`--neutral-*`, `--blue-*`). Masks use `black` and `transparent`. The semantic classes' own variables (`--color-*`, `--text-*`, `--radius-*`) exist only inside the classes: Tailwind doesn't emit them, so CSS files can't read them.
- **The token check.** `npm run lint` runs `scripts/check-tokens.mjs` after ESLint. It needs no dependency. Comments don't count.
  - What it finds in `src/`:

    | Rule | Finds | Use instead |
    |---|---|---|
    | `hex`, `rgb` | `#2f6fed`, `rgb(…)`, `hsl(…)` | a colour token (§3.1) |
    | `palette` | Tailwind's own colours (`bg-blue-500`, `bg-white`, `text-black`) | the semantic classes below. `text-white` on a filled button is allowed |
    | `colour-var` | a colour through an arbitrary value (`bg-[var(--card)]`, `text-[#111]`, `accent-[var(--cta)]`) | its class (`bg-card`, `accent-primary`) |
    | `opacity` | black or white with an opacity (`bg-black/5`) | a state layer (`bg-hover`) or `on-inverse/60` |
    | `text-size`, `tracking` | `text-[13px]`, `leading-[18px]`, `tracking-[0.01em]` | a type role (§3.2) |
    | `radius` | `rounded-[10px]` | `rounded-sm` to `rounded-2xl`, `rounded-card`, `rounded-sheet`, `rounded-full` |
    | `shadow`, `css-shadow` | `shadow-[…]`, a `box-shadow` with lengths | a ring token (§3.5) |
    | `z`, `css-z` | `z-50`, `z-[60]`, `z-index: 54` | `z-(--z-…)`, `var(--z-…)` (§3.5) |
    | `motion` | `duration-[120ms]`, `duration-150`, `delay-75`, `ease-[…]` | the motion tokens (§3.7) |
    | `size` | arbitrary px or rem in spacing and sizing (`h-[54px]`) | the spacing steps or a layout token (§3.3, §3.4) |

  - **How to run it:** `node scripts/check-tokens.mjs` prints a summary per folder; `--list` prints every finding as `file:line`; a path checks only that path (`node scripts/check-tokens.mjs src/components/stories`).
  - **Exempt:** `src/styles/globals.css`, which defines the tokens, and `src/pages/api/`, whose sign-in pop-up pages don't load the app's CSS.
  - **A reviewed exception** carries `tokens-ok` and the reason, on the line or the line above it (`// tokens-ok: framer-motion animates between numbers`). Use it for values a library needs as literals, and for things that only look like colours (an issue key such as `"#214"`). CSS `@property` initial values are skipped, since they must be literals.
  - **Warn first, then fail:** it reports everywhere. A folder listed in `ENFORCED`, at the top of the script, fails `npm run lint` when it has a finding. Each owner adds their folders once they're clean, so they stay clean.
- **Area token sets.** `src/components/dashboard/tokens.module.css` predates v0.4. Its names (`--tx`, `--tx2`, `--line`, `--ctl` and the rest) become aliases of these tokens, with the same values, and go away as its owner moves the dashboard to the classes (§14).
- **Changing tokens:** one shared-file PR that updates `globals.css` and this document together.
- **Shared building blocks:** build each component in §7 once, in `src/components/ui/`, and reuse it (§15, decision 5).
  - The folder is shared: each new component or change goes in its own PR that the other owner approves.
  - Area code uses them through their props (`variant`, `size`), and doesn't restyle them with `className` overrides.
  - Until a component exists in `ui/`, an area may keep its own class strings, built from tokens only.
- **Component API:**
  - Use named exports, and the props `variant`, `size`, `disabled` and `loading`.
  - Overlays take `open` and `onClose`, the same contract as `ConnectAccountsModal`.
  - `ref` is a normal prop in React 19.
  - Interactive components are React islands. Hydrate each one with the lightest client directive that works (`client:load` only when it has to work at once), and keep state that has to be shared inside one island.
- **Icons:** `import { X } from "lucide-react"`, with `size={16} strokeWidth={1.75}`, and `aria-hidden` when decorative.
- **Motion:**
  - Use CSS transitions for hover, press and colour.
  - Use framer-motion for entering and leaving (`AnimatePresence`), list `layout` changes, folds and agent moments.
  - Take durations and easings from §3.7.
  - Every animation checks for reduced motion (`useReducedMotion()` or the media query).
- **Images and media:** plain `<img>` with `width` and `height`, served from `public/` (see `CLAUDE.md`). Videos ship as `.webm` and `.mp4`, with a poster.
- **Astro:** pages are static HTML, and only the islands load JavaScript.
  - Keep the shell in `AppLayout.astro`, and give each widget its own island with its own loading and error state (§5.6), so a page never waits on its slowest part.
  - Moving between pages is a full page load unless Astro's `<ClientRouter />` is added to `BaseLayout.astro` (a shared change). Within a page, an island updates the URL itself (`history.pushState`), for example when the detail panel opens (§4.7, §4.8).
- **Dependencies:** nothing is added without asking (`CLAUDE.md` rule 4), and that includes UI libraries.
- **Before a PR:**
  - lint (with the token check) and build
  - screenshots at 390, 768 and 1440 px in the PR description
  - a keyboard check and a reduced-motion check

---

## 13. Review checklist

Copy this into every UI pull request:

- [ ] Tokens only: `npm run lint` shows no token warnings in the files I changed
- [ ] The type roles, sentence case, no em dashes, and the §4.1 vocabulary
- [ ] At most one primary action per view
- [ ] Hover, pressed, focus-visible, disabled, loading, empty and error states all exist
- [ ] Each component matches its spec in §7: anatomy, states, keyboard and accessibility
- [ ] The keyboard reaches everything, Esc closes, and shortcuts don't fire while typing
- [ ] Focus is visible, and returns when overlays close
- [ ] Nothing relies on colour alone, and each tone means what §3.1 says
- [ ] No drop shadows, and no `title` tooltips
- [ ] New colour pairings are checked for contrast
- [ ] Reduced motion is handled, and nothing loops on work surfaces except the allowed indicators
- [ ] It works at 390, 768, 1024 and 1440 px, with 44 px targets on touch screens
- [ ] No loading indicator under 300 ms, and skeletons match the layout
- [ ] Copy: verb-plus-object buttons, errors that say what happened and what to do, no internal terms or model names
- [ ] Only files in my area changed, and shared changes are in their own PR
- [ ] Screenshots attached (desktop and phone)

---

## 14. Known deviations in the current code

From the phase 1 design-system audit (16 Dec 2026), which scanned the 203 code files on the demo branch and rendered ten routes at 1440 and 390 px. Each owner fixes their own rows; the other person opens an issue rather than editing.

**Where each area stands** (16 Dec 2026, from the token check in §12; "demo" is the branch where both people's unmerged screens run together):

| Area | Owner | Token check | State |
|---|---|---|---|
| Connectors modal (`connect-accounts/`) | shubhampatil-lab | 5 on main (Tailwind's own durations); 0 on the demo | reaches main with the next Connectors PR; on main its `Button` is still v0.3 (8 px corners, a filled secondary, `title` tooltips) |
| Stories, the story page, settings, docs, notifications, Manual and Auto, messages | shubhampatil-lab | 0 on the demo | on tokens, 44 px touch targets, no overflow at 390, 768, 1024 and 1440 px; enforced once they're on main |
| Dashboard (`dashboard/`) | himalay-glitch | 545 on the demo | the rows below |
| Ask PM (`ask/`) | himalay-glitch | 408 on the demo | the rows below |
| Shell (`shell/`, `AppLayout.astro`) | himalay-glitch | 94 and 12 on the demo | the rows below |
| Login (`LoginForm.tsx`, `login.astro`) | himalay-glitch | 21 and 6 on main | a brand surface: exempt until it's next changed (§12) |

| Where | What | Fix | Who |
|---|---|---|---|
| `dashboard/tokens.module.css`, `dashboard/classes.ts` | A second token set (`--tx`, `--tx2`, `--line`, `--ctl` and the rest), referenced about 1,050 times, with hex values and arbitrary sizes in the shared class strings | alias each name to its v0.4 token (same values, so nothing moves), then move to the classes | himalay-glitch |
| dashboard, Ask PM | soft drop shadows on the stat cards, the deck, the composer and the suggestion cards (27 layers) | rings and surfaces (§3.5) | himalay-glitch |
| `dashboard/Indicator` | green for "agents at work"; hex fills | ink and motion for work, the tones in §7.12 | himalay-glitch |
| dashboard | 13 px labels (67 uses), 15 px table text, 46 px rows | open question B (§15) | himalay-glitch |
| shell `TopBar` | `z-40`, the popover layer | `z-(--z-shell)` | himalay-glitch |
| dashboard `Toast` | `z-[60]`, the layer for popovers inside modals; 6 s instead of 5 s; centred instead of bottom left; up to 560 px wide; hex and pixel values typed by hand | `z-(--z-toast)` and the rest of §7.14 | himalay-glitch |
| `dashboard/SetupBanner` | a hex tint (`bg-[#FCEFD6]/70`), 13 px text and 16 px corners | the attention tint, `text-body` and `rounded-lg` (§7.15) | himalay-glitch |
| dashboard dialog | `rounded-[20px]` | `rounded-2xl` (§7.9) | himalay-glitch |
| `PersonAvatar`, Ask PM history | text at 9, 10 and 11 px; six hex tints for people | 12 px minimum (§3.2); initials on `bg-pressed` (§7.13) | himalay-glitch |
| `MENU_ITEM`, `MENU_CONTENT` | 36 px items; `rounded-[8px]`, `ring-black/[0.08]` typed by hand | 32 px items (§7.6), `rounded-lg`, `shadow-floating` | himalay-glitch |
| Ask PM `BotAvatar` | agents as circles | open question A (§15) | himalay-glitch |
| `ask/team.ts` | the agents' coats as hex; "bot" in its copy | the agent tokens; "agent" (§9.2) | himalay-glitch |
| shell, dashboard, Ask PM | `title` attributes used as tooltips | `Tip` (§7.8) | himalay-glitch |
| shell `TopBar`, on phones | the menu, search and account buttons are 32 px, and the logo link is 24 px tall | 44 px where the pointer is a finger (§3.3) | himalay-glitch |
| `dashboard/FilterPill` | 28 to 30 px tall on phones (the stories page uses it for Owner) | 44 px on touch screens (§3.3) | himalay-glitch |
| `dashboard/Tip`, `TOOLTIP`, `SKELETON` | sizes, radius, colour and layer typed by hand (`max-w-[260px]`, `rounded-[6px]`, `bg-[var(--ink)]`, `z-50`); `Tip` needs a provider above it | §7.8; token-only versions are in `stories/Tip.tsx` and `stories/controls.ts` on the demo, ready to move to `ui/` | himalay-glitch |
| `mode/ModeSwitch` | Manual and Auto are two `aria-pressed` buttons, 36 px tall on touch screens, and it draws its own toast | a radio group (§7.11, Proposed), 44 px on touch screens, and the shared toast (§7.14) | shubhampatil-lab |
| `stories/PreviewControl` | a pill-shaped track (`rounded-full`), and a `ring-border` edge on the chosen segment | a `rounded-lg` track, and `shadow-card` on the chosen segment (§7.11) | shubhampatil-lab |
| `notifications/Notifications` | the popover has 24 px corners (`rounded-card`) | the menu's container, `rounded-lg` (§7.7) | shubhampatil-lab |
| `stories/controls.ts` `MENU_ITEM` | the item class sets `text-foreground`, so a row that adds another text colour depends on the stylesheet's order (the Owner picker's muted row works only because of it) | no colour on the item; `MENU_CONTENT` sets it (§7.6) | shubhampatil-lab |
| `stories/controls.module.css` | the skeleton pulses over 1.6 s | 1.5 s (§6.8) | shubhampatil-lab |
| `src/components/ui/` | doesn't exist yet: `Tip` and the button, menu, tooltip and skeleton classes live in `stories/` on the demo, built from tokens only | move them to `ui/` in one shared PR once radix-ui (PR #8) is on main (§15, decision 5) | shared |
| `globals.css` | the `--radius` leftover; `.rebus-chip` uses a hex (the old dark block is now the dark theme, §3.1) | retire them when the login is next touched | shared |
| `LoginForm.tsx` | two error messages start lowercase (`sign-in failed`, and `network error`, which also uses an em dash) | use sentence case and no em dash (§9) | login owner |
| `LoginForm.tsx` | arbitrary sizes (`h-[54px]`, `rounded-[20px]`, `text-[16px]`) | allowed on a brand surface; move them to tokens when the file is next touched | login owner |
| `LoginForm.tsx` | while either field is empty, the "Sign in" button is faded (white text on pale blue, 1.63:1), but it's still clickable; §11 needs 4.5:1 | keep it full blue all the time (4.55:1), or use dark text in the faded state | login owner |
| `LoginForm.tsx` | the helper text says "instance operator", but §4.1 says to use "workspace admin" | change the copy, or change §4.1 if "instance operator" is a deliberate product term | login owner |
| `icons.tsx` | the custom `AlertCircleIcon` duplicates lucide's `CircleExclamationPoint` | swap it when the file is next touched | login owner |

---

## 15. Decisions

Agreed on 19 Nov 2026, in the review of the pull request that added this document.

| # | Question | Decision | What it blocks |
|---|---|---|---|
| 1 | The word for a work item | **Ticket** (the public site talks about sending tickets). *Superseded by 19.* | all copy |
| 2 | The name of a person's queue | **Needs you** | sidebar, Home |
| 3 | The robots in the app | the Asker, the Builder and the Checker. *Superseded by 19.* | avatars, pipeline strip, empty states |
| 4 | Accessible behaviour for menus, selects, popovers and tooltips | adopt a headless library (Radix UI primitives) in one dependency PR before the first menu is built. Modals can use the native `<dialog>` now | the first menu or select |
| 5 | Where shared components live, and who owns them | `src/components/ui/`, as a shared folder listed in `CLAUDE.md` | the first shared component |
| 6 | Ticket stages and statuses | the list in §7.12 of v0.3. *Superseded by 17.* | list, board, statuses |
| 7 | List density | 36 px rows, with a 32 px compact option later | lists, tables |
| 8 | Celebrations | on, at milestones only, and can be turned off | §8.6 |
| 9 | Dark mode | designed as a full set (§3.1, Dark mode): night greys, one dark value per semantic token, light by default until every area passes the token check | none |
| 10 | Spelling in the UI | US English | copy |
| 11 | Who owns the app shell (the top bar, the rail and the signed-in layout) | **himalay-glitch**: `src/layouts/AppLayout.astro` and `src/components/shell/` (see `CLAUDE.md`) | the shell |

Agreed on 16 Dec 2026 (v0.4), from the phase 1 design-system audit:

| # | Question | Decision | What it blocks |
|---|---|---|---|
| 12 | A new design system, or this one | extend this document (v0.4) | everything |
| 13 | Which neutrals | the app's set: ink `#1e1f21`, muted `#6d6e6f`, hairlines `#e8e8e8` and `#e3e3e3` (§3.1) | the tokens |
| 14 | Button shape | pills, everywhere (§7.1) | Button |
| 15 | Field style | filled; the top-bar search is the one outlined field (§7.3) | Field |
| 16 | Shadows | none: elevation is surface, ring and scrim, in four layers (§3.5) | the tokens |
| 17 | Statuses and colour | the eight story statuses, with needs as a second axis; amber for a person's turn, red for stuck, green for done, ink and motion for work, blue only for action (§3.1, §7.12) | StatusPill, every status |
| 18 | Confirmations | Undo first; an inline confirm only where Undo is impossible (§6.11) | Dialog |
| 19 | Vocabulary | "story", and five agents: PM, Developer, Designer, Tester and Debugger (§4.1) | Avatar, all copy |
| 20 | The shell | as built: a full-width top bar with the account menu at the top right (26 Nov), a 56 px rail that opens to 176 px, a 40 px sheet corner (§3.4, §4.2) | the shell |
| 21 | How it ships | shared PRs from main; screens move over as they land on main, each by its owner; the other person gets a GitHub issue | every refactor |
| 22 | A live showcase | a `/design-system` page built from `ui/`, left out of the rail; it replaces the hand-made `design-system.html` | the showcase |
| 23 | Enforcing tokens | a token check in `npm run lint`, with no new dependency: warnings first, then errors per migrated area (§12) | the check |

Open questions, to decide before building what they block:

| | Question | Options | What it blocks |
|---|---|---|---|
| A | The agents' avatar shape | v0.3's rounded square (`rounded-agent`), or the circles built in Ask PM | the Avatar component |
| B | The dashboard's 13 px labels, 15 px table text and 46 px rows | new type roles and a row size, or exceptions scoped to the dashboard (`docs/design/dashboard-plan.md` §7) | the dashboard's migration |
| C | The agents' coats fail the colour-blindness check as a set (§3.1) | keep them with the "never alone" rule, or adjust the renders | charts of agents |
| D | The rail's names | CSS labels, as built, or Radix tooltips (decision 4) | nothing; record the choice |

---

## 16. Changelog

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-11-19 | First draft: foundations, shell, views, patterns, components and rules. The Asana benchmark was checked against Asana's public help centre, developer docs, blog and forum. Proposed by shubhampatil-lab for review by himalay-glitch. |
| 0.2 | 2026-11-19 | §15 decided: all ten recommendations, plus decision 11 (the app shell belongs to himalay-glitch). Statuses (§7.12), celebrations (§8.6) and shared building blocks (§12) are no longer Proposed. The app moved from Next.js to Astro: paths in §0 and §3, the font in §3.2, and the implementation rules in §12 updated. |
| 0.3 | 2026-11-20 | §8.8 added: the login intro, the one exception to "page content doesn't animate in" (§3.7). |
| 0.4 | 2026-12-16 | From the phase 1 design-system audit, decisions 12 to 23 and open questions A to D (§15). §3 rebuilt as two layers in `globals.css`: primitive scales from 25 to 950 (neutral, blue, green, amber, red) and the agents' coats, then semantic tokens as classes. The app's neutrals; new edge, state, action, type-role, radius, ring, motion, layer and layout tokens; h1 to h6 mapped to roles. No drop shadows. One status model with needs, and one meaning per colour (§7.12). Pills (§7.1), filled fields with one exception (§7.3), 8 px menus (§7.6), `Tip` instead of `title` (§7.8), inline confirms (§6.11). Story and agent vocabulary (§4.1, §9.2), no em dashes. The shell as built (§3.4, §4.2, §4.3). The token check (§12). §14 rewritten from the audit. Renamed from `DESIGN.md` to `DESIGN-SYSTEM.md`, so one file holds the whole system; the token check runs in `npm run lint`, warning only until an owner enforces their folders (§12, §14). |
| 0.5 | 2026-12-16 | §7 rewritten as full component specs: each of the 19 says when to use it and when not to, and gives its anatomy, spec, states, keys (following the ARIA Authoring Practices pattern it names), accessibility (with the WCAG 2.2 criterion), wording and where it's built today. Added from the code as built: a small and a reader size for modals, tooltip wording ("Close (Esc)"), the toast's Undo rules, chat boxes sending on Enter, the control reset for popovers, and menus holding Tab as Radix builds them. Proposed: a danger ring on invalid fields, segmented controls as radio groups, one initial on 16 and 20 px avatars, `⌘Z` for a toast's Undo, and phone drawers 48 px short of full width. Fixed: the deprecated `shadow-raised` in the segmented control, the spinner's speed (once a second, `animate-spin`), §8.2's hover timing (`--duration-instant`), and type classes written as roles. The toast's details moved from §6.5 to §7.14, and §14 lists the deviations found. |
