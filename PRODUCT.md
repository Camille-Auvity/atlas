# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: Camille, EDHEC student building and using this herself — to condense what she learns about ML models/methods across courses and projects, and to come back to a model later in a real project without rediscovering it from scratch.

Secondary (confirmed): a wider public now that the repo and the deployed site are public — classmates, recruiters, and anyone curious about ML who lands on the site. The site must work for a first-time visitor who has never seen the project before, not only for Camille revisiting her own notes.

## Product Purpose

Atlas is a living dictionary of ML models, methods and tools. Its core mechanism: understand a model by manipulating it, not by reading about it — move a parameter or a dataset and see the effect live on a real computation (never a canned animation). Each entry ("fiche") in the dictionary covers one model or a small group of closely related models (e.g. LASSO/Ridge, compared directly because the comparison is the pedagogical point).

Success: a fiche's five elements (course/theory, a readable reference implementation, a diagram of the mechanism, a live manipulable example on synthetic data, and the same model run on real/imported data) are all genuinely functional, not just present (the cours-léger fiches are a deliberate, temporary exception to this while their format is still being validated).

The site opens on a landing page that shows what Atlas covers at once (a title and the map of the eight territories on the first screen) and, under it, two models to play with (a logistic classifier and a ball on a relief of two valleys). It is dark by default, and a switch at the foot of the menu turns it light (the choice is kept in the browser). A side menu lists every fiche under its theme, all unfolded (a drawer on narrow screens). The fiches are explored on a map at two levels: `/fiches` draws one contour-line territory per theme, larger the more fiches it holds, with a dashed suggested route; `/carte/<territoire>` enlarges one territory, its fiches as named points with rings for the level. The places of the points are computed from the catalogue, up to 24 fiches per theme. A search looks through all of Atlas, a level filter acts on the map, and both are kept in the address. On narrow screens both levels are read downwards as lists. Each method of the catalogue (`web/src/lib/catalog.ts`) has its own interactive fiche (step-by-step animation, direct manipulation of the chart, "break the model" scenarios, live formula and hand calculation), computed in TypeScript with the course's definitions and objectives.

More fiches will be added as Camille's learning goes on: adding one takes a catalogue entry, a thumbnail, a page and one line in `web/src/App.tsx`. Its address, its HTML file, its place on the map and every count follow from the catalogue.

Six earlier pages remain. Two kinds of fiche coexist. A **fiche complète** (Ridge & LASSO) carries the full five-element format, with its validated Python/Pyodide engine. The five **fiches cours léger** (Pipeline ML, Régression linéaire & logistique, Arbres de décision & forêts aléatoires, Descente de gradient & réseaux de neurones, PCA/k-means & détection de régimes) carry a short course section and a real interactive demo computed in TypeScript, with no dedicated Python engine. They are meant to be deepened to the Ridge/LASSO level later, if needed. The format is still being validated, so the light fiches are a deliberate first pass rather than a finished standard.

## Positioning

Distinct from a textbook, a blog explainer, or a static slide deck: nothing here is pre-rendered or faked. Every chart and every number on the page is produced by a real model fit running live — on the fiche complète (Ridge & LASSO), that includes a fit on the visitor's own imported data; the five cours-léger fiches compute their own live demos just as genuinely, in TypeScript, but on synthetic/bundled data only, with no import yet. The nearest comparable idea is an "explorable explanation," but Atlas ties that manipulation to actual statistical/ML code the visitor could also read and reuse, not just a toy visualization.

Distinct from Camille's other public project, Argus (a quant pricing/risk platform, "the hundred eyes" watching markets): Argus is a working tool used to price something; Atlas is an encyclopedia used to learn and remember. Same author, same rigor (real computation, no server, methodology notes citing sources), different purpose and — intentionally — a different visual identity. Argus uses an "ocelli" (eye-spot) motif; Atlas shares its family look (side menu, ringed flat-disc mark) without reusing the eye.

## Operating Context

