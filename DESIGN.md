---
name: Atlas
description: A living ML dictionary drawn as a map on a warm lab bench — every fiche is a place to explore and something to manipulate.
colors:
  ground: "#06161a"
  surface: "#0d2328"
  raised: "#163640"
  line: "#234850"
  ink: "#edf7f5"
  muted: "#a3c0bd"
  coral: "#ff8a6b"
  on-coral: "#06161a"
  mint: "#5fe0b0"
  amber: "#ffc857"
  sky: "#6cc4ff"
  pink: "#f59ac9"
  lime: "#c3e86b"
  violet: "#b4a7ff"
  ground-light: "#f4ede2"
  surface-light: "#ffffff"
  raised-light: "#f2eadd"
  line-light: "#e0d3bf"
  ink-light: "#0d2328"
  muted-light: "#4f6563"
  result-light: "#f6ecdd"
  coral-deep: "#b93d22"
  mint-deep: "#0f7055"
  amber-deep: "#855900"
  sky-deep: "#1b65ab"
  pink-deep: "#a82d73"
  lime-deep: "#4a6e0a"
  violet-deep: "#5246bf"
typography:
  display:
    fontFamily: "Figtree, 'Public Sans', sans-serif"
    fontSize: "clamp(2rem, 4.6vw, 3.6rem)"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Figtree, 'Public Sans', sans-serif"
    fontSize: "1.7rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Figtree, 'Public Sans', sans-serif"
    fontSize: "1.02rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "0em"
  body:
    fontFamily: "Figtree, 'Public Sans', sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Figtree, 'Public Sans', sans-serif"
    fontSize: "0.85rem"
    fontWeight: 600
    lineHeight: 1.3
  figure:
    fontFamily: "Figtree, 'Public Sans', sans-serif"
    fontSize: "2.9rem"
    fontWeight: 800
    lineHeight: 1.15
    fontFeature: "'tnum'"
  data:
    fontFamily: "'IBM Plex Mono', ui-monospace, monospace"
    fontSize: "0.85rem"
    fontWeight: 400
rounded:
  row: "14px"
  chart: "18px"
  menu: "20px"
  seg: "22px"
  card: "26px"
  pill: "99px"
spacing:
  xs: "0.45rem"
  sm: "0.8rem"
  md: "1.2rem"
  lg: "2.5rem"
  page-bottom: "5rem"
components:
  button:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0.65rem 1.15rem"
  button-primary:
    backgroundColor: "{colors.coral}"
    textColor: "{colors.on-coral}"
    rounded: "{rounded.pill}"
    padding: "0.65rem 1.15rem"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "1.1rem"
  result-card:
    backgroundColor: "{colors.result-light}"
    textColor: "{colors.ink-light}"
    rounded: "{rounded.card}"
    padding: "1.15rem 1.3rem 1.25rem"
  chart-plate:
    backgroundColor: "{colors.ground}"
    rounded: "{rounded.chart}"
  side-link:
    textColor: "{colors.muted}"
    rounded: "{rounded.row}"
    padding: "0.45rem 0.6rem"
  side-link-current:
    backgroundColor: "{colors.coral}"
    textColor: "{colors.on-coral}"
---

# Design System: Atlas

## Overview

**Creative North Star: "The Surveyor's Bench"**

Atlas is a map laid out on a warm bench. The name is literal: a model is a function that *maps* inputs to an output, and the mark is the contour lines of a map closing in on a summit, which is also a loss surface and its optimum. The site takes both halves seriously. The **map** is its identity: the fiches are points in territories drawn with contour lines, joined by a dashed route. The **bench** is its use: panels, sliders and result cards that invite a hand on them, in a dark teal room that turns light on request.

Surfaces are large, rounded and flat, with a single coral for whatever can be acted on, and results said in a plain sentence beside a big figure. The tone is warm and capable rather than technical: a consumer app's friendliness around a real computation. Nothing is pre-rendered, and the design never decorates a number it did not compute. The map is the one place the design is allowed to be expressive; everywhere else it recedes behind the chart being manipulated.

