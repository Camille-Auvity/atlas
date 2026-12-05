import { repaired, type Challenge } from "../challenge";
import {
  analogy, cooccurrence, corpus, familyOf, ppmi, ranked, skipgram, vectorsOf, WORDS,
  type Family, type Measure, type Ranked, type Run, type Vectors,
} from "../demos/embeddings";
import { pca, scoreOf } from "../demos/pca";

// The data of the three parts of the fiche, and the three ways it breaks word vectors.

export const SEED = 1;
export const PHRASES = 600;
export const EPOCHS = 30;
/** The coordinates of the vectors learnt in the second part. */
export const DIM = 8;

export type Weight = "raw" | "ppmi";

/** The settings the three parts open with. */
export const OPENING = { word: "reine", window: 2, weight: "raw" as Weight, epoch: EPOCHS, analogy: 0, dim: DIM };

function memo<T>(build: (key: string) => T): (key: string) => T {
  const known = new Map<string, T>();
  return (key) => {
    let value = known.get(key);
    if (value === undefined) known.set(key, (value = build(key)));
    return value;
  };
}

export const SENTENCES = corpus(SEED, PHRASES);

/** The rows of the counts, raw or weighed, as vectors. */
function rows(sentences: string[][], window: number, weight: Weight): Vectors {
  const { words, counts } = cooccurrence(sentences, window);
  const matrix = weight === "ppmi" ? ppmi(counts) : counts;
  return new Map(words.map((w, i) => [w, matrix[i]]));
}

const counted = memo((key) => {
  const [window, weight] = key.split(" ") as [string, Weight];
  return { words: cooccurrence(SENTENCES, Number(window)).words, vectors: rows(SENTENCES, Number(window), weight) };
});

const SHOWN = 8;

/** What stands near a word: its largest cases, and the words whose rows point the same way. */
export function countRun(word: string, window: number, weight: Weight) {
  const { words, vectors } = counted(`${window} ${weight}`);
  const row = vectors.get(word)!;
  const contexts = words.map((w, i) => ({ word: w, value: row[i] })).filter((c) => c.value > 0).sort((a, b) => b.value - a.value).slice(0, SHOWN);
  return { contexts, nearest: ranked(vectors, word, WORDS, "cosine").slice(0, 3), times: SENTENCES.filter((s) => s.includes(word)).length };
}

const learnt = memo((key): Run => {
  const [dim, n, epochs] = key.split(" ").map(Number);
  return skipgram(corpus(SEED, n), { dim, epochs, seed: SEED });
});
export const learntRun = (dim: number, n = PHRASES, epochs = EPOCHS): Run => learnt(`${dim} ${n} ${epochs}`);

const unit = (v: number[]) => {
  const length = Math.hypot(...v) || 1;
  return v.map((x) => x / length);
};

/** The words whose nearest word, by the measure given, is of their family. */
const mates = (vectors: Vectors, measure: Measure = "cosine") => WORDS.filter((w) => familyOf(ranked(vectors, w, WORDS, measure)[0].word) === familyOf(w)).length;

/** The plane the second part looks at: the first two principal components of the final vectors. */
let plane: ReturnType<typeof pca> | undefined;
const planeOf = () => {
  const last = vectorsOf(learntRun(DIM), EPOCHS);
  return (plane ??= pca(WORDS.map((w) => unit(last.get(w)!))));
};

export type Placed = { word: string; family: Family; x: number; y: number };

export function viewRun(epoch: number) {
  const run = learntRun(DIM);
  const vectors = vectorsOf(run, epoch);
  const model = planeOf();
  const points: Placed[] = WORDS.map((word) => {
    const u = unit(vectors.get(word)!);
    return { word, family: familyOf(word), x: scoreOf(model, u, 0), y: scoreOf(model, u, 1) };
  });
  return { points, mates: mates(vectors), loss: run.losses[epoch], shares: model.shares[0] + model.shares[1] };
}

