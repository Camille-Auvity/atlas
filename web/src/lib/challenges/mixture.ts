import { repaired, type Challenge } from "../challenge";
import { fr, thousandths } from "../format";
import { agreement } from "../demos/kmeans";
import {
  aloneGroups, axes, bestOf, collapsed, em, labelsOf, mixedGroups, selection, startFrom, TINY,
  type Choice, type Fit,
} from "../demos/mixture";

// Three ways a mixture goes wrong: an unlucky start that stops on a poor fit, a number of
// components chosen by the likelihood, which only rises, and a component that shrinks onto
// one point. Each starts broken and is repaired with the number of starts, of components or
// the floor under the variances; whether it is repaired is computed from the fit.

export type MixtureKnobs = { starts: number; k: number; floor: number };
export type MixtureId = "start" | "many" | "collapse";
export type MixtureChallenge = Challenge<MixtureKnobs> & { id: MixtureId };

/** The first seed of the starts: this one, tried alone, stops on a poor fit. */
export const UNLUCKY = 16;
export const STARTS = [1, 3, 10];
export const FLOORS = [TINY, 1e-4, 1e-3, 1e-2];
/** The gap in BIC under which a number of components counts as one the criterion accepts. */
export const BIC_TOLERANCE = 10;
/** The share of real points a mixture must put in their group to count as having found both groups. */
export const GROUPS_FOUND = 0.97;

export const MIXED = mixedGroups(3);
export const ALONE = aloneGroups(3);
/** The stray point and the two real groups' first points: where the three components start. */
const ALONE_START = startFrom([ALONE.points[0], ALONE.points[20], ALONE.points[ALONE.points.length - 1]]);

const percent = (v: number) => `${fr(v * 100, 0)} %`;
/** A floor as one writes it: 0,000001, 0,0001, 0,001, 0,01. */
export const floorName = (floor: number): string => `0,${"0".repeat(Math.round(-Math.log10(floor)) - 1)}1`;
const KNOBS: MixtureKnobs = { starts: 1, k: 3, floor: TINY };

/** The fit of the unlucky start, and of the best of ten starts from the first seed, which is the reference. */
export const startFit = (starts: number): Fit => bestOf(MIXED.points, 3, "full", TINY, starts, UNLUCKY);
let top: Fit | undefined;
export const topFit = (): Fit => (top ??= bestOf(MIXED.points, 3, "full", TINY, 10, 1));

let choices: Choice[] | undefined;
/** BIC and the log-likelihood of the best fit for each number of components. */
export const choicesOf = (): Choice[] => (choices ??= selection(MIXED.points));

/** The three components started on the stray point and the two groups, fitted with the given floor. */
export const aloneFit = (floor: number): Fit => em(ALONE.points, ALONE_START, "full", floor);
const real = ALONE.truth.slice(0, -1);
export const groupsFound = (fit: Fit): number => agreement(labelsOf(fit.resp).slice(0, -1), real);

const start: MixtureChallenge = {
  id: "start",
  name: "Un mauvais départ",
  goal: "Faites arriver l’algorithme au meilleur ajustement : celui que trouvent dix départs au hasard.",
  broken: { ...KNOBS, starts: 1 },
  story: () => {
    const f = startFit(1);
    const t = topFit();
    return `Un seul départ, tiré au hasard, et l’algorithme s’arrête à une log-vraisemblance de ${fr(f.loglik, 1)}, quand le meilleur de dix départs atteint ${fr(t.loglik, 1)}. Deux composantes se sont partagé un même groupe, et une seule couvre les deux autres : EM ne cesse de monter, mais vers le sommet le plus proche de son départ.`;
  },
  judge: (k) => {
    const f = startFit(k.starts);
    const t = topFit();
    const met = f.loglik > t.loglik - 1;
    return {
      measure: ["Log-vraisemblance", fr(f.loglik, 1)],
      figures: [["Meilleur de dix départs", fr(t.loglik, 1)], ["Points dans leur vrai groupe", percent(agreement(labelsOf(f.resp), MIXED.truth))], ["Départs essayés", String(k.starts)]],
      repaired: met,
      status: repaired(met,
        `parmi ${k.starts} départs, le meilleur ajustement est gardé : ${fr(f.loglik, 1)}. Rien ne garantit que le meilleur des départs essayés soit le meilleur de tous ; plus on en essaie, plus on s’en approche.`,
        k.starts === 1 ? "un seul départ, et il ne dépend que du hasard : si les centres de départ sont mal placés, EM s’arrête sur un sommet moins haut sans le savoir."
          : `parmi ${k.starts} départs, aucun n’a atteint le meilleur ajustement (${fr(f.loglik, 1)} contre ${fr(t.loglik, 1)}) : essayez-en davantage.`),
    };
  },
};