The look replaced two earlier worlds, a 19th-century hydrographic chart and a "fund factsheet" with square corners and a single teal. None of their rules survive: corners are round, shadows are almost absent, and the data face is no longer the voice of the interface.

**Key Characteristics:**
- Dark teal ground by default, a warm paper light version one switch away, and four more colour themes behind a hidden menu.
- One action colour (coral) that fills whatever can be pressed, dragged or chosen; eight data colours that identify themes and series and never change with the theme.
- A single sans voice (Figtree) for the interface, a monospace face (IBM Plex Mono) only for chart text and tabular figures.
- Large radii (26px cards, pill buttons) and 1px lines, with depth carried by tonal steps instead of shadows.
- The map, at two levels: contour territories, a dashed suggested route, rings for the level of a fiche, shown on the landing page, the gallery, each territory's page and in every fiche header.

## Colors

A deep teal room with one warm coral, and eight data colours borrowed from the charts themselves.

### Primary
- **Coral** (`#ff8a6b`, dark) / **Deep Coral** (`#b93d22`, light): the action colour (`--act`) and the accent. It fills the current menu item, the primary button, a pressed toggle, the current part number, the slider thumb's ring and the selected moment's underline. The text on a coral fill is always the dark ground (`#06161a`), in both appearances.

### Secondary (data colours)
- **Mint** (`#5fe0b0` / `#0f7055`): links, the Fondations territory, positive and converged states.
- **Sky** (`#6cc4ff` / `#1b65ab`): the Régression territory, training points and the training error.
- **Amber** (`#ffc857` / `#855900`): the Non supervisé territory, test points and the test error, and the focus ring.
- **Pink** (`#f59ac9` / `#a82d73`): the Réseaux territory.
- **Lime** (`#c3e86b` / `#4a6e0a`): the Arbres territory.
- **Violet** (`#b4a7ff` / `#5246bf`): the Classification territory.
- **Sand** (`#d9b38c` / `#81542d`): the Texte territory.
- Coral also names the Pénalisation territory. Beyond these eight, the charts draw from a longer set of series colours defined as custom properties in `index.css` (orange, ice, lilac, leaf); they exist for charts only.

**Colour never works alone on a chart.** When one chart draws several lines, each has its own stroke pattern (solid, dashed, dotted, dash-dot, dash-dot-dot), chosen by `strokePatterns` in `components/lab/patterns.ts` (a line that asks to be `dashed` keeps the dashes), and its legend draws the same pattern beside the name (`.legend i.dashed`…, from `legendKeys` or the third item of an entry of `Legend`). A slider says the value shown beside it to a screen reader (`aria-valuetext`, set by `Slider`), not the position of its handle.

### Neutral
- **Lagoon Ground** (`#06161a`) / **Warm Paper** (`#f4ede2`): the page.
- **Surface** (`#0d2328` / `#ffffff`): panels, the menu, the map's plate.
- **Raised** (`#163640` / `#f2eadd`): buttons, segmented controls and the track of a slider.
- **Line** (`#234850` / `#e0d3bf`): every 1px border and divider.
- **Ink** (`#edf7f5` / `#0d2328`) and **Muted** (`#a3c0bd` / `#4f6563`): text and secondary text.

### Colour themes
Lagon (above) is the default. Abysse (indigo, action `#ffd166`), Sienne (brown, `#f2a65a`), Graphite (grey, `#c8f169`) and Prune (plum, `#f59ac9`) swap the neutrals and the action colour, each in both appearances. They are reached by a hidden menu under the logo. The data colours never change with a theme.

### Named Rules
**The Coral Acts Rule.** Coral fills what can be acted on, and nothing else. A resting decoration in coral is a drift.

**The Data Colours Stay Put Rule.** Mint, sky, amber, pink, lime and violet identify themes and series, and keep their meaning in every colour theme. A theme may repaint the room, never the data.

**The Opposite Card Rule.** The result card takes the opposite appearance of its page (a pale card on the dark ground, a dark one on the light), so that the sentence and figure that matter most stand apart from the instrument.

