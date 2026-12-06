import { repaired, type Challenge } from "../challenge";
import {
  accuracy, answerOf, fieldOfView, highOrLow, init, look, NAMES, nearOrFar, parameterCount, place, SHAPES3, shapes, train,
  type Block, type Cnn, type Example, type Shape,
} from "../demos/cnn";
import { percentOf } from "../format";
import { LOCALE, tr } from "../i18n";

// The data of the three parts of the fiche, and the three ways it breaks a network of filters.

/** The side of the images of the first two parts. */
export const SIDE = 10;
const THREE = (filters: number, pool = false): Block => ({ filters, size: 3, pool });
const SLIDING: Shape = { side: SIDE, blocks: [THREE(4)], gather: "whole", classes: 3 };
export const EPOCHS = 30;

/** The settings the three parts open with. */
export const OPENING = { shape: 0, row: 2, column: 5, epoch: EPOCHS, layers: 2, pool: false };

export type Learnt = {
  /** The network before the first pass, then after each one. */
  steps: Cnn[];
  /** Its share of right answers on new images, at the same moments. */
  accuracy: number[];
};

let main: Learnt | undefined;
/** The network of the first two parts, trained on bars put anywhere. */
export function learnt(): Learnt {
  if (!main) {
    const steps = train(init(SLIDING, 1), shapes(1, 150), { epochs: EPOCHS, seed: 1 });
    const fresh = shapes(99, 300);
    main = { steps, accuracy: steps.map((net) => accuracy(net, fresh)) };
  }
  return main;
}

/** One clean bar followed through the trained network. */
export function chainRun(shape: number, row: number, column: number) {
  const net = learnt().steps[EPOCHS];
  const image = place(SIDE, SHAPES3[shape], row, column);
  const seen = look(net, image);
  return { net, image, ...seen, answer: answerOf(seen.probabilities), weights: parameterCount(net) };
}

/** The filters of each layer of the third part. */
export const PER_LAYER = 4;
/** The side of the image of the third part, that of a handwritten digit. */
export const DIGIT = 28;

export function fieldRun(layers: number, pool: boolean) {
  const blocks = Array.from({ length: layers }, () => THREE(PER_LAYER, pool));
  // One channel enters the first layer, as many as the filters of the one before enter the others.
  const weights = blocks.reduce((total, _, i) => total + PER_LAYER * ((i === 0 ? 1 : PER_LAYER) * 9 + 1), 0);
  return { view: fieldOfView(blocks), weights };
}

export type OnceFix = "none" | "wider" | "longer" | "conv";
export type PlaceFix = "none" | "more" | "longer" | "halves";
export type FieldFix = "none" | "more" | "wide" | "deeper";
export type CnnKnobs = { once: OnceFix; place: PlaceFix; field: FieldFix };
export type CnnId = keyof CnnKnobs;
export type CnnChallenge = Challenge<CnnKnobs> & { id: CnnId; offers: (keyof CnnKnobs)[] };

type Setting = { shape: Shape; epochs: number };

const linked = (filters: number): Shape => ({ side: SIDE, blocks: [{ filters, size: SIDE, pool: false }], gather: "whole", classes: 3 });
const ONCE: Record<OnceFix, Setting> = {
  none: { shape: linked(16), epochs: 30 }, wider: { shape: linked(64), epochs: 30 },
  longer: { shape: linked(16), epochs: 300 }, conv: { shape: SLIDING, epochs: 30 },
};
const height = (filters: number, gather: "whole" | "halves"): Shape => ({ side: 12, blocks: [THREE(filters)], gather, classes: 2 });
const PLACE: Record<PlaceFix, Setting> = {
  none: { shape: height(4, "whole"), epochs: 30 }, more: { shape: height(12, "whole"), epochs: 30 },
  longer: { shape: height(4, "whole"), epochs: 150 }, halves: { shape: height(4, "halves"), epochs: 30 },
};
const apart = (blocks: Block[]): Shape => ({ side: 12, blocks, gather: "whole", classes: 2 });
const FIELD: Record<FieldFix, Setting> = {
  none: { shape: apart([THREE(4)]), epochs: 30 }, more: { shape: apart([THREE(12)]), epochs: 30 },
  wide: { shape: apart([{ filters: 4, size: 7, pool: false }]), epochs: 30 }, deeper: { shape: apart([THREE(4, true), THREE(4)]), epochs: 30 },
};

type Problem = { data: () => Example[]; fresh: () => Example[]; names: string[] };
const PROBLEMS: Record<CnnId, Problem> = {
  once: { data: () => shapes(1, 150, { rows: [0, 2], columns: [0, 2] }), fresh: () => shapes(99, 500), names: NAMES },
  place: { data: () => highOrLow(2, 150), fresh: () => highOrLow(98, 500), names: tr(["en haut", "en bas"], ["high", "low"]) },
  field: { data: () => nearOrFar(3, 200), fresh: () => nearOrFar(97, 500), names: tr(["proches", "éloignées"], ["close", "far apart"]) },
};

