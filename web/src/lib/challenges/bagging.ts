import { repaired, type Challenge } from "../challenge";
import {
  bagged, blockSpread, BOOTSTRAP, correlation, distinct, error, fit, FULL, MONTHS, PHI, SETS, SIZE, spread, TRAIN, trueSpread, type Base,
} from "../demos/bagging";
import { fr } from "../format";

// Three ways of averaging that bring nothing, or mislead: copies of the same
// tree, a model too stiff to follow the points, and months drawn one by one.

export type Stiffness = "line" | "stump" | "deep";
export const MODELS: Record<Stiffness, Base> = { line: "line", stump: 1, deep: FULL };

export type BagKnobs = { replace: boolean; share: 1 | 0.5; base: Stiffness; trees: number; block: number };
export type BagId = "copies" | "bias" | "memory";
export type BagChallenge = Challenge<BagKnobs> & { id: BagId };

const BASE: BagKnobs = { replace: BOOTSTRAP.replace, share: 1, base: "deep", trees: 100, block: 1 };
/** A bag repairs the first challenge when its error is at most this share of that of one tree. */
const BETTER = 0.8;
/** Under this squared bias, measured over many samples, the second challenge is repaired. */
const NEAR = 0.01;
/** The counts of models the second challenge offers: enough to see that averaging more leaves the bias where it is. */
export const BIAS_COUNTS = [1, 10, 100];
/** How far from the truth the announced spread may stay. */
const HONEST = 0.3;

const three = (v: number) => fr(v, 3);
const percent = (v: number) => `${Math.round(v * 100)} %`;
const BROKEN: Record<BagId, BagKnobs> = {
  copies: { ...BASE, replace: false },
  bias: { ...BASE, base: "line" },
  memory: BASE,
};

const alone = (base: Base) => error(fit(TRAIN, base));

function copies(k: BagKnobs) {
  const bag = bagged(FULL, k.trees, { replace: k.replace, share: k.share });
  return { bag, found: error(bag.value), different: distinct(bag.models), single: alone(FULL) };
}

export const BAG_CHALLENGES: BagChallenge[] = [
  {
    id: "copies",
    name: "Cent fois le même arbre",
    goal: "Faites mieux qu’un arbre seul : une erreur sur des points neufs au moins 20 % plus basse.",
    broken: BROKEN.copies,
    story: () => {
      const { found, different } = copies(BROKEN.copies);
      return `Chaque arbre est appris sur un tirage sans remise de tout l’échantillon : les mêmes ${SIZE} points, dans un autre ordre. ${different === 1 ? `Les ${BROKEN.copies.trees} arbres sont identiques` : `Il n’y a que ${different} arbres différents`}, et leur moyenne se trompe comme un seul : ${three(found)}.`;
    },
    judge: (k) => {
      const { bag, found, different, single } = copies(k);
      const met = found <= BETTER * single;
      return {
        measure: ["Erreur sur des points neufs", three(found)],
        figures: [
          ["Un seul arbre, sur tout l’échantillon", three(single)],
          ["Arbres différents", `${different} sur ${k.trees}`],
          ["Corrélation entre deux arbres", fr(correlation(bag.models), 2)],
        ],
        repaired: met,
        status: repaired(met, k.replace ? "les arbres diffèrent, et leur moyenne efface une part des écarts de chacun."
          : "sans remise, mais sur la moitié des points, chaque arbre voit un échantillon différent : la moyenne efface une part de leurs écarts.",
          different === 1 ? "les tirages contiennent tous les mêmes points : un seul arbre, répété." : `l’erreur reste à ${three(found)}.`),
      };
    },
  },
  {
    id: "bias",
    name: "La droite moyennée cent fois",
    goal: `Ramenez le biais² sous ${fr(NEAR, 2)}, mesuré sur ${SETS} échantillons.`,
    broken: BROKEN.bias,
    story: () =>
      `${BROKEN.bias.trees} droites, chacune ajustée sur son tirage, puis moyennées : le biais² vaut ${three(spread("line", BROKEN.bias.trees).bias2)}, contre ${three(spread("line", 1).bias2)} avec une seule droite : moyenner n’y change rien. La courbe monte, descend, puis remonte : aucune droite ne la suit.`,
    judge: (k) => {
      const base = MODELS[k.base];
      const many = spread(base, k.trees);
      const met = many.bias2 < NEAR;
      const why = k.base === "line" ? "la moyenne de droites est encore une droite, à côté de la courbe."
        : "des arbres à une seule coupe restent à côté de la courbe, moyennés ou non.";
      return {
        measure: [`Biais², sur ${SETS} échantillons`, three(many.bias2)],
        figures: [["Biais², le même modèle appris une fois", three(spread(base, 1).bias2)], ["Variance", three(many.variance)]],
        repaired: met,
        status: repaired(met, "un arbre profond peut suivre la courbe ; ce qui lui reste à corriger est surtout de la variance, que la moyenne sait réduire.", why),
      };
    },
  },
  {
    id: "memory",
    name: "Des mois tirés un par un",
    goal: `Faites annoncer au bootstrap un écart-type à moins de ${percent(HONEST)} du vrai.`,
    broken: BROKEN.memory,
    story: () =>
      `${MONTHS} mois simulés, dont chacun reporte ${percent(PHI)} du précédent. Tirés un par un, ils perdent ce lien : le bootstrap annonce pour leur moyenne un écart-type de ${three(blockSpread(1))}, alors que le vrai vaut ${three(trueSpread())}.`,
    judge: (k) => {
      const found = blockSpread(k.block);
      const share = found / trueSpread();
      const met = Math.abs(share - 1) < HONEST;
      return {
        measure: ["Écart-type annoncé par le bootstrap", three(found)],
        figures: [["Écart-type réel de la moyenne", three(trueSpread())], ["Annoncé, face au réel", percent(share)], ["Longueur des blocs", `${k.block} mois`]],
        repaired: met,
        status: repaired(met, `des blocs gardent une bonne part du lien d’un mois à l’autre : le bootstrap annonce ${percent(share)} de l’écart-type réel.`,
          "le bootstrap annonce une moyenne bien plus sûre qu’elle ne l’est."),
      };
    },
  },
];