**The Deeper Data Rule.** On the light ground, data colours are deepened until they read as text. A pastel on paper is not accepted as a label.

## Typography

**Interface Font:** Figtree (variable 300–900), then Public Sans, then the system sans. Self-hosted, with a Latin and a Latin-extended subset.
**Data Font:** IBM Plex Mono (400–700), self-hosted.

**Character:** Figtree is round, friendly and plain, set heavy for titles and light for reading. The monospace is kept to measurement: chart axes and labels, formula figures, the tables of a hand calculation, a slider's live value. It is not a costume for "technical".

### Hierarchy
- **Display** (800, `clamp(2rem, 4.6vw, 3.6rem)`, 1.15, −0.02em): the landing title and the gallery title. In a fiche header it shrinks to `clamp(1.8rem, 4.2cqw, 2.4rem)` so that the chart comes up the page.
- **Headline** (`1.7rem`, 1.15, −0.02em): section titles of the course and of the home page.
- **Title** (700, `1.02rem`): card and row names.
- **Body** (400, 16px, 1.6, measure `68ch`): prose, lead paragraphs at 1.1rem in muted ink.
- **Label** (600, `0.82–0.9rem`): buttons, chips, part names, slider questions.
- **Figure** (800, `2.9rem`, tabular): the one number on a result card. Smaller figures are `1.2rem`.
- **Data** (IBM Plex Mono, `tabular-nums`): chart text, `output` values, hand-calculation tables.
  - On a phone (a container under 560px) the hand-calculation tables lose their 480px floor and their cells wrap, so that none scrolls sideways; a cell marked `nobreak` keeps a number with its unit on one line, and a table of words takes the `words` class to use the text font.

### Named Rules
**The Plain Sentence Rule.** A result is told in a short sentence (French or English, as the page is) computed from the figures, set in body type above or beside the figure. A bare number is not a result.

**The Measure Rule.** Paragraphs stop at `68ch`. A wide column holds a chart or a map, not a line of text.

## Layout

A two-column shell: a rounded, sticky menu (dark in both appearances, detached from the edges by 14px) that is always unrolled on a computer (268px, every fiche listed, nothing to open or pin) and a drawer on a phone, and a main column up to 1240px with `clamp(1rem, 3vw, 2.5rem)` of side padding and 5rem under the content. The main column is a **size container**: layouts follow the width left beside the menu, not the width of the window.

A fiche is its header, three layers as an underlined tab row, and the layer's panel. Forty-seven fiches are made in layers (Leçon, Atelier, Mémo: the seven of the Fondations territory, the five of the Régression territory, the three of the Pénalisation territory, the four of the Arbres territory, the five of the Classification territory, the twelve of the Réseaux territory, the nine of the Non supervisé territory and the two of the Texte territory; see "A fiche in three layers" under Components), so every territory is done. The old addresses (`?moment=manipuler|casser|cours`) still open the matching layer.

In the workshop, the free part holds a chart stage on the left and a column of cards on the right (a controls panel of one or two settings, then the result card). Under 900px of container the two columns stack; under 560px the lead and the territory mark are hidden so that the chart comes first, and the stage's chart is capped at `max(250px, 36vh)`.

The home page opens on a band (the title alone) and, right under it, the map of the territories, so that all eight show on the first screen of a laptop; the two demos come last, side by side in two equal columns, each under its own heading and few lines, with the link to its fiche pinned to the foot of the column. Under 900px of container the demos stack. On a screen too narrow for the map (up to 1100px) the territories are numbered tiles in as many columns as fit (two on a phone, all eight on its first screen), each with its colour dot, name and count. The gallery is a title, a search and the level chips on one row, the count, then the map; a territory's page is the same under its name, with the ways back and to its neighbours beside it. The map's height is bounded (`calc(100svh - 330px)`, never under 380px) so that the map and the preview beneath it show together on a 1440 × 900 screen.

