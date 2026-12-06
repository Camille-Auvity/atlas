import { repaired, type Challenge } from "../challenge";
import { accuracy, answerOf, init, look, train, type Cnn, type Example, type Image } from "../demos/cnn";
import { contrasted, inverted, moved, recentred, SHAPE, thickened, type Course } from "../demos/digits";
import { percentOf } from "../format";
import { LOCALE, tr } from "../i18n";

// The three ways the fiche of the handwritten digits breaks its network, once it has learnt.

/** Images never shown on which every challenge is tried. */
export const TRIED = 300;
const GOAL = 0.9;
/** The images pushed into the corner are moved by this many cells, down and to the right. */
export const PUSH = 4;
/** The images of each digit the poor network learns from. */
const EACH = 10;
const SHOWN = 6;

export type ShiftFix = "none" | "contrast" | "thick" | "centre";
export type InvertFix = "none" | "contrast" | "centre" | "invert";
export type FewFix = "none" | "longer" | "wider" | "more";
export type DigitKnobs = { shift: ShiftFix; invert: InvertFix; few: FewFix };
export type DigitId = keyof DigitKnobs;
export type DigitChallenge = Challenge<DigitKnobs> & { id: DigitId };

const CHANGES: Record<ShiftFix | InvertFix, (image: Image) => Image> = {
  none: (image) => image, contrast: contrasted, thick: thickened, centre: recentred, invert: inverted,
};

export type Trial = {
  /** The share of the images never shown that are named right. */
  share: number;
  /** For the poor network, the share named right among those it learnt. */
  learntShare?: number;
  learnt?: number;
  shown: { image: Image; label: number; answer: number }[];
};

const percent = (v: number) => percentOf(Math.round(v * 100) / 100);

function tried(net: Cnn, images: Example[]): Pick<Trial, "share" | "shown"> {
  return {
    share: accuracy(net, images),
    shown: images.slice(0, SHOWN).map(({ image, label }) => ({ image, label, answer: answerOf(look(net, image).probabilities) })),
  };
}

function few(learnt: Course, fix: FewFix): Trial {
  const held = learnt.data.test.slice(0, TRIED);
  if (fix === "more") return { ...tried(learnt.net, held), learntShare: accuracy(learnt.net, learnt.data.train.slice(0, 500)), learnt: learnt.data.train.length };
  const count = Array.from({ length: 10 }, () => 0);
  const handful = learnt.data.train.filter((e) => count[e.label]++ < EACH);
  const shape = fix === "wider" ? { ...SHAPE, blocks: SHAPE.blocks.map((b) => ({ ...b, filters: 2 * b.filters })) } : SHAPE;
  const net = train(init(shape, 1), handful, { epochs: fix === "longer" ? 30 : 10, seed: 1, rate: 0.005, batch: 10 }).at(-1)!;
  return { ...tried(net, held), learntShare: accuracy(net, handful), learnt: handful.length };
}

const trials = new WeakMap<Course, Map<string, Trial>>();

/** What a challenge gives with these settings; computed once for each. */
export function digitTrial(learnt: Course, id: DigitId, knobs: DigitKnobs): Trial {
  const kept = trials.get(learnt) ?? new Map<string, Trial>();
  trials.set(learnt, kept);
  const key = `${id} ${knobs[id]}`;
  let trial = kept.get(key);
  if (!trial) {
    if (id === "few") trial = few(learnt, knobs.few);
    else {
      const damage = id === "shift" ? (image: Image) => moved(image, PUSH, PUSH) : inverted;
      const change = CHANGES[knobs[id]];
      trial = tried(learnt.net, learnt.data.test.slice(0, TRIED).map((e) => ({ image: change(damage(e.image)), label: e.label })));
    }
    kept.set(key, trial);
  }
  return trial;
}

const BROKEN: DigitKnobs = { shift: "none", invert: "none", few: "none" };