export type Analogy = { a: string; b: string; c: string; answer: string };
const like = (a: string, b: string, c: string, answer: string): Analogy => ({ a, b, c, answer });
export const ANALOGIES: Analogy[] = [
  like("roi", "homme", "femme", "reine"), like("prince", "garçon", "fille", "princesse"),
  like("reine", "femme", "homme", "roi"), like("princesse", "fille", "garçon", "prince"),
  like("roi", "reine", "princesse", "prince"), like("femme", "homme", "garçon", "fille"),
  like("prince", "roi", "homme", "garçon"), like("reine", "princesse", "fille", "femme"),
];
export const written = ({ a, b, c }: Analogy) => `${a} − ${b} + ${c}`;

const answers = (vectors: Vectors): Ranked[][] => ANALOGIES.map(({ a, b, c }) => analogy(vectors, a, b, c, WORDS));
const solvedBy = (found: Ranked[][]) => found.filter((f, i) => f[0].word === ANALOGIES[i].answer).length;

export function analogyRun(index: number, dim: number) {
  const vectors = vectorsOf(learntRun(dim), EPOCHS);
  const asked = ANALOGIES[index];
  const all = answers(vectors);
  const [x, y, z] = [asked.a, asked.b, asked.c].map((w) => unit(vectors.get(w)!));
  const line = (name: string, values: number[]) => ({ name, values });
  return {
    asked,
    top: all[index].slice(0, 4),
    found: all[index][0].word,
    solved: solvedBy(all),
    /** The vectors of the calculation, each brought to length one. */
    rows: [line(asked.a, x), line(asked.b, y), line(asked.c, z), line("le calcul", x.map((v, i) => v - y[i] + z[i])), line(asked.answer, unit(vectors.get(asked.answer)!))],
  };
}

export type WindowFix = "none" | "wider" | "more" | "ppmi" | "narrow";
export type LengthFix = "none" | "more" | "window" | "cosine";
export type RoomFix = "none" | "more" | "longer" | "eight";
export type EmbeddingKnobs = { window: WindowFix; length: LengthFix; room: RoomFix };
export type EmbeddingId = keyof EmbeddingKnobs;
export type EmbeddingChallenge = Challenge<EmbeddingKnobs> & { id: EmbeddingId; offers: (keyof EmbeddingKnobs)[] };

/** The text read as one long line, so that a window crosses from a sentence into the next. */
const WINDOWS: Record<WindowFix, { window: number; phrases: number; weight: Weight }> = {
  none: { window: 20, phrases: PHRASES, weight: "raw" }, wider: { window: 50, phrases: PHRASES, weight: "raw" },
  more: { window: 20, phrases: 2 * PHRASES, weight: "raw" }, ppmi: { window: 20, phrases: PHRASES, weight: "ppmi" },
  narrow: { window: 2, phrases: PHRASES, weight: "raw" },
};
export const RARE = ["prince", "chèvre", "citron"];
const LENGTHS: Record<LengthFix, { window: number; phrases: number; measure: Measure }> = {
  none: { window: 2, phrases: PHRASES, measure: "distance" }, more: { window: 2, phrases: 5 * PHRASES, measure: "distance" },
  window: { window: 5, phrases: PHRASES, measure: "distance" }, cosine: { window: 2, phrases: PHRASES, measure: "cosine" },
};
const ROOMS: Record<RoomFix, { dim: number; phrases: number; epochs: number }> = {
  none: { dim: 2, phrases: PHRASES, epochs: EPOCHS }, more: { dim: 2, phrases: 10 * PHRASES, epochs: EPOCHS },
  longer: { dim: 2, phrases: PHRASES, epochs: 10 * EPOCHS }, eight: { dim: DIM, phrases: PHRASES, epochs: EPOCHS },
};

export type Answer = { asked: string; found: string; right: boolean };
export type Trial = { rows: Answer[]; right: number; figures: [string, string][] };

const neighbour = (vectors: Vectors, word: string, measure: Measure): Answer => {
  const found = ranked(vectors, word, WORDS, measure)[0].word;
  return { asked: word, found, right: familyOf(found) === familyOf(word) };
};
const number = (v: number) => v.toLocaleString("fr-FR");

