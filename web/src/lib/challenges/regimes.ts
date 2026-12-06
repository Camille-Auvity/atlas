import { repaired, type Challenge } from "../challenge";
import {
  backtest, COURSE, duration, fatTails, filter, fit, memoryless, realTime, simulate, smooth, switches,
  type Params,
} from "../demos/regimes";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

// The regime fiche: what the page computes, and the broken detections of its second moment.

/** "model": drawn from the course's two regimes. "fat": one regime with fat tails. "short": ten years. */
export type Kind = "model" | "fat" | "short";
export type Sample = { returns: number[]; states: number[] | null };

export const MONTHS = 957;
export const SHORT = 120;
export const SIZE = 60;
/** Months shown before the isolated crash. */
export const BEFORE = 36;

export const percent = (v: number, digits = 0) => percentOf(v, digits);

export function sample(kind: Kind, seed: number): Sample {
  if (kind === "fat") return { returns: fatTails(MONTHS, seed), states: null };
  return simulate(COURSE, kind === "short" ? SHORT : MONTHS, kind === "short" ? 101 + seed : seed);
}

/** A window that opens on calm months and walks into a long turbulent spell. */
export function windowFor({ returns, states }: Sample): number {
  const marks = states ?? filter(returns, fit(returns).params).filtered.map((p) => (p > 0.5 ? 1 : 0));
  const first = returns.length > 400 ? 240 : 12;
  for (let t = first; t + 40 < returns.length; t++) {
    if (marks[t - 1] === 0 && marks.slice(t, t + 8).every((s) => s === 1)) return Math.max(0, t - 18);
  }
  return Math.max(0, Math.min(first, returns.length - SIZE));
}

/** The middle of the two calmest years, after the first twenty. */
export function quietest(turbulent: number[]): number {
  const noise = (t: number) => turbulent.slice(t - 12, t + 13).reduce((a, p) => a + p, 0);
  let found = 240;
  for (let t = 240; t + SIZE - BEFORE < turbulent.length; t++) if (noise(t) < noise(found)) found = t;
  return found;
}

export const startOf = (n: number) => (n > 400 ? 240 : 60);

/** The strategies of the course, on the months after the first twenty years. */
export function strategies(returns: number[], params: Params) {
  const from = startOf(returns.length);
  return {
    from,
    always: backtest(returns, null, from),
    smoothed: backtest(returns, smooth(returns, params), from),
    filtered: backtest(returns, filter(returns, params).filtered, from),
    live: backtest(returns, realTime(returns, from), from),
  };
}

export type View = { kind: Kind; seed: number; from: number };
export const opening = (): View => ({ kind: "model", seed: 1, from: windowFor(sample("model", 1)) });

// ---- The broken detections ----

export type RegimeKnobs = {
  memory: boolean;
  /** Which probabilities decide the position. */
  signal: "smoothed" | "filtered" | "live";
  months: number;
  /** Chance of staying turbulent from one month to the next. */
  stay: number;
};
export type RegimeId = "memory" | "future" | "short" | "crash";
export type RegimeChallenge = Challenge<RegimeKnobs> & { id: RegimeId; offers: (keyof RegimeKnobs)[] };

const BASE: RegimeKnobs = { memory: true, signal: "filtered", months: MONTHS, stay: 0.91 };
const FLICKER = 150; // changes of the more likely regime, over 957 months, that count as steady (94 with memory, 216 without)
const HONEST = 0.15; // how far above the real-time Sharpe a claimed Sharpe may sit
const CLOSE = 0.04; // distance from the course's calm persistence that counts as well estimated
const SEED = 1;
const SHORT_SEED = 102;

const memory = new Map<string, unknown>();
const remembered = <T>(key: string, make: () => T): T => {
  if (!memory.has(key)) memory.set(key, make());
  return memory.get(key) as T;
};

const ordinary = () => remembered("ordinary", () => {
  const data = sample("model", SEED);
  return { data, found: fit(data.returns).params };
});

/** The filtered regimes of the ordinary data, with or without memory. */
export function memoryRun(k: RegimeKnobs) {
  return remembered(`memory:${k.memory}`, () => {
    const { data, found } = ordinary();
    const params = k.memory ? found : memoryless(found);
    const filtered = filter(data.returns, params).filtered;
    return { returns: data.returns, filtered, changes: switches(filtered), states: data.states! };
  });
}

/** The backtest of the ordinary data, for each signal. */
export function futureRun() {
  return remembered("future", () => {
    const { data, found } = ordinary();
    return strategies(data.returns, found);
  });
}

/** The months a short history is made of. */
export const shortReturns = (months: number) => simulate(COURSE, months, SHORT_SEED).returns;

