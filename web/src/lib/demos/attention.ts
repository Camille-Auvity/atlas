import { tr } from "../i18n";
import { createRng, gaussian } from "../rng";
import { dmath } from "../dmath";

// Attention as its formula says it, and one head of it small enough to learn in the browser: each word
// has a vector (and one for its place), a question and the keys and values are made from those vectors,
// and the next word is read from the word's own vector plus the mix of the values.

export function softmax(scores: number[]): number[] {
  const top = Math.max(...scores);
  const powers = scores.map((s) => dmath.exp(s - top));
  const total = powers.reduce((a, b) => a + b, 0);
  return powers.map((p) => p / total);
}

const dot = (a: number[], b: number[]) => a.reduce((t, v, i) => t + v * b[i], 0);

export type Attended = { scores: number[]; weights: number[]; output: number[] };

export function attend(query: number[], keys: number[][], values: number[][], { scaled = true } = {}): Attended {
  const by = scaled ? Math.sqrt(query.length) : 1;
  const scores = keys.map((k) => dot(query, k) / by);
  const weights = softmax(scores);
  const output = values[0].map((_, i) => weights.reduce((t, w, j) => t + w * values[j][i], 0));
  return { scores, weights, output };
}

type Gender = "f" | "m";
export const PERSONS: [string, Gender][] = [
  ["roi", "m"], ["reine", "f"], ["prince", "m"], ["princesse", "f"], ["homme", "m"], ["femme", "f"], ["garçon", "m"], ["fille", "f"],
];
export const DOINGS = ["suit", "appelle", "regarde"];
/** The two questions: who does it, or to whom it is done. */
export const QUESTIONS = { agit: "qui agit ?", subit: "envers qui ?" };
export type Question = keyof typeof QUESTIONS;
const ARTICLES: Record<Gender, string> = { m: "un", f: "une" };
export const VOCABULARY = [...Object.values(ARTICLES), ...PERSONS.map(([w]) => w), ...DOINGS, ...Object.values(QUESTIONS)];
export const idOf = (word: string): number => VOCABULARY.indexOf(word);
const article = (word: string) => ARTICLES[PERSONS.find(([w]) => w === word)![1]];

/**
 * The words are what the head is trained on, and stay French in the code. A reader of the English page is shown their
 * English; « avocat », the word with two senses in French, is the one word left as it is.
 */
const GLOSS: Record<string, string> = {
  un: "a", une: "a", roi: "king", reine: "queen", prince: "prince", princesse: "princess", homme: "man", femme: "woman",
  garçon: "boy", fille: "girl", suit: "follows", appelle: "calls", regarde: "looks at",
  "qui agit ?": "who acts?", "envers qui ?": "to whom?",
  "l’": "the", au: "in", à: "to", la: "a", plaide: "pleads", tribunal: "court", ajoute: "add", mange: "eats", salade: "salad",
};
/** A word of the corpus as the reader of the page is shown it. */
export const shown = (word: string): string => tr(word, GLOSS[word] ?? word);

/** « une reine suit un roi — qui agit ? » and the answer; each question counts as a single word. */
export const said = (first: string, doing: string, second: string, question: Question): string[] =>
  [article(first), first, doing, article(second), second, QUESTIONS[question], question === "agit" ? first : second];

const ASKED = Object.keys(QUESTIONS) as Question[];
const ORDERED = PERSONS.flatMap(([first]) => PERSONS.filter(([second]) => second !== first).map(([second]) => [first, second]));

/** Every sentence with two different persons. */
export const SENTENCES: string[][] = ORDERED.flatMap(([first, second]) =>
  DOINGS.flatMap((doing) => ASKED.map((question) => said(first, doing, second, question))));

/** `n` sentences never seen in training, two by two: the same words, with the two persons swapped. */
export function heldOut(seed: number, n: number): { train: string[][]; test: string[][] } {
  const rng = createRng(seed);
  const pairs = ORDERED.filter(([a, b]) => idOf(a) < idOf(b)).flatMap(([a, b]) =>
    DOINGS.flatMap((doing) => ASKED.map((question) => [said(a, doing, b, question), said(b, doing, a, question)])));
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  const test = pairs.slice(0, n / 2).flat();
  const aside = new Set(test.map((s) => s.join(" ")));
  return { train: SENTENCES.filter((s) => !aside.has(s.join(" "))), test };
}

/** What a head is asked on one sequence: at a position, the word that comes next. */
export type Example = { ids: number[]; asks: [number, number][] };

export const answered = (sentences: string[][]): Example[] =>
  sentences.map((s) => ({ ids: s.slice(0, -1).map(idOf), asks: [[s.length - 2, idOf(s[s.length - 1])]] }));

export const nextWords = (sentences: string[][]): Example[] =>
  sentences.map((s) => ({ ids: s.map(idOf), asks: s.slice(1).map((word, i): [number, number] => [i, idOf(word)]) }));