export type Trial = {
  /** The share of right answers on the examples learnt, and on new ones. */
  seen: number;
  fresh: number;
  weights: number;
  /** What one cell of the last map sees, in cases of side. */
  view: number;
  epochs: number;
  /** A few new images with what the network answers. */
  shown: { image: number[][]; label: number; answer: number }[];
  /** A few of the examples learnt. */
  taught: number[][][];
  names: string[];
};

const SHOWN = 6;
const TAUGHT = 3;
const known = new Map<string, Trial>();
export function trialRun(id: CnnId, k: CnnKnobs): Trial {
  const key = `${id} ${k[id]}`;
  let trial = known.get(key);
  if (!trial) {
    const { shape, epochs } = id === "once" ? ONCE[k.once] : id === "place" ? PLACE[k.place] : FIELD[k.field];
    const { data, fresh, names } = PROBLEMS[id];
    const [examples, others] = [data(), fresh()];
    const net = train(init(shape, 1), examples, { epochs, seed: 1 })[epochs];
    known.set(key, (trial = {
      seen: accuracy(net, examples), fresh: accuracy(net, others), weights: parameterCount(shape),
      view: fieldOfView(shape.blocks), epochs, names,
      taught: examples.slice(0, TAUGHT).map((e) => e.image),
      shown: others.slice(0, SHOWN).map((e) => ({ ...e, answer: answerOf(look(net, e.image).probabilities) })),
    }));
  }
  return trial;
}

const percent = (v: number) => percentOf(v);
const written = (v: number) => v.toLocaleString(LOCALE);
const ENOUGH = 0.9;
const BROKEN: CnnKnobs = { once: "none", place: "none", field: "none" };

function judged(id: CnnId, k: CnnKnobs, done: string, notYet: string) {
  const trial = trialRun(id, k);
  const met = trial.fresh >= ENOUGH;
  const figures: [string, string][] = [[tr("Justesse à l’entraînement", "Accuracy on the training set"), percent(trial.seen)], [tr("Poids et biais", "Weights and biases"), written(trial.weights)]];
  if (id === "field") figures.push([tr("Côté vu par une case", "Side seen by one cell"), String(trial.view)]);
  return { measure: [tr("Justesse sur de nouvelles images", "Accuracy on new images"), percent(trial.fresh)] as [string, string], figures, repaired: met, status: repaired(met, done, notYet) };
}

const goal = tr(`Atteignez ${percent(ENOUGH)} de bonnes réponses sur de nouvelles images.`, `Reach ${percent(ENOUGH)} correct answers on new images.`);

export const CNN_CHALLENGES: CnnChallenge[] = [
  {
    id: "once", name: tr("Appris à une seule place", "Learned in one place only"), offers: ["once"], broken: BROKEN, goal,
    story: () => {
      const trial = trialRun("once", BROKEN);
      return tr(
        `Un réseau relié à chaque pixel n’a vu des barres que dans le coin en haut à gauche. Il nomme ${percent(trial.seen)} de ses exemples, mais ${percent(trial.fresh)} des barres placées n’importe où.`,
        `A network wired to every pixel has only seen bars in the top-left corner. It names ${percent(trial.seen)} of its examples correctly, but only ${percent(trial.fresh)} of the bars placed anywhere.`,
      );
    },
    judge: (k) => judged("once", k,
      tr("le même filtre sert à toutes les places : ce qui est appris dans un coin vaut partout.", "the same filter serves every position: what is learned in one corner holds everywhere."),
      tr("chaque pixel a ses propres poids, et ceux des places jamais vues n’ont rien appris.", "every pixel has its own weights, and those of positions never seen have learned nothing.")),
  },
  {
    id: "place", name: tr("La place effacée", "The position erased"), offers: ["place"], broken: BROKEN, goal,
    story: () => tr(
      `La question devient : la barre est-elle en haut ou en bas ? Avec un seul maximum par carte, le réseau ne répond juste que pour ${percent(trialRun("place", BROKEN).fresh)} des nouvelles images.`,
      `The question becomes: is the bar high or low? With a single maximum per map, the network answers correctly for only ${percent(trialRun("place", BROKEN).fresh)} of the new images.`,
    ),
    judge: (k) => judged("place", k,
      tr("un maximum pour le haut et un pour le bas gardent la place dont la réponse dépend.", "one maximum for the top and one for the bottom keep the position the answer depends on."),
      tr("le maximum d’une carte dit qu’une barre est là, jamais où.", "a map’s maximum says that a bar is there, never where.")),
  },
  {
    id: "field", name: tr("Le champ trop étroit", "The field too narrow"), offers: ["field"], broken: BROKEN, goal,
    story: () => tr(
      `Deux barres debout sont-elles proches ou éloignées ? Avec des filtres de 3 sur 3, le réseau ne répond juste que pour ${percent(trialRun("field", BROKEN).fresh)} des nouvelles images.`,
      `Are two vertical bars close or far apart? With 3-by-3 filters, the network answers correctly for only ${percent(trialRun("field", BROKEN).fresh)} of the new images.`,
    ),
    judge: (k) => judged("field", k,
      tr("une case voit assez large pour tenir les deux barres à la fois.", "a cell sees wide enough to hold both bars at once."),
      tr("aucune case ne voit les deux barres à la fois : leur écart reste invisible.", "no cell sees both bars at once: the gap between them stays invisible.")),
  },
];