/** What the ten-year history estimates, against what the data were made with. */
export function shortRun(k: RegimeKnobs) {
  return remembered(`short:${k.months}`, () => {
    const found = fit(shortReturns(k.months)).params;
    return { found, mean: Math.abs(found.mu[0] - COURSE.mu[0]), calm: Math.abs(found.stay[0] - COURSE.stay[0]) };
  });
}

/** The isolated crash, in the calmest spell, and how long the filter keeps believing in turbulence. */
export function crashRun(k: RegimeKnobs) {
  return remembered(`crash:${k.stay}`, () => {
    const { data, found } = ordinary();
    const calm = filter(data.returns, found).filtered;
    const at = quietest(calm);
    const struck = data.returns.map((v, i) => (i === at ? -25 : v));
    const fitted = fit(struck).params;
    const params: Params = { ...fitted, stay: [fitted.stay[0], k.stay] };
    const after = filter(struck, params).filtered;
    let lasting = 0;
    while (at + lasting < after.length && after[at + lasting] > 0.5) lasting++;
    return { at, struck, fitted, after, lasting };
  });
}

/** What a short history finds, against what its data were made with. */
export const shortStory = (found: Params) =>
  tr(`${SHORT} mois seulement : la moyenne calme est estimée à ${num(found.mu[0], 2)} % par mois et la probabilité de rester calme à ${num(found.stay[0], 2)}, alors que les données sont fabriquées avec ${num(COURSE.mu[0], 2)} % et ${num(COURSE.stay[0], 3)}.`,
    `Only ${SHORT} months: the calm mean is estimated at ${num(found.mu[0], 2)}% per month and the probability of staying calm at ${num(found.stay[0], 2)}, while the data are made with ${num(COURSE.mu[0], 2)}% and ${num(COURSE.stay[0], 3)}.`);

const sharpeOf = (run: ReturnType<typeof futureRun>, signal: RegimeKnobs["signal"]) => run[signal].sharpe;

