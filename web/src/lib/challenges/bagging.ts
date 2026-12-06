import { repaired, type Challenge } from "../challenge";
import {
  bagged, blockSpread, BOOTSTRAP, correlation, distinct, error, fit, FULL, MONTHS, PHI, SETS, SIZE, spread, TRAIN, trueSpread, type Base,
} from "../demos/bagging";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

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

const three = (v: number) => num(v, 3);
const percent = (v: number) => percentOf(v);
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
    name: tr("Cent fois le même arbre", "The same tree a hundred times"),
    goal: tr("Faites mieux qu’un arbre seul : une erreur sur des points neufs au moins 20 % plus basse.", "Beat a single tree: an error on new points at least 20% lower."),
    broken: BROKEN.copies,
    story: () => {
      const { found, different } = copies(BROKEN.copies);
      return tr(
        `Chaque arbre est appris sur un tirage sans remise de tout l’échantillon : les mêmes ${SIZE} points, dans un autre ordre. ${different === 1 ? `Les ${BROKEN.copies.trees} arbres sont identiques` : `Il n’y a que ${different} arbres différents`}, et leur moyenne se trompe comme un seul : ${three(found)}.`,
        `Each tree is trained on a draw without replacement of the whole sample: the same ${SIZE} points, in another order. ${different === 1 ? `All ${BROKEN.copies.trees} trees are identical` : `There are only ${different} different trees`}, and their average is wrong like a single one: ${three(found)}.`,
      );
    },
    judge: (k) => {
      const { bag, found, different, single } = copies(k);
      const met = found <= BETTER * single;
      return {
        measure: [tr("Erreur sur des points neufs", "Error on new points"), three(found)],
        figures: [
          [tr("Un seul arbre, sur tout l’échantillon", "One tree, on the whole sample"), three(single)],
          [tr("Arbres différents", "Different trees"), tr(`${different} sur ${k.trees}`, `${different} of ${k.trees}`)],
          [tr("Corrélation entre deux arbres", "Correlation between two trees"), num(correlation(bag.models), 2)],
        ],
        repaired: met,
        status: repaired(met,
          k.replace
            ? tr("les arbres diffèrent, et leur moyenne efface une part des écarts de chacun.", "the trees differ, and their average cancels part of each one’s errors.")
            : tr("sans remise, mais sur la moitié des points, chaque arbre voit un échantillon différent : la moyenne efface une part de leurs écarts.", "without replacement, but on half the points, each tree sees a different sample: the average cancels part of their errors."),
          different === 1
            ? tr("les tirages contiennent tous les mêmes points : un seul arbre, répété.", "every draw holds the same points: a single tree, repeated.")
            : tr(`l’erreur reste à ${three(found)}.`, `the error stays at ${three(found)}.`)),
      };
    },
  },
  {
    id: "bias",
    name: tr("La droite moyennée cent fois", "The line averaged a hundred times"),
    goal: tr(`Ramenez le biais² sous ${num(NEAR, 2)}, mesuré sur ${SETS} échantillons.`, `Bring the squared bias under ${num(NEAR, 2)}, measured over ${SETS} samples.`),
    broken: BROKEN.bias,
    story: () =>
      tr(
        `${BROKEN.bias.trees} droites, chacune ajustée sur son tirage, puis moyennées : le biais² vaut ${three(spread("line", BROKEN.bias.trees).bias2)}, contre ${three(spread("line", 1).bias2)} avec une seule droite : moyenner n’y change rien. La courbe monte, descend, puis remonte : aucune droite ne la suit.`,
        `${BROKEN.bias.trees} lines, each fitted on its own draw, then averaged: the squared bias is ${three(spread("line", BROKEN.bias.trees).bias2)}, against ${three(spread("line", 1).bias2)} with a single line: averaging changes nothing. The curve rises, falls, then rises again: no line follows it.`,
      ),
    judge: (k) => {
      const base = MODELS[k.base];
      const many = spread(base, k.trees);
      const met = many.bias2 < NEAR;
      const why = k.base === "line"
        ? tr("la moyenne de droites est encore une droite, à côté de la courbe.", "the average of lines is still a line, off the curve.")
        : tr("des arbres à une seule coupe restent à côté de la courbe, moyennés ou non.", "trees with a single split stay off the curve, averaged or not.");
      return {
        measure: [tr(`Biais², sur ${SETS} échantillons`, `Squared bias, over ${SETS} samples`), three(many.bias2)],
        figures: [[tr("Biais², le même modèle appris une fois", "Squared bias, the same model trained once"), three(spread(base, 1).bias2)], ["Variance", three(many.variance)]],
        repaired: met,
        status: repaired(met, tr("un arbre profond peut suivre la courbe ; ce qui lui reste à corriger est surtout de la variance, que la moyenne sait réduire.", "a deep tree can follow the curve; what is left to fix is mostly variance, which averaging can reduce."), why),
      };
    },
  },
  {
    id: "memory",
    name: tr("Des mois tirés un par un", "Months drawn one by one"),
    goal: tr(`Faites annoncer au bootstrap un écart-type à moins de ${percent(HONEST)} du vrai.`, `Get the bootstrap to report a standard deviation within ${percent(HONEST)} of the true one.`),
    broken: BROKEN.memory,
    story: () =>
      tr(
        `${MONTHS} mois simulés, dont chacun reporte ${percent(PHI)} du précédent. Tirés un par un, ils perdent ce lien : le bootstrap annonce pour leur moyenne un écart-type de ${three(blockSpread(1))}, alors que le vrai vaut ${three(trueSpread())}.`,
        `${MONTHS} simulated months, each carrying over ${percent(PHI)} of the previous one. Drawn one by one, they lose that link: the bootstrap reports a standard deviation of ${three(blockSpread(1))} for their mean, while the true one is ${three(trueSpread())}.`,
      ),
    judge: (k) => {
      const found = blockSpread(k.block);
      const share = found / trueSpread();
      const met = Math.abs(share - 1) < HONEST;
      return {
        measure: [tr("Écart-type annoncé par le bootstrap", "Standard deviation reported by the bootstrap"), three(found)],
        figures: [
          [tr("Écart-type réel de la moyenne", "True standard deviation of the mean"), three(trueSpread())],
          [tr("Annoncé, face au réel", "Reported, against the true one"), percent(share)],
          [tr("Longueur des blocs", "Block length"), tr(`${k.block} mois`, `${k.block} ${k.block === 1 ? "month" : "months"}`)],
        ],
        repaired: met,
        status: repaired(met,
          tr(`des blocs gardent une bonne part du lien d’un mois à l’autre : le bootstrap annonce ${percent(share)} de l’écart-type réel.`, `blocks keep a good part of the link from one month to the next: the bootstrap reports ${percent(share)} of the true standard deviation.`),
          tr("le bootstrap annonce une moyenne bien plus sûre qu’elle ne l’est.", "the bootstrap reports a mean far more certain than it is.")),
      };
    },
  },
];
