import { repaired, type Challenge } from "../challenge";
import {
  centred, convolve, denseWeights, FILTERS, outputSide, SHAPES, SQUARE, sumOf, unread, windowAt,
  type FilterId, type Grid,
} from "../demos/convolution";
import { LOCALE, tr } from "../i18n";
import { dmath } from "../dmath";

// The data of the three parts of the fiche, and the three ways it breaks a filter.

/** The side of the image of the third part, that of a handwritten digit. */
export const DIGIT = 28;
/** The settings the three parts open with. */
export const OPENING = { slide: "vertical" as FilterId, step: 14, applied: "vertical" as FilterId, size: 3, stride: 1, pad: 0 };

/** How many places a filter of three takes on the square. */
export const PLACES = dmath.pow(outputSide(SQUARE.length, 3, 1, 0), 2);

export function slideRun(id: FilterId, step: number) {
  const map = convolve(SQUARE, FILTERS[id]);
  const [row, column] = [Math.floor((step - 1) / map.length), (step - 1) % map.length];
  return { map, row, column, window: windowAt(SQUARE, row, column, 3), filter: FILTERS[id], value: map[row][column] };
}

export function filterRun(id: FilterId) {
  const map = convolve(SHAPES, FILTERS[id]);
  return { map, filter: FILTERS[id], strongest: Math.max(...map.flat()), sum: sumOf(FILTERS[id]) };
}

export function sizeRun(size: number, stride: number, pad: number) {
  const side = outputSide(DIGIT, size, stride, pad);
  return { side, weights: size * size + 1, dense: denseWeights(DIGIT * DIGIT, side * side), unread: unread(DIGIT, size, stride, pad) };
}

export const number = (v: number): string => v.toLocaleString(LOCALE, { maximumFractionDigits: 2 }).replace("-", "−");

export type BrightFix = "none" | "threshold" | "double" | "centre";
export type StrideFix = "none" | "low" | "two" | "one";
export type TurnedFix = "none" | "low" | "double" | "four";
export type ConvKnobs = { bright: BrightFix; stride: StrideFix; turned: TurnedFix };
export type ConvId = keyof ConvKnobs;
export type ConvChallenge = Challenge<ConvKnobs> & { id: ConvId; offers: (keyof ConvKnobs)[] };

export type Place = [row: number, column: number];

const PLUS: Grid = [[0, 1, 0], [1, 1, 1], [0, 1, 0]];
const TEE: Grid = [[1, 1, 1], [0, 1, 0], [0, 1, 0]];
/** A T with half its stem: close to the shape looked for, and not it. */
const STUB: Grid = [[1, 1, 1], [0, 1, 0], [0, 0, 0]];
const turn = (g: Grid): Grid => g.map((row, r) => row.map((_, c) => g[g.length - 1 - c][r]));
const times = (g: Grid, k: number): Grid => g.map((row) => row.map((v) => v * k));

function draw(side: number, shapes: [Grid, Place][]): Grid {
  const image = Array.from({ length: side }, () => Array<number>(side).fill(0));
  for (const [shape, [row, column]] of shapes) shape.forEach((line, r) => line.forEach((v, c) => { image[row + r][column + c] = v; }));
  return image;
}

/** A cross, and a bright area of four by four that holds none. */
export const BRIGHT = draw(12, [[PLUS, [1, 1]], [Array.from({ length: 4 }, () => Array(4).fill(1)), [6, 6]]]);

const TEES: [Grid, Place][] = [[TEE, [1, 1]], [turn(TEE), [1, 8]], [turn(turn(TEE)), [8, 1]], [turn(turn(turn(TEE))), [8, 8]]];
export const TURNED = draw(12, [...TEES, [STUB, [5, 4]]]);

/** The side of the image in which the cross is moved from place to place. */
const FIELD = 11;
export const STRIDES: Record<StrideFix, number> = { none: 3, low: 3, two: 2, one: 1 };

/** A place is signalled when the answer reaches this share of the answer on the shape itself. */
const SHARE = 0.9;
const answerOn = (filter: Grid, shape: Grid) => convolve(shape, filter)[0][0];

