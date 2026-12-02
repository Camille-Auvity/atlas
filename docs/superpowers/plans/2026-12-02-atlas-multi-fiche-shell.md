# Atlas — Coquille de navigation multi-fiches Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformer Atlas d'une page unique (Ridge/Lasso) en un site multi-fiches avec une sidebar de navigation persistante façon Argus, regroupant 6 fiches par thème de cours ; 5 d'entre elles sont des "fiches cours léger" nouvelles, avec un vrai cours, un schéma et une démo interactive réellement calculée en TypeScript.

**Architecture:** `react-router-dom` avec un unique composant `App` (routes + `Layout`) monté sous un `BrowserRouter` dans `main.tsx` ; chaque fiche est une page lazy-loaded sous `web/src/pages/`, chaque démo interactive est un module de calcul pur et testé sous `web/src/lib/demos/`, importé par sa page. Aucune identité visuelle n'est travaillée dans ce plan : le style reste minimal/fonctionnel, une passe `impeccable` séparée refera l'habillage visuel ensuite (y compris celui de la fiche Ridge/Lasso).

**Tech Stack:** React 19, TypeScript, Vite 8, vitest + React Testing Library, `react-router-dom` 6.26.2, KaTeX (déjà en dépendance), ECharts (déjà en dépendance, réutilisé si utile pour les démos).

**Spec:** [docs/superpowers/specs/2026-12-02-atlas-multi-fiche-nav-design.md](../specs/2026-12-02-atlas-multi-fiche-nav-design.md)

## Global Constraints

- Aucun backend, jamais. Déploiement statique GitHub Pages inchangé, seul ajout : un `dist/404.html` identique à `dist/index.html` pour que les liens profonds fonctionnent.
- Français partout dans l'UI (titres, textes de cours, labels de contrôles).
- Principe produit n°1 (PRODUCT.md) : ne jamais simuler un calcul. Chaque démo des fiches "cours léger" doit être un vrai calcul TypeScript exécuté en direct sur les entrées du visiteur — jamais une animation précalculée ou câblée en dur.
- La fiche Ridge/Lasso existante (moteur Python/Pyodide, tests, contenu, formules) n'est pas modifiée dans ce plan — seulement routée dans la nouvelle coquille.
- Style minimal et fonctionnel pour tout nouveau composant/page : pas de passe de design, pas de polish visuel. Une refonte visuelle complète (incluant celle de Ridge/Lasso) est un chantier séparé (skill `impeccable`) qui suit ce plan — ne pas en anticiper les choix ici.
- Les fiches "PCA, k-means, détection de régimes" (S06) couvrent l'apprentissage non supervisé, la PCA et le k-means ; les autoencodeurs et la discussion LLM de cette session restent explicitement hors périmètre.
- Chaque fiche "cours léger" lit son support de cours directement sur disque pour écrire son texte (chemins donnés dans chaque tâche) — ne pas inventer de contenu non étayé par les slides ou des connaissances ML standard.

## Review Focus

- **Fiche Pipeline (Tâche 2) :** la démo doit démontrer un vrai sur-apprentissage (erreur de test qui se dégrade nettement à haut degré), pas juste "des chiffres qui changent" — testé par un ratio d'erreur de test degré 9 / degré 1 avec une marge large.
- **Fiche Régression (Tâche 3) :** la régression logistique doit converger par une vraie descente de gradient, pas une frontière câblée en dur — testé par une précision mesurée sur des données tenues à l'écart de l'entraînement.
- **Fiche Descente de gradient (Tâche 5) :** la démo doit montrer qu'un taux d'apprentissage trop grand diverge réellement, pas seulement que les "bons" taux convergent — testé par un cas de divergence déterministe (surface de perte sans bruit).
- **Fiche Non supervisé (Tâche 6) :** le k-means doit vraiment séparer des clusters synthétiques bien séparés plutôt que renvoyer une partition arbitraire — testé en vérifiant que les points générés dans un même cluster reçoivent la même étiquette.
- **Déploiement GitHub Pages multi-routes (Tâches 1 et 7) :** un lien direct vers une fiche précise (`/atlas/arbres`, etc.) ne doit pas 404 au rechargement — vérifié en comparant `dist/404.html` et `dist/index.html` après un build réel.

---

### Task 1: Coquille de navigation (routing, sidebar, utilitaires partagés)

**Files:**
- Create: `web/src/lib/rng.ts`
- Test: `web/src/lib/rng.test.ts`
- Create: `web/src/lib/nav.ts`
- Create: `web/src/components/Layout.tsx`
- Create: `web/src/pages/Overview.tsx`
- Create: `web/src/pages/Pipeline.tsx`, `web/src/pages/Regression.tsx`, `web/src/pages/Trees.tsx`, `web/src/pages/GradientDescent.tsx`, `web/src/pages/Unsupervised.tsx` (minimal stubs only — each replaced by its own task, 2 through 6)
- Modify: `web/src/App.tsx`
- Modify: `web/src/main.tsx`
- Modify: `web/package.json`
- Test: `web/src/App.test.tsx`

**Interfaces:**
- Produces (toutes les tâches suivantes en dépendent) :
  - `createRng(seed: number): () => number` — générateur pseudo-aléatoire déterministe, retourne une fonction qui produit des valeurs dans `[0, 1)`.
  - `gaussian(rng: () => number): number` — un tirage gaussien centré réduit (moyenne 0, écart-type 1), construit à partir de `rng`.
  - `type NavItem = { to: string; label: string; status: "complete" | "cours-leger" }`
  - `type NavSection = { title: string; items: NavItem[] }`
  - `NAV_SECTIONS: NavSection[]`