function challenges(learnt: Course): DigitChallenge[] {
  const whole = () => accuracy(learnt.net, learnt.data.test.slice(0, TRIED));
  const judge = (id: DigitId, done: string, notYet: string) => (knobs: DigitKnobs) => {
    const trial = digitTrial(learnt, id, knobs);
    const met = trial.share >= GOAL;
    const beside: [string, string] = id === "few"
      ? [tr("Sur les images apprises", "On the images it learnt"), percent(trial.learntShare!)]
      : [tr("Sur les images d’origine", "On the original images"), percent(whole())];
    const other: [string, string] = id === "few" ? [tr("Images apprises", "Images learnt"), trial.learnt!.toLocaleString(LOCALE)] : [tr("Réussite demandée", "Target success rate"), percent(GOAL)];
    return {
      measure: [tr(`Réussite sur ${TRIED} images jamais vues`, `Success rate on ${TRIED} images never seen`), percent(trial.share)] as [string, string],
      figures: [beside, other],
      repaired: met,
      status: repaired(met, done, notYet),
    };
  };
  return [
    {
      id: "shift", name: tr("Le chiffre dans un coin", "The digit in a corner"), broken: BROKEN,
      goal: tr(`retrouver au moins ${percent(GOAL)} de réussite sur des chiffres décalés.`, `get back to at least ${percent(GOAL)} success on shifted digits.`),
      story: () => tr(
        `Les mêmes chiffres, poussés de ${PUSH} cases vers le bas et la droite : la réussite tombe de ${percent(whole())} à ${percent(digitTrial(learnt, "shift", BROKEN).share)}.`,
        `The same digits, pushed ${PUSH} cells down and to the right: success drops from ${percent(whole())} to ${percent(digitTrial(learnt, "shift", BROKEN).share)}.`,
      ),
      judge: judge("shift", tr("remis au centre, le chiffre est de nouveau là où le réseau l’a toujours vu.", "back in the center, the digit is again where the network has always seen it."), tr("le réseau cherche encore chaque trait à son ancienne place.", "the network still looks for each stroke where it used to be.")),
    },
    {
      id: "invert", name: tr("Noir sur blanc", "Black on white"), broken: BROKEN,
      goal: tr(`retrouver au moins ${percent(GOAL)} de réussite sur des chiffres noirs sur fond blanc.`, `get back to at least ${percent(GOAL)} success on black digits on a white background.`),
      story: () => tr(
        `Les mêmes chiffres, écrits en noir sur blanc comme sur une feuille : la réussite tombe de ${percent(whole())} à ${percent(digitTrial(learnt, "invert", BROKEN).share)}.`,
        `The same digits, written in black on white like on a sheet of paper: success drops from ${percent(whole())} to ${percent(digitTrial(learnt, "invert", BROKEN).share)}.`,
      ),
      judge: judge("invert", tr("l’encre vaut de nouveau 1 et le papier 0, comme dans les images apprises.", "ink is 1 again and paper 0, as in the images it learnt."), tr("le réseau prend encore le papier pour de l’encre.", "the network still takes the paper for ink.")),
    },
    {
      id: "few", name: tr("Cent images seulement", "Only a hundred images"), broken: BROKEN,
      goal: tr(`atteindre ${percent(GOAL)} de réussite sur des images jamais vues.`, `reach ${percent(GOAL)} success on images never seen.`),
      story: () => {
        const trial = digitTrial(learnt, "few", BROKEN);
        return tr(
          `Avec ${EACH} images de chaque chiffre, le réseau en nomme ${percent(trial.learntShare!)} parmi celles qu’il a apprises, mais ${percent(trial.share)} seulement des autres.`,
          `With ${EACH} images of each digit, the network names ${percent(trial.learntShare!)} of those it learnt, but only ${percent(trial.share)} of the others.`,
        );
      },
      judge: judge("few", tr("avec cinquante fois plus d’exemples, ce qui est appris vaut aussi pour les images nouvelles.", "with fifty times more examples, what is learnt holds for new images too."), tr("il connaît ses cent images par cœur, et cela ne suffit pas pour les autres.", "it knows its hundred images by heart, and that is not enough for the others.")),
    },
  ];
}

const made = new WeakMap<Course, DigitChallenge[]>();

/** The challenges of a network that has learnt; the same list for the same one. */
export function digitChallenges(learnt: Course): readonly DigitChallenge[] {
  let list = made.get(learnt);
  if (!list) made.set(learnt, (list = challenges(learnt)));
  return list;
}
