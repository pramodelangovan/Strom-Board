# Cybernetic HUD & Technical Telemetry UI System Specification

This document provides a comprehensive design system, color tokens, layout guidelines, and copy-pasteable AI system prompts for generating futuristic, high-contrast, line-style technical interfaces (inspired by Sci-Fi telemetry and HUD overlays).

---

## 1. Visual & Aesthetic Architecture

* **Core Theme**: Cybernetic Telemetry, Sci-Fi Technical HUD, Precision Vector Wireframe.
* **Background**: Pitch-black (`#07090E`) with an overlay structural grid (`40px × 40px` or `20px × 20px`).
* **Line & Border Philosophy**: Crisp `1px` borders, sharp corners (`0px` border-radius), hollow circle node markers, and technical tick marks (`|----|`).
* **Typography**:
  * **Labels & Metadata**: Ultra-wide letter-spacing (`0.2em`), uppercase, sans-serif (`Inter`, `Roboto`).
  * **Numeric Readouts & Values**: Heavy monospace (`JetBrains Mono`, `Fira Code`), high contrast, with selective neon glow (`text-shadow`).

---

## 2. Color System & Semantic Palettes

### CSS Variables
```css
:root {
  /* Surface & Grid */
  --bg-dark: #07090E;               /* Pitch black base */
  --bg-card: rgba(12, 17, 26, 0.7);  /* Translucent wireframe backdrop */
  --grid-line: rgba(255, 255, 255, 0.06); /* Technical grid background */
  --border-line: rgba(255, 255, 255, 0.15); /* Primary element borders */

  /* Primary Brand / Highlight (Cyan Neon) */
  --primary: #00D4FF;               /* Primary active telemetry cyan */
  --primary-glow: rgba(0, 212, 255, 0.4);
  --primary-dim: #007A99;

  /* Semantic System Status Colors */
  --info: #00D4FF;                  /* Cyan (Telemetry / Default Accent) */
  --info-glow: rgba(0, 212, 255, 0.35);

  --success: #00FF88;               /* Mint Green (System Ready / Pass) */
  --success-glow: rgba(0, 255, 136, 0.35);

  --warning: #FFB800;               /* Neon Amber (Caution / Drift Alert) */
  --warning-glow: rgba(255, 184, 0, 0.35);

  --danger: #FF2E63;                /* Crimson Red (Critical Failure / Out of Bounds) */
  --danger-glow: rgba(255, 46, 99, 0.35);

  /* Text & Labels */
  --text-active: #FFFFFF;           /* Crisp primary numerical value */
  --text-muted: #64748B;            /* Subdued labels & inactive lines */
}
```

---

## 3. Component Specification & Styling Guidelines

### Technical Grid Background
```css
.hud-grid-bg {
  background-color: var(--bg-dark);
  background-image: 
    linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
    linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px);
  background-size: 32px 32px;
}
```

### Telemetry Container Card
```css
.hud-card {
  background: var(--bg-card);
  border: 1px solid var(--border-line);
  border-radius: 0px;
  backdrop-filter: blur(8px);
  position: relative;
  padding: 1rem;
}

/* Optional corner accent tick */
.hud-card::before {
  content: '';
  position: absolute;
  top: -1px;
  left: -1px;
  width: 6px;
  height: 6px;
  border-top: 2px solid var(--primary);
  border-left: 2px solid var(--primary);
}
```

### Technical Measurement Line (Dimension Marker)
```css
.measurement-line {
  display: flex;
  align-items: center;
  position: relative;
  height: 20px;
}
.measurement-line::before,
.measurement-line::after {
  content: '';
  width: 1px;
  height: 10px;
  background-color: var(--primary);
}
.measurement-line-bar {
  flex-grow: 1;
  height: 1px;
  background-color: var(--primary);
  box-shadow: 0 0 6px var(--primary-glow);
}
```

---

## 4. Master AI Prompts for Code Generation

Use the following prompts directly when instructing AI models (Cursor, ChatGPT, v0, Claude, GitHub Copilot) to build components or pages matching this aesthetic.

---

### Prompt 1: Single-Page Dashboard / HUD Layout Generator

