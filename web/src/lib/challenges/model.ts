import { repaired, type Challenge } from "../challenge";
import { euros, money, num, missedBy, percentOf } from "../format";
import { tr } from "../i18n";
import {
  bestLine, lineError, predict, SIZES, trainHomes, trial, view,
  type Degree, type Input,
} from "../demos/model";

/** What the reader sees for the families of rules and for what a rule looks at (the demo holds them in French). */
export const FAMILY_NAMES: Record<Degree, string> = {
  0: tr("une constante", "a constant"), 1: tr("une droite", "a line"), 2: tr("une parabole", "a parabola"), 7: tr("une courbe à huit boutons", "an eight-knob curve"),
};
export const INPUT_NAMES: Record<Input, string> = { size: tr("la surface", "the area"), street: tr("le numéro de la rue", "the street number") };

// Three ways a rule with knobs goes wrong: two knobs set by hand that do not go together, a rule
// that looks at something that does not help and does worse than no rule at all, and a rule asked
// about a flat unlike any it has seen. Each starts broken; whether it is repaired is computed.

export type ModelKnobs = { slope: number; start: number; input: Input; degree: Degree; size: number };
export type ModelId = "hand" | "worse" | "far";
export type ModelChallenge = Challenge<ModelKnobs> & { id: ModelId };

/** How close to the best setting of the knobs a hand-set line must get, as a share of its error. */
export const HAND_TOLERANCE = 0.05;
/** How much of the simplest answer's error a rule must take away to count as useful. */
export const USEFUL_GAIN = 0.2;
/** How far from the real mean rent a prediction may be, as a share of it. */
export const FAR_TOLERANCE = 0.1;

const KNOBS: ModelKnobs = { slope: 12, start: 300, input: "size", degree: 1, size: 60 };
export const percent = (v: number) => percentOf(v);
export const range = tr(`${SIZES[0]} à ${SIZES[1]} m²`, `${SIZES[0]} to ${SIZES[1]} m²`);

/** A slope in euros per square meter. */
export const perM2 = (v: number) => tr(`${num(v, 1)} € par m²`, `${money(num(v, 1))} per m²`);

const floor = (): { line: ReturnType<typeof bestLine>; error: number } => {
  const line = bestLine(view(trainHomes()));
  return { line, error: lineError(line) };
};

const hand: ModelChallenge = {
  id: "hand",
  name: tr("Deux boutons qui se tiennent", "Two knobs that depend on each other"),
  goal: tr(`Réglez la pente et le départ à la main pour que la droite se trompe de moins de ${percent(HAND_TOLERANCE)} de plus que le meilleur réglage.`,
    `Set the slope and the intercept by hand so that the line is off by less than ${percent(HAND_TOLERANCE)} more than the best setting.`),
  broken: { ...KNOBS, slope: 12, start: 300 },
  story: () => {
    const { error } = floor();
    return tr(`Réglée à la main, la droite (une pente de ${perM2(KNOBS.slope)} et un départ de ${euros(KNOBS.start)}) se trompe de ${euros(lineError(KNOBS))} en moyenne sur les 14 logements, quand le meilleur réglage se trompe de ${euros(error)}. Chaque bouton, seul, n’arrange rien : une pente plus raide appelle un départ plus bas, et les deux se règlent ensemble.`,
      `Set by hand, the line (a slope of ${perM2(KNOBS.slope)} and an intercept of ${euros(KNOBS.start)}) is off by ${euros(lineError(KNOBS))} on average over the 14 apartments, while the best setting is off by ${euros(error)}. Neither knob fixes anything on its own: a steeper slope calls for a lower intercept, and the two are set together.`);
  },
  judge: (k) => {
    const { error: best } = floor();
    const here = lineError(k);
    const gap = here / best - 1;
    const met = gap <= HAND_TOLERANCE;
    return {
      measure: [tr("Erreur sur les 14 logements", "Error on the 14 apartments"), euros(here)],
      figures: [[tr("Meilleur réglage", "Best setting"), euros(best)], [tr("Écart avec le meilleur", "Gap to the best"), gap < 0.005 ? percentOf(0) : percent(gap)], [tr("Pente et départ", "Slope and intercept"), tr(`${perM2(k.slope)}, ${euros(k.start)}`, `${perM2(k.slope)}, ${euros(k.start)}`)]],
      repaired: met,
      status: repaired(met,
        tr(`avec une pente de ${perM2(k.slope)} et un départ de ${euros(k.start)}, la droite se trompe de ${euros(here)}, à ${percent(Math.max(0, gap))} du meilleur réglage (${euros(best)}). Deux boutons se règlent à la main ; avec dix, ce serait déjà le travail d’un algorithme.`,
          `with a slope of ${perM2(k.slope)} and an intercept of ${euros(k.start)}, the line is off by ${euros(here)}, within ${percent(Math.max(0, gap))} of the best setting (${euros(best)}). Two knobs can be set by hand; with ten, it would already be a job for an algorithm.`),
        tr(`avec une pente de ${perM2(k.slope)} et un départ de ${euros(k.start)}, la droite se trompe de ${euros(here)}, ${percent(gap)} de plus que le meilleur réglage (${euros(best)}). Corrigez un bouton, puis l’autre, en gardant la droite proche du milieu du nuage.`,
          `with a slope of ${perM2(k.slope)} and an intercept of ${euros(k.start)}, the line is off by ${euros(here)}, ${percent(gap)} more than the best setting (${euros(best)}). Fix one knob, then the other, keeping the line close to the middle of the cloud.`)),
    };
  },
};

