import { LANG, tr } from "../i18n";
import { createRng } from "../rng";
import { dmath } from "../dmath";

// Word vectors on a small French corpus written by the code: counting who stands near whom, weighing
// the counts (PPMI), comparing vectors, and learning short vectors by predicting the neighbours of each
// word against words drawn at random (skip-gram with negative sampling).

export type Family = "personnes" | "animaux" | "fruits";
export const FAMILIES: Record<Family, string[]> = {
  personnes: ["roi", "reine", "prince", "princesse", "homme", "femme", "garçon", "fille"],
  animaux: ["chat", "chien", "vache", "chèvre"],
  fruits: ["citron", "melon", "pomme", "poire"],
};
export const WORDS: string[] = Object.values(FAMILIES).flat();

// The corpus is French and stays French: the words are the data, and what identifies them. The English page shows
// each one through its gloss, so that a sentence of the text reads as English.
const ENGLISH: Record<string, string> = {
  roi: "king", reine: "queen", prince: "prince", princesse: "princess", homme: "man", femme: "woman", garçon: "boy", fille: "girl",
  chat: "cat", chien: "dog", vache: "cow", chèvre: "goat", citron: "lemon", melon: "melon", pomme: "apple", poire: "pear",
  un: "a", une: "a", dort: "sleeps", renifle: "sniffs", gambade: "frolics", boit: "drinks",
  "mûrit": "ripens", pousse: "grows", tombe: "falls", parfume: "smells sweet", "règne": "reigns", gouverne: "governs",
  laboure: "plows", cuisine: "cooks", semble: "seems", "fière": "proud", fier: "proud", contente: "happy", content: "happy",
  joue: "plays", apprend: "learns", vote: "votes", conduit: "drives", souvent: "often", ici: "here", alors: "then", parfois: "sometimes",
};
/** A word of the corpus as the page shows it: itself in French, its English gloss in English. */
export const shown = (word: string): string => (LANG === "en" ? ENGLISH[word] ?? word : word);
/** What the families are called on the page. */
export const FAMILY_NAMES: Record<Family, string> = {
  personnes: tr("personnes", "people"), animaux: tr("animaux", "animals"), fruits: tr("fruits", "fruits"),
};
export const familyOf = (word: string): Family => (Object.keys(FAMILIES) as Family[]).find((f) => FAMILIES[f].includes(word))!;

const FEMININE = ["reine", "princesse", "femme", "fille", "vache", "chèvre", "pomme", "poire"];
const ROYAL = ["roi", "reine", "prince", "princesse"];
const YOUNG = ["prince", "princesse", "garçon", "fille"];
const FILLERS = ["souvent", "ici", "alors", "parfois"];

const pick = <T>(rng: () => number, list: T[]): T => list[Math.floor(rng() * list.length)];

/** What a sentence can say of a word: for a person, one of the three things that set it apart. */
function said(rng: () => number, word: string): string[] {
  const family = familyOf(word);
  if (family === "animaux") return [pick(rng, ["dort", "renifle", "gambade", "boit"])];
  if (family === "fruits") return [pick(rng, ["mûrit", "pousse", "tombe", "parfume"])];
  const trait = Math.floor(rng() * 3);
  if (trait === 0) return [pick(rng, ROYAL.includes(word) ? ["règne", "gouverne"] : ["laboure", "cuisine"])];
  if (trait === 1) return ["semble", pick(rng, FEMININE.includes(word) ? ["fière", "contente"] : ["fier", "content"])];
  return [pick(rng, YOUNG.includes(word) ? ["joue", "apprend"] : ["vote", "conduit"])];
}

/** How much less often than the others a rare word is drawn. */
const SELDOM = 1 / 8;

