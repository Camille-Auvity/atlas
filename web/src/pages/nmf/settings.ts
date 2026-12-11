import { ROUNDS } from "../../lib/challenges/nmf";
import { tr } from "../../lib/i18n";

export const PARTS = [
  { id: "parts", name: tr("Les parties", "The parts") },
  { id: "versus", name: tr("NMF ou PCA", "NMF or PCA") },
  { id: "count", name: tr("Combien de composantes", "How many components") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  parts: tr("Les images sont des sommes de quatre barres. NMF part de taches au hasard et les resserre à chaque mise à jour : regardez ce qu’il retrouve, selon le nombre de composantes et le nombre de mises à jour.", "The images are sums of four bars. NMF starts from random blotches and tightens them with each update: see what it finds, depending on the number of components and the number of updates."),
  versus: tr("PCA reconstruit au mieux avec des poids de tous signes ; NMF n’ajoute que des poids positifs. Comparez ce qu’ils reconstruisent et ce que l’on peut lire.", "PCA rebuilds as well as it can with weights of both signs; NMF only adds positive weights. Compare what they rebuild and what can be read."),
  count: tr("L’erreur de reconstruction baisse avec le nombre de composantes, jusqu’à celui des parties, puis presque plus. Trouvez le coude, et regardez si chaque composante est une partie.", "The reconstruction error goes down with the number of components, to that of the parts, then hardly any more. Find the elbow, and check whether each component is a part."),
};

export const RANK_Q = tr("Combien de composantes ?", "How many components?");
export const ROUNDS_Q = tr("Combien de mises à jour ?", "How many updates?");
export const SEED_Q = tr("Quel départ au hasard ?", "Which random start?");
export const IMAGES_Q = tr("Combien d’images montrer ?", "How many images to show?");
export const RANK_ENDS: [string, string] = tr(["peu", "beaucoup"], ["few", "many"]);
export const ROUNDS_ENDS: [string, string] = tr(["aucune", "beaucoup"], ["none", "many"]);

export const BAR_NAMES = [tr("barre du haut", "top bar"), tr("barre du bas", "bottom bar"), tr("barre de gauche", "left bar"), tr("barre de droite", "right bar")];
export const ROUND_OPTIONS: [number, string][] = [0, 2, 10, 20, 300].map((v) => [v, String(v)]);
export const RANK_OPTIONS: [number, string][] = [2, 3, 4, 6, 8].map((v) => [v, String(v)]);
export const SEED_OPTIONS: [number, string][] = [1, 2, 3, 4, 5, 6].map((v) => [v, String(v)]);
export const IMAGE_OPTIONS: [number, string][] = [4, 8].map((v) => [v, String(v)]);
export const SCALES = { ROUNDS };