const worse: ModelChallenge = {
  id: "worse",
  name: tr("Pire que ne rien faire", "Worse than doing nothing"),
  goal: tr(`Choisissez ce que la règle regarde et combien de boutons elle a pour qu’elle enlève au moins ${percent(USEFUL_GAIN)} de l’erreur de la réponse la plus simple, sur des logements nouveaux.`,
    `Choose what the rule looks at and how many knobs it has so that it removes at least ${percent(USEFUL_GAIN)} of the error of the simplest answer, on new apartments.`),
  broken: { ...KNOBS, input: "street", degree: 7 },
  story: () => {
    const t = trial(7, "street");
    return tr(`Une courbe à huit boutons, qui regarde le numéro de la rue : sur les 14 logements vus elle ne se trompe que de ${euros(t.train)}, mieux que la réponse la plus simple. Mais sur des logements nouveaux, ${euros(t.fresh)}, contre ${euros(t.baseline)} pour la moyenne des loyers. Le numéro de la rue ne dit rien du loyer ; la courbe a appris le hasard.`,
      `An eight-knob curve that looks at the street number: on the 14 apartments it has seen it is off by only ${euros(t.train)}, better than the simplest answer. But on new apartments, ${euros(t.fresh)}, against ${euros(t.baseline)} for the average rent. The street number says nothing about the rent; the curve has learned chance.`);
  },
  judge: (k) => {
    const t = trial(k.degree, k.input);
    const share = t.fresh / t.baseline;
    const met = share <= 1 - USEFUL_GAIN;
    const what = INPUT_NAMES[k.input];
    return {
      measure: [tr("Erreur sur des logements nouveaux", "Error on new apartments"), euros(t.fresh)],
      figures: [[tr("Réponse la plus simple", "Simplest answer"), euros(t.baseline)], [tr("Part de l’erreur de la réponse simple", "Share of the simple answer’s error"), percent(share)], [tr("Erreur sur les logements vus", "Error on the apartments seen"), euros(t.train)]],
      repaired: met,
      status: repaired(met,
        tr(`en regardant ${what}, avec ${FAMILY_NAMES[k.degree]}, la règle se trompe de ${euros(t.fresh)} sur des logements nouveaux, ${percent(share)} de l’erreur de la réponse la plus simple (${euros(t.baseline)}) : elle gagne quelque chose.`,
          `looking at ${what}, with ${FAMILY_NAMES[k.degree]}, the rule is off by ${euros(t.fresh)} on new apartments, ${percent(share)} of the simplest answer’s error (${euros(t.baseline)}): it gains something.`),
        k.degree === 0 ? tr(`une constante est la réponse la plus simple elle-même : ${euros(t.fresh)}, pas un euro de gagné. Il faut lui donner de quoi s’appuyer.`, `a constant is the simplest answer itself: ${euros(t.fresh)}, not a euro gained. It needs something to lean on.`)
          : k.input === "street" ? tr(`le numéro de la rue ne dit rien du loyer : ${euros(t.fresh)} sur des logements nouveaux, ${percent(share)} de l’erreur de la réponse la plus simple (${euros(t.baseline)}). Aucun nombre de boutons n’en tire de l’information qui n’y est pas.`,
            `the street number says nothing about the rent: ${euros(t.fresh)} on new apartments, ${percent(share)} of the simplest answer’s error (${euros(t.baseline)}). No number of knobs draws out information that is not there.`)
            : tr(`${FAMILY_NAMES[k.degree]} sur ${what} ne gagne que ${percent(1 - share)} de l’erreur de la réponse simple (${euros(t.baseline)}).`,
              `${FAMILY_NAMES[k.degree]} on ${what} gains only ${percent(1 - share)} of the simple answer’s error (${euros(t.baseline)}).`)),
    };
  },
};