Breakpoints that matter: the menu becomes a drawer at 960px of viewport, the map gives way to lists at 1100px, charts are drawn on a narrower viewBox at 600px, and container queries break at 900px and 560px. Spacing is a loose rem rhythm (0.45, 0.6, 0.8, 1.2, 2.5) rather than a strict scale; groups are tight and sections breathe.

## Elevation & Depth

Flat by default. Depth is three tonal steps (ground, surface, raised) plus a 1px line, never a cast shadow. The only shadows in the product belong to what floats over the page (`0 18px 44px #00000066`): the hidden theme menu; and there is the inset ring in a slider's track. Anything a visitor can press moves instead: buttons scale to 0.97 when pressed, gallery rows lift their border colour.

### Named Rules
**The Tonal Step Rule.** To lift a surface, change its step (ground → surface → raised) or its border. Adding a shadow to a panel is a drift; what floats over the page (the theme menu) is the exception, and it earns it by overlapping content.

## Shapes

Round and generous. Panels and result cards are 26px (`--round`); charts sit in 18px plates; the menu, the segmented controls and the theme menu are 14–22px; every button, chip and tag is a full pill. A slider is a 10px pill track with a 26px disc thumb ringed in coral.

The recurring silhouette is **the territory**: a closed, slightly irregular outline, repeated inward at 74 %, 50 % and 27 % as contour lines. The same four lines are the map's islands, the territory seen up close, the hero's faint backdrop and the miniature in a fiche header; the logo echoes them as nested discs. Territories are generated, not drawn: the same seed always gives the same coast.

## Components

### Buttons
- **Shape:** full pill (99px), 0.65rem × 1.15rem, label type, a 1px line.
- **Default:** raised ground, ink text. **Primary and pressed:** coral fill, dark ink. **Small:** 0.35rem × 0.7rem.
- **Hover:** the border moves to muted. **Active:** scale 0.97. **Focus:** a 2px amber outline, offset 2px.

### Chips and segmented controls
- Filter **chips**: transparent pills with a line, filled coral when pressed. A **segmented control** (`.seg`) is a raised track of 22px radius holding pills; its pressed pill is coral, a selected tab is the tab colour.

### Panels and cards
- **Panel:** surface, 1px line, 26px, padding 1.1rem. Side cards are 1.15rem × 1.25rem. No shadow.
- **Result card:** the opposite-appearance ground, a headline figure (2.9rem, in the `--figure` colour), a sentence, then up to six small figures in two or three columns. Figures keep the colour of their series (sky for training, amber for test).
- **Verdict:** an 18px-radius note, bordered and washed in the accent, that says what just happened in a sentence.

### Inputs and sliders
- **Slider:** each carries its question as a label, with the live value in the accent beside it; the track is 10px, the thumb a 26px disc with a 7px coral ring. Settings beyond the first two live behind a "Les autres réglages" disclosure.