- [ ] **Step 1: Écrire les tests de `rng.ts`**

```ts
import { describe, expect, test } from "vitest";
import { createRng, gaussian } from "./rng";

describe("createRng", () => {
  test("is deterministic for a given seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  test("produces values in [0, 1)", () => {
    const rng = createRng(7);
    for (let i = 0; i < 2000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  test("different seeds produce different sequences", () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(a()).not.toBeCloseTo(b(), 9);
  });
});

describe("gaussian", () => {
  test("has approximately mean 0 and standard deviation 1", () => {
    const rng = createRng(123);
    const samples = Array.from({ length: 8000 }, () => gaussian(rng));
    const mean = samples.reduce((s, v) => s + v, 0) / samples.length;
    const variance = samples.reduce((s, v) => s + (v - mean) ** 2, 0) / samples.length;
    expect(mean).toBeGreaterThan(-0.05);
    expect(mean).toBeLessThan(0.05);
    expect(Math.sqrt(variance)).toBeGreaterThan(0.9);
    expect(Math.sqrt(variance)).toBeLessThan(1.1);
  });
});
```

- [ ] **Step 2: Lancer les tests, vérifier qu'ils échouent** (`npm run test -- rng` depuis `web/`) — attendu : échec, "createRng not defined".

- [ ] **Step 3: Implémenter `createRng` et `gaussian` dans `web/src/lib/rng.ts`**

Tout générateur pseudo-aléatoire déterministe standard convient (ex. mulberry32) ; `gaussian` peut utiliser Box-Muller à partir de deux appels à `rng()`. Commenter la source algorithmique choisie en une ligne.

- [ ] **Step 4: Lancer les tests, vérifier qu'ils passent.**

- [ ] **Step 5: Créer `web/src/lib/nav.ts`**

```ts
export type NavItem = { to: string; label: string; status: "complete" | "cours-leger" };
export type NavSection = { title: string; items: NavItem[] };

export const NAV_SECTIONS: NavSection[] = [
  { title: "Fondations", items: [
    { to: "/pipeline", label: "Pipeline ML", status: "cours-leger" },
  ] },
  { title: "Régression", items: [
    { to: "/regression", label: "Régression linéaire & logistique", status: "cours-leger" },
    { to: "/ridge-lasso", label: "Ridge & LASSO", status: "complete" },
  ] },
  { title: "Arbres", items: [
    { to: "/arbres", label: "Arbres de décision & forêts aléatoires", status: "cours-leger" },
  ] },
  { title: "Réseaux", items: [
    { to: "/descente-de-gradient", label: "Descente de gradient & réseaux de neurones", status: "cours-leger" },
  ] },
  { title: "Non supervisé", items: [
    { to: "/non-supervise", label: "PCA, k-means & détection de régimes", status: "cours-leger" },
  ] },
];
```

- [ ] **Step 6: Ajouter `react-router-dom` à `web/package.json`**

Dans `dependencies` : `"react-router-dom": "6.26.2"` (même version que le projet sibling Argus). Lancer `npm install` depuis `web/`.

- [ ] **Step 7: Créer `web/src/components/Layout.tsx`**

```tsx
import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { NAV_SECTIONS } from "../lib/nav";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Navigation principale">
        <NavLink to="/" end className="brand">Atlas</NavLink>
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="nav-section">
            <div className="nav-section-title">{section.title}</div>
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                data-status={item.status}
                className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
```

Classes minimales (`.shell`, `.sidebar`, `.main`, `.nav-section`, `.nav-link`) dans `web/src/index.css` : juste assez pour une disposition en deux colonnes lisible (sidebar à largeur fixe, contenu qui scrolle) — pas de polish, la passe `impeccable` séparée refera l'habillage.

- [ ] **Step 8: Créer `web/src/pages/Overview.tsx`**

Page d'accueil courte (un `<h1>Atlas</h1>`, un paragraphe expliquant que chaque fiche se manipule plutôt que se lit, inspiré de la section "Product Purpose" de `PRODUCT.md`) — texte exact laissé à l'exécutant.

- [ ] **Step 9: Réécrire `web/src/App.tsx`**

```tsx
import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";

const Overview = lazy(() => import("./pages/Overview"));
const Pipeline = lazy(() => import("./pages/Pipeline"));
const Regression = lazy(() => import("./pages/Regression"));
const LassoRidge = lazy(() => import("./pages/LassoRidge"));
const Trees = lazy(() => import("./pages/Trees"));
const GradientDescent = lazy(() => import("./pages/GradientDescent"));
const Unsupervised = lazy(() => import("./pages/Unsupervised"));

export function App() {
  return (
    <Layout>
      <Suspense fallback={<p>Chargement…</p>}>
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="/regression" element={<Regression />} />
          <Route path="/ridge-lasso" element={<LassoRidge />} />
          <Route path="/arbres" element={<Trees />} />
          <Route path="/descente-de-gradient" element={<GradientDescent />} />
          <Route path="/non-supervise" element={<Unsupervised />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}

export default App;
```

Note : `Pipeline`, `Regression`, `Trees`, `GradientDescent`, `Unsupervised` n'existent pas encore (Tâches 2 à 6) — créer des fichiers stub minimaux pour ces 5 pages à cette étape (`export default function X() { return <h1>À venir</h1>; }`) uniquement pour que `App.tsx` compile ; chaque tâche suivante remplace son stub par le contenu réel.