const tried = memo((key): Trial => {
  const [id, fix] = key.split(" ");
  const done = (list: Answer[], figures: [string, string][]): Trial => ({ rows: list, right: list.filter((r) => r.right).length, figures });
  if (id === "window") {
    const { window, phrases, weight } = WINDOWS[fix as WindowFix];
    const vectors = rows([corpus(SEED, phrases).flat()], window, weight);
    return done(WORDS.map((w) => neighbour(vectors, w, "cosine")), [["Largeur de la fenêtre", `${window} mots de chaque côté`], ["Comptes", weight === "raw" ? "bruts" : "PPMI"], ["Phrases", number(phrases)]]);
  }
  if (id === "length") {
    const { window, phrases, measure } = LENGTHS[fix as LengthFix];
    const sentences = corpus(SEED, phrases, { rare: RARE });
    const vectors = rows(sentences, window, "raw");
    const seen = (word: string) => sentences.filter((s) => s.includes(word)).length;
    return done(RARE.map((w) => neighbour(vectors, w, measure)), [["Mesure", measure === "distance" ? "distance" : "angle (cosinus)"], ["Phrases avec « prince »", number(seen("prince"))], ["Phrases avec « roi »", number(seen("roi"))]]);
  }
  const { dim, phrases, epochs } = ROOMS[fix as RoomFix];
  const found = answers(vectorsOf(learntRun(dim, phrases, epochs), epochs));
  return done(ANALOGIES.map((a, i) => ({ asked: written(a), found: found[i][0].word, right: found[i][0].word === a.answer })), [["Coordonnées par mot", String(dim)], ["Passages", String(epochs)], ["Phrases", number(phrases)]]);
});
export const trialRun = (id: EmbeddingId, k: EmbeddingKnobs): Trial => tried(`${id} ${k[id]}`);

const BROKEN: EmbeddingKnobs = { window: "none", length: "none", room: "none" };
const MOST = 15;

function judged(id: EmbeddingId, k: EmbeddingKnobs, name: string, wanted: number, done: string, notYet: string) {
  const trial = trialRun(id, k);
  const met = trial.right >= wanted;
  return { measure: [name, `${trial.right} sur ${trial.rows.length}`] as [string, string], figures: trial.figures, repaired: met, status: repaired(met, done, notYet) };
}

export const EMBEDDING_CHALLENGES: EmbeddingChallenge[] = [
  {
    id: "window", name: "La fenêtre qui déborde", offers: ["window"], broken: BROKEN,
    goal: `Faites qu’au moins ${MOST} mots sur ${WORDS.length} aient pour plus proche voisin un mot de leur famille.`,
    story: () => `Le texte est lu d’un seul tenant, avec une fenêtre de ${WINDOWS.none.window} mots de chaque côté. Seuls ${trialRun("window", BROKEN).right} mots sur ${WORDS.length} ont pour plus proche voisin un mot de leur famille.`,
    judge: (k) => judged("window", k, "Mots bien entourés", MOST,
      "une fenêtre étroite ne compte que ce qui se dit vraiment du mot.",
      "la fenêtre ramasse les phrases voisines, qui parlent d’autre chose."),
  },
  {
    id: "length", name: "La longueur trompe", offers: ["length"], broken: BROKEN,
    goal: `Faites que les ${RARE.length} mots rares aient chacun pour plus proche voisin un mot de leur famille.`,
    story: () => `« prince », « chèvre » et « citron » sont devenus rares. Comparés par la distance entre leurs comptes, ${trialRun("length", BROKEN).right === 0 ? "aucun des trois ne trouve" : `seuls ${trialRun("length", BROKEN).right} trouvent`} un voisin de sa famille.`,
    judge: (k) => judged("length", k, "Mots rares bien entourés", RARE.length,
      "l’angle compare les proportions, sans tenir compte du nombre d’apparitions.",
      "un mot rare a de petits comptes : par la distance, il se rapproche de ce qui est petit, quel qu’en soit le sens."),
  },
  {
    id: "room", name: "Trop à l’étroit", offers: ["room"], broken: BROKEN,
    goal: `Obtenez les ${ANALOGIES.length} analogies justes.`,
    story: () => `Chaque mot n’a que ${ROOMS.none.dim} coordonnées. Les vecteurs appris ne réussissent que ${trialRun("room", BROKEN).right} analogies sur ${ANALOGIES.length}.`,
    judge: (k) => judged("room", k, "Analogies justes", ANALOGIES.length,
      "il y a la place de ranger séparément la couronne, le sexe, l’âge et la famille.",
      "deux nombres ne suffisent pas à ranger séparément tout ce qui distingue ces mots."),
  },
];

