import { repaired, type Challenge } from "../challenge";
import { corridor, exclusive, margin, mingled, mistakes, perceptron, reach, type Labelled, type Line } from "../demos/perceptron";
import { percentOf } from "../format";
import { tr } from "../i18n";
import { dmath } from "../dmath";

// The data of the three parts of the fiche, and the three ways it breaks a perceptron.

/** The settings the three parts open with. */
export const OPENING = { order: 6, gap: 0.2, pass: 2 };
/** The corridor of the first part, followed correction by correction. */
export const STEPPED = corridor(0.2);
export const MINGLED = mingled();
export const MINGLE_PASSES = 30;
/** Enough passes for every corridor of the fiche to be crossed without a mistake. */
const ENOUGH = 5000;

function memo<T>(build: (key: string) => T): (key: string) => T {
  const known = new Map<string, T>();
  return (key) => {
    let value = known.get(key);
    if (value === undefined) known.set(key, (value = build(key)));
    return value;
  };
}

export type Correction = {
  before: Line;
  after: Line;
  index: number;
  pass: number;
  /** The mistakes left after it. */
  left: number;
};

const stepped = memo((order): Correction[] => {
  const { visits } = perceptron(STEPPED, { passes: ENOUGH, order: Number(order) });
  let before: Line = { w: [0, 0], b: 0 };
  return visits.filter((v) => v.corrected).map(({ index, pass, line }) => {
    const step = { before, after: line, index, pass, left: mistakes(line, STEPPED).length };
    before = line;
    return step;
  });
});
export const corrections = (order: number): Correction[] => stepped(String(order));

export type GapRun = {
  data: Labelled; line: Line; corrections: number; passes: number;
  /** The widest margin any line leaves, and the number of corrections Novikoff allows with it. */
  margin: number; ceiling: number;
};
const gaps = memo((gap): GapRun => {
  const data = corridor(Number(gap));
  const run = perceptron(data, { passes: ENOUGH });
  const widest = margin(data);
  return { data, line: run.line, corrections: run.corrections, passes: run.errors.length, margin: widest, ceiling: Math.floor(dmath.pow(reach(data) / widest, 2)) };
});
export const gapRun = (gap: number): GapRun => gaps(String(gap));

export type MingleRun = { line: Line; pocket: Line; errors: number; best: number };
const mingles = memo((pass): MingleRun => {
  const { line, pocket } = perceptron(MINGLED, { passes: Number(pass) });
  return { line, pocket, errors: mistakes(line, MINGLED).length, best: mistakes(pocket, MINGLED).length };
});
export const mingleRun = (pass: number): MingleRun => mingles(String(pass));

export type Keep = "last" | "pocket" | "average";
export type Extra = "none" | "x1sq" | "x2sq" | "product";
export type PerceptronKnobs = { keep: Keep; extra: Extra; room: number };
export type PerceptronId = "last" | "xor" | "tight";
export type PerceptronChallenge = Challenge<PerceptronKnobs> & { id: PerceptronId; offers: (keyof PerceptronKnobs)[] };