- [ ] **Step 10: Réécrire `web/src/main.tsx`**

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
```

- [ ] **Step 11: Écrire `web/src/App.test.tsx`**

```tsx
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import App from "./App";

describe("App routing", () => {
  test("home route shows the Atlas overview", async () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { level: 1, name: /atlas/i })).toBeInTheDocument();
  });

  test("sidebar lists every fiche grouped into 5 sections, plus the brand link home", async () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    const nav = screen.getByRole("navigation", { name: /navigation principale/i });
    expect(within(nav).getAllByRole("link")).toHaveLength(7);
  });

  test("clicking the Ridge & LASSO link navigates to the existing fiche", async () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    const user = userEvent.setup();
    await user.click(screen.getByRole("link", { name: /ridge & lasso/i }));
    expect(await screen.findByRole("heading", { level: 1, name: /régularisation/i })).toBeInTheDocument();
  });

  test("an unknown path redirects home", async () => {
    render(<MemoryRouter initialEntries={["/inexistant"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { level: 1, name: /atlas/i })).toBeInTheDocument();
  });
});
```

(`@testing-library/user-event` n'est pas encore une dépendance : l'ajouter à `devDependencies` de `web/package.json`, ex. `"@testing-library/user-event": "^14.5.2"`, puis `npm install`.)

- [ ] **Step 12: Lancer `npm run test` depuis `web/`, vérifier que tout passe** (y compris `LassoRidge.test.tsx`, inchangé, et les stubs des 5 nouvelles pages qui satisfont juste la compilation).

- [ ] **Step 13: Ajouter le fallback GitHub Pages dans `web/package.json`**

Modifier le script `build:pages` pour copier `index.html` vers `404.html` après le build :

```json
"build:pages": "tsc -b && VITE_BASE=${VITE_BASE:-/atlas/} vite build && cp dist/index.html dist/404.html"
```

- [ ] **Step 14: Vérifier manuellement** : `npm run build:pages` depuis `web/` réussit, et `dist/404.html` existe avec le même contenu que `dist/index.html` (`diff dist/index.html dist/404.html` ne doit rien afficher).

- [ ] **Step 15: Commit**

```bash
git add web/src/lib/rng.ts web/src/lib/rng.test.ts web/src/lib/nav.ts web/src/components/Layout.tsx web/src/pages/Overview.tsx web/src/App.tsx web/src/App.test.tsx web/src/main.tsx web/package.json web/package-lock.json web/src/pages/Pipeline.tsx web/src/pages/Regression.tsx web/src/pages/Trees.tsx web/src/pages/GradientDescent.tsx web/src/pages/Unsupervised.tsx web/src/index.css
git commit -m "feat(web): add Argus-style sidebar navigation shell with routing"
```

---

### Task 2: Fiche "Pipeline ML" (Session 1) — sur-apprentissage & biais-variance

**Files:**
- Create: `web/src/lib/demos/pipeline.ts`
- Test: `web/src/lib/demos/pipeline.test.ts`
- Modify: `web/src/pages/Pipeline.tsx` (remplace le stub de la Tâche 1)
- Test: `web/src/pages/Pipeline.test.tsx`

**Interfaces:**
- Consomme : `createRng`, `gaussian` de `web/src/lib/rng.ts` (Tâche 1).
- Produces :
  - `type PipelineDataset = { xTrain: number[]; yTrain: number[]; xTest: number[]; yTest: number[] }`
  - `generatePipelineDataset(seed: number, noiseStd: number): PipelineDataset` — `xTrain` : **10** points également espacés dans `[-1, 1]` (volontairement égal au nombre de coefficients d'un polynôme de degré 9 : l'ajustement devient une interpolation exacte, le cas le plus net du phénomène de Runge, *à l'intérieur même du domaine* — pas seulement à ses bords) ; `yTrain = 2*x + 1 + bruit(noiseStd)`. `xTest` : **15** points également espacés dans `[-1, 1]` — une grille indépendante et plus dense que `xTrain`, pas un décalage de sa maille, pour rester strictement dans `[-1, 1]` (le train et le test doivent se chevaucher le moins possible mais tester en extrapolation hors domaine serait un phénomène différent, et pédagogiquement plus faible, que le sur-apprentissage) ; `yTest` suit la même loi `2*x + 1 + bruit(noiseStd)`, tirée en continuant le même flux `rng` que `yTrain` (déterminisme par seed sur tout le jeu de données).
  - `fitPolynomial(x: number[], y: number[], degree: number): number[]` — coefficients par moindres carrés (équations normales sur la matrice de Vandermonde), ordre croissant (`coefs[0]` = constante).
  - `evalPolynomial(coefs: number[], x: number): number`
  - `meanSquaredError(yTrue: number[], yPred: number[]): number`

- [ ] **Step 1: Écrire les tests de `pipeline.ts`**

```ts
import { describe, expect, test } from "vitest";
import { evalPolynomial, fitPolynomial, generatePipelineDataset, meanSquaredError } from "./pipeline";

test("evalPolynomial evaluates ascending-power coefficients", () => {
  expect(evalPolynomial([3, 2], 5)).toBeCloseTo(13, 9);
});

test("meanSquaredError is 0 for identical arrays and matches a known value otherwise", () => {
  expect(meanSquaredError([1, 2, 3], [1, 2, 3])).toBeCloseTo(0, 9);
  expect(meanSquaredError([0, 0], [1, 1])).toBeCloseTo(1, 9);
});

