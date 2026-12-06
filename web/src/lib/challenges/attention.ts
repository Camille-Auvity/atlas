import { repaired, type Challenge } from "../challenge";
import {
  answered, attend, createModel, heldOut, idOf, look, meanLoss, nextWords, QUESTIONS, randomQuestions, said, train,
  shown, VOCABULARY, wellFormed, write, type Model, type Question, type Training,
} from "../demos/attention";
import { num, percentOf } from "../format";
import { tr } from "../i18n";
import { createRng } from "../rng";

// The data of the three parts of the fiche, and the three ways it breaks attention.

export const DIM = 8;
/** The draws the two heads start from. */
const SEED_ANSWER = 3;
const SEED_WRITE = 4;
export const ANSWER_EPOCHS = 20;
export const WRITE_EPOCHS = 30;
export const UNSEEN = 12;

/** The settings the three parts open with. */
export const OPENING = { sense: 0, insist: 2, phrase: 0, question: "agit" as Question, epoch: ANSWER_EPOCHS, written: 0, read: 6 };

function memo<T>(build: (key: string) => T): (key: string) => T {
  const known = new Map<string, T>();
  return (key) => {
    let value = known.get(key);
    if (value === undefined) known.set(key, (value = build(key)));
    return value;
  };
}

// ——— Question, keys and values set by hand, in two coordinates of sense: justice and cooking.

export const HAND_SENTENCES: string[][] = [
  ["l’", "avocat", "plaide", "au", "tribunal"],
  ["ajoute", "l’", "avocat", "à", "la", "salade"],
  ["l’", "avocat", "mange", "au", "tribunal"],
];
type Entry = { key: [number, number]; value: [number, number] };
const TOOL: Entry = { key: [0, 1], value: [0, 0] };
/** A key says how much of a clue a word gives; a value says towards which sense. */
export const LEXICON: Record<string, Entry> = {
  "l’": TOOL, au: TOOL, à: TOOL, la: TOOL,
  avocat: { key: [1, 0], value: [1, 1] },
  plaide: { key: [2, 0], value: [3, 0] },
  tribunal: { key: [2.5, 0], value: [3, 0] },
  ajoute: { key: [1, 0], value: [0, 2] },
  mange: { key: [2, 0], value: [0, 3] },
  salade: { key: [2.5, 0], value: [0, 3] },
};
/** The senses of the word as the reader is told them. */
export const SENSE_NAMES: Record<string, string> = { indécis: tr("indécis", "undecided"), juriste: tr("juriste", "lawyer"), fruit: tr("fruit", "fruit") };
/** Below this gap between the two senses, neither wins. */
const GAP = 0.25;

export function senseRun(index: number, insist: number) {
  const words = HAND_SENTENCES[index];
  const question = [insist, 0];
  const { scores, weights, output } = attend(question, words.map((w) => LEXICON[w].key), words.map((w) => LEXICON[w].value));
  const [justice, cooking] = output;
  const most = Math.max(...weights);
  const shared = weights.every((w) => most - w < 1e-9);
  const sense = Math.abs(justice - cooking) < GAP ? "indécis" : justice > cooking ? "juriste" : "fruit";
  return { words, question, scores, weights, mix: [justice, cooking] as [number, number], sense, top: shared ? null : words[weights.indexOf(most)], most };
}

// ——— A head that learns to answer « qui agit ? » and « envers qui ? ».

const SPLIT = heldOut(1, UNSEEN);

type Head = { model: Model; run: Training };

const answering = memo((key): Head => {
  const [dim, positions, epochs] = key.split(" ").map(Number);
  const model = createModel(SEED_ANSWER, { dim, positions: positions === 1 });
  return { model, run: train(model, answered(SPLIT.train), { epochs, seed: SEED_ANSWER }) };
});
const answerHead = (dim = DIM, positions = true, epochs = ANSWER_EPOCHS) => answering(`${dim} ${positions ? 1 : 0} ${epochs}`);

