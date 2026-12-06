import { repaired, type Challenge } from "../challenge";
import { euros, fr, missedBy } from "../format";
import {
  bestLine, FAMILY_NAMES, INPUT_NAMES, lineError, predict, SIZES, trainHomes, trial, view,
  type Degree, type Input,
} from "../demos/model";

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
const percent = (v: number) => `${fr(v * 100, 0)} %`;
const range = `${SIZES[0]} à ${SIZES[1]} m²`;

const floor = (): { line: ReturnType<typeof bestLine>; error: number } => {
  const line = bestLine(view(trainHomes()));
  return { line, error: lineError(line) };
};

const hand: ModelChallenge = {
  id: "hand",
  name: "Deux boutons qui se tiennent",
  goal: `Réglez la pente et le départ à la main pour que la droite se trompe de moins de ${percent(HAND_TOLERANCE)} de plus que le meilleur réglage.`,
  broken: { ...KNOBS, slope: 12, start: 300 },
  story: () => {
    const { error } = floor();
    return `Réglée à la main, la droite (une pente de ${fr(KNOBS.slope, 1)} € par m² et un départ de ${fr(KNOBS.start, 0)} €) se trompe de ${euros(lineError(KNOBS))} en moyenne sur les 14 logements, quand le meilleur réglage se trompe de ${euros(error)}. Chaque bouton, seul, n’arrange rien : une pente plus raide appelle un départ plus bas, et les deux se règlent ensemble.`;
  },
  judge: (k) => {
    const { error: best } = floor();
    const here = lineError(k);
    const gap = here / best - 1;
    const met = gap <= HAND_TOLERANCE;
    return {
      measure: ["Erreur sur les 14 logements", euros(here)],
      figures: [["Meilleur réglage", euros(best)], ["Écart avec le meilleur", `${gap < 0.005 ? "0" : fr(gap * 100, 0)} %`], ["Pente et départ", `${fr(k.slope, 1)} € par m², ${fr(k.start, 0)} €`]],
      repaired: met,
      status: repaired(met,
        `avec une pente de ${fr(k.slope, 1)} € par m² et un départ de ${fr(k.start, 0)} €, la droite se trompe de ${euros(here)}, à ${fr(Math.max(0, gap) * 100, 0)} % du meilleur réglage (${euros(best)}). Deux boutons se règlent à la main ; avec dix, ce serait déjà le travail d’un algorithme.`,
        `avec une pente de ${fr(k.slope, 1)} € par m² et un départ de ${fr(k.start, 0)} €, la droite se trompe de ${euros(here)}, ${fr(gap * 100, 0)} % de plus que le meilleur réglage (${euros(best)}). Corrigez un bouton, puis l’autre, en gardant la droite proche du milieu du nuage.`),
    };
  },
};

const worse: ModelChallenge = {
  id: "worse",
  name: "Pire que ne rien faire",
  goal: `Choisissez ce que la règle regarde et combien de boutons elle a pour qu’elle enlève au moins ${percent(USEFUL_GAIN)} de l’erreur de la réponse la plus simple, sur des logements nouveaux.`,
  broken: { ...KNOBS, input: "street", degree: 7 },
  story: () => {
    const t = trial(7, "street");
    return `Une courbe à huit boutons, qui regarde le numéro de la rue : sur les 14 logements vus elle ne se trompe que de ${euros(t.train)}, mieux que la réponse la plus simple. Mais sur des logements nouveaux, ${euros(t.fresh)}, contre ${euros(t.baseline)} pour la moyenne des loyers. Le numéro de la rue ne dit rien du loyer ; la courbe a appris le hasard.`;
  },
  judge: (k) => {
    const t = trial(k.degree, k.input);
    const share = t.fresh / t.baseline;
    const met = share <= 1 - USEFUL_GAIN;
    const what = INPUT_NAMES[k.input];
    return {
      measure: ["Erreur sur des logements nouveaux", euros(t.fresh)],
      figures: [["Réponse la plus simple", euros(t.baseline)], ["Part de l’erreur de la réponse simple", percent(share)], ["Erreur sur les logements vus", euros(t.train)]],
      repaired: met,
      status: repaired(met,
        `en regardant ${what}, avec ${FAMILY_NAMES[k.degree]}, la règle se trompe de ${euros(t.fresh)} sur des logements nouveaux, ${percent(share)} de l’erreur de la réponse la plus simple (${euros(t.baseline)}) : elle gagne quelque chose.`,
        k.degree === 0 ? `une constante est la réponse la plus simple elle-même : ${euros(t.fresh)}, pas un euro de gagné. Il faut lui donner de quoi s’appuyer.`
          : k.input === "street" ? `le numéro de la rue ne dit rien du loyer : ${euros(t.fresh)} sur des logements nouveaux, ${percent(share)} de l’erreur de la réponse la plus simple (${euros(t.baseline)}). Aucun nombre de boutons n’en tire de l’information qui n’y est pas.`
            : `${FAMILY_NAMES[k.degree]} sur ${what} ne gagne que ${percent(1 - share)} de l’erreur de la réponse simple (${euros(t.baseline)}).`),
    };
  },
};

const far: ModelChallenge = {
  id: "far",
  name: "Loin des logements vus",
  goal: `Que la règle annonce un loyer à moins de ${percent(FAR_TOLERANCE)} du loyer moyen réel d’un logement de cette surface.`,
  broken: { ...KNOBS, degree: 7, size: 160 },
  story: () => {
    const p = predict(7, 160);
    return `À 160 m², la courbe à huit boutons annonce ${euros(p.said)} par mois, quand un tel logement se loue ${euros(p.real)} en moyenne. Elle n’a vu que des surfaces de ${range} : au-delà, rien ne la tient, et un polynôme d’un degré élevé part vite très haut ou très bas.`;
  },
  judge: (k) => {
    const p = predict(k.degree, k.size);
    const miss = Math.abs(p.said - p.real) / p.real;
    const met = miss <= FAR_TOLERANCE;
    const where = `${k.size} m²`;
    return {
      measure: ["Loyer annoncé", euros(p.said)],
      figures: [["Loyer moyen réel", euros(p.real)], ["Écart", missedBy(p.said, p.real)], ["Surfaces vues", range]],
      repaired: met,
      status: repaired(met,
        p.inside ? `à ${where}, dans les surfaces vues, la règle annonce ${euros(p.said)} pour un loyer moyen réel de ${euros(p.real)} : une règle ne répond bien que près de ce qu’elle a appris.`
          : `à ${where}, la règle annonce ${euros(p.said)} pour ${euros(p.real)} en réalité, mais ${where} sort déjà des surfaces vues (${range}) : elle tombe juste, rien ne le garantissait. Plus loin, l’écart grandit.`,
        p.inside ? `même à ${where}, dans les surfaces vues, ${FAMILY_NAMES[k.degree]} annonce ${euros(p.said)} pour ${euros(p.real)} : ${k.degree === 0 ? "elle répond la même chose à toutes les surfaces" : "ses boutons ont suivi le hasard"}.`
          : `à ${where}, hors des surfaces vues (${range}), la règle annonce ${euros(p.said)} pour ${euros(p.real)} en réalité, ${missedBy(p.said, p.real)} d’écart : plus on s’éloigne de ce qu’elle a vu, plus elle s’égare. Rapprochez-vous des surfaces vues.`),
    };
  },
};

export const MODEL_CHALLENGES: ModelChallenge[] = [hand, worse, far];
