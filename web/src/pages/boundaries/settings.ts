import type { BoundaryKnobs } from "../../lib/challenges/boundaries";
import type { World } from "../../lib/demos/cart";
import {
  BEND_EDGE, COLLECTED, DEPTH, MODELS, testRows, WORLD_IDS, type Axes, type Curve, type Model,
} from "../../lib/demos/boundaries";
import { LOCALE, tr } from "../../lib/i18n";
import { num, percentOf } from "../../lib/format";
import { MODEL_NAMES } from "../../lib/readings";

export const PARTS = [
  { id: "shape", name: tr("La forme de chaque modèle", "The shape of each model") },
  { id: "pair", name: tr("Deux modèles côte à côte", "Two models side by side") },
  { id: "far", name: tr("Loin des données", "Far from the data") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  shape: tr("Les mêmes 200 clients, six modèles. Choisissez la vraie règle qui les a produits, puis un modèle, et regardez la forme qu’il trace.", "The same 200 clients, six models. Pick the true rule that produced them, then a model, and look at the shape it draws."),
  pair: tr("Deux modèles apprennent sur les mêmes clients. Leurs erreurs peuvent se ressembler : voyez si leurs réponses se ressemblent aussi.", "Two models learn from the same clients. Their errors may look alike: see whether their answers look alike too."),
  far: tr("Arrêtez les clients d’entraînement avant le bord droit du carré, et regardez ce que le modèle y répond quand même.", "Stop the training clients before the right edge of the square, and see what the model answers there anyway."),
};

export const WORLD = tr("Quelle est la vraie règle ?", "What is the true rule?");
export const MODEL = tr("Quel modèle apprend ?", "Which model learns?");
export const FIRST = tr("Quel est le premier modèle ?", "What is the first model?");
export const SECOND = tr("Quel est le second ?", "What is the second?");
export const LIMIT = tr("Jusqu’où vont les données ?", "How far do the data go?");
export const CURVE_Q = tr("Quelles colonnes donner à la régression ?", "Which columns should the regression get?");
export const AXES_Q = tr("Quelles colonnes l’arbre regarde-t-il ?", "Which columns does the tree look at?");
export const DEPTH_Q = tr("Combien de questions de suite l’arbre peut-il poser ?", "How many questions in a row can the tree ask?");
export const COLLECT_Q = tr(`Combien de clients recueillir au-delà de x₁ = ${num(BEND_EDGE, 2)} ?`, `How many clients to collect beyond x₁ = ${num(BEND_EDGE, 2)}?`);

export const WORLD_NAMES: Record<World, string> = { diagonal: tr("une diagonale", "a diagonal"), disk: tr("un disque", "a disk"), blocks: tr("des blocs", "blocks") };
export const WORLD_OPTIONS: [World, string][] = WORLD_IDS.map((w) => [w, WORLD_NAMES[w]]);
export const MODEL_OPTIONS: [Model, string][] = MODELS.map((m) => [m, MODEL_NAMES[m]]);
export const CURVE_OPTIONS: [Curve, string][] = [["plain", tr("x₁ et x₂", "x₁ and x₂")], ["product", tr("avec leur produit", "with their product")], ["squares", tr("avec leurs carrés", "with their squares")]];
export const AXES_OPTIONS: [Axes, string][] = [["plain", tr("x₁ et x₂", "x₁ and x₂")], ["turned", tr("x₂ − x₁ et x₁ + x₂", "x₂ − x₁ and x₁ + x₂")]];
export const COLLECT_OPTIONS: [number, string][] = COLLECTED.map((n) => [n, n ? String(n) : tr("aucun", "none")]);

export const SHAPES: Record<Model, [shape: string, course: string]> = {
  line: [tr("une droite", "a straight line"), tr("séance 2", "session 2")],
  knn: [tr("une ligne dentelée, sans forme imposée", "a jagged line, with no imposed shape"), tr("séance 1", "session 1")],
  tree: [tr("des marches parallèles aux axes", "steps parallel to the axes"), tr("séance 4", "session 4")],
  forest: [tr("des marches plus fines, moyennées", "finer steps, averaged"), tr("séance 4", "session 4")],
  kernel: [tr("une courbe lisse", "a smooth curve"), tr("cité en séance 1", "mentioned in session 1")],
  net: [tr("des morceaux droits mis bout à bout (ReLU)", "straight pieces laid end to end (ReLU)"), tr("séance 5", "session 5")],
};

export const OPENING = { world: "disk" as World, model: "tree" as Model, first: "forest" as Model, second: "kernel" as Model, limit: 2 };
/** The challenges' models as they come, before any setting is touched. */
export const RESTING: BoundaryKnobs = { columns: "plain", axes: "plain", depth: DEPTH, model: "line", collected: 0 };
/** A depth that gives the tree far more steps than the default one. */
export const DEEP = 8;

export const percent = (v: number) => percentOf(v, 1);
export const tests = (world: World) => testRows(world).length.toLocaleString(LOCALE);