const best = (probs: number[]) => VOCABULARY[probs.indexOf(Math.max(...probs))];

/** What a head answers on one sentence, as it stood after a pass. */
function answersTo({ model, run }: Head, sentence: string[], epoch: number) {
  return look({ ...model, params: run.snapshots[epoch] }, sentence.slice(0, -1).map(idOf), sentence.length - 2);
}

const solved = (head: Head, epoch: number) => SPLIT.test.filter((s) => best(answersTo(head, s, epoch).probs) === s[s.length - 1]).length;

/** The two sentences of the second part: the same words, the persons swapped. */
export const PHRASES: [string, string, string][] = [["princesse", "appelle", "roi"], ["roi", "appelle", "princesse"]];

export function answerRun(phrase: number, question: Question, epoch: number) {
  const head = answerHead();
  const [first, doing, second] = PHRASES[phrase];
  const sentence = said(first, doing, second, question);
  const { weights, probs } = answersTo(head, sentence, epoch);
  const ranked = VOCABULARY.map((word, i) => ({ word, p: probs[i] })).sort((a, b) => b.p - a.p).slice(0, 4);
  return {
    sentence, words: sentence.slice(0, -1), weights, looked: weights.indexOf(Math.max(...weights)),
    answer: ranked[0].word, expected: sentence[sentence.length - 1], ranked, solved: solved(head, epoch), loss: head.run.losses[epoch],
  };
}

// ——— A head that learns every next word, behind a mask or not.

const writing = memo((key): Head => {
  const [causal, copies, epochs] = key.split(" ").map(Number);
  const model = createModel(SEED_WRITE, { dim: DIM, positions: true });
  const examples = nextWords(Array.from({ length: copies }, () => SPLIT.train).flat());
  return { model, run: train(model, examples, { epochs, seed: SEED_WRITE, causal: causal === 1 }) };
});
const writeHead = (causal: boolean, copies = 1, epochs = WRITE_EPOCHS) => writing(`${causal ? 1 : 0} ${copies} ${epochs}`);
const after = ({ model, run }: Head): Model => ({ ...model, params: run.snapshots[run.snapshots.length - 1] });

/** The sentences of the third part. */
export const READINGS: [string, string, string, Question][] = [
  ["reine", "suit", "roi", "agit"], ["garçon", "regarde", "fille", "subit"], ["femme", "appelle", "prince", "agit"],
];

export function wordsRun(index: number, read: number) {
  const model = after(writeHead(true));
  const sentence = said(...READINGS[index]);
  const ids = sentence.slice(0, read).map(idOf);
  const rows = ids.map((_, at) => look(model, ids, at, { causal: true }));
  const next = VOCABULARY.map((word, i) => ({ word, p: rows[read - 1].probs[i] })).sort((a, b) => b.p - a.p).slice(0, 5);
  return { words: sentence.slice(0, read), matrix: rows.map((r) => r.weights), next, follows: sentence[read] };
}

// ——— The three ways it breaks.

export type OrderFix = "none" | "wider" | "longer" | "positions";
export type FutureFix = "none" | "more" | "longer" | "mask";
export type RootFix = "none" | "words" | "shorter" | "root";
export type AttentionKnobs = { order: OrderFix; future: FutureFix; root: RootFix };
export type AttentionId = "order" | "future" | "root";
export type AttentionChallenge = Challenge<AttentionKnobs> & { id: AttentionId; offers: (keyof AttentionKnobs)[] };

const ORDER_HEADS: Record<OrderFix, [number, boolean, number]> = {
  none: [DIM, false, ANSWER_EPOCHS], wider: [2 * DIM, false, ANSWER_EPOCHS], longer: [DIM, false, 3 * ANSWER_EPOCHS], positions: [DIM, true, ANSWER_EPOCHS],
};
const FUTURE_HEADS: Record<FutureFix, [boolean, number, number]> = {
  none: [false, 1, WRITE_EPOCHS], more: [false, 2, WRITE_EPOCHS], longer: [false, 1, 2 * WRITE_EPOCHS], mask: [true, 1, WRITE_EPOCHS],
};
const WRITTEN = 100;
const SHOWN = 10;
const WRITE_SEED = 7;
const ROOT_RUNS: Record<RootFix, { dim: number; words: number; scaled: boolean }> = {
  none: { dim: 64, words: 8, scaled: false }, words: { dim: 64, words: 32, scaled: false },
  shorter: { dim: 32, words: 8, scaled: false }, root: { dim: 64, words: 8, scaled: true },
};

