import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice } from "../../components/lab/Controls";
import { PlayBar } from "../../components/lab/PlayBar";
import { useStepper } from "../../components/lab/useStepper";
import { computeRun, learnRun, LEARN_EPOCHS, NEURON_CHALLENGES, OPENING, PROBE, slopeRun, trialRun, type PairId, type SureFix } from "../../lib/challenges/neuron";
import type { Activation } from "../../lib/demos/neuron";
import { tr } from "../../lib/i18n";
import { computeReading, slopeReading, trainingReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { FAR, fixed, HUGE_RATE, short, SURE, SURE_OPTIONS } from "./settings";
import { Activate, Bias, Challenged, Learned, Output, Pair, Rate, Weight, Where, Sloped } from "./views";

const SURE_CHALLENGE = NEURON_CHALLENGES.find((c) => c.id === "sure")!;
/** The knobs of the challenges that the lesson leaves where they are. */
const REST = { start: OPENING.b, origin: "none" } as const;

/** The lesson of a single neuron: a sum then a function, the bias that shifts it, the slope that makes it learn, the flat sigmoid, the step. */
export function NeuronLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [g, setG] = useState<Activation>(OPENING.g);
  const [w, setW] = useState(OPENING.w);
  const [b, setB] = useState(OPENING.b);
  const [z, setZ] = useState(OPENING.z);
  const [pair, setPair] = useState<PairId>(OPENING.pair);
  const [sure, setSure] = useState<SureFix>("squared");
  const [rate, setRate] = useState(OPENING.rate);
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((s) => ({ ...s, [id]: true }));
  // Step 1 is the start, before any pass.
  const player = useStepper(OPENING.epoch + 1, LEARN_EPOCHS + 1, 220);
  const epoch = player.step - 1;

  // Every answer below is read from the runs themselves, not written down.
  const opening = computeRun(OPENING.w, OPENING.b, "sigmoid");
  const here = computeRun(w, b, g);
  const rightSum = opening.a === opening.z ? 0 : opening.a > 0 && opening.a < 1 ? 1 : 2;
  const zeros = [OPENING.w, OPENING.b, opening.zero ?? 0];
  const rightZero = zeros.indexOf(opening.zero ?? 0);

  const far = { squared: slopeRun(FAR, "sigmoid-squared"), log: slopeRun(FAR, "sigmoid-log"), relu: slopeRun(FAR, "relu-squared") };
  const rightFar = Math.abs(far.squared.delta) < 0.01 ? 1 : Math.abs(far.squared.delta) < 0.5 ? 2 : 0;
  const slope = slopeRun(z, pair);

  const backwards = { squared: trialRun("sure", { ...REST, sure: "squared" }), longer: trialRun("sure", { ...REST, sure: "longer" }), log: trialRun("sure", { ...REST, sure: "log" }) };
  const half = backwards.log.data.length / 2;
  const rightSure = backwards.log.wrong.length === 0 ? 0 : backwards.log.wrong.length < half ? 1 : 2;
  const mended = trialRun("sure", { ...REST, sure: sure });

  const calm = learnRun(OPENING.rate);
  const huge = learnRun(HUGE_RATE);
  const risen = huge.losses.some((v, i) => i > 0 && v > huge.losses[i - 1] + 1e-12);
  const rightRate = huge.losses[LEARN_EPOCHS] > calm.losses[LEARN_EPOCHS] + 0.005 ? 2 : huge.losses[LEARN_EPOCHS] < calm.losses[LEARN_EPOCHS] - 0.005 ? 0 : 1;
  const learning = learnRun(rate);
  const loss = learning.losses[epoch];

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("somme z pour x = 1", "sum z for x = 1")} <b>{fixed(here.z, 2)}</b></span>
          <span>{tr("sortie a", "output a")} <b>{fixed(here.a, 3)}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("poids w", "weight w")} <b>{fixed(w, 2)}</b></span>
          <span>{tr("biais b", "bias b")} <b>{fixed(b, 2)}</b></span>
          <span>{tr("z vaut 0 en x =", "z is 0 at x =")} <b>{here.zero === null ? tr("nulle part", "nowhere") : fixed(here.zero, 2)}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("somme z", "sum z")} <b>{fixed(z, 1)}</b></span>
          <span>{tr("sortie a", "output a")} <b>{fixed(slope.a, 4)}</b></span>
          <span>{tr("pente de la perte", "slope of the loss")} <b>{fixed(slope.delta, 4)}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("passages", "epochs")} <b>{mended.epochs}</b></span>
          <span>{tr("observations mal classées", "misclassified observations")} <b>{mended.wrong.length} / {mended.data.length}</b></span>
          <span>{tr("pente au départ", "slope at the start")} <b>{fixed(mended.push, 4)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("passage", "epoch")} <b>{epoch} / {LEARN_EPOCHS}</b></span>
        <span>{tr("perte moyenne", "mean loss")} <b>{fixed(loss, 3)}</b></span>
        <span>{tr("erreurs", "errors")} <b>{learning.errors[epoch]} / {learning.data.length}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active <= 1 && <Output w={w} b={b} g={g} />}
      {active === 2 && <Sloped z={z} pair={pair} delta={slope.delta} />}
      {active === 3 && <Challenged challenge={SURE_CHALLENGE} knobs={{ ...REST, sure }} />}
      {active === 4 && <Learned learning={learning} epoch={epoch} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Une somme pondérée, puis une fonction", "A weighted sum, then a function")}
          keep={guessed.sum ? tr("un neurone fait deux choses : il calcule la somme z = b + w · x, puis lui applique une fonction g, qui donne la sortie a = g(z).", "a neuron does two things: it computes the sum z = b + w · x, then applies a function g to it, which gives the output a = g(z).") : undefined}>
          <p>{tr("Un neurone reçoit une entrée x, la multiplie par un poids w, ajoute un biais b : c’est la somme z. Puis il lui applique une fonction, qui donne sa réponse.",
            "A neuron receives an input x, multiplies it by a weight w, adds a bias b: that is the sum z. Then it applies a function to it, which gives its answer.")}</p>
          <Quiz question={tr(`Avec un poids de ${short(OPENING.w)} et un biais de ${short(OPENING.b)}, l’entrée x = ${PROBE} donne une somme z = ${short(opening.z)}. Une sigmoïde répond…`,
            `With a weight of ${short(OPENING.w)} and a bias of ${short(OPENING.b)}, the input x = ${PROBE} gives a sum z = ${short(opening.z)}. A sigmoid answers…`)}
            options={[tr("la somme telle quelle", "the sum as it is"), tr("une valeur entre 0 et 1, plus petite que la somme", "a value between 0 and 1, smaller than the sum"), tr("0, la somme est trop petite", "0, the sum is too small")]}
            right={rightSum}
            onAnswer={() => { guess("sum"); setG(OPENING.g); }}
            why={tr(`${fixed(opening.a, 3)} : la sigmoïde 1 / (1 + e⁻ᶻ) écrase toute somme entre 0 et 1. Sans fonction, la sortie serait ${short(opening.z)} ; avec une ReLU max(0, z), elle serait aussi ${short(Math.max(0, opening.z))}.`,
              `${fixed(opening.a, 3)}: the sigmoid 1 / (1 + e⁻ᶻ) squeezes any sum between 0 and 1. With no function, the output would be ${short(opening.z)}; with a ReLU max(0, z), it would be ${short(Math.max(0, opening.z))} too.`)} />
          <Do><Activate g={g} onChange={setG} /></Do>
          <See>{computeReading({ g, z: here.z, a: here.a })}</See>
        </Step>

        <Step title={tr("Le poids penche, le biais décale", "The weight tilts, the bias shifts")}
          keep={guessed.zero ? tr("le biais décale l’entrée où la somme s’annule, x = −b / w ; sans lui, la droite passe forcément par l’origine.", "the bias shifts the input at which the sum vanishes, x = −b / w; without it, the line has to go through the origin.") : undefined}>
          <p>{tr("Le poids règle la raideur : plus il est grand, plus la réponse change vite avec l’entrée. Le biais, lui, fait glisser la courbe sans la pencher.", "The weight sets the steepness: the larger it is, the faster the answer changes with the input. The bias slides the curve without tilting it.")}</p>
          <Quiz question={tr(`Avec w = ${short(OPENING.w)} et b = ${short(OPENING.b)}, pour quelle entrée la somme s’annule-t-elle ?`, `With w = ${short(OPENING.w)} and b = ${short(OPENING.b)}, at which input does the sum vanish?`)}
            options={zeros.map((v) => tr(`x = ${short(v)}`, `x = ${short(v)}`))}
            right={rightZero}
            onAnswer={() => { guess("zero"); setW(OPENING.w); setB(OPENING.b); }}
            why={tr(`x = ${short(opening.zero ?? 0)} : z = b + w · x = ${short(OPENING.b)} + ${short(OPENING.w)} × ${short(opening.zero ?? 0)} = 0. Le biais seul décale ce point ; avec w = 4, il passerait à x = ${short(-OPENING.b / 4)}.`,
              `x = ${short(opening.zero ?? 0)}: z = b + w · x = ${short(OPENING.b)} + ${short(OPENING.w)} × ${short(opening.zero ?? 0)} = 0. The bias alone shifts this point; with w = 4, it would move to x = ${short(-OPENING.b / 4)}.`)} />
          <Do><Weight w={w} onChange={setW} /><Bias b={b} onChange={setB} /></Do>
          <See>{here.zero === null
            ? tr("Avec un poids nul, la somme ne dépend plus de l’entrée : le neurone répond la même chose partout.", "With a zero weight, the sum no longer depends on the input: the neuron answers the same thing everywhere.")
            : tr(`La somme vaut 0 en x = ${fixed(here.zero, 2)} ; en x = ${PROBE}, elle vaut ${fixed(here.z, 2)} et le neurone répond ${fixed(here.a, 3)}.`, `The sum is 0 at x = ${fixed(here.zero, 2)}; at x = ${PROBE}, it is ${fixed(here.z, 2)} and the neuron answers ${fixed(here.a, 3)}.`)}</See>
        </Step>

        <Step title={tr("La pente dit comment corriger la somme", "The slope says how to correct the sum")}
          keep={guessed.slope ? tr("chaque poids reçoit ℓ′(a) × g′(z) × son entrée : là où g′(z) est presque nulle, le neurone apprend presque plus, même s’il se trompe beaucoup.", "each weight receives ℓ′(a) × g′(z) × its input: where g′(z) is almost zero, the neuron hardly learns anymore, even if it is very wrong.") : undefined}>
          <p>{tr("Pour apprendre, le neurone regarde de combien la perte change quand la somme z bouge : c’est la pente. Elle est le produit de deux facteurs : comment la perte varie avec la sortie, et comment la sortie varie avec la somme.", "To learn, the neuron looks at how much the loss changes when the sum z moves: that is the slope. It is the product of two factors: how the loss varies with the output, and how the output varies with the sum.")}</p>
          <Quiz question={tr(`Le neurone annonce z = ${short(FAR)} alors que la bonne réponse est 1 : il se trompe complètement. Avec une sigmoïde et la perte au carré, la pente demande de corriger…`,
            `The neuron announces z = ${short(FAR)} while the right answer is 1: it is completely wrong. With a sigmoid and the squared loss, the slope asks to correct…`)}
            options={[tr("beaucoup : la pente est près de −1", "a lot: the slope is near −1"), tr("presque pas : la pente est presque nulle", "hardly at all: the slope is almost zero"), tr("exactement rien : la pente est nulle", "exactly nothing: the slope is zero")]}
            right={rightFar}
            onAnswer={() => { guess("slope"); setZ(FAR); setPair("sigmoid-squared"); }}
            why={tr(`${fixed(far.squared.delta, 4)}. La sigmoïde est plate si loin de 0 : g′(${short(FAR)}) = ${fixed(far.squared.dAct, 4)} écrase l’écart a − y, qui vaut ${fixed(far.squared.dLoss, 4)}. Avec la log-loss, au même endroit, la pente vaut ${fixed(far.log.delta, 4)} ; avec une ReLU, exactement ${fixed(far.relu.delta, 0)}.`,
              `${fixed(far.squared.delta, 4)}. The sigmoid is flat so far from 0: g′(${short(FAR)}) = ${fixed(far.squared.dAct, 4)} crushes the gap a − y, which is ${fixed(far.squared.dLoss, 4)}. With the log loss, at the same place, the slope is ${fixed(far.log.delta, 4)}; with a ReLU, exactly ${fixed(far.relu.delta, 0)}.`)} />
          <Do><Where z={z} onChange={setZ} /><Pair pair={pair} onChange={setPair} /></Do>
          <See>{slopeReading({ delta: slope.delta, a: slope.a })}</See>
        </Step>

        <Step title={tr("La log-loss garde la pente", "The log loss keeps the slope")}
          keep={guessed.sure ? tr("avec une sigmoïde, la log-loss compense exactement sa platitude : la pente reste a − y, grande tant que le neurone se trompe. La perte au carré, elle, le laisse presque sur place.", "with a sigmoid, the log loss exactly cancels its flatness: the slope stays a − y, large as long as the neuron is wrong. The squared loss leaves it almost in place.") : undefined}>
          <p>{tr(`Un neurone part très sûr de lui, et exactement à l’envers : il se trompe sur les ${backwards.squared.data.length} observations. Avec la perte au carré, ${backwards.squared.epochs} passages de descente le laissent à ${backwards.squared.wrong.length} erreurs sur ${backwards.squared.data.length}.`,
            `A neuron starts out very confident, and exactly backwards: it gets all ${backwards.squared.data.length} observations wrong. With the squared loss, ${backwards.squared.epochs} epochs of descent leave it at ${backwards.squared.wrong.length} errors out of ${backwards.squared.data.length}.`)}</p>
          <Quiz question={tr(`Avec la log-loss, au lieu de la perte au carré, après ${backwards.log.epochs} passages, il se trompe sur…`, `With the log loss, instead of the squared loss, after ${backwards.log.epochs} epochs, it gets wrong…`)}
            options={[tr("aucune observation", "no observation"), tr("quelques observations seulement", "only a few observations"), tr("encore la plupart des observations", "still most of the observations")]}
            right={rightSure}
            onAnswer={() => { guess("sure"); setSure("log"); }}
            why={tr(`${backwards.log.wrong.length === 0 ? "Aucune" : backwards.log.wrong.length}. La pente de départ est de ${fixed(backwards.log.push, 4)} avec la log-loss, contre ${fixed(backwards.squared.push, 4)} avec la perte au carré. Même dix fois plus longtemps, la perte au carré laisse encore ${backwards.longer.wrong.length} erreurs.`,
              `${backwards.log.wrong.length === 0 ? "None" : backwards.log.wrong.length}. The starting slope is ${fixed(backwards.log.push, 4)} with the log loss, against ${fixed(backwards.squared.push, 4)} with the squared loss. Even ten times longer, the squared loss still leaves ${backwards.longer.wrong.length} errors.`)} />
          <Do><Choice question={SURE} value={sure} options={SURE_OPTIONS} onChange={setSure} /></Do>
          <See>{tr(`${mended.wrong.length} observation${mended.wrong.length > 1 ? "s" : ""} mal classée${mended.wrong.length > 1 ? "s" : ""} sur ${mended.data.length} après ${mended.epochs} passages ; pente de la perte au départ : ${fixed(mended.push, 4)}.`,
            `${mended.wrong.length} of ${mended.data.length} misclassified after ${mended.epochs} epochs; slope of the loss at the start: ${fixed(mended.push, 4)}.`)}</See>
        </Step>

        <Step title={tr("Apprendre, pas à pas, et le pas qui saute", "Learning, step by step, and the step that jumps")}
          keep={guessed.rate ? tr("à chaque passage, les poids descendent la pente de la perte d’un pas : trop petit, on n’arrive pas ; beaucoup trop grand, la perte saute par-dessus le creux et peut remonter.", "at each epoch, the weights go down the slope of the loss by one step: too small, you do not get there; far too large, the loss jumps over the dip and can go back up.") : undefined}>
          <p>{tr(`Soixante observations, deux classes qui se mêlent : aucune droite ne les sépare. À chaque passage, les poids et le biais descendent la pente de la perte moyenne. Avec un pas de ${short(OPENING.rate)}, la perte passe de ${fixed(calm.losses[0], 3)} à ${fixed(calm.losses[LEARN_EPOCHS], 3)} en ${LEARN_EPOCHS} passages, pour un minimum possible de ${fixed(calm.floor, 3)}.`,
            `Sixty observations, two classes that overlap: no line separates them. At each epoch, the weights and the bias go down the slope of the mean loss. With a step of ${short(OPENING.rate)}, the loss goes from ${fixed(calm.losses[0], 3)} to ${fixed(calm.losses[LEARN_EPOCHS], 3)} in ${LEARN_EPOCHS} epochs, for a lowest possible of ${fixed(calm.floor, 3)}.`)}</p>
          <Quiz question={tr(`Avec un pas de ${short(HUGE_RATE)} au lieu de ${short(OPENING.rate)}, la perte après ${LEARN_EPOCHS} passages est…`, `With a step of ${short(HUGE_RATE)} instead of ${short(OPENING.rate)}, the loss after ${LEARN_EPOCHS} epochs is…`)}
            options={[tr("plus basse : un grand pas va plus vite", "lower: a big step goes faster"), tr("à peu près la même", "about the same"), tr("plus haute : le pas saute par-dessus le creux", "higher: the step jumps over the dip")]}
            right={rightRate}
            onAnswer={() => { guess("rate"); setRate(HUGE_RATE); player.go(LEARN_EPOCHS + 1); }}
            why={tr(`${fixed(huge.losses[LEARN_EPOCHS], 3)}, contre ${fixed(calm.losses[LEARN_EPOCHS], 3)} avec un pas de ${short(OPENING.rate)}${risen ? " : la perte est remontée en cours de route" : ""}. Il reste ${huge.errors[LEARN_EPOCHS]} erreurs sur ${huge.data.length} avec ce pas, ${calm.errors[LEARN_EPOCHS]} avec l’autre : les classes se mêlent, aucune droite ne les sépare.`,
              `${fixed(huge.losses[LEARN_EPOCHS], 3)}, against ${fixed(calm.losses[LEARN_EPOCHS], 3)} with a step of ${short(OPENING.rate)}${risen ? ": the loss went back up along the way" : ""}. ${huge.errors[LEARN_EPOCHS]} errors out of ${huge.data.length} remain with this step, ${calm.errors[LEARN_EPOCHS]} with the other: the classes overlap, no line separates them.`)} />
          <Do>
            <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)} onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)}
              speed={player.speed} onSpeed={player.setSpeed} label={tr(`Passage ${epoch} sur ${LEARN_EPOCHS}`, `Epoch ${epoch} of ${LEARN_EPOCHS}`)} />
            <Rate rate={rate} onChange={setRate} />
          </Do>
          <See>{trainingReading({ epoch, loss, floor: learning.floor, rose: epoch > 0 && loss > learning.losses[epoch - 1] + 1e-12 })}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Un neurone calcule…", "A neuron computes…"),
          options: [tr("une somme pondérée plus un biais, puis lui applique une fonction", "a weighted sum plus a bias, then applies a function to it"), tr("une fonction de chaque entrée, puis leur somme", "a function of each input, then their sum")], right: 0,
          why: tr(`Avec w = ${short(OPENING.w)}, b = ${short(OPENING.b)} et x = ${PROBE} : z = ${short(opening.z)}, puis a = g(z) = ${fixed(opening.a, 3)} avec une sigmoïde.`, `With w = ${short(OPENING.w)}, b = ${short(OPENING.b)} and x = ${PROBE}: z = ${short(opening.z)}, then a = g(z) = ${fixed(opening.a, 3)} with a sigmoid.`),
        },
        {
          question: tr("Avec la perte au carré, un neurone à sigmoïde sûr de lui et dans l’erreur…", "With the squared loss, a sigmoid neuron that is confident and wrong…"),
          options: [tr("est corrigé très fort", "is corrected very hard"), tr("n’apprend presque plus : la sigmoïde est plate", "hardly learns anymore: the sigmoid is flat")], right: 1,
          why: tr(`À z = ${short(FAR)}, la pente est de ${fixed(far.squared.delta, 4)} avec la perte au carré, et de ${fixed(far.log.delta, 4)} avec la log-loss.`, `At z = ${short(FAR)}, the slope is ${fixed(far.squared.delta, 4)} with the squared loss, and ${fixed(far.log.delta, 4)} with the log loss.`),
        },
        {
          question: tr("Un pas beaucoup trop grand…", "A step far too large…"),
          options: [tr("fait simplement apprendre plus vite", "simply makes it learn faster"), tr("peut faire remonter la perte", "can make the loss go back up")], right: 1,
          why: tr(`Avec un pas de ${short(HUGE_RATE)}, la perte est de ${fixed(huge.losses[LEARN_EPOCHS], 3)} après ${LEARN_EPOCHS} passages, contre ${fixed(calm.losses[LEARN_EPOCHS], 3)} avec un pas de ${short(OPENING.rate)}.`, `With a step of ${short(HUGE_RATE)}, the loss is ${fixed(huge.losses[LEARN_EPOCHS], 3)} after ${LEARN_EPOCHS} epochs, against ${fixed(calm.losses[LEARN_EPOCHS], 3)} with a step of ${short(OPENING.rate)}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Un neurone calcule une somme pondérée plus un biais, z = b + w · x, puis lui applique une fonction g.", "A neuron computes a weighted sum plus a bias, z = b + w · x, then applies a function g to it.")}</li>
          <li>{tr("Avec une sigmoïde et la log-loss, un neurone seul est une régression logistique.", "With a sigmoid and the log loss, a lone neuron is a logistic regression.")}</li>
          <li>{tr("Il apprend en descendant la pente : chaque poids reçoit ℓ′(a) × g′(z) × son entrée.", "It learns by going down the slope: each weight receives ℓ′(a) × g′(z) × its input.")}</li>
          <li>{tr("Là où g′(z) est presque nulle, il apprend très lentement, voire plus du tout.", "Where g′(z) is almost zero, it learns very slowly, or not at all.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, le calcul à la main et les pièges", "The idea in plain words, the formula live, the calculation by hand and the pitfalls")}</summary>
          <Deeper w={w} b={b} g={g} />
        </details>
      </div>
    </>
  );
}