### Navigation
- **Menu, on a computer:** always unrolled, never folded and never pinned. From the top: the mark and the name, "Accueil", "Toutes les fiches", then the eight territories, each a colour dot and its name with all its fiches listed under it; at the foot, a dark/light switch and a language switch (Français / English). A territory's title is a link to its map and stays stuck at the top while its fiches scroll under it. Rows are tight (10px radius, muted at rest, filled coral when current); the territory of the open page is marked. On each new page the menu scrolls itself, never the page, until the current line shows.
- **Menu, on a phone:** under 961px the same whole menu is a drawer behind a "Menu" button, opened on the current line, with finger-sized rows; there is no pin.
- **Layers:** three tabs in a bottom-ruled row; the selected one gets a 3px coral underline. A layer tab carries a small hint under its name ("comprendre, pas à pas").
- **A fiche in three layers:** a teacher's layout for a notion, one idea per layer so that the reader is never given the lesson, the toolbox and the revision sheet at once. Code in `web/src/components/fiche/`, used through `FicheLayers`.
  - **Leçon** (the default, no address parameter): a short intent box (what you will be able to do, then "Avant de commencer": minutes and linked prerequisites), then a two-column lesson. The left column is one chart that stays in view (sticky, never taller than the screen) and may change with the step being used; the right column is numbered steps, each with a question, something to do (`Do`, a panel with one setting), what it shows (`See`, a sentence built from the figures on the chart, live) and a sentence to keep (`keep`, "Retenez :"). The step in use is marked (a coral rail and number) and is the one the reader touches or focuses, or the one in the middle of the screen. A step that asks the reader to predict (`Quiz`) holds back what would give the answer away until they have chosen. The lesson ends on "Vérifiez-vous" (two or three questions with the reason), "À retenir", and a closed "Pour aller plus loin" holding the live formula, the hand calculation and the tables. Under 820px the columns stack and the chart sticks to the top of the screen, at about 30vh with a small legend.
  - **Atelier**: the free manipulation (the old Manipuler, unchanged) and, beside it in a two-button switch (Explorer / Défis), the challenges (the old Casser, unchanged). Challenges are no longer a tab of their own: they are broken models to repair, a way to practise. The lesson stays in the page, hidden, while another layer is shown.
  - **Mémo**: one page to revise from, in six sections (in one sentence, the formula, when to use it, what can go wrong, good to know, see also) and the source.
  - Addresses: the lesson is `/fiche`, the workshop `?moment=atelier`, the memo `?moment=memo`. The old values keep working: `manipuler` opens the workshop, `casser` and `defis` the challenges, `cours` the memo.
  - Numbers: every computation goes through `dmath` (`web/src/lib/dmath.ts`) and never through `Math.exp`, `log`, `sin`, `cos`, `tanh`, `atan2`, `pow`, `hypot` or the `**` operator, whose last digit changes from one engine to another and, after a training, the whole answer with it. `dmath` is built from exact operations only; a test fails when a file forgets it. `Math.sqrt`, `abs`, `floor`, `round`, `min`, `max` and the constants are exact and stay.
  - To convert a fiche: move its settings and its charts into `pages/<fiche>/settings.ts` and `views.tsx` (a chart used by both the lesson and the workshop is written once; helpers that are not components stay out of `views.tsx`), keep a state that both layers share in a hook (see `pages/kmeans/useGroups.ts`) or let each layer own its own, write `Lesson.tsx` (steps and quiz computed from the real calculation, never typed in), `Deeper.tsx` (the former course sections), `Memo.tsx`, then replace `ThreeMoments` by `FicheLayers` in the page; adapt its tests (workshop at `/?moment=atelier`, "Défis" instead of the Casser tab) and add its path to `LAYERED` in `English.test.tsx`.
- **Parts:** pills with a numbered disc; the current part has an accent border and wash, its number turns coral.
- **Relief map (La montagne du gradient):** the square of the two parameters seen from above. The ground is tinted by its height, amber above zero and blue below, blurred by about one cell so that it reads as ground and not as a grid; the level lines every 0.25 are drawn over it in muted ink, the zero line stronger. The ball is a coral disc with a bg ring; its slope is an arrow whose length (16 to 78px), thickness (2 to 5.5px) and colour (coral mixed with muted ink) all grow with the steepness, so that it reads at a glance; where the slope is nil it becomes a dashed ring. A descent is a coral polyline with a dot per step, its start a hollow ring. In the sculpting part each bump has a 9px handle (amber summit, blue basin), the chosen one ringed, and the lowest ground a cross in ink. Everything dragged has a keyboard twin in the settings column (sliders for each position, a bump choice, buttons to add or remove). This is the one place where contour lines mean an altitude rather than a territory.
- **Terrain in 3D (La montagne du gradient):** the same ground seen from an angle, one view at a time with the map (a two-button swap above the chart, Map and 3D terrain, so the chart keeps the height the page gives it). Read-only: the ball is placed from the settings or on the map, never dragged on the terrain. Drawn in SVG with no 3D library: each point goes through a turn about the vertical and a tilt, the ground is cut into 40 × 40 patches drawn from the farthest to the nearest, so a hill hides what is behind it. A patch is tinted by its altitude (amber above zero, blue below, the same ink as the map, mixed over the surface colour so it is opaque) and darkened with black where it turns away from a sun in the north-west that does not move with the view. The ball, the slope arrow, the path (one coral segment per step) and the lowest-point cross ride a little above the ground and take their place in the same drawing order; a half see-through copy of the ball is drawn over everything, so a ball behind a rim is still found. Two axes from the south-west corner name θ₁ and θ₂. Two sliders, Turn the view (−180 to 180°) and Tilt the view (20 to 90°, 90° being the map), sit under the chart; the angle is kept when the map is shown and then the terrain again. The picture is fitted to a fixed box (altitudes ±1), never to the relief, so sculpting never rescales it.

