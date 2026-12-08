import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { PlayBar } from "../../components/lab/PlayBar";
import { useStepper } from "../../components/lab/useStepper";
import { CLASSES, MAIN, mainPath, oneVsRest, softmaxRun, STEPS } from "../../lib/challenges/softmax";
import { crossEntropy, errorRate, independent, probabilities, softmax } from "../../lib/demos/softmax";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { learnReading, restReading, scoresReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import {
  APPLIED, type Done, FINE_TEMPERATURE, FINE_WEIGHT, FIRST_CLIENT, FIRST_SCORES, LOW_CLIENT, mostLikely, percent, quoted, RESTING, SURE_ENOUGH, written,
} from "./settings";
import { Alone, Challenged, Given, Place, Scores, Temperature, Territories, Threshold, Weight } from "./views";

const LAST = STEPS[STEPS.length - 1];
const sum = (p: number[]) => p.reduce((a, b) => a + b, 0);

/** The lesson of softmax: scores to probabilities, learning, one against the rest, a model too sure, a rare class, knowing when to stay silent. */
export function SoftmaxLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [given, setGiven] = useState(FIRST_SCORES);
  const [done, setDone] = useState<Done>("none");
  const [client, setClient] = useState<[number, number]>(FIRST_CLIENT);
  const [temperature, setTemperature] = useState(RESTING.temperature);
  const [weight, setWeight] = useState(RESTING.weight);
  const [threshold, setThreshold] = useState(RESTING.threshold);
  const player = useStepper(STEPS.length, STEPS.length, 700);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated clients, not written down.
  const z = given.map(APPLIED[done]);
  const shares = softmax(z);
  const top = mostLikely(shares);
  const base = softmax(FIRST_SCORES);
  const shifted = softmax(FIRST_SCORES.map(APPLIED.shift));
  const rightShift = shifted[0] > base[0] + 0.005 ? 0 : shifted[0] >= base[0] - 0.005 ? 1 : 2;

  const steps = STEPS[player.step - 1];
  const model = mainPath()[steps];
  const answered = probabilities(model, client);
  const early = mainPath()[1];
  const late = mainPath()[LAST];
  const earlyError = errorRate(early, MAIN.test);
  const lateError = errorRate(late, MAIN.test);
  const rightLearn = Math.abs(lateError - earlyError) < 0.01 ? 2 : lateError < 0.05 ? 0 : 1;

  const ovr = oneVsRest();
  const alone = independent(ovr, client);
  const heart = sum(independent(ovr, FIRST_CLIENT));
  const bottom = sum(independent(ovr, LOW_CLIENT));
  const rightRest = heart < 0.9 ? 1 : heart > 1.1 ? 2 : 0;

  const show = softmaxRun("facade", { ...RESTING, temperature });
  const plain = softmaxRun("facade", RESTING);
  const cooled = softmaxRun("facade", { ...RESTING, temperature: FINE_TEMPERATURE });
  const rightFacade = Math.abs(cooled.error - plain.error) < 1e-9 ? 1 : cooled.error < plain.error ? 0 : 2;

  const squeezed = softmaxRun("middle", { ...RESTING, weight });
  const flat = softmaxRun("middle", RESTING);
  const fine = softmaxRun("middle", { ...RESTING, weight: FINE_WEIGHT });
  const rightMiddle = flat.found < 0.1 ? 2 : flat.found < 0.5 ? 1 : 0;

  const silent = softmaxRun("abstain", { ...RESTING, threshold });
  const everyone = softmaxRun("abstain", RESTING);
  const sure = softmaxRun("abstain", { ...RESTING, threshold: SURE_ENOUGH });
  const rightSilent = sure.answered >= 0.85 ? 0 : sure.answered >= 0.4 ? 1 : 2;

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("classe en tête", "top class")} <b>{CLASSES[top]}</b></span>
          <span>{tr("sa probabilité", "its probability")} <b>{percent(shares[top])}</b></span>
          <span>{tr("somme des trois", "sum of the three")} <b>{percent(shares[0] + shares[1] + shares[2])}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("pas d’apprentissage", "training steps")} <b>{steps}</b></span>
          <span>{tr("perte", "loss")} <b>{num(crossEntropy(model, MAIN.train), 3)}</b></span>
          <span>{tr("nouveaux clients", "new clients")} <b>{percent(errorRate(model, MAIN.test), 1)}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          {alone.map((p, k) => <span key={CLASSES[k]}>{quoted(k)} ? <b>{percent(p)}</b></span>)}
          <span>{tr("somme", "sum")} <b>{percent(sum(alone))}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>T <b>{num(temperature, 1)}</b></span>
          <span>{tr("perte sur du neuf", "loss on new clients")} <b>{num(show.loss, 3)}</b></span>
          <span>{tr("erreur", "error")} <b>{percent(show.error, 1)}</b></span>
          <span>{tr(`annoncés à plus de ${percent(0.99)}`, `announced at over ${percent(0.99)}`)} <b>{percent(show.sure)}</b></span>
        </div>
      );
    }
    if (active === 4) {
      return (
        <div className="lesson-readout">
          <span>{tr("poids d’un retard", "weight of a late client")} <b>× {weight}</b></span>
          <span>{tr("retards retrouvés", "late clients found")} <b>{percent(squeezed.found)}</b></span>
          <span>{tr("erreur en tout", "error overall")} <b>{percent(squeezed.error, 1)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("seuil", "threshold")} <b>{percent(threshold)}</b></span>
        <span>{tr("clients qui reçoivent une réponse", "clients who get an answer")} <b>{percent(silent.answered)}</b></span>
        <span>{tr("erreur parmi les réponses", "error among the answers")} <b>{percent(silent.wrong, 1)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Scores given={given} done={done} />}
      {active === 1 && <Territories steps={steps} client={client} onSelect={setClient} />}
      {active === 2 && <Alone client={client} onSelect={setClient} />}
      {active === 3 && <Challenged id="facade" knobs={{ ...RESTING, temperature }} />}
      {active === 4 && <Challenged id="middle" knobs={{ ...RESTING, weight }} />}
      {active === 5 && <Challenged id="abstain" knobs={{ ...RESTING, threshold }} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Des scores aux probabilités : seuls les écarts comptent", "From scores to probabilities: only the gaps matter")}
          keep={guessed.shift ? tr("softmax met chaque score en exponentielle puis le divise par la somme : les probabilités sont positives et font 100 %, et seuls les écarts entre scores comptent.", "softmax takes the exponential of each score then divides by the sum: the probabilities are positive and add up to 100%, and only the gaps between scores matter.") : undefined}>
          <p>{tr("Pour trois classes, le modèle donne à un client un score par classe, sur une échelle sans bornes. Softmax les transforme en trois probabilités qui se partagent 100 %. Le plus grand score désigne la classe ; les probabilités disent de combien.",
            "For three classes, the model gives a client one score per class, on an unbounded scale. Softmax turns them into three probabilities that share 100%. The highest score picks the class; the probabilities say by how much.")}</p>
          <Quiz question={tr(`Les scores sont ${FIRST_SCORES.map((v) => num(v, 0)).join(", ")} : la classe « ${CLASSES[0]} » reçoit ${percent(base[0])}. On ajoute 10 à chacun des trois scores. Sa probabilité devient…`,
            `The scores are ${FIRST_SCORES.map((v) => num(v, 0)).join(", ")}: the class “${CLASSES[0]}” gets ${percent(base[0])}. We add 10 to each of the three scores. Its probability becomes…`)}
            options={[tr("plus haute", "higher"), tr("inchangée", "unchanged"), tr("plus basse", "lower")]}
            right={rightShift}
            onAnswer={() => { guess("shift"); setGiven(FIRST_SCORES); setDone("shift"); }}
            why={tr(`${percent(shifted[0])}, comme avant : exp(z + 10) = exp(z) × exp(10), et ce facteur disparaît de la division. Seuls les écarts comptent. Doubler les scores, en revanche, double les écarts : ${percent(softmax(FIRST_SCORES.map(APPLIED.double))[0])}.`,
              `${percent(shifted[0])}, as before: exp(z + 10) = exp(z) × exp(10), and that factor cancels out of the division. Only the gaps matter. Doubling the scores, on the other hand, doubles the gaps: ${percent(softmax(FIRST_SCORES.map(APPLIED.double))[0])}.`)} />
          <Do><Given given={given} done={done} onGiven={setGiven} onDone={setDone} /></Do>
          <See>{tr(`${CLASSES[top]} reçoit ${percent(shares[top])}. ${scoresReading({ done, top: shares[top] })}`, `${CLASSES[top]} gets ${percent(shares[top])}. ${scoresReading({ done, top: shares[top] })}`)}</See>
        </Step>

        <Step title={tr("Apprendre les frontières : d’abord le classement, ensuite la confiance", "Learning the boundaries: first the ranking, then the confidence")}
          keep={guessed.learn ? tr("on apprend les poids en abaissant l’entropie croisée : le classement est acquis très tôt, la suite apprend surtout à être plus sûr de soi.", "the weights are learned by lowering the cross-entropy: the ranking is right very early, and what follows mostly teaches the model to be more sure of itself.") : undefined}>
          <p>{tr("Où viennent les scores ? Chaque classe a sa propre somme pondérée des deux caractéristiques, dont l’apprentissage règle les poids en abaissant la perte : la moyenne de −ln de la probabilité donnée à la bonne classe. Au départ, tous les poids sont nuls et chaque classe reçoit un tiers.",
            "Where do the scores come from? Each class has its own weighted sum of the two features, and training sets the weights by lowering the loss: the average of −ln of the probability given to the right class. At the start, all the weights are zero and each class gets a third.")}</p>
          <Quiz question={tr(`Après un seul pas, le modèle se trompe sur ${percent(earlyError, 1)} des nouveaux clients. Après ${LAST} pas, ce sera…`,
            `After a single step, the model is wrong on ${percent(earlyError, 1)} of new clients. After ${LAST} steps, it will be…`)}
            options={[tr("sous 5 %", "under 5%"), tr(`entre 5 et ${percent(earlyError, 0)}`, `between 5 and ${percent(earlyError, 0)}`), tr("à peu près pareil", "about the same")]}
            right={rightLearn}
            onAnswer={() => { guess("learn"); player.go(STEPS.length); setClient(FIRST_CLIENT); }}
            why={tr(`${percent(lateError, 1)}. Le classement est presque acquis dès le premier pas ; mais la perte, elle, continue de baisser, de ${num(crossEntropy(early, MAIN.train), 3)} à ${num(crossEntropy(late, MAIN.train), 3)} : le modèle apprend surtout à être plus sûr de lui. Pour le client placé au centre, la classe en tête passe de ${percent(Math.max(...probabilities(early, FIRST_CLIENT)))} à ${percent(Math.max(...probabilities(late, FIRST_CLIENT)))}.`,
              `${percent(lateError, 1)}. The ranking is almost right from the first step; but the loss keeps falling, from ${num(crossEntropy(early, MAIN.train), 3)} to ${num(crossEntropy(late, MAIN.train), 3)}: the model mostly learns to be more sure of itself. For the client placed in the middle, the top class goes from ${percent(Math.max(...probabilities(early, FIRST_CLIENT)))} to ${percent(Math.max(...probabilities(late, FIRST_CLIENT)))}.`)} />
          <Do>
            <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)} onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)}
              speed={player.speed} onSpeed={player.setSpeed} label={tr(`${steps} pas sur ${LAST}`, `${steps} steps of ${LAST}`)} />
            <Place client={client} onChange={setClient} />
          </Do>
          <See>{tr(`Perte de ${num(crossEntropy(model, MAIN.train), 3)} après ${steps} pas, ${percent(errorRate(model, MAIN.test), 1)} d’erreur sur de nouveaux clients. ${learnReading({ steps, top: Math.max(...answered) })}`,
            `Loss of ${num(crossEntropy(model, MAIN.train), 3)} after ${steps} steps, ${percent(errorRate(model, MAIN.test), 1)} error on new clients. ${learnReading({ steps, top: Math.max(...answered) })}`)}</See>
        </Step>

        <Step title={tr("Un contre tous : trois réponses qui ne se parlent pas", "One against the rest: three answers that do not talk to each other")}
          keep={guessed.rest ? tr("trois modèles « oui ou non » séparés ne font pas 100 % : ils laissent des trous et se disputent des clients. Softmax, elle, partage toujours 100 %.", "three separate “yes or no” models do not make 100%: they leave gaps and fight over clients. Softmax always shares 100%.") : undefined}>
          <p>{tr("Autre façon de procéder : une régression logistique par classe, chacune répondant « oui ou non » pour sa classe seule, sans consulter les autres. Chacune donne une probabilité entre 0 et 1, mais rien ne force les trois à s’additionner.",
            "Another way to proceed: one logistic regression per class, each answering “yes or no” for its own class alone, without consulting the others. Each gives a probability between 0 and 1, but nothing forces the three to add up.")}</p>
          <Quiz question={tr(`Pour le client placé au centre, en (${num(FIRST_CLIENT[0], 2)} ; ${num(FIRST_CLIENT[1], 2)}), les trois réponses séparées additionnées font…`,
            `For the client placed in the middle, at (${num(FIRST_CLIENT[0], 2)}, ${num(FIRST_CLIENT[1], 2)}), the three separate answers added up make…`)}
            options={[tr("à peu près 100 %", "about 100%"), tr("bien moins de 100 %", "well under 100%"), tr("plus de 100 %", "more than 100%")]}
            right={rightRest}
            onAnswer={() => { guess("rest"); setClient(FIRST_CLIENT); }}
            why={tr(`${percent(heart)} : aucun des trois modèles ne réclame vraiment ce client. En bas du plan, en (${num(LOW_CLIENT[0], 2)} ; ${num(LOW_CLIENT[1], 2)}), la somme monte à ${percent(bottom)} : deux modèles se disputent le client. Au final, un contre tous se trompe sur ${percent(errorRate(ovr, MAIN.test), 1)} des nouveaux clients, softmax sur ${percent(lateError, 1)}.`,
              `${percent(heart)}: none of the three models really claims this client. Low on the plane, at (${num(LOW_CLIENT[0], 2)}, ${num(LOW_CLIENT[1], 2)}), the sum rises to ${percent(bottom)}: two models fight over the client. In the end, one against the rest is wrong on ${percent(errorRate(ovr, MAIN.test), 1)} of new clients, softmax on ${percent(lateError, 1)}.`)} />
          <Do><Place client={client} onChange={setClient} /></Do>
          <See>{tr(`Les trois réponses font ${percent(sum(alone))} à elles trois. ${restReading({ sum: sum(alone) })}`, `The three answers make ${percent(sum(alone))} between them. ${restReading({ sum: sum(alone) })}`)}</See>
        </Step>

        <Step title={tr("Des certitudes de façade : la température", "Certainty for show: the temperature")}
          keep={guessed.facade ? tr("diviser les scores par une température T ne change jamais le classement : cela règle seulement l’assurance avec laquelle il est annoncé.", "dividing the scores by a temperature T never changes the ranking: it only sets how confidently it is announced.") : undefined}>
          <p>{tr(`Appris sur très peu de clients et sans aucune retenue, le modèle devient arrogant : il annonce la plupart des clients à plus de ${percent(0.99)}, et il se trompe. Une température T divise les scores avant softmax : T = 1 les laisse tels quels, une T haute les aplatit.`,
            `Trained on very few clients and with no restraint, the model becomes arrogant: it announces most clients at over ${percent(0.99)}, and it is wrong. A temperature T divides the scores before softmax: T = 1 leaves them as they are, a high T flattens them.`)}</p>
          <Quiz question={tr(`Sur de nouveaux clients, ce modèle se trompe ${percent(plain.error, 1)} du temps, et annonce ${percent(plain.sure)} d’entre eux à plus de ${percent(0.99)}. En divisant les scores par T = ${FINE_TEMPERATURE}, son erreur devient…`,
            `On new clients, this model is wrong ${percent(plain.error, 1)} of the time, and announces ${percent(plain.sure)} of them at over ${percent(0.99)}. By dividing the scores by T = ${FINE_TEMPERATURE}, its error becomes…`)}
            options={[tr("plus basse", "lower"), tr("inchangée", "unchanged"), tr("plus haute", "higher")]}
            right={rightFacade}
            onAnswer={() => { guess("facade"); setTemperature(FINE_TEMPERATURE); }}
            why={tr(`${percent(cooled.error, 1)}, rien n’a bougé : la température ne change pas la classe en tête. En revanche la perte tombe de ${num(plain.loss, 3)} à ${num(cooled.loss, 3)}, et seuls ${percent(cooled.sure)} des clients restent annoncés à plus de ${percent(0.99)}. Trop haute, tout redevient un tiers : essayez T = ${written(50)}.`,
              `${percent(cooled.error, 1)}, nothing moved: the temperature does not change the top class. The loss, though, falls from ${num(plain.loss, 3)} to ${num(cooled.loss, 3)}, and only ${percent(cooled.sure)} of the clients are still announced at over ${percent(0.99)}. Too high, and everything drifts back to a third: try T = ${written(50)}.`)} />
          <Do><Temperature value={temperature} onChange={setTemperature} /></Do>
          <See>{tr(`T = ${num(temperature, 1)} : perte de ${num(show.loss, 3)} sur de nouveaux clients, ${percent(show.error, 1)} d’erreur, ${percent(show.sure)} de clients annoncés à plus de ${percent(0.99)}.`,
            `T = ${num(temperature, 1)}: loss of ${num(show.loss, 3)} on new clients, ${percent(show.error, 1)} error, ${percent(show.sure)} of clients announced at over ${percent(0.99)}.`)}</See>
        </Step>

        <Step title={tr("Une classe rare coincée au milieu : peser les clients en retard", "A rare class wedged in the middle: weighing the late clients")}
          keep={guessed.middle ? tr("une classe rare prise entre deux autres n’a presque pas de région : regardez ce que le modèle retrouve classe par classe, et comptez ses clients plus fort.", "a rare class caught between two others has almost no region: look at what the model finds class by class, and count its clients more heavily.") : undefined}>
          <p>{tr("Ici les clients en retard sont rares et leur classe est coincée entre les deux autres, sur la diagonale. Une classe qui n’occupe presque pas de région ne gagne presque jamais : l’erreur totale reste basse, mais ce sont justement ces clients qu’on cherchait.",
            "Here late clients are rare and their class is wedged between the other two, along the diagonal. A class that occupies almost no region almost never wins: the total error stays low, but these are exactly the clients we were looking for.")}</p>
          <Quiz question={tr(`Le modèle ne se trompe que sur ${percent(flat.error, 1)} des clients. Quelle part des clients en retard retrouve-t-il ?`,
            `The model is wrong on only ${percent(flat.error, 1)} of the clients. What share of the late clients does it find?`)}
            options={[tr("plus de la moitié", "more than half"), tr("entre 10 et 50 %", "between 10 and 50%"), tr("moins de 10 %", "less than 10%")]}
            right={rightMiddle}
            onAnswer={() => { guess("middle"); setWeight(RESTING.weight); }}
            why={tr(`${percent(flat.found)} : la classe n’est presque jamais choisie. En comptant chaque client en retard ${FINE_WEIGHT} fois, le modèle en retrouve ${percent(fine.found)}, au prix d’une erreur totale qui monte à ${percent(fine.error, 1)}.`,
              `${percent(flat.found)}: the class is almost never chosen. By counting each late client ${FINE_WEIGHT} times, the model finds ${percent(fine.found)}, at the cost of a total error that rises to ${percent(fine.error, 1)}.`)} />
          <Do><Weight value={weight} onChange={setWeight} /></Do>
          <See>{tr(`Poids × ${weight} : ${percent(squeezed.found)} des retards retrouvés, ${percent(squeezed.error, 1)} d’erreur sur l’ensemble.`, `Weight × ${weight}: ${percent(squeezed.found)} of late clients found, ${percent(squeezed.error, 1)} error overall.`)}</See>
        </Step>

        <Step title={tr("Savoir se taire : un seuil de confiance", "Knowing when to stay silent: a confidence threshold")}
          keep={guessed.silent ? tr("softmax partage toujours 100 % entre les classes qu’elle connaît, même pour un cas qui n’en ressemble à aucune : prévoyez un seuil en dessous duquel un humain décide.", "softmax always shares 100% among the classes it knows, even for a case that resembles none of them: set a threshold below which a human decides.") : undefined}>
          <p>{tr("Au carrefour des trois classes, le modèle tranche quand même : une classe a toujours la plus grande probabilité, même si elle ne dépasse guère un tiers. On peut décider de ne répondre que si la meilleure probabilité dépasse un seuil, et de laisser un humain décider ailleurs.",
            "At the crossroads of the three classes, the model decides anyway: one class always has the highest probability, even if it barely exceeds a third. We can decide to answer only if the best probability exceeds a threshold, and leave a human to decide elsewhere.")}</p>
          <Quiz question={tr(`Le modèle répond à tous les clients, et ${percent(everyone.wrong, 1)} de ses réponses sont fausses. Si on ne le laisse répondre que lorsqu’il est sûr à plus de ${percent(SURE_ENOUGH)}, il répondra encore à…`,
            `The model answers every client, and ${percent(everyone.wrong, 1)} of its answers are wrong. If we only let it answer when it is over ${percent(SURE_ENOUGH)} sure, it will still answer…`)}
            options={[tr("plus de 90 % des clients", "more than 90% of clients"), tr("environ 60 % des clients", "about 60% of clients"), tr("moins de 30 % des clients", "fewer than 30% of clients")]}
            right={rightSilent}
            onAnswer={() => { guess("silent"); setThreshold(SURE_ENOUGH); }}
            why={tr(`${percent(sure.answered)} des clients, et seulement ${percent(sure.wrong, 1)} d’erreur parmi les réponses données. Les ${percent(1 - sure.answered)} restants partent chez un humain : le seuil échange de la couverture contre de la fiabilité.`,
              `${percent(sure.answered)} of clients, and only ${percent(sure.wrong, 1)} error among the answers given. The remaining ${percent(1 - sure.answered)} go to a human: the threshold trades coverage for reliability.`)} />
          <Do><Threshold value={threshold} onChange={setThreshold} /></Do>
          <See>{tr(`Seuil de ${percent(threshold)} : ${percent(silent.answered)} des clients reçoivent une réponse, ${percent(silent.wrong, 1)} de ces réponses sont fausses.`, `Threshold of ${percent(threshold)}: ${percent(silent.answered)} of clients get an answer, ${percent(silent.wrong, 1)} of those answers are wrong.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Ajouter le même nombre aux trois scores change-t-il les probabilités ?", "Does adding the same number to all three scores change the probabilities?"),
          options: [tr("oui, la classe en tête gagne du terrain", "yes, the top class gains ground"), tr("non : seuls les écarts entre scores comptent", "no: only the gaps between scores matter")], right: 1,
          why: tr(`Avec les scores ${FIRST_SCORES.join(", ")}, la classe en tête garde ${percent(base[0])} après + 10 : ${percent(shifted[0])}.`, `With the scores ${FIRST_SCORES.join(", ")}, the top class keeps ${percent(base[0])} after + 10: ${percent(shifted[0])}.`),
        },
        {
          question: tr("Des probabilités qui font 100 % sont-elles pour autant justes ?", "Are probabilities that add up to 100% therefore right?"),
          options: [tr("oui, c’est ce que garantit softmax", "yes, that is what softmax guarantees"), tr("non : il faut les vérifier sur des données mises de côté", "no: they must be checked on data set aside")], right: 1,
          why: tr(`Le modèle appris sur très peu de clients annonce ${percent(plain.sure)} des nouveaux clients à plus de ${percent(0.99)}, et se trompe sur ${percent(plain.error, 1)} d’entre eux.`,
            `The model trained on very few clients announces ${percent(plain.sure)} of new clients at over ${percent(0.99)}, and is wrong on ${percent(plain.error, 1)} of them.`),
        },
        {
          question: tr("Un client ne ressemble à aucune classe connue. Que répond softmax ?", "A client resembles none of the known classes. What does softmax answer?"),
          options: [tr("« je ne sais pas »", "“I don’t know”"), tr("tout de même des probabilités qui font 100 %", "probabilities that still add up to 100%")], right: 1,
          why: tr(`Il faut donc un seuil. À ${percent(SURE_ENOUGH)}, le modèle ne répond plus qu’à ${percent(sure.answered)} des clients, mais se trompe sur ${percent(sure.wrong, 1)} de ses réponses au lieu de ${percent(everyone.wrong, 1)}.`,
            `So a threshold is needed. At ${percent(SURE_ENOUGH)}, the model only answers ${percent(sure.answered)} of clients, but is wrong on ${percent(sure.wrong, 1)} of its answers instead of ${percent(everyone.wrong, 1)}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Softmax transforme un score par classe en probabilités positives qui font 100 %. Seuls les écarts entre les scores comptent.", "Softmax turns one score per class into positive probabilities that add up to 100%. Only the gaps between the scores matter.")}</li>
          <li>{tr("On apprend les poids en abaissant l’entropie croisée : la moyenne de −ln de la probabilité donnée à la bonne classe.", "The weights are learned by lowering the cross-entropy: the average of −ln of the probability given to the right class.")}</li>
          <li>{tr("Diviser les scores par une température T les aplatit (T > 1) ou les creuse (T < 1), sans changer la classe en tête.", "Dividing the scores by a temperature T flattens them (T > 1) or sharpens them (T < 1), without changing the top class.")}</li>
          <li>{tr("Des probabilités qui font 100 % ne sont pas pour autant justes : vérifiez-les sur des données mises de côté, classe par classe, et prévoyez un seuil sous lequel un humain décide.", "Probabilities that add up to 100% are not necessarily right: check them on held-out data, class by class, and set a threshold below which a human decides.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, le calcul refait à la main, et les pièges", "The idea in plain words, the formula live, the calculation redone by hand, and the pitfalls")}</summary>
          <Deeper given={given} done={done} />
        </details>
      </div>
    </>
  );
}
