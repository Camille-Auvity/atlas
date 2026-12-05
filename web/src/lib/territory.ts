import { FICHES, type Fiche, type Theme } from "./catalog";
import { createRng } from "./rng";

// The gallery is drawn as a map: each theme is a territory with contour lines,
// each fiche a point in its territory, and a dashed route links the fiches in
// the order the dictionary suggests. All of it is geometry computed here.

export type Pt = [number, number];
export const MAP = { width: 1000, height: 560 };

type Territory = { centre: Pt; rx: number; ry: number; seed: number };
export const TERRITORIES: Record<Theme, Territory> = {
  "Fondations": { centre: [160, 150], rx: 150, ry: 105, seed: 11 },
  "Régression": { centre: [430, 110], rx: 110, ry: 80, seed: 23 },
  "Pénalisation": { centre: [690, 160], rx: 140, ry: 100, seed: 37 },
  "Arbres": { centre: [885, 330], rx: 95, ry: 100, seed: 41 },
  "Classification": { centre: [505, 285], rx: 130, ry: 75, seed: 71 },
  "Réseaux": { centre: [620, 453], rx: 135, ry: 100, seed: 53 },
  "Non supervisé": { centre: [250, 440], rx: 160, ry: 95, seed: 67 },
  "Texte": { centre: [875, 506], rx: 115, ry: 50, seed: 83 },
};

/** Where each fiche stands on the map, and on which side its name is written. */
export type Side = "right" | "left" | "below" | "above";
export const SPOTS: Record<string, { at: Pt; side: Side }> = {
  "Train / test": { at: [90, 135], side: "below" },
  "Biais et variance": { at: [160, 188], side: "below" },
  "Validation croisée": { at: [240, 125], side: "above" },
  "Régression linéaire": { at: [370, 95], side: "above" },
  "Régression logistique": { at: [385, 152], side: "below" },
  "Précision, rappel et F1": { at: [490, 120], side: "below" },
  "Courbe ROC et AUC": { at: [480, 62], side: "above" },
  "Ridge (L2)": { at: [625, 130], side: "above" },
  "LASSO (L1)": { at: [690, 195], side: "below" },
  "Elastic Net": { at: [765, 135], side: "above" },
  "Arbre de décision": { at: [850, 262], side: "left" },
  "Forêt aléatoire": { at: [892, 348], side: "below" },
  "Boosting": { at: [868, 402], side: "below" },
  "k plus proches voisins": { at: [575, 278], side: "above" },
  "Bayes naïf": { at: [445, 262], side: "above" },
  "Vecteurs de support (SVM)": { at: [466, 322], side: "below" },
  "Softmax": { at: [542, 316], side: "right" },
  "Descente de gradient": { at: [710, 402], side: "above" },
  "Perceptron": { at: [540, 402], side: "above" },
  "Un neurone seul": { at: [540, 446], side: "below" },
  "Propagation avant": { at: [710, 446], side: "below" },
  "Convolution": { at: [710, 496], side: "below" },
  "Réseaux convolutifs": { at: [625, 527], side: "below" },
  "Reconnaître un chiffre": { at: [625, 466], side: "below" },
  "Plongements de mots": { at: [850, 492], side: "above" },
  "Attention et transformers": { at: [903, 524], side: "below" },
  "Réseau de neurones": { at: [532, 496], side: "below" },
  "Analyse en composantes (PCA)": { at: [345, 418], side: "above" },
  "k-means": { at: [250, 472], side: "below" },
  "t-SNE": { at: [250, 428], side: "below" },
  "UMAP": { at: [198, 450], side: "below" },
  "DBSCAN": { at: [342, 478], side: "below" },
  "Classification hiérarchique": { at: [272, 381], side: "left" },
  "Détection de régimes": { at: [150, 425], side: "above" },
  "Autoencodeur": { at: [150, 486], side: "below" },
};

/** The elevation of a contour ring, as the share of the territory's outline. */
export const RING_SCALES = [1, 0.74, 0.5, 0.27];

const fixed = (v: number) => v.toFixed(1);

/** A smooth curve through the points (Catmull-Rom turned into cubic Béziers), closed or open. */
export function smooth(points: Pt[], closed: boolean): string {
  const n = points.length;
  const at = (i: number): Pt => (closed ? points[(i + n) % n] : points[Math.min(n - 1, Math.max(0, i))]);
  let d = `M${fixed(points[0][0])} ${fixed(points[0][1])}`;
  const segments = closed ? n : n - 1;
  for (let i = 0; i < segments; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${fixed(c1[0])} ${fixed(c1[1])} ${fixed(c2[0])} ${fixed(c2[1])} ${fixed(p2[0])} ${fixed(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

/** The outline of a territory, slightly irregular, the same every time. */
export function outline(theme: Theme): Pt[] {
  const { centre, rx, ry, seed } = TERRITORIES[theme];
  const rng = createRng(seed);
  const count = 10;
  return Array.from({ length: count }, (_, k) => {
    const angle = (2 * Math.PI * k) / count;
    const wobble = 0.86 + 0.16 * rng();
    return [centre[0] + Math.cos(angle) * rx * wobble, centre[1] + Math.sin(angle) * ry * wobble] as Pt;
  });
}

/** The contour lines of a territory, from the outer one to the summit. */
export function rings(theme: Theme): string[] {
  const { centre } = TERRITORIES[theme];
  const base = outline(theme);
  return RING_SCALES.map((scale) =>
    smooth(base.map(([x, y]) => [centre[0] + (x - centre[0]) * scale, centre[1] + (y - centre[1]) * scale] as Pt), true),
  );
}

/** The dashed route through every fiche, in the order of the catalogue. */
export function route(): string {
  return smooth(FICHES.map((f) => SPOTS[f.name].at), false);
}

/** How many rings stand around a point: none for a beginner fiche, two for an advanced one. */
export const altitude = (level: "Débutant" | "Intermédiaire" | "Avancé"): number =>
  level === "Débutant" ? 0 : level === "Intermédiaire" ? 1 : 2;

/** The window of the map that frames one territory. */
export function frame(theme: Theme): string {
  const { centre, rx, ry } = TERRITORIES[theme];
  const pad = 12;
  return `${centre[0] - rx - pad} ${centre[1] - ry - pad} ${2 * (rx + pad)} ${2 * (ry + pad)}`;
}

/** The fiches just before and just after one on the suggested route. */
export function neighbours(name: string): { before: Fiche | null; after: Fiche | null } {
  const i = FICHES.findIndex((f) => f.name === name);
  return { before: FICHES[i - 1] ?? null, after: FICHES[i + 1] ?? null };
}