- Runs entirely client-side: on the fiche complète (Ridge & LASSO) specifically, a Python engine (numpy only) executes inside the browser via Pyodide in a Web Worker; the five cours-léger fiches have no Python engine at all and compute their demos directly in TypeScript (see Product Purpose above). No backend, ever, for either kind — this is a hard constraint carried from the sibling Argus project and deliberately kept even simpler here (no FastAPI, no server mode, not even for dev).
- Deployed statically on GitHub Pages (`camille-auvity.github.io/atlas`), rebuilt automatically on every push to `main`. No live data refresh (unlike Argus) — the only generated assets are a bundled copy of the engine and one static reference dataset (diabetes), both produced by local scripts and regenerated by CI, never committed. One exception: the handwritten digits (a 6 000-image selection of MNIST, CC BY-SA 3.0, about 1 MB) are cut once by `scripts/export_mnist.py` and committed with their licence in `web/public/data/`, so that neither the visitor nor CI reaches a third-party server.
- French is the working language of the project (the methodology doc, all commit/design history) and the source language of the site, which is also written in English: every visible text is a `tr(French, English)` pair (`docs/i18n.md`). The visitor's language is the one chosen with the switch at the foot of the menu, kept in the browser; without a choice, a browser that asks for French gets French and any other gets English. Copy work starts from the French text and always adds the English one.
- A visitor's realistic session: land on the fiche, read the short course section, move a slider or toggle a method and watch the chart recompute, then (optionally) try the model on the bundled real dataset or their own CSV.
- Sibling project for conventions (not code to copy, and not a visual reference to imitate): `Projet Perso Quant` (repo `argus`) on this same machine — same author's house style for engine/test rigor, methodology citations, and deployment plumbing.

## Capabilities and Constraints

- Two models implemented and validated against scikit-learn: Ridge (closed-form) and LASSO (coordinate descent with soft-thresholding) — shown together on one page because comparing them is the point.
- CSV import for a visitor's own data, with a size cap (~2000 rows / 50 columns) and clear validation errors (empty/non-finite cells rejected, not silently read as zero).
- A continuous "live" alpha control that genuinely re-runs the engine on change (debounced), separate from a precomputed 21-point regularization path chart (also real, just computed once per dataset/method rather than per slider tick).
- Pyodide's first load downloads WebAssembly + numpy before anything can compute — the page must always show a clear loading/error state, never a silent blank screen.
- Undecided / explicitly out of scope right now: the exact citation (course session/slide number) for the methodology note; a private-repo option for future fiches (this repo is public, by Camille's choice, because GitHub Pages isn't available for private repos on her current plan).

## Brand Commitments

- Project name: **Atlas** — a collection of maps, chosen because an ML model is literally a function that "maps" inputs to an output; deliberately named in the same spirit as Argus ("the hundred eyes," watching markets continuously) but for a different purpose.
- Mark: the contour lines of a map closing in on a summit (also a loss surface and its optimum), drawn in flat discs, with "ATLAS" in spaced capitals (`web/src/components/Logo.tsx`, `web/public/favicon.svg`). Camille asked (December 2026) for a logo and a left menu in the same family as Argus.
- Still its own product: Argus's eye motif and color system are not copied; Atlas keeps its dark teal palette.
- Look chosen in December 2026 after comparing directions: the dark teal theme mixed with a warm consumer-app surface (large rounded cards, coral filling whatever can be acted on, results said in a plain sentence), with a light version. The menu stays dark in both.

## Evidence on Hand

- `docs/2026-12-01-atlas-pilot-design.md` — the pilot's design doc (goals, anti-goals, the 5-element fiche format).
- `docs/METHODOLOGIE.md` — the LASSO/Ridge methodology note (citation line intentionally left as a placeholder; Camille hasn't supplied the exact course reference yet).
- `README.md` — setup and deployment instructions.
- No real user feedback, testimonials, or usage data exist yet — this is a freshly deployed pilot.

## Product Principles

1. Never fake a computation. If something looks interactive, it must be a real model fit, not a precomputed illusion.
2. Cite the source. Every method traces back to a course, paper, or book — methodology notes are part of the product, not an afterthought.
3. One format, repeated. The 5-element fiche structure is the reusable unit; a future fiche should feel like it belongs to the same dictionary, not a one-off page.
4. Same author, different voice. Rigor and honesty carry over from Argus; visual identity and tone do not.
5. Welcoming to a stranger. Now that the site is public, a first-time visitor with no context should be able to tell what they're looking at and why it's worth their time, not just Camille revisiting her own notes.

## Accessibility & Inclusion

No product-specific requirement established yet. General good practice applies (the current implementation already uses semantic alerts for errors); no explicit accessibility standard has been set as a target.