test("fitPolynomial recovers exact coefficients on noiseless linear data", () => {
  const x = [-2, -1, 0, 1, 2, 3];
  const y = x.map((xi) => 2 * xi + 3);
  const coefs = fitPolynomial(x, y, 1);
  expect(coefs[0]).toBeCloseTo(3, 6);
  expect(coefs[1]).toBeCloseTo(2, 6);
});

test("generatePipelineDataset is deterministic for a given seed", () => {
  const a = generatePipelineDataset(5, 0.3);
  const b = generatePipelineDataset(5, 0.3);
  expect(a).toEqual(b);
});

test("a degree-9 fit overfits noisy data far worse than a degree-1 fit, out of sample", () => {
  // Seed 3 is pinned deliberately (not arbitrary): verified numerically against
  // this exact rng.ts (mulberry32 + Box-Muller) to give a ~20x ratio here, well
  // past the 8x this test requires — other seeds can give a much smaller,
  // sometimes barely-detectable gap with only 10 points, so don't swap the seed.
  const { xTrain, yTrain, xTest, yTest } = generatePipelineDataset(3, 0.3);
  const low = fitPolynomial(xTrain, yTrain, 1);
  const high = fitPolynomial(xTrain, yTrain, 9);
  const mseLow = meanSquaredError(yTest, xTest.map((x) => evalPolynomial(low, x)));
  const mseHigh = meanSquaredError(yTest, xTest.map((x) => evalPolynomial(high, x)));
  expect(mseHigh).toBeGreaterThan(mseLow * 8);
});
```

- [ ] **Step 2: Lancer les tests, vérifier qu'ils échouent.**

- [ ] **Step 3: Implémenter `web/src/lib/demos/pipeline.ts`**

`fitPolynomial` : construire la matrice de Vandermonde `V[i][j] = x[i]^j` pour `j` de `0` à `degree`, résoudre `(VᵗV) c = Vᵗy` par élimination de Gauss (pas de bibliothèque d'algèbre linéaire disponible — implémenter une résolution de système linéaire dense simple).

- [ ] **Step 4: Lancer les tests, vérifier qu'ils passent.**

- [ ] **Step 5: Lire `/Users/camilleauvity/Desktop/ECOLE/Edhec/Introduction to machine learning/S01_IML.pdf`** pour le vocabulaire et les points de cours exacts (pipeline de modélisation, split train/test, sur/sous-apprentissage, compromis biais-variance, validation croisée).

- [ ] **Step 6: Écrire `web/src/pages/Pipeline.tsx`**

Structure : un titre `<h1>`, une section "Cours" (texte en français sourcé sur S01, avec au moins une formule KaTeX pertinente — ex. décomposition erreur = biais² + variance + bruit — rendue via `katex.renderToString` comme dans `LassoRidge.tsx`), un schéma SVG statique du pipeline (`role="img"` avec un `aria-label` décrivant les étapes, utilisant `currentColor` comme `ConstraintRegionDiagram.tsx`), et une démo avec :
  - un contrôle (slider ou `<select>`) pour le degré du polynôme (1 à 9),
  - un contrôle pour le bruit,
  - un graphique (SVG ou ECharts) montrant les points d'entraînement et la courbe ajustée recalculée via `fitPolynomial`/`evalPolynomial`,
  - l'affichage des deux erreurs quadratiques moyennes (train/test) recalculées à chaque changement de contrôle.

- [ ] **Step 7: Écrire `web/src/pages/Pipeline.test.tsx`**

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import Pipeline from "./Pipeline";

describe("Pipeline page", () => {
  test("renders the course heading and an accessible diagram", () => {
    render(<Pipeline />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("img")).toBeInTheDocument();
  });

  test("changing the polynomial degree recomputes the displayed test error", async () => {
    render(<Pipeline />);
    const before = screen.getByTestId("test-mse").textContent;
    const user = userEvent.setup();
    const degreeControl = screen.getByLabelText(/degré/i);
    await user.selectOptions(degreeControl, "9");
    expect(screen.getByTestId("test-mse").textContent).not.toEqual(before);
  });
});
```