const LENGTH = 7;
const SIZE = VOCABULARY.length;

/** All the numbers of a head, one after the other: words, places, question, key, value, output, bias. */
export type Model = { dim: number; positions: boolean; params: Float64Array };

function layout(dim: number) {
  const words = 0;
  const places = words + SIZE * dim;
  const question = places + LENGTH * dim;
  const key = question + dim * dim;
  const value = key + dim * dim;
  const output = value + dim * dim;
  const bias = output + SIZE * dim;
  return { words, places, question, key, value, output, bias, total: bias + SIZE };
}

export function createModel(seed: number, { dim, positions }: { dim: number; positions: boolean }): Model {
  const rng = createRng(seed);
  const at = layout(dim);
  const params = Float64Array.from({ length: at.total }, (_, i) =>
    i >= at.bias ? 0 : (gaussian(rng) * (i < at.question ? 0.5 : 1 / Math.sqrt(dim))));
  return { dim, positions, params };
}

/** A matrix of the head applied to a vector. */
function times(params: Float64Array, matrix: number, v: number[]): number[] {
  const out = new Array<number>(v.length).fill(0);
  for (let r = 0; r < v.length; r++) for (let c = 0; c < v.length; c++) out[r] += params[matrix + r * v.length + c] * v[c];
  return out;
}

/** The vector of each word, and its place, with the key and the value made from it. */
function prepare({ dim, positions, params }: Model, ids: number[]) {
  const where = layout(dim);
  const x = ids.map((id, t) => Array.from({ length: dim }, (_, k) => params[where.words + id * dim + k] + (positions ? params[where.places + t * dim + k] : 0)));
  return { where, x, keys: x.map((v) => times(params, where.key, v)), values: x.map((v) => times(params, where.value, v)) };
}

/** One question asked at one position; behind a mask it sees no word that follows. */
function ask({ dim, params }: Model, { where, x, keys, values }: ReturnType<typeof prepare>, at: number, causal: boolean) {
  const seen = causal ? at + 1 : x.length;
  const question = times(params, where.question, x[at]);
  const { weights, output } = attend(question, keys.slice(0, seen), values.slice(0, seen));
  const hidden = x[at].map((v, k) => v + output[k]);
  const probs = softmax(VOCABULARY.map((_, c) => {
    let z = params[where.bias + c];
    for (let k = 0; k < dim; k++) z += params[where.output + c * dim + k] * hidden[k];
    return z;
  }));
  return { question, weights, hidden, probs };
}

export type Looked = { weights: number[]; probs: number[] };

/** What the word at a position looks at, and what the head expects to follow it. */
export function look(model: Model, ids: number[], at: number, { causal = false } = {}): Looked {
  const { weights, probs } = ask(model, prepare(model, ids), at, causal);
  return { weights: ids.map((_, i) => weights[i] ?? 0), probs };
}

const asked = (batch: Example[]) => batch.reduce((t, e) => t + e.asks.length, 0);

/** The mean log-loss over all that is asked. */
export function meanLoss(model: Model, batch: Example[], { causal = false } = {}): number {
  let loss = 0;
  for (const { ids, asks } of batch) {
    const ready = prepare(model, ids);
    for (const [at, target] of asks) loss -= dmath.log(ask(model, ready, at, causal).probs[target]);
  }
  return loss / asked(batch);
}

/** The same loss, with its slope along every number of the head. */
export function lossOf(model: Model, batch: Example[], { causal = false } = {}): { loss: number; grad: Float64Array } {
  const { dim, positions, params } = model;
  const grad = new Float64Array(params.length);
  const count = asked(batch);
  const by = Math.sqrt(dim);
  const zeros = () => new Array<number>(dim).fill(0);
  let loss = 0;
  for (const { ids, asks } of batch) {
    const ready = prepare(model, ids);
    const { where, x, keys, values } = ready;
    const dx = ids.map(zeros);
    const dkeys = ids.map(zeros);
    const dvalues = ids.map(zeros);
    // A matrix that made something from `x[t]`: its slope, and the one passed back to the vector.
    const back = (matrix: number, t: number, slope: number[]) => {
      for (let r = 0; r < dim; r++) {
        for (let c = 0; c < dim; c++) {
          grad[matrix + r * dim + c] += slope[r] * x[t][c];
          dx[t][c] += slope[r] * params[matrix + r * dim + c];
        }
      }
    };
    for (const [at, target] of asks) {
      const { question, weights, hidden, probs } = ask(model, ready, at, causal);
      loss -= dmath.log(probs[target]) / count;
      const dh = zeros();
      for (let c = 0; c < SIZE; c++) {
        const slope = (probs[c] - (c === target ? 1 : 0)) / count;
        grad[where.bias + c] += slope;
        for (let k = 0; k < dim; k++) {
          grad[where.output + c * dim + k] += slope * hidden[k];
          dh[k] += slope * params[where.output + c * dim + k];
        }
      }
      const reached = weights.map((_, j) => dot(dh, values[j]));
      const mean = dot(weights, reached);
      const dq = zeros();
      for (let j = 0; j < weights.length; j++) {
        const ds = weights[j] * (reached[j] - mean);
        for (let k = 0; k < dim; k++) {
          dq[k] += (ds * keys[j][k]) / by;
          dkeys[j][k] += (ds * question[k]) / by;
          dvalues[j][k] += weights[j] * dh[k];
        }
      }
      back(where.question, at, dq);
      for (let k = 0; k < dim; k++) dx[at][k] += dh[k];
    }
    for (let t = 0; t < ids.length; t++) {
      back(where.key, t, dkeys[t]);
      back(where.value, t, dvalues[t]);
    }
    for (let t = 0; t < ids.length; t++) {
      for (let k = 0; k < dim; k++) {
        grad[where.words + ids[t] * dim + k] += dx[t][k];
        if (positions) grad[where.places + t * dim + k] += dx[t][k];
      }
    }
  }
  return { loss, grad };
}