```text
Act as a Principal Frontend Engineer and UX/UI Designer specializing in Cybernetic HUDs and Sci-Fi Data Visualizations.

Build a single-page React (Tailwind CSS) telemetry dashboard that reproduces the exact design aesthetic of technical wireframe overlays (black grid background, line-style UI elements, uppercase tracked labels, glowing cyan primary accents).

Strict Design Guidelines:
1. Color Palette:
   - Background: #07090E pitch black with CSS grid background (thin 1px grid lines at 6% opacity white).
   - Primary Cyan: #00D4FF with subtle box-shadow/text-shadow glow.
   - Semantic Palette:
     - Info: #00D4FF (Cyan)
     - Success: #00FF88 (Neon Mint)
     - Warning: #FFB800 (Amber Orange)
     - Danger: #FF2E63 (Crimson Red)
   - Neutral/In-Active: Text muted #64748B, borders rgba(255,255,255,0.15).

2. Typography Rules:
   - Labels: Uppercase, tracking-widest (0.2em letter spacing), text-xs, font-sans.
   - Readouts/Values: Bold monospace font (JetBrains Mono/Fira Code), text-2xl or larger.

3. Components to Include:
   - Top Bar: Telemetry header with episode/session details and line-style action buttons.
   - Speed Slider Widget: 1px line track, cyan hollow circular thumb with glow, clear minimum/maximum readout.
   - Telemetry Metrics Strip: 3-column metric cards showing numeric values (e.g., "0.0 M", "-10.8 M", "10.8 M") with uppercase titles above.
   - Main Viewport Card (Side View Wireframe): SVG-based wireframe illustration box with a custom linear dimension marker (`|----------| GAP 10.8 M`) and hollow point nodes (`o o o o`).
   - Secondary Viewport Card (Top View Wireframe): Matching style viewport card showing a top-down view.
   - System Status Bar: Status badges for Info, Success, Warning, and Danger alerts using the defined color palette.

4. Implementation Constraint:
   - Generate all code in a single self-contained React component file using standard Tailwind CSS classes and inline CSS for dynamic neon glow/grid parameters.
```

---

### Prompt 2: Tailwind CSS Configuration & Theme Extension

```text
Provide a `tailwind.config.js` extension block for a Cybernetic Line-Style HUD UI theme.

Include:
- Custom background colors (pitch-black #07090E, card translucent black).
- Custom neon accents: primary cyan (#00D4FF), info (#00D4FF), success (#00FF88), warning (#FFB800), danger (#FF2E63).
- Monospace font family configuration.
- Extended box-shadow and text-shadow definitions for neon glow effects.
- Custom border radius definitions (forced sharp corners: 0px).
```

---

### Prompt 3: Reusable Component Library Generator (React + Tailwind)

```text
Generate a set of reusable React components adhering to the Sci-Fi Technical Line UI design system:

1. <HudCard title="LABEL">: Translucent backdrop, 1px thin border, sharp corners, corner tick mark, uppercase label header.
2. <HudMetricLabel title="TRUCK MOVED" value="10.8 M" unit="" variant="primary|success|warning|danger">: Large monospace metric readout with appropriate color glowing accent.
3. <HudDimensionLine label="GAP 10.8 M" color="#00D4FF">: CSS/SVG technical dimension bar with end ticks (`|-------|`) and centered inline text.
4. <HudSlider min={0} max={100} value={50} label="CAMERA SPEED VS ROAD">: Technical range slider with thin line track, glowing hollow thumb, and monospace readouts.
5. <HudStatusBadge type="info|success|warning|danger" text="REAL TIME 0.39 S" />: Sharp status tag with neon border and glow.
```

---

### Summary of Included Prompt Tools
1. **Design Architecture & Tokens**: Fully specified CSS variables and color palettes including semantic colors (Info, Success, Warning, Danger).
2. **Layout & Component Rules**: Typography, grid overlay, card styling, and dimension line guidelines.
3. **Copy-Paste AI Prompts**: Three targeted prompts for generating a complete React telemetry dashboard, configuring Tailwind CSS, or creating individual reusable UI components.

---

