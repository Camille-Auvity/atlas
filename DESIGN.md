---
name: Atlas
description: A living ML dictionary drawn as a 19th-century Admiralty hydrographic survey chart — a fiche is a chart to navigate, not an article to scroll.
colors:
  paper: "#f1eee3"
  paper-raised: "#f8f6ee"
  ink: "#1c1a16"
  ink-soft: "#1c1a16b3"
  rule: "#1c1a1640"
  rule-strong: "#1c1a16cc"
  blue-deep: "#173a56"
  blue-mid: "#2e6090"
  blue-pale: "#8fb6cf"
  blue-channel: "#5d87a8"
  blue-slate: "#436e8f"
  vermillion: "#a9382b"
  vermillion-wash: "#a9382b1a"
typography:
  display:
    fontFamily: "Cinzel, serif"
    fontSize: "clamp(28px, 3.4vw, 40px)"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.01em"
  headline:
    fontFamily: "Cinzel, serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.08em"
  body:
    fontFamily: "Spectral, serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "'Courier Prime', ui-monospace, monospace"
    fontSize: "12px"
    fontWeight: 400
    letterSpacing: "0.08em"
spacing:
  xs: "6px"
  sm: "8px"
  md: "16px"
  lg: "20px"
  xl: "28px"
components:
  cartouche:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    typography: "{typography.display}"
    padding: "20px 24px 34px"
  legend-box:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    padding: "16px 20px"
  compass-toggle:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    padding: "18px 20px"
  scale-bar:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    padding: "14px 20px 18px"
  chart-plate:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    padding: "16px"
  alert:
    backgroundColor: "{colors.vermillion-wash}"
    textColor: "{colors.vermillion}"
    typography: "{typography.label}"
    padding: "10px 14px"
---

# Design System: Atlas

## Overview

**Creative North Star: "The Admiralty Plate"**

Atlas renders each fiche as a plate out of a 19th-century Admiralty hydrographic survey — chart paper, depth soundings, a cartouche, a compass rose — because the product's own mechanism ("understand a model by manipulating it, not reading about it") is itself a navigation act. The thesis the build commits to is explicit in the code: *a fiche is a chart to navigate, not an article to scroll*. Everything visible is either an instrument (a real `<input type="radio">` or `<input type="range">` wearing cartographic skin) or a plate (a bordered rectangle of chart paper holding one piece of content) — never decoration with no function underneath.

The world is deliberately restrained: one warm paper ground, one working color (the Prussian-blue depth family, which does real magnitude-encoding on the chart), and one accent (vermillion) held in reserve for exactly two things — the active/selected state and errors. The reading column (`.lasso-ridge-cours`) stays in a plain serif and is never costumed in the display caps; mode-read means the frame carries the world's identity while the prose itself stays calm and legible. Confirmed rejection, recorded directly in the shipped CSS and TSX comments: no kicker/eyebrow line is ever placed above a heading — the plate number that would tempt that placement is deliberately stamped in the cartouche's corner instead, like a chart's catalogue reference, never introducing the `h1`.

**Key Characteristics:**
- Flat chart-paper ground with a faint graticule grid behind all content — no shadows anywhere.
- Prussian-blue depth tints encode real magnitude (chart line color, area-fill depth); vermillion is rationed to active/selected/error only.
- Three self-hosted faces, each with one job: Cinzel (engraved caps, structural labels only), Spectral (the calm reading column), Courier Prime (every numeral, coordinate, and tick).
- Every interactive-looking device — compass rose, scale-bar — is a skinned native control (radio, range), never a div-only fake.
- Zero border-radius; every container is a sharp-cornered plate, bordered single or double rule.

## Colors

Pale chart-paper and ink carry the page; the Prussian-blue family is the system's one working color, doing real encoding rather than decorating; vermillion is the single, strictly-rationed signal color.

### Primary
- **Admiralty Deep** (`#173a56`): the deepest/strongest line on the regularization-path chart and the compass rose's L2 (Ridge) bearing; also body link color (`a`).
- **Channel Blue** (`#2e6090`): mid-depth chart line, scrollbar thumb, text-selection background — the blue most often seen at rest.
- **Shoal Pale** (`#8fb6cf`): the palest depth tint, used for the lightest chart line/area-fill band.
- **Chart Channel** (`#5d87a8`) / **Chart Slate** (`#436e8f`): two intermediate tints that extend the three CSS-level depth tones into the chart canvas's five-line cycle (`CHART_LINES` in `RegularizationPathChart.tsx`) — ECharts renders to `<canvas>` and cannot resolve CSS custom properties, so these live as literal hex constants kept in sync with the palette by hand.

