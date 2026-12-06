import { repaired, type Challenge } from "../challenge";
import { constantLoss, LATE, outcome, POINTS, RIGHT, type Bug } from "../demos/backprop";
import { powers } from "../format";
import { tr } from "../i18n";
import { timesText } from "../times";

// Three mistakes in a backward pass written by hand. A repair is judged on the
// slopes themselves, against those measured by moving the weights: the loss
// alone can look fine while the calculation is wrong.

export type BackKnobs = Bug & { rate: number };

export const RATES = [0.01, 0.03, 0.1, 0.3];
/** Under this gap, the slopes of the backward pass are those measured. */
export const AGREE = 1e-6;
/** A loss within this factor of that of the right calculation says nothing of the mistake. */
const CLOSE = 1.25;

const SEEDS = { slope: 5, early: 2, reset: 5 };
export const BROKEN: Record<keyof typeof SEEDS, BackKnobs> = {
  slope: { ...RIGHT, through: "nothing", rate: 0.1 },
  early: { ...RIGHT, when: "early", rate: 0.1 },
  reset: { ...RIGHT, reset: "never", rate: 0.1 },
};

export type BackChallenge = Challenge<BackKnobs> & { id: keyof typeof SEEDS };

export const run = (id: keyof typeof SEEDS, { rate, ...bug }: BackKnobs) => outcome(bug, rate, SEEDS[id]);
/** The same training with the backward pass written right. */
export const right = (id: keyof typeof SEEDS, rate: number) => outcome(RIGHT, rate, SEEDS[id]);

function trained(late: number, reference: number): string {
  if (late > constantLoss(POINTS)) return tr("le réseau finit moins bien que s’il répondait toujours pareil", "the network ends up worse than if it always gave the same answer");
  if (Math.max(late / reference, reference / late) < CLOSE) return tr("la perte finit pourtant presque comme avec le calcul juste", "yet the loss ends up almost the same as with the correct calculation");
  if (late < reference) return tr(`la perte est pourtant ${timesText(late, reference)} qu’avec le calcul juste`, `yet the loss is ${timesText(late, reference)} than with the correct calculation`);
  return tr(`la perte finit ${timesText(late, reference)} qu’avec le calcul juste`, `the loss ends up ${timesText(late, reference)} than with the correct calculation`);
}

function judge(id: keyof typeof SEEDS, knobs: BackKnobs) {
  const { late, check } = run(id, knobs);
  const reference = right(id, knobs.rate).late;
  const met = check < AGREE;
  return {
    measure: [tr("Écart avec la vérification", "Gap with the check"), powers(check)] as [string, string],
    figures: [
      [tr(`Perte, ${LATE} dernières époques`, `Loss, last ${LATE} epochs`), powers(late)],
      [tr("Avec le calcul juste", "With the correct calculation"), powers(reference)],
      [tr("Perte d’une réponse toujours identique", "Loss of an always identical answer"), powers(constantLoss(POINTS))],
    ] as [string, string][],
    repaired: met,
    status: repaired(met, tr("les pentes du retour sont celles qu’on mesure en bougeant chaque poids.", "the slopes of the backward pass are those measured by nudging each weight."),
      tr(`le retour et la mesure ne s’accordent pas, et ${trained(late, reference)}.`, `the backward pass and the measurement disagree, and ${trained(late, reference)}.`)),
  };
}

const goal = tr("Faites coïncider le retour avec la mesure : un écart sous 10⁻⁶ de la plus grande pente mesurée, sur le deuxième mini-lot.", "Make the backward pass match the measurement: a gap under 10⁻⁶ of the largest measured slope, on the second mini-batch.");
const told = (id: keyof typeof SEEDS) => ({ here: run(id, BROKEN[id]), good: right(id, BROKEN[id].rate) });

export const BACK_CHALLENGES: BackChallenge[] = [
  {
    id: "slope",
    name: tr("La pente oubliée", "The forgotten slope"),
    goal,
    broken: BROKEN.slope,
    story: () => {
      const { here, good } = told("slope");
      return tr(
        `Ce retour saute g′(z) : l’erreur traverse tous les neurones cachés, éteints compris. La perte descend quand même, mais finit à ${powers(here.late)} : une valeur ${timesText(here.late, good.late)} qu’avec le calcul juste (${powers(good.late)}).`,
        `This backward pass skips g′(z): the error flows through every hidden neuron, switched-off ones included. The loss still goes down, but ends at ${powers(here.late)}: a value ${timesText(here.late, good.late)} than with the correct calculation (${powers(good.late)}).`,
      );
    },
    judge: (k) => judge("slope", k),
  },
  {
    id: "early",
    name: tr("Corrigé trop tôt", "Corrected too early"),
    goal,
    broken: BROKEN.early,
    story: () => {
      const { here, good } = told("early");
      return tr(
        `Les poids de sortie font leur pas dès que leur pente est connue, puis l’erreur repasse par eux, déjà changés. La perte finit à ${powers(here.late)}, et à ${powers(good.late)} avec le calcul juste : rien ne se voit. La vérification, elle, mesure un écart de ${powers(here.check)}.`,
        `The output weights take their step as soon as their slope is known, then the error flows back through them, already changed. The loss ends at ${powers(here.late)}, and at ${powers(good.late)} with the correct calculation: nothing shows. The check, though, measures a gap of ${powers(here.check)}.`,
      );
    },
    judge: (k) => judge("early", k),
  },
  {
    id: "reset",
    name: tr("Les pentes qui s’accumulent", "The slopes that pile up"),
    goal,
    broken: BROKEN.reset,
    story: () => {
      const { here } = told("reset");
      return tr(
        `Les pentes ne sont jamais remises à zéro : chaque pas ajoute les siennes à toutes les précédentes. La perte finit à ${powers(here.late)}, au-dessus de celle d’une réponse toujours identique (${powers(constantLoss(POINTS))}).`,
        `The slopes are never reset to zero: each step adds its own to all the previous ones. The loss ends at ${powers(here.late)}, above that of an always identical answer (${powers(constantLoss(POINTS))}).`,
      );
    },
    judge: (k) => judge("reset", k),
  },
];
