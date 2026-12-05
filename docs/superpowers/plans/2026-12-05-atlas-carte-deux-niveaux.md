# Carte à deux niveaux et menu déplié : plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Une carte d'Atlas qui s'explore en deux niveaux (territoires, puis les fiches d'un territoire), placée par calcul, avec un menu de gauche toujours déplié.

**Architecture:** La géométrie devient une fonction du catalogue (`lib/territory.ts`). `/fiches` dessine les territoires, `/carte/<territoire>` en agrandit un. Recherche et niveau vivent dans l'adresse. Les adresses des pages se déduisent du catalogue.

**Tech Stack:** React 19, TypeScript, Vite 8, vitest 5 avec React Testing Library, react-router-dom 6.26.2, SVG. Aucune dépendance nouvelle.

**Spec:** [docs/superpowers/specs/2026-12-05-atlas-carte-deux-niveaux-design.md](../specs/2026-12-05-atlas-carte-deux-niveaux-design.md)

## Global Constraints

- Commandes lancées depuis `web/`. Chaque tâche : tests écrits d'abord et vus en échec, puis `npx vitest run --testTimeout=60000`, `npx tsc -b`, `npx oxlint` (4 avertissements anciens tolérés).
- **Aucun `git commit` ni `git push` par l'agent** : à la fin, donner à l'utilisateur les messages de commit.
- Interface en français, vouvoiement. Direction visuelle de `DESIGN.md`, thèmes sombre et clair.
- Écran étroit : `useNarrow()` (1100 px ou moins), inchangé.
- `CAPACITY = 24` fiches par territoire. Carte : `1000 × 560`.
- À 1440 × 900, carte et aperçu visibles sans défiler.
- Les tests tirent les nombres du catalogue (`FICHES.length`, `THEMES.length`), jamais « 35 » écrit à la main.
- Entre deux tâches, les anciens composants restent en place tant qu'ils ont un utilisateur.

## Review Focus

1. `/carte/xyz` ou une adresse de territoire mal tapée : retour à `/fiches` (tâche 3).
2. Lien direct vers `/carte/non-supervise` sur GitHub Pages : le fichier HTML existe (tâche 3).
3. `?niveau=nimporte` dans l'adresse : traité comme « Tous niveaux » (tâche 2).
4. Un filtre de niveau qui vide un territoire : il reste ouvrable et le dit (tâche 3).
5. Une recherche faite d'espaces : aucune liste de résultats (tâche 2).

---

### Task 1 : La géométrie calculée

**Files:** Modify `web/src/lib/territory.ts` ; Test `web/src/lib/territory.test.ts`

**Interfaces (Produces):**
- `type Shape = { centre: Pt; rx: number; ry: number; seed: number; wobble?: [low: number, span: number] }`
- `WORLD: Record<Theme, Shape>` : tailles maximales, `[cx, cy, rx, ry, graine]` : Fondations `160,150,140,100,11` ; Régression `430,115,115,80,23` ; Pénalisation `705,150,135,95,37` ; Arbres `890,325,95,95,41` ; Classification `500,285,125,70,71` ; Réseaux `625,465,135,85,53` ; Non supervisé `245,440,160,95,67` ; Texte `875,505,110,48,83`.
- `CAPACITY = 24`
- `sized(theme: Theme, count: number): Shape` : rayons de `WORLD` multipliés par `min(1, 0.55 + 0.45·√(count / CAPACITY))`.
- `field(theme: Theme): Shape` : `centre [500, 285]`, `rx 495`, `ry 272`, `wobble [0.95, 0.05]`.
- `place(count: number): Pt[]` : les points d'un territoire agrandi, dans l'ordre du tracé ; `[]` pour 0 ; erreur `Plus de 24 fiches : divisez le thème.` au-delà.
- `miniature(theme: Theme, count: number): Pt[]` : `place(count)` ramené dans `sized(theme, count)` : `centre + ((x − 500)/495 · rx · 0.8, (y − 285)/272 · ry · 0.8)`.
- `wrapName(name: string): string[]` : coupe aux espaces, 16 caractères au plus par ligne.
- `outlineOf(shape)`, `contours(shape): string[]` (les quatre courbes), `viewBoxOf(shape): string`. `smooth` et `altitude` inchangés.
- `neighbourThemes(theme): { before: Theme | null; after: Theme | null }`