export const REGIME_CHALLENGES: RegimeChallenge[] = [
  {
    id: "memory", name: tr("Retirer la mémoire", "Removing the memory"), offers: ["memory"], broken: { ...BASE, memory: false },
    goal: tr(`Ramenez les changements de régime sous ${FLICKER} en ${MONTHS} mois.`, `Bring the regime changes under ${FLICKER} in ${MONTHS} months.`),
    story: () => {
      const [kept, lost] = [memoryRun({ ...BASE, memory: true }), memoryRun({ ...BASE, memory: false })];
      return tr(`Sans mémoire, chaque mois est tiré à neuf : le régime le plus probable change ${lost.changes} fois en ${MONTHS} mois, contre ${kept.changes} fois avec mémoire.`,
        `Without memory, every month is drawn afresh: the most likely regime changes ${lost.changes} times in ${MONTHS} months, against ${kept.changes} times with memory.`);
    },
    judge: (k) => {
      const run = memoryRun(k);
      const met = run.changes < FLICKER;
      return {
        measure: [tr("Changements de régime (filtrées)", "Regime changes (filtered)"), String(run.changes)],
        figures: [[tr("Mois", "Months"), String(MONTHS)], [tr("Mémoire", "Memory"), k.memory ? tr("avec", "with") : tr("sans", "without")]],
        repaired: met,
        status: repaired(met, tr("l’agitation dure : le régime le plus probable ne clignote plus.", "turbulence lasts: the most likely regime no longer flickers."),
          tr(`le régime le plus probable change ${run.changes} fois : sans mémoire, il clignote.`, `the most likely regime changes ${run.changes} times: without memory, it flickers.`)),
      };
    },
  },
  {
    id: "future", name: tr("Regarder le futur", "Looking at the future"), offers: ["signal"], broken: { ...BASE, signal: "smoothed" },
    goal: tr(`Annoncez un Sharpe que vous auriez pu obtenir en temps réel : au plus ${num(HONEST, 2)} au-dessus de celui des probabilités réestimées chaque année.`,
      `Report a Sharpe you could have earned in real time: at most ${num(HONEST, 2)} above that of the probabilities re-estimated every year.`),
    story: () => {
      const run = futureRun();
      return tr(`Avec les probabilités lissées, le ratio de Sharpe monte à ${num(run.smoothed.sharpe, 2)}, contre ${num(run.always.sharpe, 2)} en restant toujours investi. Mais elles utilisent les rendements futurs : en temps réel, on obtient ${num(run.live.sharpe, 2)}.`,
        `With the smoothed probabilities, the Sharpe ratio climbs to ${num(run.smoothed.sharpe, 2)}, against ${num(run.always.sharpe, 2)} when staying invested all the time. But they use future returns: in real time, you get ${num(run.live.sharpe, 2)}.`);
    },
    judge: (k) => {
      const run = futureRun();
      const claimed = sharpeOf(run, k.signal);
      const gap = claimed - run.live.sharpe;
      const met = gap <= HONEST;
      return {
        measure: [tr("Sharpe annoncé", "Sharpe reported"), num(claimed, 2)],
        figures: [[tr("Sharpe en temps réel", "Real-time Sharpe"), num(run.live.sharpe, 2)], [tr("Toujours investi", "Always invested"), num(run.always.sharpe, 2)]],
        repaired: met,
        status: repaired(met, tr("ce Sharpe ne regarde pas le futur à la date de la décision.", "this Sharpe does not look at the future at the date of the decision."),
          tr(`ce Sharpe dépasse de ${num(gap, 2)} celui qu’on obtient en temps réel : il regarde le futur.`, `this Sharpe is ${num(gap, 2)} above the one you get in real time: it looks at the future.`)),
      };
    },
  },
  {
    id: "short", name: tr("Très peu d’histoire", "Very little history"), offers: ["months"], broken: { ...BASE, months: SHORT },
    goal: tr(`Estimez la persistance du calme à moins de ${num(CLOSE, 2)} de la vraie valeur, ${num(COURSE.stay[0], 3)}.`,
      `Estimate the persistence of calm to within ${num(CLOSE, 2)} of the true value, ${num(COURSE.stay[0], 3)}.`),
    story: () => {
      const { found } = shortRun({ ...BASE, months: SHORT });
      return shortStory(found);
    },
    judge: (k) => {
      const { found, calm } = shortRun(k);
      const met = calm <= CLOSE;
      return {
        measure: [tr("Probabilité de rester calme, estimée", "Probability of staying calm, estimated"), num(found.stay[0], 3)],
        figures: [[tr("Vraie valeur", "True value"), num(COURSE.stay[0], 3)], [tr("Moyenne calme, estimée (%)", "Calm mean, estimated (%)"), num(found.mu[0], 2)]],
        repaired: met,
        status: repaired(met, tr(`avec ${k.months} mois, la persistance est estimée à ${num(found.stay[0], 3)}.`, `with ${k.months} months, the persistence is estimated at ${num(found.stay[0], 3)}.`),
          tr(`avec ${k.months} mois, la persistance du calme est estimée à ${num(found.stay[0], 3)}, loin de ${num(COURSE.stay[0], 3)} : trop peu d’épisodes pour six paramètres.`,
            `with ${k.months} months, the persistence of calm is estimated at ${num(found.stay[0], 3)}, far from ${num(COURSE.stay[0], 3)}: too few episodes for six parameters.`)),
      };
    },
  },
  {
    id: "crash", name: tr("Un krach isolé", "A lone crash"), offers: ["stay"], broken: BASE,
    goal: tr("Que la probabilité d’agitation repasse sous 50 % dès le mois suivant.", "Get the probability of turbulence back under 50% the very next month."),
    story: () => {
      const { at, after, lasting } = crashRun(BASE);
      return tr(`Un krach de −25 % placé dans une période calme : la probabilité d’agitation passe de ${percent(after[at - 1])} le mois d’avant à ${percent(after[at])}. ${lasting > 1 ? `Elle ne repasse sous 50 % que ${lasting} mois plus tard.` : "Elle repasse sous 50 % dès le mois suivant."}`,
        `A −25% crash placed in a calm period: the probability of turbulence goes from ${percent(after[at - 1])} the month before to ${percent(after[at])}. ${lasting > 1 ? `It only falls back under 50% ${lasting} months later.` : "It falls back under 50% the very next month."}`);
    },
    judge: (k) => {
      const { after, at, lasting } = crashRun(k);
      const met = lasting <= 1;
      return {
        measure: [tr("Mois au-dessus de 50 %", "Months above 50%"), String(lasting)],
        figures: [[tr("Probabilité le mois du krach", "Probability in the month of the crash"), percent(after[at])], [tr("Durée moyenne de l’agitation", "Average length of turbulence"), tr(`${num(duration(k.stay), 1)} mois`, `${num(duration(k.stay), 1)} months`)]],
        repaired: met,
        status: repaired(met, tr("avec cette persistance, le krach isolé n’installe pas de régime agité.", "with this persistence, the lone crash does not set up a turbulent regime."),
          tr(`la probabilité d’agitation reste au-dessus de 50 % pendant ${lasting} mois : la persistance supposée est trop forte.`, `the probability of turbulence stays above 50% for ${lasting} months: the assumed persistence is too strong.`)),
      };
    },
  },
];
