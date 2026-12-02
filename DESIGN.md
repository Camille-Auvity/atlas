---
name: Atlas
description: A living ML dictionary drawn as a fund factsheet for a model — a fiche is an instrument's key-figures sheet, not an article with a toy attached.
colors:
  paper: "#f4f2ec"
  paper-raised: "#ffffff"
  ink: "#1c2430"
  ink-soft: "#1c2430b0"
  rule: "#1c243024"
  rule-strong: "#1c243040"
  teal: "#2f6f5e"
  teal-wash: "#2f6f5e1a"
  rust: "#b5482f"
  rust-wash: "#b5482f1a"
typography:
  display:
    fontFamily: "Newsreader, serif"
    fontSize: "clamp(26px, 3vw, 36px)"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "'IBM Plex Mono', ui-monospace, monospace"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0.1em"
  body:
    fontFamily: "'Public Sans', sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "'IBM Plex Mono', ui-monospace, monospace"
    fontSize: "10px"
    fontWeight: 400
    letterSpacing: "0.08em"
spacing:
  xs: "6px"
  sm: "8px"
  md: "16px"
  lg: "20px"
  xl: "28px"
components:
  header-band:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.display}"
    padding: "20px 26px"
  stat-tile:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    padding: "14px 16px"
  method-toggle:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink-soft}"
    padding: "14px 16px"
  scale-bar:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink-soft}"
    typography: "{typography.label}"
    padding: "14px 18px 18px"
  chart-plate:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    padding: "16px"
  alert:
    backgroundColor: "{colors.rust-wash}"
    textColor: "{colors.rust}"
    typography: "{typography.label}"
    padding: "10px 14px"
---

# Design System: Atlas

## Overview

**Creative North Star: "The Factsheet"**

Atlas renders each fiche as a fund factsheet for a model — a dense header band, a row of ticking key figures, a compact chart, a footnote-weight source line — because the product's own mechanism ("understand a model by manipulating it, not reading about it") reads as a live instrument's own reporting sheet, not a styled blog post or a generic "ML explainer" hero-plus-cards page. This replaces the build's previous world (a 19th-century Admiralty hydrographic chart: cartouche, compass rose, isobath chart). That system is gone from the code; nothing below describes it.

The palette is deliberately four roles and no fifth: a warm paper ground, ink-navy carrying every structural element (nav rail, header bands, headings, body text), teal as the single positive/converged/active signal, and rust as the single attention/cours-léger/error signal. One disciplined borrowing survives from the exploration that didn't become the world: the market-data-ticker direction's signature move — continuous live remap plus an always-visible live readout, with a post-change highlight hold — was carried into the factsheet by explicit request and is now the system's own signature interaction (`TickValue`), not a second world's costume. The one-numeral-face convention carries over unchanged from the previous system: every number, tabular figure, and small-caps structural label renders in the monospace data face, never the display or body face.

**Key Characteristics:**
- Flat chart-paper ground, no shadows, no border-radius anywhere (`border-radius: 0` is explicit in the one place a native thumb needed resetting).
- Four UI chrome roles only (paper, ink-navy, teal, rust); a separate categorical chart/cluster palette extends teal to graduated tints plus rust as a 5th series, kept distinct from the chrome roles.
- Three self-hosted faces, each with one job: Newsreader (display — titles, header bands), Public Sans (body prose, the course column), IBM Plex Mono (every number, tabular figure, and small-caps label).
- Every live-computed number ticks in and holds a highlight on change (`TickValue`); native range inputs already remap dependent visuals continuously while dragging, not only on release.
- A full-fill active state on the sidebar (`background: var(--teal)`), not a one-sided border accent — the craft floor's one-sided-bar ban is honored by construction, not by exception.

## Colors

Paper and ink-navy carry the page; teal and rust are each rationed to exactly one signal role — nothing decorative, nothing resting.

### Primary
- **Ink Navy** (`#1c2430`): all structure — nav rail background, header-band background, `h1`/`h2` color, body text, focus-adjacent chrome. The one neutral doing double duty as the system's only "ink."

### Secondary
- **Teal** (`#2f6f5e`): the single positive/converged/active signal — the nav rail's active-item full-fill, the "fiche complète" status chip, the tick-in highlight hold on a changed value, link color, and the chart's primary data-series family (graduated tints below).
- **Rust** (`#b5482f`): the single attention/cours-léger/error signal — the "cours léger" status chip, the range-input thumb and its live-value readout, `[role="alert"]`, focus-visible outlines, and the chart's selected-alpha marker line.