export type Row = { asked: string; found: string; right: boolean };
export type Trial = {
  /** What the head was asked, or what it wrote. */
  rows: Row[];
  right: number;
  total: number;
  /** The loss at the end of training, on what the head was shown. */
  loss: number;
  /** For the random questions. */
  top: number;
  slope: number;
  examples: number[][];
};

const EMPTY: Trial = { rows: [], right: 0, total: 0, loss: 0, top: 0, slope: 0, examples: [] };

const trials = memo((key): Trial => {
  const [id, fix] = key.split(" ");
  if (id === "order") {
    const head = answerHead(...ORDER_HEADS[fix as OrderFix]);
    const epoch = head.run.snapshots.length - 1;
    const rows = SPLIT.test.map((s) => {
      const found = best(answersTo(head, s, epoch).probs);
      return { asked: `${s.slice(0, 5).map(shown).join(" ")} — ${shown(s[5])}`, found: shown(found), right: found === s[6] };
    });
    return { ...EMPTY, rows, right: rows.filter((r) => r.right).length, total: rows.length, loss: head.run.losses[epoch] };
  }
  if (id === "future") {
    const head = writeHead(...FUTURE_HEADS[fix as FutureFix]);
    const model = after(head);
    const rng = createRng(WRITE_SEED);
    const made = Array.from({ length: WRITTEN }, () => write(model, rng));
    const rows = made.slice(0, SHOWN).map((s) => ({ asked: s.map(shown).join(" "), found: "", right: wellFormed(s) }));
    const causal = fix === "mask";
    return { ...EMPTY, rows, right: made.filter(wellFormed).length, total: WRITTEN, loss: meanLoss(model, nextWords(SPLIT.train), { causal }) };
  }
  const spread = randomQuestions(ROOT_RUNS[fix as RootFix]);
  return { ...EMPTY, top: spread.top, slope: spread.slope, examples: spread.examples };
});
export const trialRun = (id: AttentionId, k: AttentionKnobs): Trial => trials(`${id} ${k[id]}`);
export const rootShape = (fix: RootFix) => ROOT_RUNS[fix];

const percent = (v: number) => percentOf(v);
const BROKEN: AttentionKnobs = { order: "none", future: "none", root: "none" };
const ORDER_GOAL = UNSEEN - 1;
const FUTURE_GOAL = 90;
const ROOT_GOAL = 0.5;