/** Sentences of the kind « une reine gouverne ». */
export function corpus(seed: number, n: number, { rare = [], fillers = false }: { rare?: string[]; fillers?: boolean } = {}): string[][] {
  const rng = createRng(seed);
  const weights = WORDS.map((w) => (rare.includes(w) ? SELDOM : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  return Array.from({ length: n }, () => {
    let draw = rng() * total;
    let i = 0;
    while (i < WORDS.length - 1 && draw >= weights[i]) draw -= weights[i++];
    const word = WORDS[i];
    const sentence = [FEMININE.includes(word) ? "une" : "un", word, ...said(rng, word)];
    return fillers ? [pick(rng, FILLERS), ...sentence, pick(rng, FILLERS)] : sentence;
  });
}

const vocabulary = (sentences: string[][]) => [...new Set(sentences.flat())];

export type Counts = { words: string[]; counts: number[][] };

/** For each word, how many times each other word stands at most `window` places from it. */
export function cooccurrence(sentences: string[][], window: number): Counts {
  const words = vocabulary(sentences);
  const index = new Map(words.map((w, i) => [w, i]));
  const counts = words.map(() => words.map(() => 0));
  for (const s of sentences) {
    for (let i = 0; i < s.length; i++) {
      for (let j = Math.max(0, i - window); j <= Math.min(s.length - 1, i + window); j++) {
        if (j !== i) counts[index.get(s[i])!][index.get(s[j])!]++;
      }
    }
  }
  return { words, counts };
}

/** Positive pointwise mutual information: log₂ of a count over the count chance would give, when positive. */
export function ppmi(counts: number[][]): number[][] {
  const rows = counts.map((r) => r.reduce((a, b) => a + b, 0));
  const columns = counts[0].map((_, j) => counts.reduce((t, r) => t + r[j], 0));
  const total = rows.reduce((a, b) => a + b, 0);
  return counts.map((r, i) => r.map((c, j) => (c === 0 ? 0 : Math.max(0, dmath.log2((c * total) / (rows[i] * columns[j]))))));
}

const dot = (a: number[], b: number[]) => a.reduce((t, v, i) => t + v * b[i], 0);
const length = (a: number[]) => Math.sqrt(dot(a, a));

export function cosine(a: number[], b: number[]): number {
  const both = length(a) * length(b);
  return both === 0 ? 0 : dot(a, b) / both;
}

export const distance = (a: number[], b: number[]): number => length(a.map((v, i) => v - b[i]));

export type Measure = "cosine" | "distance";
export type Ranked = { word: string; score: number };
export type Vectors = Map<string, number[]>;

/** The candidates from the nearest to the farthest from a point, by angle or by distance. */
function nearTo(vectors: Vectors, point: number[], candidates: string[], measure: Measure): Ranked[] {
  const scored = candidates.map((word) => ({ word, score: measure === "cosine" ? cosine(point, vectors.get(word)!) : distance(point, vectors.get(word)!) }));
  return scored.sort((a, b) => (measure === "cosine" ? b.score - a.score : a.score - b.score));
}

export const ranked = (vectors: Vectors, word: string, candidates: string[], measure: Measure): Ranked[] =>
  nearTo(vectors, vectors.get(word)!, candidates.filter((w) => w !== word), measure);

/** Which word is to `c` what `a` is to `b`: the nearest, in angle, to a − b + c, the three left out. */
export function analogy(vectors: Vectors, a: string, b: string, c: string, candidates: string[]): Ranked[] {
  const unit = (w: string) => {
    const v = vectors.get(w)!;
    const l = length(v) || 1;
    return v.map((x) => x / l);
  };
  const [x, y, z] = [unit(a), unit(b), unit(c)];
  const point = x.map((v, i) => v - y[i] + z[i]);
  return nearTo(vectors, point, candidates.filter((w) => w !== a && w !== b && w !== c), "cosine");
}

export type Run = {
  words: string[];
  dim: number;
  /** The vectors of all the words, one after the other: at the start, then after each pass. */
  snapshots: Float64Array[];
  /** The mean loss per pair at the same moments. */
  losses: number[];
};

const sigmoid = (v: number) => 1 / (1 + dmath.exp(-v));
const logSigmoid = (v: number) => (v > 0 ? -dmath.log1p(dmath.exp(-v)) : v - dmath.log1p(dmath.exp(v)));

export function skipgram(sentences: string[][], { dim, epochs, seed, window = 2, negatives = 5, rate = 0.05 }: {
  dim: number; epochs: number; seed: number; window?: number; negatives?: number; rate?: number;
}): Run {
  const rng = createRng(seed);
  const { words, counts } = cooccurrence(sentences, window);
  const size = words.length;
  const pairs: [number, number][] = counts.flatMap((row, i) => row.flatMap((c, j) => Array.from({ length: c }, (): [number, number] => [i, j])));
  // Negative words are drawn as often as they occur, raised to the power 3/4.
  const often = counts.map((row) => dmath.pow(row.reduce((a, b) => a + b, 0), 0.75));
  const sum = often.reduce((a, b) => a + b, 0);
  const chance = often.map((v) => v / sum);
  const cumulated = chance.map(((t) => (v: number) => (t += v))(0));
  const draw = () => {
    const u = rng();
    let i = 0;
    while (i < size - 1 && u >= cumulated[i]) i++;
    return i;
  };

  const own = Float64Array.from({ length: size * dim }, () => (rng() - 0.5) / Math.sqrt(dim));
  const context = new Float64Array(size * dim);
  const score = (i: number, j: number) => {
    let t = 0;
    for (let k = 0; k < dim; k++) t += own[i * dim + k] * context[j * dim + k];
    return t;
  };
  /** The loss the draws of negative words give on average, over all the pairs. */
  const loss = () => {
    let total = 0;
    for (let i = 0; i < size; i++) {
      const of = counts[i].reduce((a, b) => a + b, 0);
      for (let j = 0; j < size; j++) {
        const s = score(i, j);
        total -= counts[i][j] * logSigmoid(s) + of * negatives * chance[j] * logSigmoid(-s);
      }
    }
    return total / pairs.length;
  };

  const snapshots = [own.slice()];
  const losses = [loss()];
  const shift = new Float64Array(dim);
  for (let epoch = 0; epoch < epochs; epoch++) {
    for (let i = pairs.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
    }
    // The step shrinks pass after pass, so that the vectors settle.
    const step = rate * (1 - (0.9 * epoch) / epochs);
    for (const [word, near] of pairs) {
      shift.fill(0);
      for (let n = 0; n <= negatives; n++) {
        const other = n === 0 ? near : draw();
        const slope = step * ((n === 0 ? 1 : 0) - sigmoid(score(word, other)));
        for (let k = 0; k < dim; k++) {
          shift[k] += slope * context[other * dim + k];
          context[other * dim + k] += slope * own[word * dim + k];
        }
      }
      for (let k = 0; k < dim; k++) own[word * dim + k] += shift[k];
    }
    snapshots.push(own.slice());
    losses.push(loss());
  }
  return { words, dim, snapshots, losses };
}

export const vectorsOf = (run: Run, epoch: number): Vectors =>
  new Map(run.words.map((w, i) => [w, Array.from(run.snapshots[epoch].subarray(i * run.dim, (i + 1) * run.dim))]));
