import { repaired, type Challenge } from "../challenge";
import { num, percentOf, thousandths } from "../format";
import { LANG, tr } from "../i18n";
import { agreement } from "../demos/kmeans";
import {
  aloneGroups, axes, bestOf, collapsed, em, labelsOf, mixedGroups, selection, startFrom, TINY,
  type Choice, type Fit,
} from "../demos/mixture";
import { dmath } from "../dmath";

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

const percent = (v: number) => percentOf(v);
/** A floor as one writes it: 0,000001, 0,0001, 0,001, 0,01 (a point in English). */
export const floorName = (floor: number): string => `0${LANG === "en" ? "." : ","}${"0".repeat(Math.round(-dmath.log10(floor)) - 1)}1`;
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
  name: tr("Un mauvais départ", "A bad start"),
  goal: tr("Faites arriver l’algorithme au meilleur ajustement : celui que trouvent dix départs au hasard.", "Get the algorithm to the best fit: the one ten random starts find."),
  broken: { ...KNOBS, starts: 1 },
  story: () => {
    const f = startFit(1);
    const t = topFit();
    return tr(
      `Un seul départ, tiré au hasard, et l’algorithme s’arrête à une log-vraisemblance de ${num(f.loglik, 1)}, quand le meilleur de dix départs atteint ${num(t.loglik, 1)}. Deux composantes se sont partagé un même groupe, et une seule couvre les deux autres : EM ne cesse de monter, mais vers le sommet le plus proche de son départ.`,
      `A single start, drawn at random, and the algorithm stops at a log-likelihood of ${num(f.loglik, 1)}, while the best of ten starts reaches ${num(t.loglik, 1)}. Two components have shared one group, and a single one covers the other two: EM keeps climbing, but toward the peak nearest its start.`,
    );
  },
  judge: (k) => {
    const f = startFit(k.starts);
    const t = topFit();
    const met = f.loglik > t.loglik - 1;
    return {
      measure: [tr("Log-vraisemblance", "Log-likelihood"), num(f.loglik, 1)],
      figures: [[tr("Meilleur de dix départs", "Best of ten starts"), num(t.loglik, 1)], [tr("Points dans leur vrai groupe", "Points in their true group"), percent(agreement(labelsOf(f.resp), MIXED.truth))], [tr("Départs essayés", "Starts tried"), String(k.starts)]],
      repaired: met,
      status: repaired(met,
        tr(
          `parmi ${k.starts} départs, le meilleur ajustement est gardé : ${num(f.loglik, 1)}. Rien ne garantit que le meilleur des départs essayés soit le meilleur de tous ; plus on en essaie, plus on s’en approche.`,
          `of ${k.starts} starts, the best fit is kept: ${num(f.loglik, 1)}. Nothing guarantees that the best of the starts tried is the best of all; the more you try, the closer you get.`,
        ),
        k.starts === 1 ? tr("un seul départ, et il ne dépend que du hasard : si les centres de départ sont mal placés, EM s’arrête sur un sommet moins haut sans le savoir.", "a single start, and it depends on chance alone: if the starting centers are badly placed, EM stops on a lower peak without knowing it.")
          : tr(`parmi ${k.starts} départs, aucun n’a atteint le meilleur ajustement (${num(f.loglik, 1)} contre ${num(t.loglik, 1)}) : essayez-en davantage.`, `of ${k.starts} starts, none reached the best fit (${num(f.loglik, 1)} against ${num(t.loglik, 1)}): try more.`)),
    };
  },
};