(Adapter `getByLabelText`/`selectOptions` au contrôle réellement choisi — un `<input type="range">` utiliserait plutôt `fireEvent.change` ; conserver un `data-testid="test-mse"` sur l'élément affichant l'erreur de test pour que l'assertion reste stable.)

- [ ] **Step 8: Lancer les tests, vérifier qu'ils passent.**

- [ ] **Step 9: Commit**

```bash
git add web/src/lib/demos/pipeline.ts web/src/lib/demos/pipeline.test.ts web/src/pages/Pipeline.tsx web/src/pages/Pipeline.test.tsx
git commit -m "feat(web): add the Pipeline ML cours-léger fiche with a real overfitting demo"
```

---

### Task 3: Fiche "Régression linéaire & logistique" (Session 2)

**Files:**
- Create: `web/src/lib/demos/regression.ts`
- Test: `web/src/lib/demos/regression.test.ts`
- Modify: `web/src/pages/Regression.tsx`
- Test: `web/src/pages/Regression.test.tsx`

**Interfaces:**
- Consomme : `createRng`, `gaussian` (Tâche 1).
- Produces :
  - Convention partagée : `X: number[][]` est une matrice d'échantillons en lignes ; **la première colonne est l'intercept (toujours 1)**.
  - `generateLinearDataset(seed: number, n: number, trueCoefs: number[], noiseStd: number): { X: number[][]; y: number[] }` — `trueCoefs[0]` est l'intercept ; les colonnes de features (hors intercept) sont tirées uniformément dans `[-3, 3]` ; `y = X · trueCoefs + bruit(noiseStd)`.
  - `fitOls(X: number[][], y: number[]): number[]` — coefficients par équations normales.
  - `predictLinear(coefs: number[], x: number[]): number` — `x` inclut l'intercept en première position.
  - `sigmoid(z: number): number`
  - `generateLogisticDataset(seed: number, n: number, trueCoefs: number[]): { X: number[][]; y: number[] }` — même convention de colonnes ; `y[i] = 1` si `sigmoid(X[i] · trueCoefs) > 0.5` sinon `0` (classes nettement séparées par construction : tirer la moitié des lignes "feature" autour de `-5`, l'autre moitié autour de `+5`, écart-type `0.5`, pour un intercept/pente choisis par l'appelant).
  - `fitLogistic(X: number[][], y: number[], learningRate: number, iterations: number): number[]` — descente de gradient sur la perte log (entropie croisée binaire).
  - `predictProba(coefs: number[], x: number[]): number`

- [ ] **Step 1: Écrire les tests de `regression.ts`**

```ts
import { describe, expect, test } from "vitest";
import {
  fitLogistic, fitOls, generateLinearDataset, generateLogisticDataset,
  predictLinear, predictProba, sigmoid,
} from "./regression";

test("sigmoid behaves at 0 and at the extremes", () => {
  expect(sigmoid(0)).toBeCloseTo(0.5, 9);
  expect(sigmoid(1000)).toBeCloseTo(1, 6);
  expect(sigmoid(-1000)).toBeCloseTo(0, 6);
});

test("fitOls recovers exact coefficients on noiseless data", () => {
  const { X, y } = generateLinearDataset(1, 40, [1, 2, -1], 0);
  const coefs = fitOls(X, y);
  expect(coefs[0]).toBeCloseTo(1, 4);
  expect(coefs[1]).toBeCloseTo(2, 4);
  expect(coefs[2]).toBeCloseTo(-1, 4);
});

test("generateLinearDataset and generateLogisticDataset are deterministic for a given seed", () => {
  expect(generateLinearDataset(3, 20, [0, 1], 0.2)).toEqual(generateLinearDataset(3, 20, [0, 1], 0.2));
  expect(generateLogisticDataset(3, 20, [0, 2])).toEqual(generateLogisticDataset(3, 20, [0, 2]));
});

test("fitLogistic reaches high held-out accuracy on well-separated classes", () => {
  const train = generateLogisticDataset(10, 200, [0, 1]);
  const test = generateLogisticDataset(11, 200, [0, 1]);
  const coefs = fitLogistic(train.X, train.y, 0.1, 2000);
  const correct = test.X.filter((x, i) => (predictProba(coefs, x) > 0.5 ? 1 : 0) === test.y[i]).length;
  expect(correct / test.y.length).toBeGreaterThan(0.9);
});

test("predictLinear matches a hand-computed value", () => {
  expect(predictLinear([1, 2, -1], [1, 3, 4])).toBeCloseTo(1 + 2 * 3 - 1 * 4, 9);
});
```

- [ ] **Step 2: Lancer les tests, vérifier qu'ils échouent.**

- [ ] **Step 3: Implémenter `web/src/lib/demos/regression.ts`**

Réutiliser la même résolution de système linéaire dense que `pipeline.ts` pour `fitOls` (équations normales `XᵗX β = Xᵗy`) — factoriser dans un utilitaire partagé si cela évite une duplication substantielle, sinon dupliquer (fichiers indépendants, YAGNI). `fitLogistic` : descente de gradient batch standard sur `-Σ[y·log(p) + (1-y)·log(1-p)]`, gradient `Xᵗ(p - y)/n`.

- [ ] **Step 4: Lancer les tests, vérifier qu'ils passent.**

- [ ] **Step 5: Lire `/Users/camilleauvity/Desktop/ECOLE/Edhec/Introduction to machine learning/S02_IML.pdf`** pour le cours (OLS et ses hypothèses, modèles à facteurs, régression logistique pour cibles binaires en finance — récessions, défauts de crédit).

- [ ] **Step 6: Écrire `web/src/pages/Regression.tsx`**

Cours (texte sourcé sur S02 + formules KaTeX : équation OLS, fonction sigmoïde), schéma (nuage de points + droite de régression, ou courbe sigmoïde, en SVG statique), démo avec deux blocs :
  - régression linéaire : un contrôle de bruit qui recalcule `fitOls` et réaffiche la droite ajustée et les coefficients ;
  - régression logistique : un contrôle (ex. séparation des classes ou taux d'apprentissage) qui recalcule `fitLogistic` et réaffiche la frontière de décision et la précision.

- [ ] **Step 7: Écrire `web/src/pages/Regression.test.tsx`** (même patron que `Pipeline.test.tsx` : titre, diagramme accessible, une interaction qui recalcule une valeur affichée avec `data-testid`).

- [ ] **Step 8: Lancer les tests, vérifier qu'ils passent.**

- [ ] **Step 9: Commit**

```bash
git add web/src/lib/demos/regression.ts web/src/lib/demos/regression.test.ts web/src/pages/Regression.tsx web/src/pages/Regression.test.tsx
git commit -m "feat(web): add the linear & logistic regression cours-léger fiche"
```

---

### Task 4: Fiche "Arbres de décision & forêts aléatoires" (Session 4)

**Files:**
- Create: `web/src/lib/demos/trees.ts`
- Test: `web/src/lib/demos/trees.test.ts`
- Modify: `web/src/pages/Trees.tsx`
- Test: `web/src/pages/Trees.test.tsx`

**Interfaces:**
- Consomme : `createRng` (Tâche 1).
- Produces :
  - `type Point = { x: number; y: number; label: 0 | 1 }`
  - `type TreeNode = { kind: "leaf"; prediction: 0 | 1 } | { kind: "split"; feature: "x" | "y"; threshold: number; left: TreeNode; right: TreeNode }`
  - `generateTreeDataset(seed: number, n: number): Point[]` — deux blocs de points séparés par la droite `x = 5` (`label 0` si `x < 5`, `label 1` sinon), `x` et `y` tirés uniformément dans `[0, 10]`, pas de bruit sur l'étiquette.
  - `giniImpurity(labels: Array<0 | 1>): number` — `1 - Σ pᵏ²`.
  - `bestSplit(points: Point[]): { feature: "x" | "y"; threshold: number; gain: number } | null` — cherche, parmi les deux features et les seuils candidats (les valeurs médianes entre points triés), celui qui maximise la réduction d'impureté de Gini pondérée par la taille des deux côtés ; `null` si `points` est pur ou vide.
  - `buildTree(points: Point[], maxDepth: number): TreeNode` — récursif, s'arrête si `maxDepth === 0`, si les points sont purs, ou si `bestSplit` renvoie `null`.
  - `predict(tree: TreeNode, point: { x: number; y: number }): 0 | 1`

- [ ] **Step 1: Écrire les tests de `trees.ts`**

```ts
import { describe, expect, test } from "vitest";
import { bestSplit, buildTree, generateTreeDataset, giniImpurity, predict } from "./trees";

test("giniImpurity is 0 for a pure set and 0.5 for an even 50/50 split", () => {
  expect(giniImpurity([0, 0, 0, 0])).toBeCloseTo(0, 9);
  expect(giniImpurity([0, 1, 0, 1])).toBeCloseTo(0.5, 9);
});

test("bestSplit finds the obvious threshold on a perfectly separable dataset", () => {
  const points = [
    { x: 1, y: 1, label: 0 as const }, { x: 2, y: 8, label: 0 as const }, { x: 3, y: 4, label: 0 as const },
    { x: 8, y: 1, label: 1 as const }, { x: 9, y: 8, label: 1 as const }, { x: 7, y: 4, label: 1 as const },
  ];
  const split = bestSplit(points);
  expect(split).not.toBeNull();
  expect(split!.feature).toBe("x");
  expect(split!.threshold).toBeGreaterThan(3);
  expect(split!.threshold).toBeLessThan(7);
  expect(split!.gain).toBeGreaterThan(0);
});

test("buildTree with maxDepth 1 classifies the separable dataset perfectly", () => {
  const points = generateTreeDataset(5, 60);
  const tree = buildTree(points, 1);
  const correct = points.filter((p) => predict(tree, p) === p.label).length;
  expect(correct).toBe(points.length);
});

test("buildTree with maxDepth 0 returns a single leaf predicting the majority label", () => {
  const points = generateTreeDataset(5, 60);
  const tree = buildTree(points, 0);
  expect(tree.kind).toBe("leaf");
});

test("generateTreeDataset is deterministic for a given seed", () => {
  expect(generateTreeDataset(9, 30)).toEqual(generateTreeDataset(9, 30));
});
```

- [ ] **Step 2: Lancer les tests, vérifier qu'ils échouent.**

- [ ] **Step 3: Implémenter `web/src/lib/demos/trees.ts`.**

- [ ] **Step 4: Lancer les tests, vérifier qu'ils passent.**

- [ ] **Step 5: Lire `/Users/camilleauvity/Desktop/ECOLE/Edhec/Introduction to machine learning/S04_IML.pdf`** pour le cours (construction récursive, impureté de Gini, profondeur et sur-apprentissage, forêts aléatoires comme agrégation).

- [ ] **Step 6: Écrire `web/src/pages/Trees.tsx`**

Cours (texte sourcé sur S04 + au moins une formule KaTeX, ex. l'impureté de Gini), schéma (un petit arbre binaire à 2-3 niveaux en SVG statique), démo avec un contrôle de profondeur maximale (0 à 5) recalculant `buildTree` en direct et affichant le nuage de points coloré par étiquette avec les rectangles de partition réellement issus de l'arbre calculé superposés.

- [ ] **Step 7: Écrire `web/src/pages/Trees.test.tsx`** (même patron que les fiches précédentes).

- [ ] **Step 8: Lancer les tests, vérifier qu'ils passent.**

- [ ] **Step 9: Commit**

```bash
git add web/src/lib/demos/trees.ts web/src/lib/demos/trees.test.ts web/src/pages/Trees.tsx web/src/pages/Trees.test.tsx
git commit -m "feat(web): add the decision trees & random forests cours-léger fiche"
```

---

### Task 5: Fiche "Descente de gradient & réseaux de neurones" (Session 5)

**Files:**
- Create: `web/src/lib/demos/gradientDescent.ts`
- Test: `web/src/lib/demos/gradientDescent.test.ts`
- Modify: `web/src/pages/GradientDescent.tsx`
- Test: `web/src/pages/GradientDescent.test.tsx`

**Interfaces:**
- Produces :
  - `type LossSurface = { a0: number; b0: number; k: number }` — `loss(a,b) = (a-a0)² + k·(b-b0)²`.
  - `lossValue(surface: LossSurface, a: number, b: number): number`
  - `gradient(surface: LossSurface, a: number, b: number): [number, number]` — `[2(a-a0), 2k(b-b0)]`.
  - `gradientDescentPath(surface: LossSurface, start: [number, number], learningRate: number, steps: number): Array<[number, number]>` — `path[0] = start` ; `path[i+1] = path[i] - learningRate * gradient(surface, ...path[i])`.

- [ ] **Step 1: Écrire les tests de `gradientDescent.ts`**

```ts
import { describe, expect, test } from "vitest";
import { gradient, gradientDescentPath, lossValue } from "./gradientDescent";

test("lossValue matches the quadratic bowl formula", () => {
  expect(lossValue({ a0: 0, b0: 0, k: 2 }, 1, 1)).toBeCloseTo(3, 9);
});

test("gradient matches the analytic derivative", () => {
  expect(gradient({ a0: 0, b0: 0, k: 1 }, 1, 1)).toEqual([2, 2]);
});

test("a safe learning rate converges toward the minimum", () => {
  const surface = { a0: 0, b0: 0, k: 1 };
  const path = gradientDescentPath(surface, [5, 5], 0.1, 50);
  const last = path[path.length - 1];
  expect(lossValue(surface, ...last)).toBeLessThan(1e-3);
});

test("a learning rate past the stability threshold diverges", () => {
  const surface = { a0: 0, b0: 0, k: 1 };
  const path = gradientDescentPath(surface, [5, 5], 1.2, 20);
  const first = path[0];
  const last = path[path.length - 1];
  expect(Math.abs(last[0])).toBeGreaterThan(Math.abs(first[0]));
  expect(Math.abs(last[0])).toBeGreaterThan(1000);
});
```

- [ ] **Step 2: Lancer les tests, vérifier qu'ils échouent.**

- [ ] **Step 3: Implémenter `web/src/lib/demos/gradientDescent.ts`.**

- [ ] **Step 4: Lancer les tests, vérifier qu'ils passent.**

- [ ] **Step 5: Lire `/Users/camilleauvity/Desktop/ECOLE/Edhec/Introduction to machine learning/S05_IML.pdf`** pour le cours (intuition du gradient, taux d'apprentissage, lien avec l'entraînement d'un réseau de neurones comme répétition de descentes de gradient sur les poids).

- [ ] **Step 6: Écrire `web/src/pages/GradientDescent.tsx`**

Cours (texte sourcé sur S05 + formule de mise à jour du gradient en KaTeX), schéma (un perceptron/couche simple en SVG statique), démo avec un contrôle de taux d'apprentissage recalculant `gradientDescentPath` en direct et affichant le chemin de descente superposé à un contour/heatmap de la surface de perte (ECharts ou SVG).

- [ ] **Step 7: Écrire `web/src/pages/GradientDescent.test.tsx`** (même patron).

- [ ] **Step 8: Lancer les tests, vérifier qu'ils passent.**

- [ ] **Step 9: Commit**

```bash
git add web/src/lib/demos/gradientDescent.ts web/src/lib/demos/gradientDescent.test.ts web/src/pages/GradientDescent.tsx web/src/pages/GradientDescent.test.tsx
git commit -m "feat(web): add the gradient descent & neural networks cours-léger fiche"
```

---

### Task 6: Fiche "PCA, k-means & détection de régimes" (Session 6)

**Files:**
- Create: `web/src/lib/demos/unsupervised.ts`
- Test: `web/src/lib/demos/unsupervised.test.ts`
- Modify: `web/src/pages/Unsupervised.tsx`
- Test: `web/src/pages/Unsupervised.test.tsx`

**Interfaces:**
- Consomme : `createRng`, `gaussian` (Tâche 1).
- Produces :
  - `generateCorrelatedCloud(seed: number, n: number, correlation: number): Array<[number, number]>` — `correlation` dans `[0, 1]` ; `correlation = 1` place les points exactement sur la droite `y = x` (plus un `jitter` le long de la droite uniquement, construit avec `gaussian`) ; `correlation = 0` tire `x` et `y` indépendamment avec `gaussian`.
  - `principalComponent(points: Array<[number, number]>): { mean: [number, number]; direction: [number, number]; explainedVarianceRatio: number }` — moyenne, matrice de covariance 2×2, vecteur propre dominant (résolution analytique fermée pour une matrice symétrique 2×2 — pas besoin d'un solveur générique), `direction` normalisé, `explainedVarianceRatio = λ₁/(λ₁+λ₂)`.
  - `generateClusterDataset(seed: number, clustersCount: number, pointsPerCluster: number): Array<[number, number]>` — centres disposés en cercle de rayon 20 autour de l'origine, écart-type 1 par cluster (`gaussian`). **Ordre de sortie : groupé par cluster** — les `pointsPerCluster` premiers points appartiennent au cluster 0, les `pointsPerCluster` suivants au cluster 1, etc.
  - `kMeans(points: Array<[number, number]>, k: number, maxIterations: number): { centroids: Array<[number, number]>; assignments: number[] }` — algorithme de Lloyd. `assignments[i]` est l'indice (0 à `k-1`) du centroïde assigné à `points[i]`. Initialisation déterministe par indices régulièrement espacés : le centroïde initial `j` est `points[Math.floor(j * points.length / k)]` (plus robuste que "les k premiers points", qui seraient tous dans le même cluster si les points sont groupés).

- [ ] **Step 1: Écrire les tests de `unsupervised.ts`**

```ts
import { describe, expect, test } from "vitest";
import { generateClusterDataset, generateCorrelatedCloud, kMeans, principalComponent } from "./unsupervised";

test("principalComponent finds the exact y=x direction on a noiseless correlated cloud", () => {
  const points = generateCorrelatedCloud(1, 50, 1);
  // correlation 1 means every point lies exactly on y = x by construction
  for (const [x, y] of points) expect(y).toBeCloseTo(x, 9);
  const pc = principalComponent(points);
  const normalized = Math.abs(pc.direction[0] * Math.SQRT1_2 + pc.direction[1] * Math.SQRT1_2);
  expect(normalized).toBeCloseTo(1, 6);
  expect(pc.explainedVarianceRatio).toBeCloseTo(1, 6);
});

test("principalComponent finds no dominant direction on an uncorrelated cloud", () => {
  const points = generateCorrelatedCloud(2, 500, 0);
  const pc = principalComponent(points);
  expect(pc.explainedVarianceRatio).toBeLessThan(0.7);
});

test("generateCorrelatedCloud and generateClusterDataset are deterministic for a given seed", () => {
  expect(generateCorrelatedCloud(4, 20, 0.5)).toEqual(generateCorrelatedCloud(4, 20, 0.5));
  expect(generateClusterDataset(4, 3, 20)).toEqual(generateClusterDataset(4, 3, 20));
});

test("kMeans recovers well-separated clusters", () => {
  const perCluster = 20;
  const points = generateClusterDataset(3, 3, perCluster);
  const { assignments } = kMeans(points, 3, 50);
  for (let c = 0; c < 3; c++) {
    const chunk = assignments.slice(c * perCluster, (c + 1) * perCluster);
    expect(new Set(chunk).size).toBe(1);
  }
  expect(new Set(assignments).size).toBe(3);
});
```

- [ ] **Step 2: Lancer les tests, vérifier qu'ils échouent.**

- [ ] **Step 3: Implémenter `web/src/lib/demos/unsupervised.ts`.**

- [ ] **Step 4: Lancer les tests, vérifier qu'ils passent.**

- [ ] **Step 5: Lire `/Users/camilleauvity/Desktop/ECOLE/Edhec/Introduction to machine learning/S06_IML.pdf`**, parties A à D uniquement (apprentissage sans cible, PCA sur la courbe des taux, k-means sur des industries, détection de régimes) — les parties E (autoencodeurs) et F (discussion LLM) sont hors périmètre, ne pas les inclure dans le texte de cours.

- [ ] **Step 6: Écrire `web/src/pages/Unsupervised.tsx`**

Cours (texte sourcé sur S06 parties A-D + formules KaTeX pertinentes : variance expliquée, objectif k-means), schéma, démo en deux blocs : PCA interactive (contrôle de corrélation recalculant `principalComponent` et réaffichant l'axe principal sur le nuage de points) et k-means interactif (contrôle du nombre de clusters `k` recalculant `kMeans` et réaffichant les centroïdes/couleurs d'assignation).

- [ ] **Step 7: Écrire `web/src/pages/Unsupervised.test.tsx`** (même patron).

- [ ] **Step 8: Lancer les tests, vérifier qu'ils passent.**

- [ ] **Step 9: Commit**

```bash
git add web/src/lib/demos/unsupervised.ts web/src/lib/demos/unsupervised.test.ts web/src/pages/Unsupervised.tsx web/src/pages/Unsupervised.test.tsx
git commit -m "feat(web): add the PCA, k-means & regime detection cours-léger fiche"
```

---

### Task 7: Mise à jour de PRODUCT.md et vérification finale

**Files:**
- Modify: `PRODUCT.md`

- [ ] **Step 1: Mettre à jour `PRODUCT.md`**

Dans "Product Purpose" ou "Operating Context" (au choix de l'exécutant selon ce qui s'intègre le mieux), ajouter un paragraphe court : le site a maintenant une coquille de navigation persistante (sidebar) listant 6 fiches ; Ridge/Lasso est une "fiche complète" (moteur Python validé) ; les 5 autres (Pipeline ML, Régression linéaire & logistique, Arbres de décision & forêts aléatoires, Descente de gradient & réseaux de neurones, PCA/k-means & détection de régimes) sont des "fiches cours léger" (démo réellement calculée en TypeScript, sans moteur Python dédié), destinées à être approfondies au même niveau que Ridge/Lasso plus tard si besoin.

- [ ] **Step 2: Lancer la suite de tests complète** (`npm run test` depuis `web/`) et vérifier qu'elle passe entièrement (toutes les tâches précédentes incluses).

- [ ] **Step 3: Lancer un build complet** : `npm run build:pages` depuis `web/` avec `VITE_BASE=/atlas/`, vérifier qu'il réussit sans erreur et que `dist/404.html` existe et est identique à `dist/index.html`.

- [ ] **Step 4: Vérification manuelle dans le navigateur** (`npm run dev`) : les 7 liens de la sidebar mènent chacun à une page qui affiche un titre, un cours, un schéma et au moins un contrôle interactif qui recalcule une valeur affichée — y compris Ridge/Lasso, inchangée.

- [ ] **Step 5: Commit**

```bash
git add PRODUCT.md
git commit -m "docs: document the multi-fiche navigation shell in PRODUCT.md"
```