- [ ] **Step 1 : tests**

```ts
const cells = (n: number) => place(n).map(([x, y]) => ({ x, y, left: x - 69, right: x + 69, top: y - 21, bottom: y + 66 }));
test("1 to 24 fiches are placed without covering one another, inside the frame and the coast", () => {
  for (let n = 1; n <= CAPACITY; n++) {
    const all = cells(n);
    expect(all).toHaveLength(n);
    all.forEach((a, i) => {
      expect(a.left).toBeGreaterThanOrEqual(0); expect(a.right).toBeLessThanOrEqual(1000);
      expect(a.top).toBeGreaterThanOrEqual(0); expect(a.bottom).toBeLessThanOrEqual(560);
      expect(((a.x - 500) / 495) ** 2 + ((a.y - 285) / 272) ** 2).toBeLessThan(0.9);
      all.slice(i + 1).forEach((b) => expect(Math.abs(a.x - b.x) >= 137.9 || Math.abs(a.y - b.y) >= 87).toBe(true));
    });
    expect(place(n)).toEqual(place(n));
  }
});
test("a theme too full says to split it", () => { expect(() => place(25)).toThrow(/divisez le thème/); expect(place(0)).toEqual([]); });
test("every theme of the catalogue fits", () => {
  for (const t of THEMES) expect(FICHES.filter((f) => f.theme === t).length, `divisez « ${t} »`).toBeLessThanOrEqual(CAPACITY);
});
test("every name wraps into three lines of sixteen characters at most", () => {
  for (const f of FICHES) { const lines = wrapName(f.name); expect(lines.length, f.name).toBeLessThanOrEqual(3);
    for (const l of lines) expect(l.length, f.name).toBeLessThanOrEqual(16); expect(lines.join(" ")).toBe(f.name); }
});
test("a territory grows with its fiches, up to its own maximum", () => {
  expect(sized("Texte", 2).rx).toBeLessThan(sized("Texte", 8).rx);
  expect(sized("Texte", 24).rx).toBe(WORLD["Texte"].rx); expect(sized("Texte", 40).rx).toBe(WORLD["Texte"].rx);
});
```
Plus : « even full, no two territories overlap nor does a name fall on another » (pour chaque paire, 64 points du bord de `WORLD[a]` à 1,02 hors de l'ellipse de `WORLD[b]` ; les points `(cx ± 85, cy − ry − 15)` du nom de `b` hors de l'ellipse de `a` ; tout reste dans la carte, nom compris) ; « the miniature stays inside its territory » pour 1 à 24.

- [ ] **Step 2 :** `npx vitest run src/lib/territory.test.ts` → échec (fonctions absentes).
- [ ] **Step 3 : écrire les fonctions**, à côté des anciennes. `place`, vérifié sur 1 à 24 :

```ts
const CELL = { width: 138, up: 21, down: 66, pitch: 94 };
// For k rows, from k = clamp(round(√(n/2)), 1, 5) up to 5:
//   pitch = min(160, max(CELL.pitch, 420 / k)); first row y = 285 − ((k−1)·pitch + up + down)/2 + up
//   each row: far = max(|y − 285|, |y + 45 − 285|); half = 470·√(max(0, 1 − (far / 255 / 1.12)²)); room = floor(2·half / 138)
// keep the first k whose rooms add up to n or more.
// Share n among the rows in proportion to their room (largest remainders first).
// In a row of m: step = min(230, 2·half / m), x = 500 + (j − (m−1)/2)·step; every other row runs right to left.
// When m > 1, alternate points move by ±min(24, (pitch − 94)/2).
```

- [ ] **Step 4 :** tests au vert.

### Task 2 : Adresses des territoires et filtres

**Files:** Modify `web/src/lib/catalog.ts` ; Create `web/src/lib/filters.ts`, `web/src/lib/useFilters.ts` ; Test `web/src/lib/filters.test.ts`