const many: MixtureChallenge = {
  id: "many",
  name: tr("Trop de composantes", "Too many components"),
  goal: tr(`Choisissez le nombre de composantes que retient le critère BIC, à ${BIC_TOLERANCE} près.`, `Choose the number of components the BIC criterion keeps, give or take ${BIC_TOLERANCE}.`),
  broken: { ...KNOBS, k: 7 },
  story: () => {
    const c = choicesOf();
    const seven = c[6];
    const three = c[2];
    return tr(
      `Avec 7 composantes, la log-vraisemblance est de ${num(seven.loglik, 1)}, au-dessus des ${num(three.loglik, 1)} de 3 composantes : elle ne peut que monter quand on ajoute des composantes. Mais chacune coûte 5 paramètres de plus, et le critère BIC est à ${num(seven.bic, 0)}, contre ${num(three.bic, 0)} avec 3.`,
      `With 7 components, the log-likelihood is ${num(seven.loglik, 1)}, above the ${num(three.loglik, 1)} of 3 components: it can only rise as components are added. But each one costs 5 more parameters, and the BIC criterion is ${num(seven.bic, 0)}, against ${num(three.bic, 0)} with 3.`,
    );
  },
  judge: (k) => {
    const c = choicesOf();
    const here = c[k.k - 1];
    const lowest = c.reduce((a, b) => (b.bic < a.bic ? b : a));
    const met = here.bic <= lowest.bic + BIC_TOLERANCE;
    return {
      measure: [tr("Critère BIC", "BIC criterion"), num(here.bic, 0)],
      figures: [[tr("Log-vraisemblance", "Log-likelihood"), num(here.loglik, 1)], [tr(`Meilleur BIC (${lowest.k} composantes)`, `Best BIC (${lowest.k} components)`), num(lowest.bic, 0)], [tr("Composantes", "Components"), String(k.k)]],
      repaired: met,
      status: repaired(met,
        tr(
          `avec ${k.k} composantes, BIC est à ${num(here.bic, 0)} : plus bas, il n’y en a pas. La log-vraisemblance continue de monter avec k ; BIC, qui retire un prix par paramètre, remonte.`,
          `with ${k.k} ${k.k === 1 ? "component" : "components"}, BIC is ${num(here.bic, 0)}: there is none lower. The log-likelihood keeps rising with k; BIC, which charges a price per parameter, rises again.`,
        ),
        k.k < lowest.k ? tr(`avec ${k.k} composantes, deux groupes sont fondus en un : BIC est à ${num(here.bic, 0)}, nettement plus haut que ${num(lowest.bic, 0)}.`, `with ${k.k} ${k.k === 1 ? "component" : "components"}, two groups are merged into one: BIC is ${num(here.bic, 0)}, well above ${num(lowest.bic, 0)}.`)
          : tr(`avec ${k.k} composantes, la log-vraisemblance gagne ${num(here.loglik - c[lowest.k - 1].loglik, 1)} sur ${lowest.k}, mais chaque composante en plus coûte 5 paramètres : BIC est à ${num(here.bic, 0)}.`, `with ${k.k} components, the log-likelihood gains ${num(here.loglik - c[lowest.k - 1].loglik, 1)} over ${lowest.k}, but each extra component costs 5 parameters: BIC is ${num(here.bic, 0)}.`)),
    };
  },
};

const collapse: MixtureChallenge = {
  id: "collapse",
  name: tr("Une composante qui s’effondre", "A component that collapses"),
  goal: tr(`Que plus aucune composante ne tienne sur un seul point, et que les deux vrais groupes soient retrouvés (au plus un point mal rangé sur ${real.length}).`, `Make sure no component sits on a single point any more, and that the two real groups are found (at most one misplaced point out of ${real.length}).`),
  broken: { ...KNOBS, floor: TINY },
  story: () => {
    const f = aloneFit(TINY);
    const narrow = Math.min(...f.comps.map((c) => axes(c).short));
    return tr(
      `Une composante est partie sur l’observation isolée. Elle n’a qu’elle à décrire : sa variance tombe à presque rien (écart-type ${thousandths(narrow)}), sa densité à cet endroit devient énorme, et la log-vraisemblance monte à ${num(f.loglik, 1)}. L’algorithme y voit un progrès ; c’est une composante inutile.`,
      `A component has gone onto the isolated observation. It has only that one point to describe: its variance falls to almost nothing (standard deviation ${thousandths(narrow)}), its density there becomes huge, and the log-likelihood rises to ${num(f.loglik, 1)}. The algorithm sees progress; it is a useless component.`,
    );
  },
  judge: (k) => {
    const f = aloneFit(k.floor);
    const found = groupsFound(f);
    const stuck = collapsed(f.comps);
    const met = stuck === 0 && found >= GROUPS_FOUND;
    const narrow = Math.min(...f.comps.map((c) => axes(c).short));
    return {
      measure: [tr("Composantes sur un seul point", "Components on a single point"), String(stuck)],
      figures: [[tr("Log-vraisemblance", "Log-likelihood"), num(f.loglik, 1)], [tr("Écart-type de la plus étroite", "Standard deviation of the narrowest"), thousandths(narrow)], [tr("Points des vrais groupes bien rangés", "Points of the real groups placed right"), percent(found)]],
      repaired: met,
      status: repaired(met,
        tr(
          `avec ${floorName(k.floor)} ajouté aux variances, la composante de l’observation isolée garde une largeur (${thousandths(narrow)}) et les deux groupes restent distincts. Le plancher est un compromis : assez haut pour empêcher l’effondrement, assez bas pour ne pas gonfler les vrais groupes.`,
          `with ${floorName(k.floor)} added to the variances, the isolated observation's component keeps a width (${thousandths(narrow)}) and the two groups stay distinct. The floor is a compromise: high enough to prevent the collapse, low enough not to inflate the real groups.`,
        ),
        stuck > 0 ? tr(`avec ${floorName(k.floor)} ajouté aux variances, la composante de l’observation isolée reste étroite (écart-type ${thousandths(narrow)}) : le plancher est trop bas pour la retenir.`, `with ${floorName(k.floor)} added to the variances, the isolated observation's component stays narrow (standard deviation ${thousandths(narrow)}): the floor is too low to hold it back.`)
          : tr(`avec ${floorName(k.floor)} ajouté aux variances, plus rien ne s’effondre, mais les deux vrais groupes, trop élargis, se fondent : ${percent(found)} des points bien rangés.`, `with ${floorName(k.floor)} added to the variances, nothing collapses any more, but the two real groups, stretched too wide, blur together: ${percent(found)} of points placed right.`)),
    };
  },
};

export const MIXTURE_CHALLENGES: MixtureChallenge[] = [start, many, collapse];