# Part B: Strom Board Project Inputs (mandatory for every edit)

Everything below is an **input** for any person or AI changing this frontend. Read it before every change and
follow it. If a request conflicts with it, follow this document and point out the conflict.

---

## 5. Project Stack

| Concern | Choice |
|---|---|
| Build | Vite 8 + React 19 + TypeScript 7 (strict) |
| Styling | Tailwind CSS v4 via `@tailwindcss/vite`. Theme tokens live in `src/index.css` (`@theme`), not in `tailwind.config.js`. |
| Routing | `react-router` (v8; `BrowserRouter`, nested routes under the app shell) |
| Icons | `lucide-react`. Line icons only, `strokeWidth={1.5}`, 16px in controls, 18px in the sidebar. |
| Fonts | `@fontsource-variable/inter` (labels/body) and `@fontsource-variable/jetbrains-mono` (values/readouts), self-hosted |
| Backend | Strom Board API (Django + APIBase). In dev, Vite proxies `/api` and `/admin` to `http://127.0.0.1:8001`. |
| Auth | Bearer token from `POST /api/auth/login`, kept in `localStorage` (`strom.token`) |

Folder layout (keep to it):

```
src/
  index.css              # Tailwind import, @theme tokens (section 2), HUD utility classes (section 3)
  main.tsx, App.tsx      # bootstrap + routes
  lib/api.ts             # the only place that calls fetch(); adds the token; maps errors
  auth/                  # AuthContext, RequireAuth, token storage
  components/layout/     # AppShell, Sidebar, Navbar, PageHeader
  components/hud/        # HudCard, HudButton, HudInput, HudSwitch, UserPicker, BoardCodeInput, ... (section 4, Prompt 3)
  components/board/      # board room chrome (BoardNavbar, BoardSidebar, floating controls), useFullscreen
  pages/                 # one file per routed page
```

---

## 6. Application Shell: Navbar + Sidebar

Every authenticated page renders inside `AppShell`: a fixed **navbar** on top, a **sidebar** on the left, and a
scrollable **content area**. Only these pages don't use the shell: login, the forced password change, the public
**join** page, and the **board room** (`/b/:id`, see section 10), which has its own hideable chrome.

```
+-----------------------------------------------------------------------------+
| NAVBAR 56px | logo/symbol | PAGE TITLE / breadcrumb |   status | user menu     |
+------------+----------------------------------------------------------------+
| SIDEBAR    | CONTENT AREA (scrolls)                                          |
| 248px      |  page padding 32px                                              |
| (64px      |  PageHeader: uppercase label + title + actions                  |
| collapsed) |  12-col grid, 24px gaps                                         |
|            |                                                                 |
| nav groups |                                                                 |
| ...        |                                                                 |
| ---------- |                                                                 |
| collapse   |                                                                 |
+------------+----------------------------------------------------------------+
```

**Navbar** (height `56px`, `border-b` 1px `--border-line`, background `--bg-dark` at 85% opacity with blur):
- Left: brand symbol + product name "STROM BOARD" in tracked uppercase, then the current page title.
- Right: a status badge (for example `API ONLINE` in success), then the user menu. The user menu is a square
  avatar with initials and opens a line-style dropdown with Profile and Log out.
- On widths under 768px it also shows a menu button that opens the sidebar as a drawer.

**Sidebar** (width `248px` expanded, `64px` collapsed; the choice is saved in `localStorage` as `strom.sidebar`):
- Nav items are 36px tall: icon plus uppercase tracked label (`text-[11px] tracking-[0.2em]`).
- The **active** item gets a 2px cyan left bar, cyan text and a faint cyan background (`--primary` at 8%).
- Hover: text becomes `--text-active`, background is white at 4%.
- Group headings are muted 10px uppercase labels with a 1px rule.
- A collapse toggle sits at the bottom. When collapsed, only icons show, with a `title` tooltip on each.
- Staff users see an **Admin** link that opens the Django admin (`/admin/`) in a new tab.
- Under 768px the sidebar becomes an overlay drawer with a backdrop.

---

## 7. Density & Spacing: "content-rich but roomy"