**Interfaces (Produces):**
- `catalog.ts` : `THEME_SLUGS: Record<Theme, string>` (`fondations, regression, penalisation, arbres, classification, reseaux, non-supervise, texte`) ; `territoryPath(theme): string` → `/carte/<slug>` ; `themeOfSlug(slug?: string): Theme | undefined`.
- `filters.ts` : `type LevelChoice = Level | "Tous niveaux"` ; `readLevel(raw: string | null): LevelChoice` ; `atLevel(level): Fiche[]` ; `found(query: string): Fiche[]` (sur nom, phrase et thème, sans accents ni casse ; `[]` si la requête est vide après `trim`).
- `useFilters.ts` : `useFilters(): { query: string; level: LevelChoice; setQuery(q): void; setLevel(l): void; suffix: string }` ; paramètres `q` et `niveau`, écrits avec `replace: true` ; `suffix` vaut `""` ou `"?q=…&niveau=…"`.

- [ ] **Step 1 : tests** : `themeOfSlug("reseaux") === "Réseaux"` ; `themeOfSlug("xyz")` indéfini ; aller-retour pour tous les thèmes ; `readLevel("nimporte") === "Tous niveaux"` ; `readLevel(null)` de même ; `found("   ")` vide ; `found("kmeans")` vide et `found("foret")` = `["Forêt aléatoire"]` ; `found("lasso")` contient « LASSO (L1) » quel que soit le niveau ; `atLevel("Avancé").every(f => f.level === "Avancé")`.
- [ ] **Step 2 :** échec constaté. **Step 3 :** écrire. **Step 4 :** vert.

### Task 3 : Le niveau 2, `/carte/<territoire>`