const far: ModelChallenge = {
  id: "far",
  name: tr("Loin des logements vus", "Far from the apartments seen"),
  goal: tr(`Que la règle annonce un loyer à moins de ${percent(FAR_TOLERANCE)} du loyer moyen réel d’un logement de cette surface.`,
    `Have the rule announce a rent within ${percent(FAR_TOLERANCE)} of the real average rent of an apartment of this area.`),
  broken: { ...KNOBS, degree: 7, size: 160 },
  story: () => {
    const p = predict(7, 160);
    return tr(`À 160 m², la courbe à huit boutons annonce ${euros(p.said)} par mois, quand un tel logement se loue ${euros(p.real)} en moyenne. Elle n’a vu que des surfaces de ${range} : au-delà, rien ne la tient, et un polynôme d’un degré élevé part vite très haut ou très bas.`,
      `At 160 m², the eight-knob curve announces ${euros(p.said)} a month, when such an apartment rents for ${euros(p.real)} on average. It has only seen areas of ${range}: beyond that, nothing holds it, and a high-degree polynomial quickly shoots very high or very low.`);
  },
  judge: (k) => {
    const p = predict(k.degree, k.size);
    const miss = Math.abs(p.said - p.real) / p.real;
    const met = miss <= FAR_TOLERANCE;
    const where = `${k.size} m²`;
    return {
      measure: [tr("Loyer annoncé", "Rent announced"), euros(p.said)],
      figures: [[tr("Loyer moyen réel", "Real average rent"), euros(p.real)], [tr("Écart", "Gap"), missedBy(p.said, p.real)], [tr("Surfaces vues", "Areas seen"), range]],
      repaired: met,
      status: repaired(met,
        p.inside ? tr(`à ${where}, dans les surfaces vues, la règle annonce ${euros(p.said)} pour un loyer moyen réel de ${euros(p.real)} : une règle ne répond bien que près de ce qu’elle a appris.`,
          `at ${where}, within the areas seen, the rule announces ${euros(p.said)} for a real average rent of ${euros(p.real)}: a rule only answers well near what it has learned.`)
          : tr(`à ${where}, la règle annonce ${euros(p.said)} pour ${euros(p.real)} en réalité, mais ${where} sort déjà des surfaces vues (${range}) : elle tombe juste, rien ne le garantissait. Plus loin, l’écart grandit.`,
            `at ${where}, the rule announces ${euros(p.said)} for ${euros(p.real)} in reality, but ${where} is already outside the areas seen (${range}): it lands close, nothing guaranteed it. Further out, the gap grows.`),
        p.inside ? tr(`même à ${where}, dans les surfaces vues, ${FAMILY_NAMES[k.degree]} annonce ${euros(p.said)} pour ${euros(p.real)} : ${k.degree === 0 ? "elle répond la même chose à toutes les surfaces" : "ses boutons ont suivi le hasard"}.`,
          `even at ${where}, within the areas seen, ${FAMILY_NAMES[k.degree]} announces ${euros(p.said)} for ${euros(p.real)}: ${k.degree === 0 ? "it gives the same answer for every area" : "its knobs followed chance"}.`)
          : tr(`à ${where}, hors des surfaces vues (${range}), la règle annonce ${euros(p.said)} pour ${euros(p.real)} en réalité, ${missedBy(p.said, p.real)} d’écart : plus on s’éloigne de ce qu’elle a vu, plus elle s’égare. Rapprochez-vous des surfaces vues.`,
            `at ${where}, outside the areas seen (${range}), the rule announces ${euros(p.said)} for ${euros(p.real)} in reality, ${missedBy(p.said, p.real)} off: the further you move from what it has seen, the more it strays. Move closer to the areas seen.`)),
    };
  },
};

export const MODEL_CHALLENGES: ModelChallenge[] = [hand, worse, far];