/** The places signalled by any of these filters, and the strongest answer of any of them at each place. */
function signal(image: Grid, filters: Grid[], threshold: number, stride = 1) {
  const maps = filters.map((f) => convolve(image, f, { stride }));
  const best = maps[0].map((row, r) => row.map((_, c) => Math.max(...maps.map((m) => m[r][c]))));
  const places: Place[] = [];
  best.forEach((row, r) => row.forEach((v, c) => { if (v >= threshold - 1e-9) places.push([r * stride, c * stride]); }));
  return { best, places };
}

export type Trial = {
  /** The image looked at: for the stride, the one with the cross in its first place. */
  image: Grid;
  filters: Grid[];
  /** How many of the shapes (or of the places of the cross) are signalled, out of `total`. */
  found: number;
  total: number;
  /** Places signalled where the shape is not. */
  wrong: Place[];
  right: Place[];
  /** The answer on the shape, and the strongest anywhere else. */
  on: number;
  elsewhere: number;
  /** For the stride: whether the cross is found in each of its places, and the windows looked at. */
  placed: boolean[][];
  windows: number;
};

const same = (a: Place) => (b: Place) => a[0] === b[0] && a[1] === b[1];

function still(image: Grid, filters: Grid[], shapes: Place[], on: number, threshold: number): Trial {
  const { best, places } = signal(image, filters, threshold);
  const right = places.filter((p) => shapes.some(same(p)));
  const elsewhere = Math.max(...best.flatMap((row, r) => row.filter((_, c) => !shapes.some(same([r, c])))));
  return { image, filters, found: right.length, total: shapes.length, right, wrong: places.filter((p) => !shapes.some(same(p))), on, elsewhere, placed: [], windows: dmath.pow(best.length, 2) };
}

function moved(filter: Grid, threshold: number, stride: number): Trial {
  const side = outputSide(FIELD, 3, 1, 0);
  const wrong: Place[] = [];
  const placed = Array.from({ length: side }, (_, row) => Array.from({ length: side }, (_, column) => {
    const { places } = signal(draw(FIELD, [[PLUS, [row, column]]]), [filter], threshold, stride);
    wrong.push(...places.filter((p) => !same(p)([row, column])));
    return places.some(same([row, column]));
  }));
  const found = placed.flat().filter(Boolean).length;
  return { image: draw(FIELD, [[PLUS, [0, 0]]]), filters: [filter], found, total: side * side, right: [], wrong, on: answerOn(filter, PLUS), elsewhere: 0, placed, windows: dmath.pow(outputSide(FIELD, 3, stride, 0), 2) };
}

const known = new Map<string, Trial>();
export function trialRun(id: ConvId, k: ConvKnobs): Trial {
  const key = `${id} ${k[id]}`;
  let trial = known.get(key);
  if (!trial) known.set(key, (trial = build(id, k)));
  return trial;
}

function build(id: ConvId, k: ConvKnobs): Trial {
  if (id === "bright") {
    const filter = k.bright === "centre" ? centred(PLUS) : k.bright === "double" ? times(PLUS, 2) : PLUS;
    const on = answerOn(filter, PLUS);
    return still(BRIGHT, [filter], [[1, 1]], on, on * (k.bright === "threshold" ? 1 : SHARE));
  }
  if (id === "stride") {
    const filter = centred(PLUS);
    return moved(filter, answerOn(filter, PLUS) * (k.stride === "low" ? SHARE / 2 : SHARE), STRIDES[k.stride]);
  }
  const upright = centred(TEE);
  const filters = k.turned === "four" ? [upright, turn(upright), turn(turn(upright)), turn(turn(turn(upright)))]
    : [k.turned === "double" ? times(upright, 2) : upright];
  const on = answerOn(filters[0], TEE);
  return still(TURNED, filters, TEES.map(([, place]) => place), on, on * (k.turned === "low" ? SHARE / 2 : SHARE));
}

const BROKEN: ConvKnobs = { bright: "none", stride: "none", turned: "none" };