export const ATTENTION_CHALLENGES: AttentionChallenge[] = [
  {
    id: "order", name: tr("L’ordre perdu", "The lost order"), offers: ["order"], broken: BROKEN,
    goal: tr(`Faites répondre juste à au moins ${ORDER_GOAL} des ${UNSEEN} phrases jamais vues.`, `Make the model answer correctly on at least ${ORDER_GOAL} of the ${UNSEEN} sentences it has never seen.`),
    story: () => {
      const trial = trialRun("order", BROKEN);
      return tr(`Ce modèle ne reçoit pas la place des mots. « ${QUESTIONS.agit} » : pour lui, « une reine suit un roi » et « un roi suit une reine » sont le même sac de mots. Il répond juste à ${trial.right} phrases sur ${trial.total}.`,
        `This model is not given the place of the words. “${shown(QUESTIONS.agit)}”: to it, “a queen follows a king” and “a king follows a queen” are the same bag of words. It answers correctly on ${trial.right} sentences out of ${trial.total}.`);
    },
    judge: (k) => {
      const { right, total, loss } = trialRun("order", k);
      const met = right >= ORDER_GOAL;
      return {
        measure: [tr("Réponses justes", "Correct answers"), tr(`${right} sur ${total}`, `${right} out of ${total}`)],
        figures: [[tr("Perte à l’entraînement", "Training loss"), num(loss, 3)]],
        repaired: met,
        status: repaired(met, tr("avec la place de chaque mot, le premier et le second ne se confondent plus.", "with the place of each word, the first and the second are no longer confused."),
          tr("deux phrases faites des mêmes mots reçoivent exactement la même réponse.", "two sentences made of the same words get exactly the same answer.")),
      };
    },
  },
  {
    id: "future", name: tr("Lire l’avenir", "Reading the future"), offers: ["future"], broken: BROKEN,
    goal: tr(`Obtenez un modèle qui écrive au moins ${FUTURE_GOAL} phrases bien construites sur ${WRITTEN}.`, `Get a model that writes at least ${FUTURE_GOAL} well-formed sentences out of ${WRITTEN}.`),
    story: () => {
      const trial = trialRun("future", BROKEN);
      return tr(`Pendant l’entraînement, chaque mot pouvait regarder le mot qu’il devait deviner. La perte y tombe à ${num(trial.loss, 3)}. Laissé seul pour écrire ${trial.total} phrases, le modèle n’en réussit que ${trial.right}.`,
        `During training, each word could look at the word it had to guess. The loss falls to ${num(trial.loss, 3)} there. Left alone to write ${trial.total} sentences, the model gets only ${trial.right} right.`);
    },
    judge: (k) => {
      const { right, total, loss } = trialRun("future", k);
      const met = right >= FUTURE_GOAL;
      return {
        measure: [tr("Phrases bien construites", "Well-formed sentences"), tr(`${right} sur ${total}`, `${right} out of ${total}`)],
        figures: [[tr("Perte à l’entraînement", "Training loss"), num(loss, 3)]],
        repaired: met,
        status: repaired(met, tr("la perte est moins flatteuse, mais elle mesure enfin ce que le modèle saura faire.", "the loss looks less flattering, but it finally measures what the model will be able to do."),
          tr("le modèle a appris à recopier un mot qui, au moment d’écrire, n’existe pas encore.", "the model learned to copy a word that, at the moment of writing, does not exist yet.")),
      };
    },
  },
  {
    id: "root", name: tr("Un seul mot rafle tout", "One word takes all"), offers: ["root"], broken: BROKEN,
    goal: tr(`Faites tomber sous ${percent(ROOT_GOAL)} le poids moyen du mot le plus regardé.`, `Bring the average weight of the most-attended word under ${percent(ROOT_GOAL)}.`),
    story: () => {
      const trial = trialRun("root", BROKEN);
      return tr(`Questions et clés tirées au hasard, de 64 nombres chacune, sans rien diviser. Avant d’avoir rien appris, le mot le plus regardé prend déjà ${percent(trial.top)} du poids en moyenne.`,
        `Questions and keys drawn at random, 64 numbers each, with nothing divided. Before anything is learned, the most-attended word already takes ${percent(trial.top)} of the weight on average.`);
    },
    judge: (k) => {
      const { top, slope } = trialRun("root", k);
      const met = top <= ROOT_GOAL;
      return {
        measure: [tr("Poids du mot le plus regardé", "Weight of the most-attended word"), percent(top)],
        figures: [[tr("Pente moyenne du softmax", "Average softmax slope"), num(slope, 2)]],
        repaired: met,
        status: repaired(met, tr("les scores restent du même ordre quelle que soit la taille des vecteurs, et la pente demeure.", "the scores stay of the same order whatever the size of the vectors, and the slope remains."),
          tr("les scores s’écartent avec la taille des vecteurs : le softmax sature et ne laisse presque plus de pente.", "the scores spread out with the size of the vectors: the softmax saturates and leaves almost no slope.")),
      };
    },
  },
];