const many: MixtureChallenge = {
  id: "many",
  name: "Trop de composantes",
  goal: `Choisissez le nombre de composantes que retient le critère BIC, à ${BIC_TOLERANCE} près.`,
  broken: { ...KNOBS, k: 7 },
  story: () => {
    const c = choicesOf();
    const seven = c[6];
    const three = c[2];
    return `Avec 7 composantes, la log-vraisemblance est de ${fr(seven.loglik, 1)}, au-dessus des ${fr(three.loglik, 1)} de 3 composantes : elle ne peut que monter quand on ajoute des composantes. Mais chacune coûte 5 paramètres de plus, et le critère BIC est à ${fr(seven.bic, 0)}, contre ${fr(three.bic, 0)} avec 3.`;
  },
  judge: (k) => {
    const c = choicesOf();
    const here = c[k.k - 1];
    const lowest = c.reduce((a, b) => (b.bic < a.bic ? b : a));
    const met = here.bic <= lowest.bic + BIC_TOLERANCE;
    return {
      measure: ["Critère BIC", fr(here.bic, 0)],
      figures: [["Log-vraisemblance", fr(here.loglik, 1)], [`Meilleur BIC (${lowest.k} composantes)`, fr(lowest.bic, 0)], ["Composantes", String(k.k)]],
      repaired: met,
      status: repaired(met,
        `avec ${k.k} composantes, BIC est à ${fr(here.bic, 0)} : plus bas, il n’y en a pas. La log-vraisemblance continue de monter avec k ; BIC, qui retire un prix par paramètre, remonte.`,
        k.k < lowest.k ? `avec ${k.k} composantes, deux groupes sont fondus en un : BIC est à ${fr(here.bic, 0)}, nettement plus haut que ${fr(lowest.bic, 0)}.`
          : `avec ${k.k} composantes, la log-vraisemblance gagne ${fr(here.loglik - c[lowest.k - 1].loglik, 1)} sur ${lowest.k}, mais chaque composante en plus coûte 5 paramètres : BIC est à ${fr(here.bic, 0)}.`),
    };
  },
};

const collapse: MixtureChallenge = {
  id: "collapse",
  name: "Une composante qui s’effondre",
  goal: `Que plus aucune composante ne tienne sur un seul point, et que les deux vrais groupes soient retrouvés (au plus un point mal rangé sur ${real.length}).`,
  broken: { ...KNOBS, floor: TINY },
  story: () => {
    const f = aloneFit(TINY);
    const narrow = Math.min(...f.comps.map((c) => axes(c).short));
    return `Une composante est partie sur l’observation isolée. Elle n’a qu’elle à décrire : sa variance tombe à presque rien (écart-type ${thousandths(narrow)}), sa densité à cet endroit devient énorme, et la log-vraisemblance monte à ${fr(f.loglik, 1)}. L’algorithme y voit un progrès ; c’est une composante inutile.`;
  },
  judge: (k) => {
    const f = aloneFit(k.floor);
    const found = groupsFound(f);
    const stuck = collapsed(f.comps);
    const met = stuck === 0 && found >= GROUPS_FOUND;
    const narrow = Math.min(...f.comps.map((c) => axes(c).short));
    return {
      measure: ["Composantes sur un seul point", String(stuck)],
      figures: [["Log-vraisemblance", fr(f.loglik, 1)], ["Écart-type de la plus étroite", thousandths(narrow)], ["Points des vrais groupes bien rangés", percent(found)]],
      repaired: met,
      status: repaired(met,
        `avec ${floorName(k.floor)} ajouté aux variances, la composante de l’observation isolée garde une largeur (${thousandths(narrow)}) et les deux groupes restent distincts. Le plancher est un compromis : assez haut pour empêcher l’effondrement, assez bas pour ne pas gonfler les vrais groupes.`,
        stuck > 0 ? `avec ${floorName(k.floor)} ajouté aux variances, la composante de l’observation isolée reste étroite (écart-type ${thousandths(narrow)}) : le plancher est trop bas pour la retenir.`
          : `avec ${floorName(k.floor)} ajouté aux variances, plus rien ne s’effondre, mais les deux vrais groupes, trop élargis, se fondent : ${percent(found)} des points bien rangés.`),
    };
  },
};

export const MIXTURE_CHALLENGES: MixtureChallenge[] = [start, many, collapse];