export type Training = {
  /** The numbers of the head at the start, then after each pass. */
  snapshots: Float64Array[];
  /** The mean loss over all the examples at the same moments. */
  losses: number[];
};

/** Adam on small batches, drawn in a new order at each pass. */
export function train(model: Model, examples: Example[], { epochs, seed, causal = false, rate = 0.02, batch = 8 }: {
  epochs: number; seed: number; causal?: boolean; rate?: number; batch?: number;
}): Training {
  const rng = createRng(seed);
  const own: Model = { ...model, params: model.params.slice() };
  const first = new Float64Array(own.params.length);
  const second = new Float64Array(own.params.length);
  const order = examples.map((_, i) => i);
  const whole = () => meanLoss(own, examples, { causal });
  const snapshots = [own.params.slice()];
  const losses = [whole()];
  let steps = 0;
  for (let epoch = 0; epoch < epochs; epoch++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (let from = 0; from < order.length; from += batch) {
      const { grad } = lossOf(own, order.slice(from, from + batch).map((i) => examples[i]), { causal });
      steps++;
      for (let i = 0; i < grad.length; i++) {
        first[i] = 0.9 * first[i] + 0.1 * grad[i];
        second[i] = 0.999 * second[i] + 0.001 * dmath.pow(grad[i], 2);
        own.params[i] -= (rate * (first[i] / (1 - dmath.pow(0.9, steps)))) / (Math.sqrt(second[i] / (1 - dmath.pow(0.999, steps))) + 1e-8);
      }
    }
    snapshots.push(own.params.slice());
    losses.push(whole());
  }
  return { snapshots, losses };
}

const person = (word: string) => PERSONS.some(([w]) => w === word);

/** Whether seven words make a sentence of the corpus; the same person twice is allowed. */
export function wellFormed([a, first, doing, b, second, question, answer]: string[]): boolean {
  if (!person(first) || !person(second) || !DOINGS.includes(doing)) return false;
  const asked = ASKED.find((q) => QUESTIONS[q] === question);
  return a === article(first) && b === article(second) && asked !== undefined && answer === (asked === "agit" ? first : second);
}

function drawn(probs: number[], rng: () => number): number {
  let left = rng();
  let i = 0;
  while (i < probs.length - 1 && left >= probs[i]) left -= probs[i++];
  return i;
}

/** A head writing on its own: each word is drawn from what it expects after those already written. */
export function write(model: Model, rng: () => number): string[] {
  const ids = [idOf(Object.values(ARTICLES)[drawn([0.5, 0.5], rng)])];
  while (ids.length < LENGTH) ids.push(drawn(look(model, ids, ids.length - 1, { causal: true }).probs, rng));
  return ids.map((i) => VOCABULARY[i]);
}

export type Spread = {
  /** The weight of the most looked-at word, on average. */
  top: number;
  /** How much the weights still move with the scores: the sum of p(1 − p), on average. */
  slope: number;
  /** The weights of the first two questions. */
  examples: number[][];
};

/** Questions and keys drawn at random, with coordinates of mean 0 and variance 1. */
export function randomQuestions({ dim, words, scaled, draws = 500, seed = 1 }: { dim: number; words: number; scaled: boolean; draws?: number; seed?: number }): Spread {
  const rng = createRng(seed);
  const vector = () => Array.from({ length: dim }, () => gaussian(rng));
  const all = Array.from({ length: draws }, () => {
    const question = vector();
    const keys = Array.from({ length: words }, vector);
    return attend(question, keys, keys.map(() => [0]), { scaled }).weights;
  });
  const mean = (of: (weights: number[]) => number) => all.reduce((t, w) => t + of(w), 0) / draws;
  return { top: mean((w) => Math.max(...w)), slope: mean((w) => 1 - dot(w, w)), examples: all.slice(0, 2) };
}
