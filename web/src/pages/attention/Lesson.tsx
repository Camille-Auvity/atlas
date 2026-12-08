import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { useStepper } from "../../components/lab/useStepper";
import { answerRun, ANSWER_EPOCHS, HAND_SENTENCES, OPENING, SENSE_NAMES, senseRun, trialRun, UNSEEN, wordsRun, type AttentionKnobs, type FutureFix, type OrderFix, type RootFix } from "../../lib/challenges/attention";
import { shown } from "../../lib/demos/attention";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { chance, followReading, replyReading, senseReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import {
  ASKED, ASKED_PHRASES, FUTURE, FUTURE_OPTIONS, INSIST, ORDER, ORDER_OPTIONS, percent, QUESTION, quoted, READ, READ_PHRASES, READ_SENTENCE, ROOT, ROOT_OPTIONS, SENSES, SENTENCE, two,
} from "./settings";
import { AttentionStage, HandChart, LearnChart, WordsChart } from "./views";

const NO_FIX: AttentionKnobs = { order: "none", future: "none", root: "none" };
const SENSE_ORDER = ["juriste", "fruit", "indécis"] as const;
const byLabel = (words: string[]) => [...new Set(words)].sort((a, b) => shown(a).localeCompare(shown(b)));
const label = <T extends string>(options: [T, string][], value: T) => options.find(([v]) => v === value)![1];

/** The lesson of attention: a question to the other words, the sense decided in the sentence, learned weights, the place of words, the next word, the future, the scale. */
export function AttentionLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [sense, setSense] = useState(OPENING.sense);
  const [insist, setInsist] = useState(OPENING.insist);
  const [phrase, setPhrase] = useState(OPENING.phrase);
  const [question, setQuestion] = useState(OPENING.question);
  const [written, setWritten] = useState(OPENING.written);
  const [read, setRead] = useState(1);
  const [order, setOrder] = useState<OrderFix>("none");
  const [future, setFuture] = useState<FutureFix>("none");
  const [root, setRoot] = useState<RootFix>("none");
  const [spoken, setSpoken] = useState({ learn: false, future: false });
  const player = useStepper(1, ANSWER_EPOCHS + 1, 350);
  const epoch = player.step - 1;

  const hand = senseRun(sense, insist);
  const learnt = answerRun(phrase, question, epoch);
  const words = wordsRun(written, read);
  const next = words.next[0];
  const orderTrial = trialRun("order", { ...NO_FIX, order });
  const futureTrial = trialRun("future", { ...NO_FIX, future });
  const rootTrial = trialRun("root", { ...NO_FIX, root });

  // The questions are answered from the heads themselves.
  const opening = senseRun(OPENING.sense, OPENING.insist);
  const weightOf = (run: ReturnType<typeof senseRun>, word: string) => percent(run.weights[run.words.indexOf(word)]);
  const clueOptions = byLabel(["plaide", opening.top!, "au", "avocat"]);
  const torn = 2; // « l’avocat mange au tribunal »: one clue for each sense
  const flat = senseRun(torn, 0);
  const pressed = senseRun(torn, OPENING.insist);
  const flatRight = SENSE_ORDER.indexOf(flat.sense as (typeof SENSE_ORDER)[number]);
  const firstSolved = Array.from({ length: ANSWER_EPOCHS + 1 }, (_, e) => e).find((e) => answerRun(OPENING.phrase, OPENING.question, e).solved === UNSEEN) ?? ANSWER_EPOCHS;
  const solvedOptions = [...new Set([1, firstSolved, 5, ANSWER_EPOCHS])].sort((a, b) => a - b);
  const at = (e: number) => answerRun(OPENING.phrase, OPENING.question, e);
  const plain = trialRun("order", NO_FIX);
  const placed = trialRun("order", { ...NO_FIX, order: "positions" });
  const orderOptions = [...new Set([0, plain.right, UNSEEN - 1, UNSEEN])].sort((a, b) => a - b);
  const sixth = wordsRun(OPENING.written, 6).next[0];
  const first = wordsRun(OPENING.written, 1).next[0];
  const sureRight = sixth.p < 0.4 ? 0 : sixth.p < 0.8 ? 1 : 2;
  const unmasked = trialRun("future", NO_FIX);
  const masked = trialRun("future", { ...NO_FIX, future: "mask" });
  const writtenOptions = [...new Set([unmasked.right, 50, masked.right])].sort((a, b) => a - b);
  const bare = trialRun("root", NO_FIX);
  const scaled = trialRun("root", { ...NO_FIX, root: "root" });
  const topRight = bare.top < 0.3 ? 0 : bare.top < 0.7 ? 1 : 2;
  const senseName = (run: ReturnType<typeof senseRun>) => SENSE_NAMES[run.sense];

  const stage = (active: number) => {
    if (active <= 1) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("sens retenu", "sense kept")} <b>{senseName(hand)}</b></span>
            <span>{tr("mot le plus regardé", "most-attended word")} <b>{hand.top === null ? tr("aucun", "none") : shown(hand.top)}</b></span>
            <span>{tr("son poids", "its weight")} <b>{percent(hand.most)}</b></span>
          </div>
          <div className="panel"><HandChart sense={sense} insist={insist} /></div>
        </>
      );
    }
    if (active === 2) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("passages", "passes")} <b>{epoch}</b></span>
            <span>{tr("réponse", "answer")} <b>{shown(learnt.answer)}</b></span>
            <span>{tr("phrases jamais vues réussies", "unseen sentences solved")} <b>{tr(`${learnt.solved} sur ${UNSEEN}`, `${learnt.solved} out of ${UNSEEN}`)}</b></span>
          </div>
          <div className="panel"><LearnChart phrase={phrase} question={question} epoch={epoch} /></div>
        </>
      );
    }
    if (active === 3) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("réponses justes", "correct answers")} <b>{tr(`${orderTrial.right} sur ${orderTrial.total}`, `${orderTrial.right} out of ${orderTrial.total}`)}</b></span>
            <span>{tr("perte à l’entraînement", "training loss")} <b>{num(orderTrial.loss, 3)}</b></span>
          </div>
          <div className="panel"><AttentionStage id="order" knobs={{ ...NO_FIX, order }} /></div>
        </>
      );
    }
    if (active === 4) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("mots lus", "words read")} <b>{tr(`${read} sur 6`, `${read} out of 6`)}</b></span>
            <span>{tr("mot attendu", "expected word")} <b>{shown(next.word)}</b></span>
            <span>{tr("probabilité", "probability")} <b>{percent(next.p)}</b></span>
          </div>
          <div className="panel"><WordsChart written={written} read={read} /></div>
        </>
      );
    }
    if (active === 5) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("phrases bien construites", "well-formed sentences")} <b>{tr(`${futureTrial.right} sur ${futureTrial.total}`, `${futureTrial.right} out of ${futureTrial.total}`)}</b></span>
            <span>{tr("perte à l’entraînement", "training loss")} <b>{num(futureTrial.loss, 3)}</b></span>
          </div>
          <div className="panel"><AttentionStage id="future" knobs={{ ...NO_FIX, future }} /></div>
        </>
      );
    }
    return (
      <>
        <div className="lesson-readout">
          <span>{tr("poids du mot le plus regardé", "weight of the most-attended word")} <b>{percent(rootTrial.top)}</b></span>
          <span>{tr("pente moyenne du softmax", "average softmax slope")} <b>{num(rootTrial.slope, 2)}</b></span>
        </div>
        <div className="panel"><AttentionStage id="root" knobs={{ ...NO_FIX, root }} /></div>
      </>
    );
  };

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Poser une question aux autres mots", "Ask the other words a question")}
          keep={tr("un mot pose une question aux autres ; ceux dont la clé y répond bien lui transmettent leur valeur, selon des poids que le softmax tire des scores.", "a word asks the others a question; the ones whose key answers it well pass it their value, according to weights the softmax draws from the scores.")}>
          <p>{tr("« Avocat » a deux sens : le juriste et le fruit. Pour trancher, il pose une question aux autres mots de la phrase. Chacun a une clé, qui dit quel indice il offre, et une valeur, qui dit vers quel sens il tire. Ici, ces nombres sont réglés à la main.", "In French, “avocat” means both a lawyer and an avocado. To decide, it asks the other words in the sentence a question. Each has a key, which says what clue it offers, and a value, which says which sense it pulls toward. Here, these numbers are set by hand.")}</p>
          <Quiz question={tr(`Dans « ${HAND_SENTENCES[OPENING.sense].join(" ").replace("’ ", "’")} », quel mot reçoit le plus de poids de « avocat » (insistance ${OPENING.insist}) ?`, `In “${HAND_SENTENCES[OPENING.sense].map(shown).join(" ").replace("’ ", "’")}”, which word gets the most weight from “avocat” (insistence ${OPENING.insist})?`)}
            options={clueOptions.map(shown)}
            right={clueOptions.indexOf(opening.top!)}
            onAnswer={() => { setSense(OPENING.sense); setInsist(OPENING.insist); }}
            why={tr(`${quoted(opening.top!)} prend ${weightOf(opening, opening.top!)} du poids, devant ${quoted("plaide")} (${weightOf(opening, "plaide")}) ; ${quoted("au")} n’en reçoit que ${weightOf(opening, "au")}. Les deux mots qui parlent de justice lui apportent leur valeur : « avocat » penche vers le juriste.`,
              `${quoted(opening.top!)} takes ${weightOf(opening, opening.top!)} of the weight, ahead of ${quoted("plaide")} (${weightOf(opening, "plaide")}); ${quoted("au")} gets only ${weightOf(opening, "au")}. The two words that speak of justice bring it their value: “avocat” leans toward the lawyer.`)} />
          <Do>
            <Choice question={SENTENCE} value={sense} options={SENSES} onChange={setSense} />
          </Do>
          <See>{senseReading({ sense: hand.sense === "indécis" ? hand.sense : SENSE_NAMES[hand.sense], top: hand.top === null ? null : shown(hand.top) })}</See>
        </Step>

        <Step title={tr("Le sens se décide dans la phrase", "The sense is decided in the sentence")}
          keep={tr("l’insistance règle à quel point on suit les indices : à zéro, tous les mots comptent pareil et rien ne tranche.", "the insistence sets how closely the clues are followed: at zero, all words count the same and nothing settles it.")}>
          <p>{tr("Dans « l’avocat mange au tribunal », les indices se contredisent : « mange » tire vers la cuisine, « tribunal » vers la justice. Tout dépend de l’insistance avec laquelle la question cherche des indices.", "In “the avocat eats in court”, the clues contradict one another: “eats” pulls toward cooking, “court” toward justice. Everything depends on how hard the question looks for clues.")}</p>
          <Quiz question={tr("Dans « l’avocat mange au tribunal », avec une insistance de 0, quel sens « avocat » retient-il ?", "In “the avocat eats in court”, with an insistence of 0, which sense does “avocat” keep?")}
            options={SENSE_ORDER.map((s) => SENSE_NAMES[s])}
            right={flatRight}
            onAnswer={() => { setSense(torn); setInsist(0); }}
            why={tr(`Avec 0, les cinq mots pèsent ${percent(flat.most)} chacun : les deux sens reçoivent la même part (${two(flat.mix[0])} pour la justice, ${two(flat.mix[1])} pour la cuisine) et rien ne tranche : ${senseName(flat)}. À l’insistance ${OPENING.insist}, ${quoted(pressed.top!)} prend ${percent(pressed.most)} du poids : la justice l’emporte, ${two(pressed.mix[0])} contre ${two(pressed.mix[1])}.`,
              `With 0, the five words weigh ${percent(flat.most)} each: the two senses get the same share (${two(flat.mix[0])} for justice, ${two(flat.mix[1])} for cooking) and nothing settles it: ${senseName(flat)}. At an insistence of ${OPENING.insist}, ${quoted(pressed.top!)} takes ${percent(pressed.most)} of the weight: justice wins, ${two(pressed.mix[0])} against ${two(pressed.mix[1])}.`)} />
          <Do>
            <Choice question={SENTENCE} value={sense} options={SENSES} onChange={setSense} />
            <Slider question={INSIST} value={insist} min={0} max={4} ends={[tr("aucune", "none"), tr("très forte", "very strong")]} onChange={setInsist} />
          </Do>
          <See>{senseReading({ sense: hand.sense === "indécis" ? hand.sense : SENSE_NAMES[hand.sense], top: hand.top === null ? null : shown(hand.top) })}</See>
        </Step>

        <Step title={tr("Des poids appris", "Learned weights")}
          keep={spoken.learn ? tr("plus rien n’est réglé à la main : les trois tableaux de poids se règlent à l’entraînement, et la question apprend où regarder.", "nothing is set by hand anymore: the three tables of weights are set in training, and the query learns where to look.") : undefined}>
          <p>{tr("Ici, un petit modèle a appris à répondre à une question posée après une phrase, « qui agit ? » ou « envers qui ? ». Au départ, ses nombres sont tirés au hasard : regardez où va son attention, passage après passage.", "Here, a small model has learned to answer a question asked after a sentence, “who acts?” or “to whom?”. At the start, its numbers are drawn at random: watch where its attention goes, pass after pass.")}</p>
          <Quiz question={tr(`À partir de quel passage les ${UNSEEN} phrases jamais vues sont-elles toutes réussies ?`, `From which pass are all ${UNSEEN} unseen sentences solved?`)}
            options={solvedOptions.map((e) => tr(`le passage ${e}`, `pass ${e}`))}
            right={solvedOptions.indexOf(firstSolved)}
            onAnswer={() => { setSpoken((s) => ({ ...s, learn: true })); setPhrase(OPENING.phrase); setQuestion(OPENING.question); player.go(firstSolved + 1); }}
            why={tr(`Phrases réussies : ${at(0).solved} sur ${UNSEEN} au passage 0, ${at(firstSolved - 1).solved} au passage ${firstSolved - 1}, ${at(firstSolved).solved} sur ${UNSEEN} au passage ${firstSolved}. La question regarde ${quoted(at(firstSolved).words[at(firstSolved).looked])} et répond ${quoted(at(firstSolved).answer)} à ${percent(at(firstSolved).ranked[0].p)}.`,
              `Sentences solved: ${at(0).solved} out of ${UNSEEN} at pass 0, ${at(firstSolved - 1).solved} at pass ${firstSolved - 1}, ${at(firstSolved).solved} out of ${UNSEEN} at pass ${firstSolved}. The query looks at ${quoted(at(firstSolved).words[at(firstSolved).looked])} and answers ${quoted(at(firstSolved).answer)} at ${percent(at(firstSolved).ranked[0].p)}.`)} />
          <Do>
            <div className="row">
              <button type="button" className="btn primary" disabled={epoch >= ANSWER_EPOCHS} onClick={() => player.go(player.step + 1)}>{tr("Passage suivant", "Next pass")}</button>
              <button type="button" className="btn" onClick={player.toggle}>{player.running ? tr("Pause", "Pause") : tr("Lecture", "Play")}</button>
              <button type="button" className="btn" onClick={() => player.go(1)}>{tr("Recommencer", "Start again")}</button>
            </div>
            <Choice question={SENTENCE} value={phrase} options={ASKED_PHRASES} onChange={setPhrase} />
            <Choice question={QUESTION} value={question} options={ASKED} onChange={setQuestion} />
          </Do>
          <See>{replyReading({ epoch, answer: shown(learnt.answer), expected: shown(learnt.expected), looked: shown(learnt.words[learnt.looked]) })}</See>
        </Step>

        <Step title={tr("La place des mots", "The place of words")}
          keep={tr("l’attention seule voit un sac de mots : pour distinguer « un roi appelle une princesse » de « une princesse appelle un roi », il faut donner la place de chaque mot.", "attention alone sees a bag of words: to tell “a king calls a princess” from “a princess calls a king”, the place of each word has to be given.")}>
          <p>{tr("Pour répondre « qui agit ? », il faut savoir qui vient en premier. L’attention compare des mots sans savoir où ils sont. Ce modèle-ci ne reçoit pas la place des mots : « un roi appelle une princesse » et « une princesse appelle un roi » sont pour lui les mêmes mots.", "To answer “who acts?”, you have to know who comes first. Attention compares words without knowing where they are. This model is not given the place of the words: “a king calls a princess” and “a princess calls a king” are the same words to it.")}</p>
          <Quiz question={tr(`Sans la place des mots, combien des ${UNSEEN} phrases jamais vues ce modèle réussit-il ?`, `Without the place of the words, how many of the ${UNSEEN} unseen sentences does this model get right?`)}
            options={orderOptions.map((n) => tr(`${n} sur ${UNSEEN}`, `${n} out of ${UNSEEN}`))}
            right={orderOptions.indexOf(plain.right)}
            onAnswer={() => setOrder("positions")}
            why={tr(`${plain.right} sur ${UNSEEN}, la moitié : il répond ${plain.rows[0].found === plain.rows[1].found ? `« ${plain.rows[0].found} » aux deux phrases` : "la même chose aux deux phrases"} faites des mêmes mots (« ${plain.rows[0].asked} », « ${plain.rows[1].asked} »). Avec la place de chaque mot : ${placed.right} sur ${UNSEEN}.`,
              `${plain.right} out of ${UNSEEN}, half: it answers ${plain.rows[0].found === plain.rows[1].found ? `“${plain.rows[0].found}” to both sentences` : "the same thing to both sentences"} made of the same words (“${plain.rows[0].asked}”, “${plain.rows[1].asked}”). With the place of each word: ${placed.right} out of ${UNSEEN}.`)} />
          <Do>
            <Choice question={ORDER} value={order} options={ORDER_OPTIONS} onChange={setOrder} />
          </Do>
          <See>{tr(`Avec « ${label(ORDER_OPTIONS, order).toLowerCase()} », le modèle répond juste à ${orderTrial.right} phrases sur ${orderTrial.total}.`, `With “${label(ORDER_OPTIONS, order).toLowerCase()}”, the model answers correctly on ${orderTrial.right} sentences out of ${orderTrial.total}.`)}</See>
        </Step>

        <Step title={tr("Mot après mot", "Word by word")}
          keep={tr("le même calcul à chaque mot, chacun ne regardant que les mots déjà lus : c’est ainsi qu’un modèle de langue attend le suivant.", "the same calculation at each word, each looking only at the words already read: this is how a language model expects the next.")}>
          <p>{tr("Le même calcul se refait à chaque mot : chacun ne regarde que les mots déjà lus, et le modèle attend le suivant. Faites avancer la lecture et voyez la suite se refermer.", "The same calculation is redone at each word: each looks only at the words already read, and the model expects the next. Move the reading forward and watch what follows narrow down.")}</p>
          <Quiz question={tr("Après avoir lu les six mots « une reine suit un roi qui agit ? », avec quelle probabilité le modèle attend-il « reine » ?", "After reading the six words “a queen follows a king who acts?”, with what probability does the model expect “queen”?")}
            options={[tr("environ un tiers", "about a third"), tr("environ la moitié", "about half"), tr("presque certaine", "almost certain")]}
            right={sureRight}
            onAnswer={() => { setWritten(OPENING.written); setRead(6); }}
            why={tr(`${chance(sixth.p)} : la question « qui agit ? » regarde « reine ». Après « une » seulement, le mot le plus attendu, ${quoted(first.word)}, ne reçoit que ${percent(first.p)} : la suite est encore ouverte.`,
              `${chance(sixth.p)}: the question “who acts?” looks at “queen”. After just “a”, the most expected word, ${quoted(first.word)}, gets only ${percent(first.p)}: what comes next is still open.`)} />
          <Do>
            <Choice question={READ_SENTENCE} value={written} options={READ_PHRASES} onChange={setWritten} />
            <Slider question={READ} value={read} min={1} max={6} ends={[tr("un", "one"), tr("six", "six")]} onChange={setRead} />
          </Do>
          <See>{followReading({ word: shown(next.word), p: next.p })}</See>
        </Step>

        <Step title={tr("Ne pas lire l’avenir", "Don’t read the future")}
          keep={spoken.future ? tr("pour apprendre à écrire, un mot ne doit pas voir ceux qui le suivent : un masque les cache, et la perte, moins flatteuse, mesure enfin ce que le modèle saura faire.", "to learn to write, a word must not see those that follow it: a mask hides them, and the loss, less flattering, finally measures what the model will be able to do.") : undefined}>
          <p>{tr("Pendant l’entraînement, chaque mot peut regarder le mot qu’il doit deviner, s’il est visible. Laissé seul pour écrire, le modèle n’a plus rien à recopier.", "During training, each word can look at the word it has to guess, if it is visible. Left alone to write, the model has nothing left to copy.")}</p>
          <Quiz question={tr(`Entraîné sans masque, combien de phrases sur ${futureTrial.total} le modèle écrit-il bien, une fois laissé seul ?`, `Trained without a mask, how many sentences out of ${futureTrial.total} does the model write well, once left alone?`)}
            options={writtenOptions.map((n) => tr(`${n} sur ${unmasked.total}`, `${n} out of ${unmasked.total}`))}
            right={writtenOptions.indexOf(unmasked.right)}
            onAnswer={() => { setSpoken((s) => ({ ...s, future: true })); setFuture("mask"); }}
            why={tr(`${unmasked.right} sur ${unmasked.total}, alors que la perte d’entraînement est de ${num(unmasked.loss, 3)}, flatteuse : le modèle a appris à recopier un mot qui n’existe pas encore. Avec le masque : ${masked.right} sur ${masked.total}, et une perte de ${num(masked.loss, 3)}.`,
              `${unmasked.right} out of ${unmasked.total}, while the training loss is ${num(unmasked.loss, 3)}, flattering: the model learned to copy a word that does not exist yet. With the mask: ${masked.right} out of ${masked.total}, and a loss of ${num(masked.loss, 3)}.`)} />
          <Do>
            <Choice question={FUTURE} value={future} options={FUTURE_OPTIONS} onChange={setFuture} />
          </Do>
          <See>{tr(`Avec « ${label(FUTURE_OPTIONS, future).toLowerCase()} », ${futureTrial.right} phrases sur ${futureTrial.total} sont bien construites.`, `With “${label(FUTURE_OPTIONS, future).toLowerCase()}”, ${futureTrial.right} sentences out of ${futureTrial.total} are well-formed.`)}</See>
        </Step>

        <Step title={tr("Diviser par √d", "Divide by √d")}
          keep={tr("on divise les scores par √d pour qu’ils restent du même ordre quelle que soit la taille des vecteurs ; sans cela, le softmax donne tout à un seul mot.", "the scores are divided by √d so that they stay of the same order whatever the size of the vectors; without it, the softmax gives everything to a single word.")}>
          <p>{tr("Avec des vecteurs de 64 nombres, un produit q · k est la somme de 64 termes : il s’étale d’autant plus que les vecteurs sont grands. Que devient le softmax devant huit mots, avant qu’on ait rien appris ?", "With vectors of 64 numbers, a product q · k is a sum of 64 terms: it spreads out the more the vectors are large. What becomes of the softmax in front of eight words, before anything has been learned?")}</p>
          <Quiz question={tr("Questions et clés tirées au hasard, de 64 nombres, sans rien diviser : quel poids prend en moyenne le mot le plus regardé parmi huit ?", "Questions and keys drawn at random, 64 numbers each, with nothing divided: what weight does the most-attended word among eight take on average?")}
            options={[tr("environ 12 %, à parts égales", "about 12%, all equal"), tr("environ la moitié", "about half"), tr("près de 90 %", "nearly 90%")]}
            right={topRight}
            onAnswer={() => setRoot("root")}
            why={tr(`${percent(bare.top)} du poids pour un seul mot, avant d’avoir rien appris : le softmax sature et la pente moyenne tombe à ${num(bare.slope, 2)}. En divisant par √64 : ${percent(scaled.top)} et une pente de ${num(scaled.slope, 2)}.`,
              `${percent(bare.top)} of the weight for a single word, before anything has been learned: the softmax saturates and the average slope drops to ${num(bare.slope, 2)}. Dividing by √64: ${percent(scaled.top)} and a slope of ${num(scaled.slope, 2)}.`)} />
          <Do>
            <Choice question={ROOT} value={root} options={ROOT_OPTIONS} onChange={setRoot} />
          </Do>
          <See>{tr(`Avec « ${label(ROOT_OPTIONS, root).toLowerCase()} », le mot le plus regardé prend ${percent(rootTrial.top)} du poids en moyenne.`, `With “${label(ROOT_OPTIONS, root).toLowerCase()}”, the most-attended word takes ${percent(rootTrial.top)} of the weight on average.`)}</See>
        </Step>

        <Step title={tr("Et si on casse les réglages ?", "And if you break the settings?")}>
          <p>{tr("L’atelier laisse régler la question à la main, rejouer l’apprentissage et lire mot après mot, et les défis cassent la tête d’attention : l’ordre perdu, l’avenir lu, un seul mot qui rafle tout.", "The workshop lets you set the query by hand, replay the learning and read word by word, and the challenges break the attention head: the lost order, the future read, a single word taking all.")}</p>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Dans l’attention, avec quoi compare-t-on la clé de chaque mot ?", "In attention, what is the key of each word compared with?"),
          options: [tr("La question du mot qui regarde", "The query of the word that looks"), tr("La valeur de chaque mot", "The value of each word")], right: 0,
          why: tr("Le produit de la question et de la clé donne le score ; la valeur, elle, est ce que le mot transmet une fois son poids connu.", "The product of the query and the key gives the score; the value is what the word passes on once its weight is known."),
        },
        {
          question: tr("Que fait le softmax des scores ?", "What does the softmax do to the scores?"),
          options: [tr("Des poids positifs dont la somme vaut 1", "Positive weights that add up to 1"), tr("Des poids qui peuvent être négatifs", "Weights that can be negative")], right: 0,
          why: tr("Chaque score devient son exponentielle divisée par la somme des exponentielles : tous les poids sont positifs et leur somme vaut 1.", "Each score becomes its exponential divided by the sum of the exponentials: all the weights are positive and add up to 1."),
        },
        {
          question: tr("Pour qu’un modèle apprenne à écrire, un mot doit-il voir ceux qui le suivent ?", "For a model to learn to write, should a word see those that follow it?"),
          options: [tr("Non : on les cache avec un masque", "No: they are hidden with a mask"), tr("Oui, cela aide à deviner", "Yes, it helps to guess")], right: 0,
          why: tr("Au moment d’écrire, les mots suivants n’existent pas encore : un modèle qui les a vus à l’entraînement a appris à les recopier.", "At the time of writing, the following words do not exist yet: a model that saw them in training has learned to copy them."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("L’attention laisse chaque mot regarder les autres : sa question est comparée à la clé de chacun, le softmax en tire des poids, et il reçoit le mélange des valeurs.", "Attention lets each word look at the others: its query is compared with each one’s key, the softmax draws weights from it, and it receives the mix of the values.")}</li>
          <li>{tr("Ce qui tranche entre deux sens, c’est la phrase : les mots qui offrent le meilleur indice pèsent le plus.", "What decides between two senses is the sentence: the words that offer the best clue weigh the most.")}</li>
          <li>{tr("La place des mots doit être donnée, et un modèle qui apprend à écrire ne doit pas voir la suite.", "The place of the words must be supplied, and a model learning to write must not see what comes next.")}</li>
          <li>{tr("On divise les scores par √d : sans cela, un seul mot rafle tout le poids quand les vecteurs sont grands.", "The scores are divided by √d: without it, a single word takes all the weight when the vectors are large.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, l’attention à la main, d’une tête à un transformer et les pièges", "The idea in plain words, the formula live, attention by hand, from one head to a transformer and the pitfalls")}</summary>
          <Deeper />
        </details>
      </div>
    </>
  );
}