const share = (line: Line, data: Labelled) => mistakes(line, data).length / data.points.length;
const percent = (v: number) => percentOf(v, 1);
/** 11 becomes 11th, 22 becomes 22nd. */
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10 > 3 ? 0 : n % 10]}`;

/** New observations of the same clouds, which no run learns from. */
const FRESH_MINGLED = mingled(99, 4000);
const STOPS = Array.from({ length: 10 }, (_, i) => 11 + i);

const EXTRAS: Record<Extra, (p: number[]) => number[]> = {
  none: () => [], x1sq: (p) => [p[0] * p[0]], x2sq: (p) => [p[1] * p[1]], product: (p) => [p[0] * p[1]],
};
const XOR = exclusive();
export const widened = (data: Labelled, extra: Extra): Labelled => ({ labels: data.labels, points: data.points.map((p) => [...p, ...EXTRAS[extra](p)]) });
const XOR_PASSES = 100;

const TIGHT = corridor(0.3, 2, 16);
const FRESH_TIGHT = corridor(0.3, 99, 4000);

export type Trial = {
  /** The observations drawn, the line kept, and the observations it gets wrong. */
  data: Labelled; line: Line; wrong: number[];
  /** For the mingled classes: the share of new observations missed, for each pass one could stop at. */
  stops: number[];
  /** For the tight line: the share of new observations missed. */
  fresh: number; corrections: number; converged: boolean;
};
const trials = memo((key): Trial => {
  const [id, value] = key.split(" ") as [PerceptronId, string];
  if (id === "last") {
    const kept = (passes: number) => {
      const run = perceptron(MINGLED, { passes });
      return { run, line: value === "pocket" ? run.pocket : value === "average" ? run.average : run.line };
    };
    const stops = STOPS.map((p) => share(kept(p).line, FRESH_MINGLED));
    const worst = STOPS[stops.indexOf(Math.max(...stops))];
    const { run, line } = kept(worst);
    return { data: MINGLED, line, wrong: mistakes(line, MINGLED), stops, fresh: Math.max(...stops), corrections: run.corrections, converged: run.converged };
  }
  if (id === "xor") {
    const wide = widened(XOR, value as Extra);
    const run = perceptron(wide, { passes: XOR_PASSES });
    return { data: XOR, line: run.line, wrong: mistakes(run.line, wide), stops: [], fresh: 0, corrections: run.corrections, converged: run.converged };
  }
  const run = perceptron(TIGHT, { passes: ENOUGH, room: Number(value) });
  return { data: TIGHT, line: run.line, wrong: mistakes(run.line, TIGHT), stops: [], fresh: share(run.line, FRESH_TIGHT), corrections: run.corrections, converged: run.converged };
});
export const trialRun = (id: PerceptronId, k: PerceptronKnobs): Trial =>
  trials(`${id} ${id === "last" ? k.keep : id === "xor" ? k.extra : k.room}`);

const STEADY = 0.16;
const CLEAN = 0.005;
const BROKEN: PerceptronKnobs = { keep: "last", extra: "none", room: 0 };

export const PERCEPTRON_CHALLENGES: PerceptronChallenge[] = [
  {
    id: "last", name: tr("Le dernier mot", "The last word"), offers: ["keep"], broken: BROKEN,
    goal: tr(`Quel que soit le passage où l’on s’arrête, du ${STOPS[0]}e au ${STOPS[STOPS.length - 1]}e, gardez une droite qui manque au plus ${percent(STEADY)} des nouvelles observations.`,
      `Whichever epoch you stop at, from the ${ordinal(STOPS[0])} to the ${ordinal(STOPS[STOPS.length - 1])}, keep a line that misses at most ${percent(STEADY)} of new observations.`),
    story: () => {
      const { stops } = trialRun("last", BROKEN);
      return tr(`Deux nuages qui se mêlent. En gardant la dernière droite, l’erreur sur de nouvelles observations va de ${percent(Math.min(...stops))} à ${percent(Math.max(...stops))} selon le passage où l’on s’arrête.`,
        `Two clouds that overlap. Keeping the last line, the error on new observations runs from ${percent(Math.min(...stops))} to ${percent(Math.max(...stops))} depending on the epoch you stop at.`);
    },
    judge: (k) => {
      const { stops, fresh } = trialRun("last", k);
      const met = fresh <= STEADY;
      return {
        measure: [tr("Pire erreur sur de nouvelles observations", "Worst error on new observations"), percent(fresh)],
        figures: [[tr("Meilleur arrêt", "Best stop"), percent(Math.min(...stops))], [tr("Arrêts essayés", "Stops tried"), String(stops.length)]],
        repaired: met,
        status: repaired(met, tr("le moment où l’on s’arrête ne décide plus de la qualité de la droite.", "the moment you stop no longer decides how good the line is."),
          tr("un arrêt mal tombé laisse une droite bien plus mauvaise que la précédente.", "an unlucky stop leaves a line much worse than the previous one.")),
      };
    },
  },
  {
    id: "xor", name: tr("Le ou exclusif", "The exclusive or"), offers: ["extra"], broken: BROKEN,
    goal: tr("Ajoutez la variable qui permet à une droite de séparer les deux classes sans aucune erreur.", "Add the feature that lets a line separate the two classes with no errors at all."),
    story: () => {
      const { wrong, data } = trialRun("xor", BROKEN);
      return tr(`Une classe occupe deux coins opposés, l’autre les deux autres. Après ${XOR_PASSES} passages, la droite se trompe encore sur ${wrong.length} observations sur ${data.points.length}.`,
        `One class sits in two opposite corners, the other in the other two. After ${XOR_PASSES} epochs, the line still gets ${wrong.length} of ${data.points.length} observations wrong.`);
    },
    judge: (k) => {
      const { wrong, corrections: made, converged } = trialRun("xor", k);
      const met = converged && wrong.length === 0;
      return {
        measure: [tr("Observations mal classées", "Misclassified observations"), String(wrong.length)],
        figures: [[tr("Corrections", "Corrections"), String(made)], [tr("S’est arrêté", "Stopped"), converged ? tr("oui", "yes") : tr("non", "no")]],
        repaired: met,
        status: repaired(met, tr("avec la bonne variable en plus, un plan sépare ce qu’aucune droite ne séparait.", "with the right extra feature, a plane separates what no line could."),
          tr("aucune droite ne peut passer entre ces quatre coins.", "no line can pass between these four corners.")),
      };
    },
  },
  {
    id: "tight", name: tr("Au ras des points", "Hugging the points"), offers: ["room"], broken: BROKEN,
    goal: tr(`Exigez assez de marge pour que la droite manque au plus ${percent(CLEAN)} des nouvelles observations.`,
      `Demand enough margin for the line to miss at most ${percent(CLEAN)} of new observations.`),
    story: () => {
      const { corrections: made, fresh } = trialRun("tight", BROKEN);
      return tr(`Les deux classes sont bien séparées, mais la droite s’arrête après ${made} corrections, dès qu’elle ne se trompe plus : elle manque ${percent(fresh)} des nouvelles observations.`,
        `The two classes are well separated, but the line stops after ${made} ${made === 1 ? "correction" : "corrections"}, as soon as it makes no more mistakes: it misses ${percent(fresh)} of new observations.`);
    },
    judge: (k) => {
      const { fresh, corrections: made, wrong } = trialRun("tight", k);
      const met = fresh <= CLEAN;
      return {
        measure: [tr("Nouvelles observations manquées", "New observations missed"), percent(fresh)],
        figures: [[tr("Corrections", "Corrections"), String(made)], [tr("Erreurs à l’apprentissage", "Training errors"), String(wrong.length)]],
        repaired: met,
        status: repaired(met, tr("la droite continue jusqu’à laisser de la place de chaque côté.", "the line keeps going until it leaves room on each side."),
          tr("la droite sépare les points connus, mais en passe trop près.", "the line separates the known points, but passes too close to them.")),
      };
    },
  },
];