### Secondary
- **Chart Vermillion** (`#a9382b`): reserved strictly for the active/selected state (compass-toggle active label, legend-box active item, scale-bar's current value, range-input thumb, the selected-alpha `markLine` on the chart) and for errors (`[role="alert"]`, form validation). Never used decoratively or for a resting state.
- **Vermillion Wash** (`#a9382b1a`): the same accent at low opacity, used only as the alert background tint.

### Neutral
- **Chart Paper** (`#f1eee3`): the page ground (`body` background); the graticule grid is drawn directly onto it.
- **Vellum Panel** (`#f8f6ee`): the slightly lighter, slightly warmer surface every plate/box/panel sits on (`--paper-raised`) — the one tonal step the system uses to lift content off the page without a shadow.
- **Survey Ink** (`#1c1a16`): primary text and every structural border.
- **Soft Ink** (`#1c1a16b3`): secondary text — the cartouche's italic thesis line.
- **Graticule Rule** (`#1c1a1640`): the faint grid lines behind the whole page and the dashed dividers inside the live-result list.
- **Rule Strong** (`#1c1a16cc`): the stronger single-rule border used under legend/cours headers and around most plates.

### Named Rules
**The Reserved Signal Rule.** Vermillion marks the active/selected state and errors, and nothing else — not a resting accent, not a hover color, not a decorative highlight. Its rarity is what makes the active state legible at a glance.

**The Working Color Rule.** The Prussian-blue family is not a brand accent; it is doing real magnitude-encoding (the chart's line colors and graduated area-fill depth) wherever it appears. A new surface may not introduce a blue that doesn't correspond to an actual value or depth being encoded.

## Typography

**Display Font:** Cinzel (with serif fallback) — engraved Roman capitals.
**Body Font:** Spectral (with serif fallback) — the calm reading column.
**Label/Mono Font:** Courier Prime (with ui-monospace, monospace fallback) — the data/measurement register.

**Character:** An engraved cartographic caps face paired with a legible literary serif and a typewriter data face — the three never substitute for one another. Display caps are structural (titles, legends, plate labels), the serif is for reading, and the monospace face is reserved for anything that is a number, coordinate, or measured value.

### Hierarchy
- **Display** (600, `clamp(28px, 3.4vw, 40px)`, line-height 1.2, letter-spacing 0.01em, uppercase): the cartouche's `h1` — the fiche's title, appearing exactly once per page.
- **Headline** (600, 18px, line-height 1.2, letter-spacing 0.08em, uppercase): `h2` — section headers (Cours, Légende) and any `legend` element.
- **Body** (400, 17px, line-height 1.6): the reading column's paragraphs, capped at 68ch (`--measure`) so a line never runs the full width of a wide plate.
- **Label** (400, 11–13px, letter-spacing 0.08–0.14em, uppercase, Courier Prime): plate titles, legend-box items, scale-bar values, compass-option labels, data-row values, tick labels — anything on the data/measurement register.

### Named Rules
**The Caps-For-Instruments Rule.** Cinzel uppercase is reserved for structural labels (titles, section headers, legends) and never appears in running prose. The reading column stays in Spectral at all times — mode-read means the frame is costumed, the content is not.

**The One Numeral Face Rule.** Every number, coordinate, tick, and measured value on the page renders in Courier Prime, never in the display or body face — a visitor should be able to tell at a glance which text is data versus prose versus structure.

## Layout

A single-column page shell (`#root`, max-width 1320px, centered, `clamp(20px, 4vw, 48px)` side padding) holds a vertical stack of plates with a consistent 28px gap (`.lasso-ridge-page`). Within that stack, two-column header rows (`.chart-header`, `minmax(280px, 420px) 1fr`) pair the cartouche with the legend box, and separately the compass toggle with the alpha scale-bar; both collapse to one column under 760px. A faint graticule grid (64px cells, drawn with `repeating-linear-gradient` at 1px lines) sits behind the entire page as a structural backdrop, not a decorative texture — it is present whether or not any content plate sits over it. Internal spacing is modest and consistent: 6–8px for tight list/option gaps, 16–20px for a plate's internal padding, 28px between major page sections.

## Elevation & Depth

This system is flat by design — there is no shadow vocabulary anywhere in the build. Depth is conveyed two other ways: a border-weight hierarchy (a double rule, `border: 2px double`, marks the cartouche as the page's single most important plate; every other plate uses a single 1px rule; a dashed rule marks the live-result list's internal dividers) and, on the charts specifically, graduated area-fill tints under each line (`areaStyle.opacity` increasing slightly per line in `RegularizationPathChart.tsx`) that encode which line sits "deeper." Surfaces are only ever lifted by one tonal step, from chart paper (`#f1eee3`) to the slightly lighter vellum panel (`#f8f6ee`) — never by a shadow.

### Named Rules
**The Flat Plate Rule.** No `box-shadow` appears anywhere in the system. Depth is drawn with border weight (double vs. single vs. dashed rule) and, on charts, graduated area-fill opacity — never with a cast shadow.

## Shapes

Zero border-radius throughout — no rounded corner appears anywhere in the stylesheet. Every container is a sharp rectangular plate bordered in ink: 2px double for the cartouche, 1px solid for every other box (legend, compass-toggle, scale-bar, chart-plate, data-panel, live-result-panel). The one deliberate silhouette exception is the compass rose itself (an SVG, not a CSS shape) and the triangular range-input thumb, built from CSS border-triangles rather than a radius or a bitmap.

### Named Rules
**The Square Corner Rule.** No `border-radius` is used anywhere in the build. A rounded corner on any new component would be the first one in the system and should not be introduced without a direction change.

## Components

Every component here either wraps a real native form control in cartographic skin, or is a bordered chart-paper plate holding one piece of content. Nothing is purely decorative chrome.

### Cartouche (signature component)
The title block that replaces a generic hero. A double-ruled plate (`border: 2px double var(--ink)`) on the vellum surface, holding the fiche's `h1` and an italic one-line thesis. A plate/fiche number is stamped in the bottom-right corner (`position: absolute`, 10px Courier Prime, uppercase, `--blue-deep`) as a catalogue reference — deliberately never positioned as a kicker above the `h1`; the codebase comments call this out explicitly as a craft-floor distinction, not a stylistic preference.

### Legend Box (signature component)
Wayfinding in place of a feature list: a single-rule plate restating the fiche's fixed five-element gabarit (Cours, Implémentation, Schéma, Exemple dynamique, Données réelles) as a flat, comma-less list. The element the visitor is currently exercising is marked `data-active="true"`, which turns it vermillion and bold (700) — the legend's only use of the accent.

### Compass Toggle (signature component)
The Ridge/LASSO method switch: a `fieldset` of two real `<input type="radio">`s, visually fronted by an SVG compass rose whose needle (two crossed diamonds, vermillion for L1/LASSO, Admiralty Deep for L2/Ridge) rotates 90° at rest between methods. Only a 90° turn is meaningful — the shape is point-symmetric, so a 180° turn is a visual no-op; this was a shipped defect, fixed, and the CSS comment records why 90° is the only correct value.

### Scale Bar (signature component, canonical input)
The alpha control redrawn as a chart's linear scale rather than a generic slider: a native `<input type="range">` with its track replaced by tick marks (`repeating-linear-gradient`) and its thumb replaced by a vermillion CSS-triangle marker (`border-top` triangle, no radius, no native thumb silhouette). The current value is echoed in Courier Prime, vermillion, bold, to its right — the only other accent use besides the legend box and the compass toggle.

### Chart Plate (canonical container)
The frame around every chart or diagram: a single-rule vellum plate with a Courier Prime, uppercase, 11px title bar (`"Fig. 1 — …"`) across the top, bottom-ruled, and a padded body underneath. Used identically for the constraint-region SVG diagram and the regularization-path ECharts canvas, so both read as plates in the same atlas rather than two different widget styles.

### Alert
A single-rule, vermillion-on-wash banner (`[role="alert"]`, 1px solid vermillion border, `#a9382b1a` background, vermillion text, Courier Prime 13px). Used for every failure state (engine error, CSV validation error, dataset error, live-calculation error) — the only place vermillion appears outside the active-state uses above, and the error convention called for explicitly in PRODUCT.md's "never leave the visitor without feedback" principle.

### Data Panel (canonical input group)
The dataset-source selector: a single-rule plate holding a radio `fieldset` (Synthétique / Diabetes / CSV importé) plus a file input, both in Courier Prime with vermillion `accent-color` on the radios — the same native-control-plus-skin pattern as the scale bar and compass toggle, applied to a plain form rather than a custom chart control.

## Do's and Don'ts

### Do:
- **Do** reserve vermillion (`#a9382b`) strictly for the active/selected state and for errors — never for a resting or hover treatment.
- **Do** let the Prussian-blue family encode real magnitude (chart line color, area-fill depth) wherever it's used; it is a working color, not a brand accent.
- **Do** back every custom-looking control (compass rose, scale-bar triangle thumb) with a real native input underneath (`<input type="radio">`, `<input type="range">`) — never a div-only fake control.
- **Do** label chart lines at their own end (the isobath convention: `endLabel` per series) instead of a swatch legend, and resolve end-label collisions with `labelLayout: { moveOverlap: "shiftY" }` rather than hand-rolled positioning.
- **Do** stamp supplementary metadata (a plate or fiche number) as an absolutely-positioned corner stamp, in Courier Prime, never above the heading it accompanies.
- **Do** keep the reading column (`.lasso-ridge-cours`) in Spectral at body size, even though the rest of the page is costumed in display caps and chart-paper borders.

### Don't:
- **Don't** place a kicker or eyebrow line above any heading. The craft floor bans this pattern outright; this build's plate-number metadata is deliberately a corner stamp instead — never promote the banned pattern into a system rule even where a corner-stamp-style use case tempts it.
- **Don't** add a `box-shadow` or any elevation lift anywhere; the system is flat by construction, and depth is carried by border weight and chart area-fill opacity instead.
- **Don't** add a `border-radius` to any container; every plate in the build is a sharp rectangle, and a rounded corner would be the first exception.
- **Don't** rotate the compass rose a full 180° between methods — the shape is point-symmetric, so a 180° turn renders identically to 0° and silently breaks the control's one job. Only 90° is correct.
- **Don't** introduce an icon-font glyph or a generic icon-library import. The compass rose and the constraint-region diagram are both hand-drawn inline SVG using direct paths/`currentColor`, not an icon set.