The goal is pages that show **a lot of information at a comfortable size**. Room comes from consistent gutters
and alignment, **not** from large fonts or oversized controls.

**Type scale** (never go larger for normal UI):
| Use | Size |
|---|---|
| Labels, table headers, badges | 11px, uppercase, `tracking-[0.2em]` |
| Body, inputs, table cells | 14px (`text-sm`) |
| Card titles | 12px uppercase tracked, `--text-active` |
| Page title | 20px (`text-xl`), semibold, tracking-wide |
| Key numeric readouts | 24 to 30px mono (`text-2xl`/`text-3xl`) |

**Sizes:**
- Buttons and inputs: **36px** high (compact variant 32px). Never taller.
- Table rows: 40px. List rows: 44px.
- Card padding: 20px. Gap between elements inside a card: 12 to 16px.

**Page layout:**
- Content area padding: 32px desktop, 24px tablet, 16px mobile.
- Vertical space between page sections: 32px.
- Use a **12-column grid with 24px gaps**. From 1280px wide, lay content out in 2 to 4 columns. Don't stack
  everything in one narrow column.
- Content width is **fluid**: it fills the space beside the sidebar, capped at `max-w-[1600px]` on very wide screens.
  Reading text (paragraphs, descriptions) is still capped at about 72 characters per line.
- Forms: a 2-column field grid on wide screens. Labels sit above fields. Actions are right-aligned in a footer
  separated by a 1px rule.

**Empty states:** a dashed 1px border box, a centered line icon, an uppercase label, one sentence, and one primary action.

---

## 8. Plugins & Tooling to Install

### 8.1 Claude Code plugin: `frontend-design`

All UI work in this project uses Anthropic's **frontend-design** plugin (from the `claude-plugins-official`
marketplace, <https://github.com/anthropics/claude-plugins-official>).

It is pre-registered in the repository's `.claude/settings.json`, so Claude Code offers to install it when you
open the project and trust the folder. To install it manually, run these in Claude Code:

```text
/plugin marketplace add anthropics/claude-plugins-official
/plugin install frontend-design@claude-plugins-official
```

In the Claude desktop app, you can also add **frontend-design** from the plugin directory.
When asking an AI for UI changes, have it use the frontend-design skill **together with** this document. Where
they differ, this document's tokens and rules win.

### 8.2 npm packages

Installed by `npm install` from `package.json`. To recreate them from scratch:

```bash
cd frontend
npm install react react-dom react-router lucide-react \
  @fontsource-variable/inter @fontsource-variable/jetbrains-mono \
  perfect-freehand katex dompurify      # whiteboard: pen strokes, formulas, HTML cleaning (section 11)
npm install -D vite @vitejs/plugin-react typescript @types/react @types/react-dom @types/node \
  tailwindcss @tailwindcss/vite
```

### 8.3 Running

```bash
# backend (from the strom-board folder)
uv run manage.py runserver 0.0.0.0:8001
# frontend (from strom-board/frontend)
npm install
npm run dev            # http://localhost:5173, proxies /api to :8001
npm run build          # type-checks and builds into dist/
```

Optional: `VITE_DRAWIO_URL=https://drawio.example.lan/` in `frontend/.env` points the draw.io editor at a
self-hosted copy (`docker run -p 8080:8080 jgraph/drawio`).

---

## 9. Rules for Every Edit (checklist)

1. **Tokens only.** Use the CSS variables and Tailwind theme tokens from sections 2 and 5. No new hex colours, no
   rounded corners (`rounded-*` is forbidden, apart from `rounded-full` for hollow node markers and slider thumbs).
2. **Reuse the HUD components** in `components/hud/`. Extend a component rather than copying its styles inline.
3. **Every authenticated page** lives inside `AppShell` and starts with a `PageHeader`.
4. **Density** follows section 7: 14px body, 36px controls, 24px grid gaps, 32px page padding, multi-column from 1280px.
5. **Labels** are uppercase with 0.2em tracking. **Numbers and values** use the mono font.
6. **Glow is for emphasis only**: active nav item, primary buttons, key readouts, focus rings. Never on body text.
7. **Accessibility:** visible focus ring (1px cyan outline plus glow), contrast at least 4.5:1 for text, every icon-only
   button has an `aria-label`, and forms work with the keyboard alone.