### The map (signature component)
The map has two levels, so that it stays legible as fiches are added.
- **Far (`/fiches`, home):** one territory per theme at a place chosen by hand (three rows read right, left, right, so that the route never passes over a third territory), a coast and three contour lines in the theme's data colour, washed at 8 %. It grows with its number of fiches, up to a maximum at which no two territories touch. Its name is written above in capitals, letterspaced, its count near its foot, and one unnamed dot per fiche reproduces the close-up arrangement, flattened and raised; the marks shrink where a full territory brings them together. The whole territory is one link. A dashed route links the themes, drawn once on arrival (2.6s, ease-out) and still when motion is reduced.
- **Theme preview:** under the map, the territory pointed at lists its fiches as pills, each a link; the down arrow enters the list from the keyboard, Escape goes back. The pointer takes the preview over only where it rests (150ms), so that places crossed on the way to the list leave it alone.
- **Close (`/carte/<territoire>`):** one territory fills the frame with a calmer coast, appearing in 0.25s. Its fiches are named points placed by computation in the catalogue's order, up to 24, never covering one another; names wrap under their point with a plate-coloured halo. Pointing at a point shows the fiche (thumbnail, sentence, level, "Ouvrir la fiche").
- **Points:** a disc in the theme's colour, with 0, 1 or 2 rings for a beginner, intermediate or advanced fiche.
- **Search and level:** the search looks through all of Atlas and lists what it finds under the field, without dimming the map. The level dims the points it leaves out and changes the counts. Both stay in the address. Themes have no filter buttons: the territories are the filter.
- **Narrow screens:** under 1100px nothing is drawn as a map. The far level is one card per territory (three-ring glyph, name, count) along a dotted line; the close level is its route list, a dotted line and a point per stop.
- **Territory mark:** in a fiche header, the territory seen up close, scaled down, its fiches as points to go to, the current one haloed, with the fiches before and after on the route. The theme in the path above the title leads to the territory.

## Do's and Don'ts

### Do:
- **Do** keep coral for what acts, and write the dark ink on it in both appearances.
- **Do** tell every result in a sentence computed from the figures, then show the figure.
- **Do** give each setting a question as its label ("Quelle taille de pas ?"), not a parameter name.
- **Do** let the result card take the opposite appearance of the page.
- **Do** use the map's vocabulary consistently: a territory is a theme, a point is a fiche, a ring is a level, a dash is the suggested route.
- **Do** keep the data colours and the theme colours as one set, and deepen them on the light ground.
- **Do** write every text in both languages (`tr(fr, en)`, see `docs/i18n.md`), address the visitor as "vous" in French and "you" in English, and draw nothing a computation did not produce.

### Don't:
- **Don't** add a shadow or a harder corner to a panel; use a tonal step and a 1px line.
- **Don't** repaint the data colours when adding a colour theme.
- **Don't** put a kicker or eyebrow above a heading, or number sections (01 / 02) that carry no order.
- **Don't** use contour lines as ornament elsewhere than the hero's single faint backdrop; they mean a place or a surface.
- **Don't** set body prose in the monospace face, or leave a result as a bare number.
- **Don't** reintroduce the hydrographic chart (cartouche, compass rose, graticule) or the factsheet (square corners, header bands, a single teal): both worlds are gone.
- **Don't** copy Argus's eye motif or colour system, nor its look beyond the shared shell: Atlas keeps its dark teal palette and its own mark.