**Files:** Create `web/src/pages/Territory.tsx`, `web/src/components/gallery/TerritoryMap.tsx`, `FichePreview.tsx` (déplacé d'`AtlasMap.tsx`), `Toolbar.tsx` ; Modify `web/src/lib/paths.ts`, `web/src/App.tsx`, `web/src/index.css` ; Test `web/src/pages/Territory.test.tsx`, `App.test.tsx`, `web/src/lib/pageFiles.test.ts`

**Interfaces:**
- Consumes : tâches 1 et 2.
- Produces :
  - `paths.ts` : `OLD_PATHS` (les six anciennes) et `PAGE_PATHS: readonly string[] = ["/fiches", ...THEMES.map(territoryPath), ...adresses des fiches, ...OLD_PATHS]`. Import écrit `./catalog.ts` (lu aussi par `vite.config.ts`). Le type `PagePath` disparaît ; `App.tsx` garde sa table `PAGES: Record<string, ComponentType>` et ajoute la route `/carte/:slug`.
  - `Toolbar({ filters, children? })` : champ « Chercher une méthode », groupe « Filtrer par niveau » ; si `found(query)` répond à une requête non vide, liste `aria-label="Fiches trouvées"` (lien : nom · niveau) précédée de « N fiche(s) trouvée(s) », ou « Aucune fiche ne correspond. Essayez un autre mot. ». Hauteur de la liste bornée à 16rem.
  - `TerritoryMap({ theme, shown: Fiche[], onPreview(f) })` : `role="group"`, `aria-label="Carte du territoire <thème>"` ; points de `place()`, anneaux, noms de `wrapName` sous le point, tracé `smooth` ; libellé de lien « Nom, Thème, Niveau » ; point écarté : classe `off`, `tabIndex -1`, `aria-hidden`.

**Page :** `h1` = thème, titre d'onglet `Atlas — <thème>` ; liens « ← Tous les territoires » (`/fiches` + `suffix`), « Territoire précédent : X » et « Territoire suivant : Y » (noms accessibles, `suffix` conservé) ; « N fiches sur M dans ce territoire » ; si N = 0, « Aucune fiche de ce niveau dans ce territoire. » ; carte, puis aperçu et légende. Écran étroit : `RouteList` avec les fiches retenues du territoire, sans carte. Slug inconnu : `<Navigate to="/fiches" replace />`.

CSS : `.atlas-map { max-height: max(380px, calc(100svh - 330px)) }` ; apparition `.arrive` de 0,25 s (la règle globale de mouvement réduit la supprime).

- [ ] **Step 1 : tests** (`Territory.test.tsx`, rendu sous une route `/carte/:slug`) :
  - `/carte/reseaux` : autant de liens dans « Carte du territoire Réseaux » que de fiches du thème ; « Perceptron, Réseaux, Débutant » → `/perceptron` ;
  - survol d'un point : titre et « Ouvrir la fiche » ;
  - `?niveau=Avancé` sur `/carte/fondations` : 0 fiche, le message, et les liens de retour gardent `niveau` ;
  - `/carte/fondations` n'a pas de territoire précédent, `/carte/texte` pas de suivant ;
  - étroit : pas de carte, la liste du seul territoire ;
  - `App.test` : `/carte/xyz` affiche « Toutes les fiches » ; chaque adresse de `PAGE_PATHS` rend un titre de niveau 1 autre que celui de l'accueil ;
  - `pageFiles.test` : avec `pageFiles(["/k-means", "/carte/non-supervise"])`, `dist/carte/non-supervise.html` égale `index.html` ; les huit territoires sont dans `PAGE_PATHS`.
- [ ] **Step 2 :** échec constaté. **Step 3 :** écrire. **Step 4 :** vert.

### Task 4 : Le niveau 1, `/fiches` et l'accueil

**Files:** Create `web/src/components/gallery/WorldMap.tsx`, `ThemePreview.tsx`, `WorldView.tsx`, `TerritoryList.tsx` ; Modify `web/src/pages/Fiches.tsx`, `Home.tsx`, `web/src/index.css` ; Delete `AtlasMap.tsx`, `AtlasView.tsx` ; Test `Fiches.test.tsx`, `Home.test.tsx`, `App.test.tsx`

**Interfaces:**
- Consumes : `sized`, `miniature`, `contours`, `Toolbar`, `useFilters`.
- Produces : `WorldView({ level, suffix })` (carte, aperçu, légende) ; `TerritoryList({ level, suffix })`.

**Carte :** `role="group"`, `aria-label="Carte des fiches, rangées par territoire"`. Par thème, un seul lien « Territoire X, N fiches » vers `territoryPath` + `suffix` ; nom en capitales au-dessus de la côte, « N fiches » juste sous la côte, à l'intérieur ; un point par fiche (`miniature`, rayon 4, anneaux 7 et 10), estompé si écarté par le niveau ; N compte les fiches retenues. Tracé entre les centres, dans l'ordre de `THEMES`.

**Aperçu :** nom, « N fiches », liens de ses fiches ; reste affiché. Sans survol : « Posez le curseur sur un territoire, ou tabulez de l’un à l’autre : ses fiches s’affichent ici. Au clavier, flèche bas pour entrer dans la liste. » Flèche bas sur un territoire : focus sur la première fiche de l'aperçu ; Échap dans l'aperçu : retour au territoire.

**Page :** les filtres par thème disparaissent ; « N fiches sur T » selon le niveau. Étroit : `TerritoryList`, liste de huit liens « X, N fiches » avec le petit symbole de courbes, reliés en pointillé.

**Accueil :** `WorldView` (large) ou `TerritoryList` (étroit) ; phrase « {FICHES.length} méthodes en {THEMES.length} territoires. Entrez dans un territoire pour voir ses fiches, dans l’ordre conseillé. » ; courbes du titre tirées de `WORLD["Réseaux"]` avec `viewBoxOf`.

- [ ] **Step 1 : tests** (remplacent ceux de la carte unique) : `THEMES.length` liens dans la carte ; « Territoire Réseaux, N fiches » → `/carte/reseaux` ; survol : aperçu listant « Perceptron » → `/perceptron` ; flèche bas puis Échap déplacent le focus comme dit ; chercher « lasso » avec « Avancé » choisi le trouve, sans changer les nombres de la carte ; choisir « Avancé » change les nombres et garde `niveau` dans le lien du territoire ; plus de groupe « Filtrer par thème » ; étroit : huit éléments et leurs liens ; accueil : la phrase et les huit territoires. Dans `App.test`, la recherche se vérifie à l'intérieur de `main`.
- [ ] **Step 2 :** échec constaté. **Step 3 :** écrire. **Step 4 :** vert.

### Task 5 : L'en-tête des fiches, et la fin des positions à la main

**Files:** Modify `web/src/components/gallery/TerritoryMark.tsx`, `web/src/components/lab/LabHead.tsx`, `web/src/lib/territory.ts`, `web/src/index.css` ; Test `TerritoryMark.test.tsx`, `territory.test.ts`

- [ ] **Step 1 : tests** : sur la fiche LASSO, le lien « Pénalisation » du fil d'Ariane → `/carte/penalisation` ; la miniature a un point par fiche du thème, aux positions de `place()`. Les trois tests existants de la miniature restent.
- [ ] **Step 2 :** échec. **Step 3 :** miniature en `viewBox="0 0 1000 560"`, `contours(field(theme))`, rayons : halo 70, anneaux 38 et 50, point 28 (24 pour les autres) ; traits en `vector-effect: non-scaling-stroke`. Supprimer `TERRITORIES`, `SPOTS`, `Side`, `outline`, `rings`, `route`, `frame` et leurs tests.
- [ ] **Step 4 :** vert ; `grep -rn "SPOTS\|TERRITORIES" src` ne rend rien.

### Task 6 : Le menu toujours déplié

**Files:** Create `web/src/lib/menuScroll.ts` ; Modify `web/src/components/Layout.tsx`, `web/src/index.css` ; Test `web/src/lib/menuScroll.test.ts`, `App.test.tsx`

**Interfaces (Produces):** `scrollFor(item: { top: number; height: number }, view: { scrollTop: number; height: number }, head: number): number | null` : `null` si l'élément tient entre `scrollTop + head` et `scrollTop + height` ; sinon `max(0, item.top − view.height / 2)`.

**Menu :** `useUnfolded` et les chevrons disparaissent. Titre de thème : `NavLink` vers `territoryPath`, collé en haut tant que son groupe défile, marqué `data-current` sur une fiche du thème. Lignes : `padding-block: 0.22rem` à la souris ; tiroir : `0.6rem`. À chaque changement de page et à l'ouverture du tiroir, le menu seul défile jusqu'à `[aria-current="page"]` (via `nav.scrollTop`, jamais `scrollIntoView`) ; le tiroir donne le focus à ce lien avec `preventScroll`, sinon au premier lien.

- [ ] **Step 1 : tests** : `scrollFor` (élément visible → `null` ; plus bas → centré ; sous le titre collé → recentré ; jamais négatif) ; dans `App.test`, les tests de pliage sont remplacés par : toutes les fiches de `FICHES` sont des liens du menu dès l'accueil et aucun bouton de thème n'existe ; le titre « Arbres » mène à `/carte/arbres` et y porte `aria-current="page"` ; sur `/lasso`, le lien « LASSO (L1) » est courant et « Pénalisation » porte `data-current` ; ouvrir le tiroir sur `/k-means` donne le focus à « k-means ». Le test du bouton « Menu » reste.
- [ ] **Step 2 :** échec. **Step 3 :** écrire. **Step 4 :** vert.

### Task 7 : Documents et vérification

**Files:** Modify `DESIGN.md` (carte, menu, mise en page), `PRODUCT.md` (la carte à deux niveaux, plus aucun nombre de fiches), `A-FAIRE.md` (tâche d'architecture cochée avec « Fait : … »), les tests restants qui écrivent « 35 ».

- [ ] **Step 1 :** remplacer les nombres écrits à la main ; `grep -rn "sur 35\|35 méthodes" src` ne rend rien.
- [ ] **Step 2 :** mettre à jour les trois documents.
- [ ] **Step 3 :** `npx vitest run --testTimeout=60000`, `npx tsc -b`, `npx oxlint`, `npm run build:pages` ; `ls dist/carte` montre les huit fichiers.
- [ ] **Step 4 :** navigateur (serveur `web-dev`) à 1440 × 900, 1101 px, 1100 px et 375 px, sombre et clair, au clavier : aperçu visible sans défiler à 1440 × 900 ; aucun nom recouvert dans les huit territoires (mesure des boîtes des textes) ; fiche ouverte visible dans le menu ; remettre le thème et la taille d'origine.
- [ ] **Step 5 :** donner à l'utilisateur les commandes `git add` et les messages de commit.