8. **API calls** go through `src/lib/api.ts`. Handle 401 (log out) and 403 `password_change_required` (send the
   user to `/change-password`).
9. **Page title**: the browser title is `<Page> · Boards`, set through `PageHeader`.
10. Run `npm run build` before finishing a change. It must type-check with no errors.
11. If you add a dependency or plugin, add it to section 8.
12. Boards and the board room follow section 10. The whiteboard inside the board room follows section 11, the only
    place where the glass style (rounded, frosted) replaces the HUD style.

---

## 10. Boards

### Routes

| Route | Who | Layout |
|---|---|---|
| `/` | Signed-in users | Shell. Grid of board cards (1 to 4 columns), **Join with ID** panel, **New board** |
| `/boards/new` | Signed-in users | Shell. Details and Members on the left (8 cols), Access on the right (4 cols). Shows the ID and passkey after creating. |
| `/boards/:id/settings` | Owner (full), member (read-only + Leave) | Shell. Details, Members, ID & passkey, Guests, Danger zone |
| `/join` | Anyone | No shell. Centered card, two steps: (1) board ID + passkey, (2) name + email **or** "Join anonymously" (only when the board allows it). Signed-in users skip step 2 and become members. |
| `/b/:id` | Members **and** guests of that board | **Board room** (below) |

### Board ID & passkey

- The board ID is **10 digits shown as `000-0000-000`**. Always render it in the mono font with `tracking-[0.12em]`,
  in `--primary` colour.
- Input uses `BoardCodeInput`, which formats as you type and accepts only digits.
- Passkeys are 4 to 32 characters and **not case-sensitive**. Show them uppercase and in mono, hidden by default
  in `CopyField secret`. Generated passkeys are 8 characters without the look-alike characters 0, O, 1 and I.
- Wrong ID and wrong passkey get the **same** error ("Invalid board ID or passkey."). Never hint at which part was wrong.

### Board room (`/b/:id`)

- The full viewport is the **whiteboard** (section 11), drawn on the HUD grid background.
- The **navbar and sidebar are hidden by default.** While hidden, only two small floating 36px icon buttons show,
  at 60% opacity (100% on hover or focus): **Show navigation** top-left and **Full screen** top-right.
- Showing the chrome brings in:
  - a **board navbar**: hide button, board name, board ID, a viewer badge (Owner/Member in info, Guest in warning,
    Anonymous in muted), the full-screen toggle, and **Boards** (members) or **Leave** (guests)
  - a **board sidebar** (248px): board info with a copyable ID, member and guest counts, links (All boards, Board
    settings or info, Profile; or Leave for guests), and a shortcuts legend

  The canvas is padded so nothing sits under them.