### Neutral
- **Paper** (`#f4f2ec`): the page ground (`body` background).
- **Paper Raised** (`#ffffff`): every plate/panel surface (header band aside) sits on this — the one tonal lift the system uses in place of a shadow.
- **Ink Soft** (`#1c2430b0`): secondary text — section labels, captions, meta text in the header band.
- **Rule** (`#1c243024`) / **Rule Strong** (`#1c243040`): the faint and the stronger single-rule borders used around every plate and under section labels.

### Chart / Cluster Categorical Palette (distinct from the 4 chrome roles)
A separate set reused for data-series and cluster identity, not for UI chrome: `#1f4f43`, `#2f6f5e` (= Teal), `#4f9484`, `#7bb8aa`, and `#b5482f` (= Rust, as the 5th series/cluster color) — see `CLUSTER_COLORS` in `Unsupervised.tsx` and `CHART_LINES`/`CHART_MARK` in `RegularizationPathChart.tsx`. Cluster identity also carries in marker shape (`ShapeMark`: circle/square/triangle/diamond/cross), so two tints that read close are still distinguishable without color.

### Named Rules
**The Four-Role Rule.** The UI chrome uses exactly four colors — paper, ink-navy, teal, rust — and no fifth accent. A new surface introducing a fifth UI color is a drift from the system, not an extension of it.

**The Reserved Signal Rule.** Teal marks positive/converged/active states; rust marks attention/cours-léger/error states. Neither is ever a resting accent, a hover color, or decoration — their rarity is what makes the signal legible.

## Typography

**Display Font:** Newsreader (with serif fallback) — fiche titles and header bands. (Swapped in mid-build from Fraunces after a design-quality check flagged Fraunces as an overused AI-default display face; Newsreader is the current and only display face in the build.)
**Body Font:** Public Sans (with sans-serif fallback) — the course-reading column.
**Label/Mono Font:** IBM Plex Mono (with ui-monospace, monospace fallback) — the data register.

**Character:** A literary serif display paired with a calm sans body and a typewriter-mono data face; the three never substitute for one another.

### Hierarchy
- **Display** (600, `clamp(26px, 3vw, 36px)`, line-height 1.2, letter-spacing -0.01em): the header band's `h1` — the fiche title.
- **Headline** (600, 11px, letter-spacing 0.1em, uppercase, IBM Plex Mono): `h2` — section labels (not a display-face headline; the build renders every `h2` in the data face at small size).
- **Body** (400, 16px, line-height 1.6): the course column's paragraphs, capped at 68ch (`--measure`).
- **Label** (400, 10–13px, letter-spacing 0.06–0.1em, uppercase, IBM Plex Mono): status chips, stat-tile labels and values, scale-bar values, plate titles, data-panel labels, footnote text.

### Named Rules
**The One Numeral Face Rule.** Every number, tabular figure, and small-caps structural label renders in IBM Plex Mono, never in the display or body face — carried over unchanged from the previous system.

## Layout

A single-column page shell (`#root`, max-width 1320px, centered) sits beside a sticky dark ink-navy sidebar rail (`.sidebar`, 240px); the rail and main canvas stack vertically under 820px width rather than side-by-side. Within a fiche, a vertical stack of plates holds a 26px gap (`.fiche-page`); a `.chart-header` two-column grid (`minmax(240px, 360px) 1fr`) pairs narrower controls with wider chart plates, collapsing to one column under 760px. The header band runs full-width at the top of the page in place of a hero. Internal spacing is modest: 14–18px for stat-tile and scale-bar padding, 16–20px for a plate's internal padding, 26–28px between major page sections.

## Elevation & Depth

Flat by construction — no `box-shadow` appears anywhere in the build. Depth is carried by a single tonal step (paper `#f4f2ec` to paper-raised `#ffffff`) and by border weight (1px rule vs. dashed divider in the live-result list), never by a cast shadow.

### Named Rules
**The Flat Plate Rule.** No `box-shadow` appears anywhere in the system. Depth is drawn with a one-step tonal lift and border weight only.

## Shapes

Zero border-radius throughout. The only `border-radius` declaration in the stylesheet is an explicit `border-radius: 0` resetting a native range-input thumb to a sharp rectangle — confirming the rule rather than exempting anything from it. Every plate, chip, and tile is a sharp rectangle bordered in a single rule.

### Named Rules
**The Square Corner Rule.** No rounded corner appears anywhere in the build. A rounded corner on any new component would be the first one in the system and should not be introduced without a direction change.

