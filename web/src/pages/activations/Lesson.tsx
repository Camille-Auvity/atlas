import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { ACT_CHALLENGES, BROKEN, percent, run, timesText, type ActKnobs } from "../../lib/challenges/activations";
import { DATA, EPOCHS, FNS, GOAL, outcome, slope, USUAL, value, WIDTH, type Fn } from "../../lib/demos/activations";
import { num, powers } from "../../lib/format";
import { LOCALE, tr } from "../../lib/i18n";
import { activationSlopeReading, depthReading, layersReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { DEPTH, FAR, NAME_OF, OPENING, plain, SEED, startSlopes, steep } from "./settings";
import { Challenged, DeepDepth, Depth, Layered, LayeredNote, Pace, Scale, Shape, Sum, Trained, TrainedNote, Which } from "./views";

const DEAD = ACT_CHALLENGES.find((c) => c.id === "dead")!;
/** The share of points marked outside: what answering “outside” everywhere gets right. */
const OUTSIDE = DATA.filter((d) => d.y === 0).length / DATA.length;
const SIGN_ORDER: Fn[] = ["tanh", "sigmoid", "relu"];

/** The lesson of the activation functions: the shape, the slope, the layers that fade, the depth that stops learning, the layer that dies. */
export function ActivationsLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [fn, setFn] = useState<Fn>(OPENING.fn);
  const [z, setZ] = useState(OPENING.z);
  const [depth, setDepth] = useState(OPENING.depth);
  const [scale, setScale] = useState(OPENING.scale);
  const [deep, setDeep] = useState(OPENING.deep);
  const [pace, setPace] = useState(OPENING.pace);
  const [dead, setDead] = useState<ActKnobs>(BROKEN.dead);
  const [more, setMore] = useState(false);
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));
  const move = (v: number) => setZ(Math.round(Math.max(-6, Math.min(6, v)) * 10) / 10);

  // Every answer below is read from the runs themselves, not written down.
  const negative = SIGN_ORDER.findIndex((kind) => value(kind, -1) < 0);

  const flat = slope("sigmoid", FAR);
  const rightFlat = flat < 0.01 ? 1 : 0;

  const opened = startSlopes(OPENING.depth, OPENING.scale);
  const [firstS, lastS] = [opened.sigmoid[0], opened.sigmoid[OPENING.depth - 1]];
  const [firstT, lastT] = [opened.tanh[0], opened.tanh[OPENING.depth - 1]];
  const rightLayers = lastS > 100 * firstS ? 2 : lastS < firstS / 3 ? 0 : 1;
  const layers = useMemo(() => startSlopes(depth, scale), [depth, scale]);

  const trained = useMemo(() => FNS.map((kind) => ({ kind, ...outcome(kind, deep, USUAL[kind], pace, SEED) })), [deep, pace]);
  const behind = trained.filter((r) => !(r.right >= GOAL)).map((r) => r.kind);
  const opening = FNS.map((kind) => ({ kind, ...outcome(kind, OPENING.deep, USUAL[kind], OPENING.pace, SEED) }));
  const behindOpening = opening.filter((r) => !(r.right >= GOAL)).map((r) => r.kind);
  const single = outcome("sigmoid", 1, USUAL.sigmoid, OPENING.pace, SEED).right;
  const rightDeep = behindOpening.length === 0 ? 0 : behindOpening.length === 1 && behindOpening[0] === "sigmoid" ? 1 : 2;

  const lucky = outcome("relu", DEPTH, USUAL.relu, BROKEN.dead.rate, SEED);
  const unlucky = run("dead", BROKEN.dead);
  const revived = run("dead", { ...BROKEN.dead, fn: "leaky" });
  const shown = run("dead", dead);
  const rightDead = unlucky.right <= OUTSIDE + 1e-9 ? 0 : unlucky.right < lucky.right - 0.1 ? 2 : 1;

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("fonction", "function")} <b>{NAME_OF[fn]}</b></span>
          <span>{tr("somme z", "sum z")} <b>{num(z, 1)}</b></span>
          <span>{tr("sortie g(z)", "output g(z)")} <b>{num(value(fn, z))}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("somme z", "sum z")} <b>{num(z, 1)}</b></span>
          <span>{tr("pente g′(z)", "slope g′(z)")} <b>{steep(slope(fn, z))}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("couche 1", "layer 1")} <b>{powers(layers[fn][0])}</b></span>
          <span>{tr(`couche ${depth}`, `layer ${depth}`)} <b>{powers(layers[fn][depth - 1])}</b></span>
          <span>{tr("la première, face à la dernière", "the first, against the last")} <b>{timesText(layers[fn][0], layers[fn][depth - 1])}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("couches cachées", "hidden layers")} <b>{deep}</b></span>
          <span>{tr("fonctions qui apprennent", "functions that learn")} <b>{FNS.length - behind.length} / {FNS.length}</b></span>
          <span>{tr("sigmoïde", "sigmoid")} <b>{percent(trained[0].right)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("fonction", "function")} <b>{NAME_OF[dead.fn]}</b></span>
        <span>{tr("points bien classés", "points correctly classified")} <b>{percent(shown.right)}</b></span>
        <span>{tr(`neurones muets, couche ${DEPTH}`, `silent neurons, layer ${DEPTH}`)} <b>{shown.silent[DEPTH - 1]} / {WIDTH}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active <= 1 && <Shape fn={fn} z={z} onPick={move} />}
      {active === 2 && <><Layered layers={layers} fn={fn} depth={depth} /><LayeredNote n={DATA.length} /></>}
      {active === 3 && <><Trained runs={trained} /><TrainedNote /></>}
      {active === 4 && <Challenged challenge={DEAD} knobs={dead} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("La forme : ce que le neurone répond", "The shape: what the neuron answers")}
          keep={guessed.shape ? tr("la fonction d’activation donne au réseau ses courbes : la sigmoïde reste entre 0 et 1, la tanh entre −1 et 1, la ReLU coupe tout ce qui est négatif.", "the activation function gives the network its curves: the sigmoid stays between 0 and 1, the tanh between −1 and 1, the ReLU cuts off everything negative.") : undefined}>
          <p>{tr("Chaque neurone calcule une somme z, puis la passe dans une fonction. Sans elle, des couches empilées ne feraient jamais mieux qu’une droite ; c’est elle qui donne ses courbes au réseau.",
            "Each neuron computes a sum z, then passes it through a function. Without it, stacked layers would never do better than a straight line; it is what gives the network its curves.")}</p>
          <Quiz question={tr("La somme du neurone vaut z = −1. Laquelle de ces trois fonctions répond une valeur négative ?", "The neuron’s sum is z = −1. Which of these three functions answers a negative value?")}
            options={SIGN_ORDER.map((kind) => NAME_OF[kind])}
            right={negative}
            onAnswer={() => { guess("shape"); setZ(-1); }}
            why={tr(`La ${NAME_OF.tanh} : ${num(value("tanh", -1))}. La ${NAME_OF.sigmoid} répond ${num(value("sigmoid", -1))}, toujours entre 0 et 1 ; la ReLU répond ${num(value("relu", -1))}, elle coupe tout ce qui est négatif. La ${NAME_OF.leaky} laisse passer un centième : ${num(value("leaky", -1))}.`,
              `The ${NAME_OF.tanh}: ${num(value("tanh", -1))}. The ${NAME_OF.sigmoid} answers ${num(value("sigmoid", -1))}, always between 0 and 1; the ReLU answers ${num(value("relu", -1))}, it cuts off everything negative. The ${NAME_OF.leaky} lets a hundredth through: ${num(value("leaky", -1))}.`)} />
          <Do><Which fn={fn} onChange={setFn} /><Sum z={z} onChange={move} /></Do>
          <See>{tr(`À z = ${num(z, 1)}, la ${NAME_OF[fn]} répond ${num(value(fn, z))}.`, `At z = ${num(z, 1)}, the ${NAME_OF[fn]} answers ${num(value(fn, z))}.`)}</See>
        </Step>

        <Step title={tr("La pente : ce que le neurone laisse remonter", "The slope: what the neuron lets back up")}
          keep={guessed.slope ? tr("pendant l’apprentissage, l’erreur remonte les couches et chaque neurone la multiplie par la pente de sa fonction : la sigmoïde ne dépasse jamais 0,25, la ReLU vaut 1 quand elle répond.", "during learning, the error travels back up the layers and each neuron multiplies it by the slope of its function: the sigmoid never exceeds 0.25, the ReLU is 1 when it responds.") : undefined}>
          <p>{tr("La forme dit ce que le neurone répond. Sa pente compte autant : c’est le facteur par lequel l’erreur est multipliée quand elle traverse le neurone à l’envers.", "The shape says what the neuron answers. Its slope matters just as much: it is the factor by which the error is multiplied when it travels back through the neuron.")}</p>
          <Quiz question={tr(`Une sigmoïde reçoit une somme très positive, z = ${FAR}. La pente qu’elle laisse remonter est…`, `A sigmoid receives a very positive sum, z = ${FAR}. The slope it lets back up is…`)}
            options={[tr("0,25, sa pente maximale", "0.25, its steepest slope"), tr("presque nulle", "almost zero"), tr("1, comme une droite", "1, like a straight line")]}
            right={rightFlat}
            onAnswer={() => { guess("slope"); setFn("sigmoid"); move(FAR); }}
            why={tr(`${num(flat, 4)} : la sigmoïde est presque plate si loin de 0, l’erreur qui remonte est divisée par ${Math.round(1 / flat).toLocaleString(LOCALE)}. La tanh fait pire, ${steep(slope("tanh", FAR))} ; la ReLU, elle, laisse tout passer : ${num(slope("relu", FAR), 0)}.`,
              `${num(flat, 4)}: the sigmoid is almost flat so far from 0, the error flowing back is divided by ${Math.round(1 / flat).toLocaleString(LOCALE)}. The tanh does worse, ${steep(slope("tanh", FAR))}; the ReLU lets everything through: ${num(slope("relu", FAR), 0)}.`)} />
          <Do><Which fn={fn} onChange={setFn} /><Sum z={z} onChange={move} /></Do>
          <See>{activationSlopeReading({ fn, z, slope: slope(fn, z) })}</See>
        </Step>

        <Step title={tr("À travers les couches : la sigmoïde éteint le signal", "Through the layers: the sigmoid fades the signal")}
          keep={guessed.layers ? tr("la pente de la sigmoïde est au plus 0,25 : couche après couche, ces facteurs se multiplient, et les premières couches ne reçoivent presque plus rien.", "the slope of the sigmoid is at most 0.25: layer after layer, these factors multiply, and the first layers receive almost nothing.") : undefined}>
          <p>{tr(`Avant tout apprentissage, un réseau de ${OPENING.depth} couches cachées. On regarde ce que chaque couche reçoit comme pente, de la sortie jusqu’à la première : à chaque couche traversée, l’erreur est multipliée par la pente des neurones.`,
            `Before any learning, a network of ${OPENING.depth} hidden layers. We look at the slope each layer receives, from the output back to the first: at each layer crossed, the error is multiplied by the slope of the neurons.`)}</p>
          <Quiz question={tr(`Dans ${OPENING.depth} couches de sigmoïdes, la première couche reçoit une pente, comparée à celle de la dernière couche cachée…`, `In ${OPENING.depth} layers of sigmoids, the first layer receives a slope, compared with that of the last hidden layer…`)}
            options={[tr("plus grande", "larger"), tr("comparable", "comparable"), tr("plus de cent fois plus petite", "more than a hundred times smaller")]}
            right={rightLayers}
            onAnswer={() => { guess("layers"); setFn("sigmoid"); setDepth(OPENING.depth); setScale(OPENING.scale); }}
            why={tr(`${powers(firstS)} contre ${powers(lastS)} : ${timesText(firstS, lastS)}. Avec la tanh ou la ReLU, les couches reçoivent des pentes du même ordre : de ${powers(Math.min(firstT, lastT))} à ${powers(Math.max(firstT, lastT))} pour la tanh.`,
              `${powers(firstS)} against ${powers(lastS)}: ${timesText(firstS, lastS)}. With the tanh or the ReLU, the layers receive slopes of the same order: from ${powers(Math.min(firstT, lastT))} to ${powers(Math.max(firstT, lastT))} for the tanh.`)} />
          <Do><Which fn={fn} onChange={setFn} /><Depth depth={depth} onChange={setDepth} /><Scale scale={scale} onChange={setScale} /></Do>
          <See>{layersReading({ first: layers[fn][0], last: layers[fn][depth - 1] })}</See>
        </Step>

        <Step title={tr("Apprendre en profondeur : la sigmoïde reste en arrière", "Learning in depth: the sigmoid stays behind")}
          keep={guessed.deep ? tr("avec des couches empilées, la sigmoïde n’apprend presque plus : la ReLU, la tanh et la ReLU à fuite gardent un signal qui remonte jusqu’aux premières couches.", "with stacked layers, the sigmoid hardly learns anymore: the ReLU, the tanh and the leaky ReLU keep a signal flowing back to the first layers.") : undefined}>
          <p>{tr(`Deux cents points dans un carré, à classer « dedans » ou « dehors » d’un disque. Le même réseau de ${OPENING.deep} couches est entraîné avec chacune des quatre fonctions. Apprendre, c’est bien classer au moins ${Math.round(100 * GOAL)} % des points.`,
            `Two hundred points in a square, to classify as “inside” or “outside” a disc. The same network of ${OPENING.deep} layers is trained with each of the four functions. Learning means classifying at least ${Math.round(100 * GOAL)}% of the points correctly.`)}</p>
          <Quiz question={tr(`Après ${EPOCHS} époques à η = ${plain(OPENING.pace)}, combien de ces quatre fonctions classent bien au moins ${Math.round(100 * GOAL)} % des points ?`, `After ${EPOCHS} epochs at η = ${plain(OPENING.pace)}, how many of these four functions classify at least ${Math.round(100 * GOAL)}% of the points correctly?`)}
            options={[tr("les quatre", "all four"), tr("trois : toutes sauf la sigmoïde", "three: all but the sigmoid"), tr("aucune", "none")]}
            right={rightDeep}
            onAnswer={() => { guess("deep"); setDeep(OPENING.deep); setPace(OPENING.pace); }}
            why={tr(`${opening.map((r) => `la ${NAME_OF[r.kind]} ${percent(r.right)}`).join(", ")}. La sigmoïde ne dépasse pas ce que donne « dehors » partout. Avec une seule couche cachée, la même sigmoïde classe bien ${percent(single)} : c’est la profondeur qui l’arrête.`,
              `${opening.map((r) => `the ${NAME_OF[r.kind]} ${percent(r.right)}`).join(", ")}. The sigmoid does no better than answering “outside” everywhere. With a single hidden layer, the same sigmoid classifies ${percent(single)} correctly: it is the depth that stops it.`)} />
          <Do><DeepDepth deep={deep} onChange={setDeep} /><Pace pace={pace} onChange={setPace} /></Do>
          <See>{depthReading({ behind })}</See>
        </Step>

        <Step title={tr("La couche qui meurt : un tirage malchanceux", "The layer that dies: an unlucky draw")}
          keep={guessed.dead ? tr("une ReLU dont la somme est négative pour tous les points répond 0 partout et ne reçoit plus aucune correction : une couche entière peut mourir. La ReLU à fuite laisse un centième de l’erreur remonter, de quoi la ranimer.", "a ReLU whose sum is negative for every point answers 0 everywhere and receives no correction anymore: a whole layer can die. The leaky ReLU lets a hundredth of the error flow back, enough to revive it.") : undefined}>
          <p>{tr(`La même ReLU à ${DEPTH} couches, au même pas, mais avec deux tirages différents des poids de départ. Un tirage la fait apprendre : ${percent(lucky.right)} des points bien classés.`,
            `The same ReLU with ${DEPTH} layers, at the same step, but with two different draws of the starting weights. One draw makes it learn: ${percent(lucky.right)} of the points correctly classified.`)}</p>
          <Quiz question={tr("Avec un autre tirage des poids, tous les autres réglages identiques, la ReLU classe bien…", "With another draw of the weights, every other setting identical, the ReLU classifies correctly…")}
            options={[tr("tout autre chose : pas mieux que « dehors » partout", "something quite different: no better than “outside” everywhere"), tr("à peu près autant de points", "about as many points"), tr("un peu moins de points", "somewhat fewer points")]}
            right={rightDead}
            onAnswer={() => { guess("dead"); setDead({ ...BROKEN.dead, fn: "leaky" }); }}
            why={tr(`${percent(unlucky.right)} : les ${unlucky.silent[DEPTH - 1]} neurones de la dernière couche cachée ne sont positifs pour aucun des ${DATA.length} points, ils répondent 0 partout. La même couche, avec une ReLU à fuite, classe bien ${percent(revived.right)}.`,
              `${percent(unlucky.right)}: the ${unlucky.silent[DEPTH - 1]} neurons of the last hidden layer are positive for none of the ${DATA.length} points, they answer 0 everywhere. The same layer, with a leaky ReLU, classifies ${percent(revived.right)} correctly.`)} />
          <Do><Which fn={dead.fn} onChange={(next) => setDead({ ...dead, fn: next })} /></Do>
          <See>{tr(`${percent(shown.right)} des points bien classés ; ${shown.silent[DEPTH - 1]} neurone${shown.silent[DEPTH - 1] > 1 ? "s" : ""} sur ${WIDTH} jamais positif${shown.silent[DEPTH - 1] > 1 ? "s" : ""} dans la dernière couche cachée.`, `${percent(shown.right)} of the points correctly classified; ${shown.silent[DEPTH - 1]} of ${WIDTH} neurons never positive in the last hidden layer.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("La pente de la sigmoïde est, au plus…", "The slope of the sigmoid is, at most…"),
          options: [tr("1", "1"), tr("0,25", "0.25")], right: 1,
          why: tr(`g′(0) = ${num(slope("sigmoid", 0), 2)} ; à z = ${FAR}, elle tombe à ${num(flat, 4)}.`, `g′(0) = ${num(slope("sigmoid", 0), 2)}; at z = ${FAR}, it falls to ${num(flat, 4)}.`),
        },
        {
          question: tr("Dans un réseau profond de sigmoïdes, la première couche reçoit, au départ, une pente…", "In a deep network of sigmoids, the first layer receives, at the start, a slope…"),
          options: [tr("bien plus petite que celle de la dernière : le signal s’éteint", "far smaller than the last one’s: the signal fades"), tr("comparable à celle de la dernière", "comparable to the last one’s")], right: 0,
          why: tr(`${powers(firstS)} contre ${powers(lastS)} sur ${OPENING.depth} couches : ${timesText(firstS, lastS)}.`, `${powers(firstS)} against ${powers(lastS)} over ${OPENING.depth} layers: ${timesText(firstS, lastS)}.`),
        },
        {
          question: tr("Une ReLU dont la somme est négative pour tous les points…", "A ReLU whose sum is negative for every point…"),
          options: [tr("laisse tout de même remonter la correction", "still lets the correction flow back"), tr("ne reçoit plus aucune correction", "receives no correction anymore")], right: 1,
          why: tr(`Sa pente est exactement ${num(slope("relu", -1), 0)} : avec le mauvais tirage, ${unlucky.silent[DEPTH - 1]} neurones sur ${WIDTH} meurent ainsi dans la dernière couche et le réseau tombe à ${percent(unlucky.right)}.`,
            `Its slope is exactly ${num(slope("relu", -1), 0)}: with the unlucky draw, ${unlucky.silent[DEPTH - 1]} of ${WIDTH} neurons die this way in the last layer and the network falls to ${percent(unlucky.right)}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("La fonction d’activation donne au réseau ses courbes ; sa pente décide de ce que reçoit chaque couche.", "The activation function gives the network its curves; its slope decides what each layer receives.")}</li>
          <li>{tr("La pente de la sigmoïde ne dépasse jamais 0,25 : en profondeur, le signal s’éteint en remontant.", "The slope of the sigmoid never exceeds 0.25: in depth, the signal dies out on the way back up.")}</li>
          <li>{tr("La ReLU dans les couches cachées pour commencer ; la fuite si des neurones meurent.", "ReLU in the hidden layers to begin with; the leaky version if neurons die.")}</li>
          <li>{tr("La taille des poids de départ compte : trop petits ou trop grands, un réseau profond apprend mal, ou pas du tout.", "The size of the starting weights matters: too small or too large, a deep network learns badly, or not at all.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary onClick={() => setMore(true)}>{tr("L’idée en mots simples, la formule en direct, les tableaux, le calcul à la main et les pièges", "The idea in plain words, the formula live, the tables, the calculation by hand and the pitfalls")}</summary>
          {more && <Deeper fn={fn} z={z} />}
        </details>
      </div>
    </>
  );
}
