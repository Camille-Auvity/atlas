import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice } from "../../components/lab/Controls";
import { PlayBar } from "../../components/lab/PlayBar";
import { useStepper } from "../../components/lab/useStepper";
import { BATCH_SPREAD, CORNERS, FLAT_EPOCHS, FORWARD_CHALLENGES, OPENING, piecesRun, thresholdRun, trialRun, TRAINED_ON, type FlatFix, type ForwardKnobs, type UnitsFix } from "../../lib/challenges/forward";
import { courseSteps } from "../../lib/demos/forward";
import { COURSE_SAMPLE, type Activation } from "../../lib/demos/net";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { hiddenReading, passReading, piecesReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { CUTS, FLAT, FLAT_OPTIONS, NOT_YET, short, UNITS, UNITS_OPTIONS } from "./settings";
import { Challenged, Cut, First, Hidden, Layers, Pass, Pieces, Relu, Second } from "./views";

const FLAT_CHALLENGE = FORWARD_CHALLENGES.find((c) => c.id === "flat")!;
const UNITS_CHALLENGE = FORWARD_CHALLENGES.find((c) => c.id === "units")!;
/** The knobs of the challenges that the lesson leaves where they are. */
const REST: ForwardKnobs = { flat: "none", units: "raw", final: "relu" };

/** The lesson of the forward pass: the neurons one after the other, what a hidden layer builds, layers with no function, the pieces, the scale. */
export function ForwardLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [x1, setX1] = useState(OPENING.x1);
  const [x2, setX2] = useState(OPENING.x2);
  const [threshold, setThreshold] = useState(OPENING.threshold);
  const [layers, setLayers] = useState(OPENING.layers);
  const [activation, setActivation] = useState<Activation>(OPENING.activation);
  const [flat, setFlat] = useState<FlatFix>("none");
  const [units, setUnits] = useState<UnitsFix>("raw");
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));
  // Step 1 shows the inputs alone; then the two hidden neurons, then the output.
  const player = useStepper(1, 4, 900);
  const step = player.step - 1;

  // Every answer below is read from the runs themselves, not written down.
  const course = courseSteps(COURSE_SAMPLE.x);
  const [firstNeuron] = course.hidden;
  const options = [firstNeuron.h, firstNeuron.z, -firstNeuron.z];
  const rightPass = options.indexOf(firstNeuron.h);
  const here = courseSteps([x1, x2]);

  const wrongAt = (t: number) => thresholdRun(t).wrong.length;
  const opening = wrongAt(OPENING.threshold);
  const best = Math.min(...CUTS.map(wrongAt));
  const clean = CUTS.filter((t) => wrongAt(t) === best);
  const middle = Math.round(((clean[0] + clean[clean.length - 1]) / 2) * 100) / 100;
  const rightCut = best === 0 ? 1 : best === 1 ? 0 : 2;
  const cut = thresholdRun(threshold);

  const tried = { none: trialRun("flat", REST), deeper: trialRun("flat", { ...REST, flat: "deeper" }), wider: trialRun("flat", { ...REST, flat: "wider" }), relu: trialRun("flat", { ...REST, flat: "relu" }) };
  const total = tried.none.data.length;
  const rightFlat = tried.none.wrong.length === 0 ? 2 : tried.none.wrong.length < total / 4 ? 1 : 0;
  const flatRun = tried[flat];

  const one = piecesRun(1, "relu");
  const three = piecesRun(3, "relu");
  const four = piecesRun(4, "relu");
  const plain = piecesRun(4, "none");
  const rightPieces = three.count <= one.count ? 0 : three.count < 50 ? 1 : 2;
  const pieces = piecesRun(layers, activation);

  const raw = trialRun("units", { ...REST, units: "raw" });
  const own = trialRun("units", { ...REST, units: "own" });
  const train = trialRun("units", { ...REST, units: "train" });
  const batch = raw.data.length;
  const rightUnits = own.wrong.length === 0 ? 0 : own.wrong.length < raw.wrong.length ? 1 : 2;
  const unitsRun = trialRun("units", { ...REST, units });

  const neuron = (j: number) => (step > j ? `z = ${short(here.hidden[j].z)}, h = ${short(here.hidden[j].h)}` : NOT_YET);

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("neurones calculés", "neurons computed")} <b>{step} / 3</b></span>
          <span>{tr("neurone 1", "neuron 1")} <b>{neuron(0)}</b></span>
          <span>{tr("sortie ŷ", "output ŷ")} <b>{step > 2 ? short(here.output) : NOT_YET}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("coupe", "cut")} <b>{short(threshold)}</b></span>
          <span>{tr("observations mal classées", "misclassified observations")} <b>{cut.wrong.length} / {CORNERS.length}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("neurones cachés", "hidden neurons")} <b>{flat === "deeper" ? "4, 4" : flat === "wider" ? "16" : "4"}</b></span>
          <span>{tr("fonction entre les couches", "function between the layers")} <b>{flat === "relu" ? "ReLU" : tr("aucune", "none")}</b></span>
          <span>{tr("observations mal classées", "misclassified observations")} <b>{flatRun.wrong.length} / {total}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("couches cachées", "hidden layers")} <b>{layers}</b></span>
          <span>{tr("morceaux plats", "flat pieces")} <b>{pieces.count}</b></span>
          <span>{tr("poids et biais", "weights and biases")} <b>{pieces.weights}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("observations mal classées", "misclassified observations")} <b>{unitsRun.wrong.length} / {batch}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Pass x={[x1, x2]} step={step} />}
      {active === 1 && <Hidden threshold={threshold} />}
      {active === 2 && <Challenged challenge={FLAT_CHALLENGE} knobs={{ ...REST, flat }} />}
      {active === 3 && <Pieces layers={layers} activation={activation} />}
      {active === 4 && <Challenged challenge={UNITS_CHALLENGE} knobs={{ ...REST, units }} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("La passe, neurone après neurone", "The pass, neuron by neuron")}
          keep={guessed.pass ? tr("chaque neurone fait une somme pondérée puis applique la ReLU : si la somme est négative, il répond 0 et n’ajoute rien à la suite. La sortie combine ce que les neurones cachés ont répondu.", "each neuron takes a weighted sum then applies the ReLU: if the sum is negative, it answers 0 and adds nothing to what follows. The output combines what the hidden neurons answered.") : undefined}>
          <p>{tr("Le réseau de la séance 5 a deux entrées, deux neurones cachés et une sortie. Pour l’observation (1 ; 2), chaque neurone caché calcule une somme pondérée de ses entrées, plus son biais, puis applique la ReLU : max(0 ; somme).",
            "The network of session 5 has two inputs, two hidden neurons and one output. For the observation (1, 2), each hidden neuron takes a weighted sum of its inputs, plus its bias, then applies the ReLU: max(0, sum).")}</p>
          <Quiz question={tr(`Le premier neurone caché reçoit la somme z = ${short(firstNeuron.z)}. Avec une ReLU, il répond…`, `The first hidden neuron receives the sum z = ${short(firstNeuron.z)}. With a ReLU, it answers…`)}
            options={options.map(short)}
            right={rightPass}
            onAnswer={() => { guess("pass"); player.go(4); }}
            why={tr(`${short(firstNeuron.h)} : la somme est négative, le neurone est éteint et n’ajoute rien à la sortie. Le second neurone reçoit z = ${short(course.hidden[1].z)} et répond ${short(course.hidden[1].h)} : la sortie vaut ${short(course.output)}, pour une cible de ${short(COURSE_SAMPLE.y)}.`,
              `${short(firstNeuron.h)}: the sum is negative, the neuron is off and adds nothing to the output. The second neuron receives z = ${short(course.hidden[1].z)} and answers ${short(course.hidden[1].h)}: the output is ${short(course.output)}, for a target of ${short(COURSE_SAMPLE.y)}.`)} />
          <Do>
            <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)} onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)}
              speed={player.speed} onSpeed={player.setSpeed} label={tr(`Neurones calculés : ${step} sur 3`, `Neurons computed: ${step} of 3`)} />
            <First x1={x1} onChange={setX1} /><Second x2={x2} onChange={setX2} />
          </Do>
          <See>{passReading({ step, hidden: here.hidden.map((n) => n.h) })}</See>
        </Step>

        <Step title={tr("Ce que la couche cachée fabrique", "What the hidden layer builds")}
          keep={guessed.cut ? tr("les couches cachées fabriquent de nouvelles variables : ce qu’aucune droite ne sépare à l’entrée peut l’être après elles, la sortie n’a plus qu’à les combiner.", "the hidden layers build new features: what no line separates at the input may be separable after them, the output only has to combine them.") : undefined}>
          <p>{tr(`Quatre paquets d’observations dans les coins d’un carré : la classe 1 là où x₁ et x₂ ont le même signe, deux coins opposés. À l’entrée, aucune droite ne sépare les classes. Un réseau réglé à la main calcule h₁ = max(0 ; x₁ + x₂) et h₂ = max(0 ; −x₁ − x₂), puis répond h₁ + h₂ − coupe.`,
            `Four clumps of observations in the corners of a square: class 1 where x₁ and x₂ share their sign, two opposite corners. At the input, no line separates the classes. A network set by hand computes h₁ = max(0, x₁ + x₂) and h₂ = max(0, −x₁ − x₂), then answers h₁ + h₂ − cut.`)}</p>
          <Quiz question={tr(`Avec une coupe à ${short(OPENING.threshold)}, ${opening} observations sur ${CORNERS.length} sont mal classées. En déplaçant la coupe dans le nouveau plan, on peut descendre à…`, `With a cut at ${short(OPENING.threshold)}, ${opening} of ${CORNERS.length} observations are misclassified. Moving the cut in the new plane, we can go down to…`)}
            options={[tr("une seule, pas moins", "a single one, no fewer"), tr("aucune", "none"), tr(`toujours ${opening}`, `always ${opening}`)]}
            right={rightCut}
            onAnswer={() => { guess("cut"); setThreshold(middle); }}
            why={tr(`${best === 0 ? "Aucune" : best} : dès que la coupe tombe entre ${short(clean[0])} et ${short(clean[clean.length - 1])}. Aux deux bouts, la coupe se trompe sur ${wrongAt(CUTS[0])} observations sur ${CORNERS.length} : une coupe sans effet, ou trop loin.`,
              `${best === 0 ? "None" : best}: as soon as the cut falls between ${short(clean[0])} and ${short(clean[clean.length - 1])}. At both ends, the cut gets ${wrongAt(CUTS[0])} of ${CORNERS.length} observations wrong: a cut with no effect, or too far.`)} />
          <Do><Cut threshold={threshold} onChange={setThreshold} /></Do>
          <See>{hiddenReading({ errors: cut.wrong.length, threshold })}</See>
        </Step>

        <Step title={tr("Sans fonction entre les couches, tout se résume à une droite", "With no function between the layers, everything boils down to a line")}
          keep={guessed.flat ? tr("sans fonction entre les couches, W₂(W₁x) = (W₂W₁)x : empiler des couches ajoute des poids, mais rien à ce que le réseau sait dessiner. C’est la ReLU qui plie le plan.", "with no function between the layers, W₂(W₁x) = (W₂W₁)x: stacking layers adds weights, but nothing to what the network can draw. It is the ReLU that folds the plane.") : undefined}>
          <p>{tr(`Le même problème des quatre coins, avec un réseau à quatre neurones cachés dont les couches sont de simples sommes pondérées, sans fonction entre elles. On l’entraîne ${FLAT_EPOCHS} passages.`,
            `The same four-corner problem, with a network of four hidden neurons whose layers are plain weighted sums, with no function between them. It is trained for ${FLAT_EPOCHS} epochs.`)}</p>
          <Quiz question={tr("Ce réseau sans fonction se trompe encore sur…", "This network with no function still gets wrong…")}
            options={[tr("au moins une observation sur quatre", "at least one observation in four"), tr("quelques observations seulement", "only a few observations"), tr("aucune observation", "no observation")]}
            right={rightFlat}
            onAnswer={() => { guess("flat"); setFlat("none"); }}
            why={tr(`${tried.none.wrong.length} sur ${total}, avec une perte de ${num(tried.none.loss, 3)} : celle d’un réseau qui répondrait 0,5 partout. Une couche de plus : ${tried.deeper.wrong.length} sur ${total} ; quatre fois plus de neurones : ${tried.wider.wrong.length} sur ${total} ; une ReLU entre les couches : ${tried.relu.wrong.length} sur ${total}.`,
              `${tried.none.wrong.length} of ${total}, with a loss of ${num(tried.none.loss, 3)}: that of a network answering 0.5 everywhere. One more layer: ${tried.deeper.wrong.length} of ${total}; four times as many neurons: ${tried.wider.wrong.length} of ${total}; a ReLU between the layers: ${tried.relu.wrong.length} of ${total}.`)} />
          <Do><Choice question={FLAT} value={flat} options={FLAT_OPTIONS} onChange={setFlat} /></Do>
          <See>{tr(`${flatRun.wrong.length} observation${flatRun.wrong.length > 1 ? "s" : ""} mal classée${flatRun.wrong.length > 1 ? "s" : ""} sur ${total} ; perte d’entraînement ${num(flatRun.loss, 3)}.`,
            `${flatRun.wrong.length} of ${total} misclassified; training loss ${num(flatRun.loss, 3)}.`)}</See>
        </Step>

        <Step title={tr("Compter les morceaux plats", "Counting the flat pieces")}
          keep={guessed.pieces ? tr("avec une ReLU, un réseau est fait de morceaux plats, un par combinaison de neurones allumés : plus il a de couches, plus il en compte. Sans ReLU, un seul morceau, quelle que soit la profondeur.", "with a ReLU, a network is made of flat pieces, one per combination of switched-on neurons: the more layers, the more of them. With no ReLU, a single piece, whatever the depth.") : undefined}>
          <p>{tr(`Des réseaux aux poids tirés au hasard, quatre neurones par couche : aucun n’a appris, on regarde seulement ce qu’ils peuvent dessiner. Avec une ReLU et une couche cachée, le plan est découpé en ${one.count} morceaux plats.`,
            `Networks with randomly drawn weights, four neurons per layer: none has learned, we only look at what they can draw. With a ReLU and one hidden layer, the plane is cut into ${one.count} flat pieces.`)}</p>
          <Quiz question={tr("Avec trois couches cachées de quatre neurones et une ReLU, le plan est découpé en…", "With three hidden layers of four neurons and a ReLU, the plane is cut into…")}
            options={[tr("toujours quatre morceaux", "still four pieces"), tr("une dizaine de morceaux", "about ten pieces"), tr("plus de cinquante morceaux", "more than fifty pieces")]}
            right={rightPieces}
            onAnswer={() => { guess("pieces"); setLayers(3); setActivation("relu"); }}
            why={tr(`${three.count} morceaux, contre ${one.count} avec une couche et ${four.count} avec quatre. Sans ReLU, quatre couches et ${plain.weights} poids et biais ne donnent que ${plain.count} morceau.`,
              `${three.count} pieces, against ${one.count} with one layer and ${four.count} with four. With no ReLU, four layers and ${plain.weights} weights and biases give only ${plain.count} piece.`)} />
          <Do><Layers layers={layers} onChange={setLayers} /><Relu activation={activation} onChange={setActivation} /></Do>
          <See>{piecesReading({ activation, count: pieces.count, layers })}</See>
        </Step>

        <Step title={tr("L’échelle oubliée", "The forgotten scale")}
          keep={guessed.units ? tr("un réseau entraîné n’a de sens que sur des entrées préparées comme celles qu’il a vues : mettez les nouvelles observations à l’échelle avec les nombres de l’entraînement, pas avec les leurs.", "a trained network only makes sense on inputs prepared like the ones it has seen: scale new observations with the numbers from training, not with their own.") : undefined}>
          <p>{tr(`Le réseau est entraîné sur des entrées centrées et réduites. Un lot de nouvelles observations arrive dans ses unités d’origine, vers ${num(TRAINED_ON[0].mean, 0)} : le réseau en manque ${raw.wrong.length} sur ${batch}. La tentation : les centrer et les réduire avec les moyenne et écart-type du lot (${num(BATCH_SPREAD[0].mean, 1)} ; ${num(BATCH_SPREAD[0].sd, 1)}).`,
            `The network is trained on centered and scaled inputs. A batch of new observations arrives in its original units, around ${num(TRAINED_ON[0].mean, 0)}: the network misses ${raw.wrong.length} of ${batch}. The temptation: center and scale them with the batch’s own mean and standard deviation (${num(BATCH_SPREAD[0].mean, 1)}; ${num(BATCH_SPREAD[0].sd, 1)}).`)}</p>
          <Quiz question={tr("Avec les moyenne et écart-type du lot, le réseau se trompe sur…", "With the batch’s own mean and standard deviation, the network gets wrong…")}
            options={[tr("aucune observation", "no observation"), tr("moins d’observations qu’avant", "fewer observations than before"), tr("plus d’observations qu’avant", "more observations than before")]}
            right={rightUnits}
            onAnswer={() => { guess("units"); setUnits("own"); }}
            why={tr(`${own.wrong.length} sur ${batch}, contre ${raw.wrong.length} telles quelles : le lot a d’autres moyenne et écart-type que l’entraînement (${num(TRAINED_ON[0].mean, 1)} ; ${num(TRAINED_ON[0].sd, 1)}), et la plupart viennent du même coin. Avec les nombres de l’entraînement : ${train.wrong.length} sur ${batch}.`,
              `${own.wrong.length} of ${batch}, against ${raw.wrong.length} as they are: the batch has another mean and standard deviation than the training (${num(TRAINED_ON[0].mean, 1)}; ${num(TRAINED_ON[0].sd, 1)}), and most come from the same corner. With the numbers from training: ${train.wrong.length} of ${batch}.`)} />
          <Do><Choice question={UNITS} value={units} options={UNITS_OPTIONS} onChange={setUnits} /></Do>
          <See>{tr(`${unitsRun.wrong.length} observation${unitsRun.wrong.length > 1 ? "s" : ""} mal classée${unitsRun.wrong.length > 1 ? "s" : ""} sur ${batch}.`, `${unitsRun.wrong.length} of ${batch} misclassified.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Une couche cachée calcule…", "A hidden layer computes…"),
          options: [tr("une seule somme pondérée de tout ce qu’elle reçoit", "a single weighted sum of everything it receives"), tr("une somme pondérée par neurone, puis une fonction appliquée à chacune", "one weighted sum per neuron, then a function applied to each")], right: 1,
          why: tr(`Pour l’observation (1 ; 2) : z = ${short(course.hidden[0].z)} et ${short(course.hidden[1].z)}, donc h = ${short(course.hidden[0].h)} et ${short(course.hidden[1].h)} avec la ReLU.`, `For the observation (1, 2): z = ${short(course.hidden[0].z)} and ${short(course.hidden[1].z)}, so h = ${short(course.hidden[0].h)} and ${short(course.hidden[1].h)} with the ReLU.`),
        },
        {
          question: tr("Sans fonction entre les couches, empiler des couches…", "With no function between the layers, stacking layers…"),
          options: [tr("ajoute des poids, mais rien à ce que le réseau sait dessiner", "adds weights, but nothing to what the network can draw"), tr("permet de dessiner des courbes", "lets it draw curves")], right: 0,
          why: tr(`Quatre couches sans ReLU : ${plain.weights} poids et biais, ${plain.count} morceau. Avec une ReLU : ${four.count} morceaux.`, `Four layers with no ReLU: ${plain.weights} weights and biases, ${plain.count} piece. With a ReLU: ${four.count} pieces.`),
        },
        {
          question: tr("Les nouvelles observations se mettent à l’échelle avec…", "New observations are scaled with…"),
          options: [tr("leurs propres moyenne et écart-type", "their own mean and standard deviation"), tr("les nombres de l’entraînement", "the numbers from training")], right: 1,
          why: tr(`${train.wrong.length} observations mal classées sur ${batch} avec les nombres de l’entraînement, ${own.wrong.length} avec ceux du lot.`, `${train.wrong.length} of ${batch} misclassified with the numbers from training, ${own.wrong.length} with the batch’s.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("La propagation avant calcule la réponse à partir de l’observation, couche après couche.", "The forward pass computes the answer from the observation, layer after layer.")}</li>
          <li>{tr("Une couche fait des sommes pondérées, puis applique une fonction à chacune.", "A layer takes weighted sums, then applies a function to each one.")}</li>
          <li>{tr("Les couches cachées fabriquent de nouvelles variables ; la sortie n’a plus qu’à les combiner.", "The hidden layers build new features; the output only has to combine them.")}</li>
          <li>{tr("Sans fonction entre elles, toutes les couches se résument à une seule droite.", "With no function between them, all the layers boil down to a single line.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, le calcul à la main et les pièges", "The idea in plain words, the formula live, the calculation by hand and the pitfalls")}</summary>
          <Deeper x1={x1} x2={x2} />
        </details>
      </div>
    </>
  );
}