## Components

### Header Band (signature component)
The factsheet masthead replacing a generic hero (`HeaderBand` in `FicheHeader.tsx`): a full-width ink-navy band holding the fiche `h1` in white, an optional italic thesis line, and a right-aligned meta cluster — a session tag plus a `.status-chip` reading "Fiche complète" (teal wash) or "Cours léger" (rust wash).

### TickValue (signature component)
The build's one signature interaction (`TickValue` in `FicheHeader.tsx`): wraps every live-computed number, keyed on its own value so a value change forces a React remount, which retriggers the `tick-in`/`tick-hold` CSS animation (index.css) — a 0.28s roll-in followed by a 1.1s teal-wash highlight hold that fades to transparent. Disabled under `prefers-reduced-motion: reduce`. A value that changes never snaps silently.

### Stat Tiles
The factsheet's key-figures row (`.stat-tiles`/`.stat-tile`): a flex row of bordered paper-raised tiles, each with a small-caps label, a bold 24px IBM Plex Mono value (optionally tinted teal for a positive reading or rust for a negative one via `.val.pos`/`.val.neg`), and a caption line. Used on all 6 fiches.

### Method Toggle
A plain segmented control (`.method-toggle`/`.segmented`, `MethodToggle` in `LassoRidge.tsx`): two radio inputs whose labels form a visual tab pair, the active one filled teal. The input itself covers its whole label (`position: absolute; inset: 0; opacity: 0`) so a click anywhere in the segment hits a real form control, not a label-forwarding decoy.

### Scale Bar
A native `<input type="range">` with its own live readout to the right in rust, bold, IBM Plex Mono (`.scale-bar .scale-label .value`). The thumb is a flat rust square (`border-radius: 0` explicit), not a native roundel. Dragging remaps dependent tiles and the chart continuously, not only on release — confirmed in the finish review as native behavior needing no extra wiring.

### Chart Plate
The frame around every chart or diagram (`.chart-plate`): a single-rule paper-raised plate with an IBM Plex Mono, uppercase, 11px title bar across the top, bottom-ruled, and a padded body underneath.

### Data Panel
The dataset-source selector (`.data-panel`): a single-rule plate holding a radio `fieldset` plus a file input, both in IBM Plex Mono, with rust `accent-color` on the radios.

### Footnote
The factsheet's small-print source citation (`.footnote`): bordered-top, IBM Plex Mono, uppercase, set apart from body prose rather than folded into a paragraph. Used site-wide.

### Navigation (sidebar rail)
Dark ink-navy rail, sticky, 240px. Nav links are plain text at rest; the active link gets a full `background: var(--teal)` fill plus white bold text — not a one-sided border accent.

## Do's and Don'ts

### Do:
- **Do** keep the UI chrome to exactly four colors (paper, ink-navy, teal, rust) — the Four-Role Rule.
- **Do** reserve teal for positive/converged/active states and rust for attention/cours-léger/error states; never as a resting or hover-only treatment.
- **Do** render every number, tabular figure, and small-caps structural label in IBM Plex Mono — the One Numeral Face Rule.
- **Do** wrap a live-computed value in `TickValue`, keyed on the value itself, so every change rolls in and holds a highlight rather than snapping silently.
- **Do** mark the active nav-link state with a full background fill, not a one-sided border accent.
- **Do** let a cluster/chart categorical palette extend teal to graduated tints plus rust as a 5th series, kept distinct from the 4 UI chrome roles, and pair it with marker shape (not color alone) when identity must survive close tints.

### Don't:
- **Don't** introduce a fifth UI chrome color. A new accent is drift, not extension.
- **Don't** add a `box-shadow` or a rounded corner anywhere; the system is flat and sharp-cornered by construction (the one `border-radius: 0` in the build exists only to flatten a native control, confirming rather than breaking the rule).
- **Don't** place a kicker or eyebrow line above any heading — not observed in this build, and not to be introduced; the header band's session tag and status chip sit beside the title, never above it as a kicker.
- **Don't** reintroduce any element of the previous hydrographic-chart world (cartouche, legend-box, compass-rose toggle, isobath/no-legend chart convention, graticule background, Cinzel/Spectral/Courier Prime, the Prussian-blue/vermillion palette) — it has been fully replaced and none of it exists in the current code.
- **Don't** treat the donated market-data-ticker interaction (continuous remap, live readout, highlight hold) as a second world's costume riding alongside the factsheet. It is now the factsheet's own signature move, owned by one world.