export const CONV_CHALLENGES: ConvChallenge[] = [
  {
    id: "bright", name: tr("La clarté trompeuse", "Misleading brightness"), offers: ["bright"], broken: BROKEN,
    goal: tr("Faites signaler la croix, et elle seule.", "Make it flag the cross, and only the cross."),
    story: () => tr(`Ce filtre pèse 1 sur chaque case d’une croix. Il signale bien la croix, mais aussi ${trialRun("bright", BROKEN).wrong.length} endroits d’une plage claire qui n’en contient aucune.`,
      `This filter weighs 1 on each cell of a cross. It does flag the cross, but also ${trialRun("bright", BROKEN).wrong.length} places in a bright area that holds none.`),
    judge: (k) => {
      const trial = trialRun("bright", k);
      const met = trial.found === trial.total && trial.wrong.length === 0;
      return {
        measure: [tr("Fausses alarmes", "False alarms"), String(trial.wrong.length)],
        figures: [[tr("Réponse sur la croix", "Response on the cross"), number(trial.on)], [tr("Plus forte réponse ailleurs", "Strongest response elsewhere"), number(trial.elsewhere)]],
        repaired: met,
        status: repaired(met,
          tr("des poids de somme nulle répondent aux contrastes, pas à la seule clarté.", "weights that sum to zero respond to contrasts, not to brightness alone."),
          tr("une plage claire fait réagir le filtre autant que la croix.", "a bright area makes the filter react as much as the cross does.")),
      };
    },
  },
  {
    id: "stride", name: tr("Passer à côté", "Missing it"), offers: ["stride"], broken: BROKEN,
    goal: tr("Faites trouver la croix à toutes ses places.", "Make it find the cross in every place it can be."),
    story: () => {
      const trial = trialRun("stride", BROKEN);
      return tr(`Pour aller vite, le filtre avance de ${STRIDES.none} cases à la fois. Sur les ${trial.total} places où la croix peut se trouver, il ne la voit qu’à ${trial.found}.`,
        `To go fast, the filter moves ${STRIDES.none} cells at a time. Of the ${trial.total} places where the cross can be, it sees it in only ${trial.found}.`);
    },
    judge: (k) => {
      const trial = trialRun("stride", k);
      const met = trial.found === trial.total && trial.wrong.length === 0;
      return {
        measure: [tr("Places où la croix est trouvée", "Places where the cross is found"), tr(`${trial.found} sur ${trial.total}`, `${trial.found} of ${trial.total}`)],
        figures: [[tr("Fenêtres regardées", "Windows looked at"), String(trial.windows)], [tr("Fausses alarmes", "False alarms"), String(trial.wrong.length)]],
        repaired: met,
        status: repaired(met,
          tr("le filtre regarde chaque place : la croix ne peut plus lui échapper.", "the filter looks at every place: the cross can no longer slip past it."),
          tr("le filtre saute des places, et la croix peut se trouver dans l’une d’elles.", "the filter skips places, and the cross may be in one of them.")),
      };
    },
  },
  {
    id: "turned", name: tr("La forme tournée", "The turned shape"), offers: ["turned"], broken: BROKEN,
    goal: tr("Trouvez les quatre T sans signaler autre chose.", "Find the four Ts without flagging anything else."),
    story: () => tr(`Le filtre est dessiné comme un T debout. L’image contient quatre T, tournés dans les quatre sens : il n’en trouve ${trialRun("turned", BROKEN).found === 1 ? "qu’un" : `que ${trialRun("turned", BROKEN).found}`}.`,
      `The filter is drawn as an upright T. The image holds four Ts, turned in the four directions: it finds only ${trialRun("turned", BROKEN).found}.`),
    judge: (k) => {
      const trial = trialRun("turned", k);
      const met = trial.found === trial.total && trial.wrong.length === 0;
      return {
        measure: [tr("T trouvés", "Ts found"), tr(`${trial.found} sur ${trial.total}`, `${trial.found} of ${trial.total}`)],
        figures: [[tr("Fausses alarmes", "False alarms"), String(trial.wrong.length)], [tr("Filtres utilisés", "Filters used"), String(trial.filters.length)]],
        repaired: met,
        status: repaired(met,
          tr("un filtre par sens, et chaque T trouve le sien.", "one filter per direction, and every T finds its own."),
          trial.wrong.length > 0
            ? tr("un seuil plus bas signale d’autres formes sans reconnaître tous les T.", "a lower threshold flags other shapes without recognizing every T.")
            : tr("un filtre ne reconnaît la forme que dans le sens où il est dessiné.", "a filter only recognizes the shape in the direction it is drawn.")),
      };
    },
  },
];