- **Keyboard:** `M` (or `\`) shows/hides the chrome, `F` toggles browser full screen (Fullscreen API), and `Esc`
  leaves full screen. Shortcuts are ignored while typing in a field.
- Access: try the signed-in user's token first, then the board's guest token (`localStorage` `strom.guest.<id>`).
  With neither, send the person to `/join`.


---

## 11. Whiteboard (board room canvas)

Code: `src/components/whiteboard/`. Backend: `boards/canvas_api.py` (`/api/boards/<id>/elements`).

### Glass style (exception to section 9 rule 1)

Inside the board room, floating tools use an **Apple-style frosted glass** look instead of the HUD wireframe. Use
only the glass tokens and classes from `index.css`:

- Tokens: `--glass-bg`, `--glass-bg-strong`, `--glass-border`, `--glass-hover`, `--glass-active`,
  `--glass-highlight`, `--glass-shadow`, `--glass-radius` (20px), `--glass-blur`, `--font-system`.
- Classes: `.glass` (panel), `.glass-btn` (36px icon button, 10px radius; `aria-pressed="true"` = active tool,
  cyan icon), `.glass-btn-primary`, `.glass-input`, `.glass-label`, `.glass-seg` (segmented control),
  `.glass-tab-left|right|bottom` (semicircle show/hide tab), and the `.wb-*` canvas classes.
- Rounded corners are allowed here (and only here). Cyan `--primary` stays the accent.
- Components: `GlassPanel`, `GButton`, `Section`, `Swatches`, `Segmented`, `Field` in `whiteboard/glass.tsx`.
  Every icon-only button has an `aria-label` and a `title` with its shortcut.
- Tool buttons call `preventDefault` on mouse-down so text being edited keeps its selection.

### Layout

| Area | Position | Contents |
|---|---|---|
| **Tool dock** | bottom centre | Select, Pan, Pen, Marker, Highlighter, Eraser; colour swatches + custom colour; 4 sizes; Undo/Redo; zoom −, %, +, fit; save status dot |
| **Diagram panel** | left, 280px | draw.io editor button, shape search, Arrange (front/back, duplicate, delete, align, distribute), Shape style, Connector, shape library (General, Flowchart, Arrows, Containers & UML) |
| **Content panel** | right, 296px | Insert (Text, Sticky, Comment, Poll), Text format, Formula, Sticky colour, Poll editor, Comments list |

- Each area hides with its **semicircle tab** (a half-pill on the panel's inner edge) and slides fully off-screen,
  leaving only the tab. Open/closed state is kept in `localStorage` (`strom.wb.panels`).
- Panels sit below the floating corner buttons (top 64px) and move clear of the board navbar/sidebar when shown.

### Elements

| Kind | Notes |
|---|---|
| `stroke` | perfect-freehand outline. Pen (pressure), marker (2.4x, flat), highlighter (6x, 32% opacity). Resizable. |
| `text` | Rich text (bold, italic, underline, strike, colour) plus box font, size, alignment. Auto height. |
| `sticky` | Rich text on a pastel note, resizable. |
| `comment` | Pin with a thread. Replies go through `POST .../replies` and are owned by the server. Resolve or reopen. |
| `poll` | Question, 2 to 12 options, single or multiple choice, close voting. Votes through `POST .../vote`, one per person. |
| `shape` | 50+ draw.io-style shapes with fill, line, width, dash, opacity, and centred text. |
| `connector` | Attaches to any shape, text, note, poll or diagram, at a fixed port or the auto side. Straight, elbow or curved; arrowheads none, arrow, open, diamond or circle; label. |
| `diagram` | Made in the embedded **draw.io** editor (all of draw.io). Stored as XML plus an SVG preview; double-click to edit. |

- Formulas: `$…$` (inline) and `$$…$$` (block) in any text, note or shape render with **KaTeX**. The Formula
  section has a live preview and snippets.
- All user HTML is cleaned with **DOMPurify**: inline formatting tags only, no styles or links.
- draw.io loads from `VITE_DRAWIO_URL` (default `https://embed.diagrams.net/`). Self-host with the `jgraph/drawio`
  Docker image to keep diagrams on your own network.

### Sync

Changes apply locally at once, save in batches (250 ms), and other people's changes arrive by polling every 1.5 s
(`?since=<cursor>`). Your pending edit of an element always wins over an incoming copy. Undo/redo (200 steps) covers
your own changes.

### Keyboard

| Key | Action | Key | Action |
|---|---|---|---|
| `V` | Select | `T` | New text box |
| `H` / hold `Space` | Pan | `N` | New sticky note |
| `P` | Pen | `C` | New comment |
| `B` | Marker | `O` | New poll |
| `I` | Highlighter | `R` | New rounded rectangle |
| `E` | Eraser | `A` | Connector tool |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / redo | `Ctrl+D` | Duplicate |
| `Ctrl+C` / `X` / `V` | Copy / cut / paste | `Ctrl+A` | Select all |
| `Del` | Delete | `Enter` / double-click | Edit text or label |
| Arrows (`Shift` ×10) | Nudge | `[` / `]` | Send back / bring front |
| Scroll | Pan | `Ctrl` + scroll, pinch | Zoom |
| `Ctrl+=` / `Ctrl+-` / `Ctrl+0` | Zoom in / out / 100% | `Shift+1` | Fit to content |

`M` and `F` stay with the board room (panels, full screen).
