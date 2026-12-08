import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Slider } from "../../components/lab/Controls";
import { fitWave, FIT, lowest, NET_CHALLENGES, percent, seedsRun, START, waveData, waveHeld, waveRun, WAVE, type NetKnobs } from "../../lib/challenges/net";
import { capital, compare, SIDES, type Side } from "../../lib/compare";
import { distinctNeurons, type Activation } from "../../lib/demos/net";
import { num } from "../../lib/format";
import { LOCALE, tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { HIDDEN } from "./settings";
import { ActivationChoice, Challenged, EpochsSlider, EqualChoice, Fit, PickChoice, RawChoice } from "./views";

const challenge = (id: string) => NET_CHALLENGES.find((c) => c.id === id)!;
const FLAT = challenge("flat");
const EQUAL = challenge("equal");
const RAW = challenge("raw");
const LONG = challenge("long");
const BEST = challenge("best");

const finalLoss = (id: Parameters<typeof waveRun>[0], k: NetKnobs) => {
  const { run, settings } = waveRun(id, k);
  return run.valid[settings.epochs];
};
/** The sides of a comparison, in the order of a step's options. */
const ordered = (order: Side[]) => order.map((side) => SIDES[side]);

/** The lesson of the neural network: bends, then five ways a network goes wrong, from a forgotten activation to a lucky seed. */
export function NeuralNetLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [hidden, setHidden] = useState(START.wave.hidden);
  const [activation, setActivation] = useState<Activation>(FLAT.broken.activation);
  const [equal, setEqual] = useState(EQUAL.broken.equal);
  const [raw, setRaw] = useState(RAW.broken.raw);
  const [epochs, setEpochs] = useState(LONG.broken.epochs);
  const [pick, setPick] = useState(BEST.broken.pick);
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the trainings themselves, not written down.
  const wave = useMemo(() => waveData(WAVE).rows, []);
  const held = useMemo(() => waveHeld(WAVE), []);
  const sweep = useMemo(() => [1, 2, 3, 4, 5, 6, 7, 8].map((h) => fitWave(wave, held, { ...START.wave, hidden: h }).valid.at(-1)!), [wave, held]);
  const first = sweep.findIndex((v) => v < FIT) + 1;
  const options0 = [START.wave.hidden, first, 1];
  const fit = useMemo(() => fitWave(wave, held, { ...START.wave, hidden }), [wave, held, hidden]);
  const bends = distinctNeurons(fit.net);

  const flatKnobs = { ...FLAT.broken, activation };
  const flatLoss = finalLoss("flat", FLAT.broken);
  const reluLoss = finalLoss("flat", { ...FLAT.broken, activation: "relu" });
  const flatSide = compare(flatLoss, reluLoss);
  const flatOrder: Side[] = ["few", "tenfold", "same", "lower"];

  const equalKnobs = { ...EQUAL.broken, equal };
  const same = waveRun("equal", EQUAL.broken);
  const distinct = distinctNeurons(same.run.net);
  const count = EQUAL.broken.hidden;
  const now = distinctNeurons(waveRun("equal", equalKnobs).run.net);
  const options2 = [1, Math.round(count / 2), count];

  const rawKnobs = { ...RAW.broken, raw };
  const rawLoss = finalLoss("raw", RAW.broken);
  const scaledLoss = finalLoss("raw", { ...RAW.broken, raw: false });
  const rawSide = compare(rawLoss, scaledLoss);
  const rawOrder: Side[] = ["same", "tenfold", "few", "lower"];

  const longKnobs = { ...LONG.broken, epochs };
  const long = waveRun("long", LONG.broken);
  const low = lowest(long.run.valid);
  const total = long.settings.epochs;
  const where = low / total < 0.1 ? "start" : low / total > 0.9 ? "end" : "middle";
  const longOrder = ["end", "start", "middle"] as const;
  const longLabels = { end: tr("à la dernière époque", "at the last epoch"), start: tr("au tout début, bien avant la fin", "right at the start, long before the end"), middle: tr("à peu près au milieu", "about halfway") };

  const bestKnobs = { ...BEST.broken, pick };
  const { ten } = seedsRun(BEST.broken);
  const winner = lowest(ten.valid);
  const luck = ten.test[winner];
  const worse = luck > ten.together + 1e-9 ? "more" : luck < ten.together - 1e-9 ? "less" : "same";
  const bestOrder = ["less", "more", "same"] as const;
  const bestLabels = { less: tr("moins que la moyenne des dix réseaux", "less than the mean of the ten networks"), more: tr("plus que la moyenne des dix réseaux", "more than the mean of the ten networks"), same: tr("autant que la moyenne des dix réseaux", "as much as the mean of the ten networks") };

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("neurones", "neurons")} <b>{hidden}</b></span>
          <span>{tr("neurones différents", "different neurons")} <b>{bends}</b></span>
          <span>{tr("perte de validation", "validation loss")} <b>{num(fit.valid[fit.valid.length - 1])}</b></span>
        </div>
      );
    }
    const c = [FLAT, EQUAL, RAW, LONG, BEST][active - 1];
    const k = [flatKnobs, equalKnobs, rawKnobs, longKnobs, bestKnobs][active - 1];
    const judged = c.judge(k);
    return (
      <div className="lesson-readout">
        <span>{judged.measure[0]} <b>{judged.measure[1]}</b></span>
        {judged.figures.map(([label, value]) => <span key={label}>{label} <b>{value}</b></span>)}
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Fit rows={wave} net={fit.net} />}
      {active === 1 && <Challenged challenge={FLAT} knobs={flatKnobs} />}
      {active === 2 && <Challenged challenge={EQUAL} knobs={equalKnobs} />}
      {active === 3 && <Challenged challenge={RAW} knobs={rawKnobs} />}
      {active === 4 && <Challenged challenge={LONG} knobs={longKnobs} />}
      {active === 5 && <Challenged challenge={BEST} knobs={bestKnobs} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Chaque neurone ajoute un pli", "Each neuron adds a bend")}
          keep={guessed.bends ? tr("avec ReLU, chaque neurone ajoute un pli : le réseau trace une courbe faite de morceaux droits, et il lui faut quelques plis pour suivre une sinusoïde.", "with ReLU, each neuron adds a bend: the network draws a curve made of straight pieces, and it takes a few bends to follow a sine.") : undefined}>
          <p>{tr(`Soixante observations d’une sinusoïde bruitée. Un neurone ReLU fait une somme pondérée de x puis ne transmet rien en dessous de zéro : un pli. Le réseau additionne ces plis. On entraîne ${START.wave.epochs} époques et on mesure la perte sur ${held.length} observations mises de côté.`,
            `Sixty observations of a noisy sine. A ReLU neuron takes a weighted sum of x then passes nothing on below zero: a bend. The network adds these bends up. It is trained for ${START.wave.epochs} epochs and the loss is measured on ${held.length} held-out observations.`)}</p>
          <Quiz question={tr(`Combien de neurones ReLU faut-il, au minimum, pour passer sous ${num(FIT, 2)} de perte de validation ?`, `How many ReLU neurons does it take, at the very least, to get the validation loss under ${num(FIT, 2)}?`)}
            options={options0.map(String)}
            right={options0.indexOf(first)}
            onAnswer={() => { guess("bends"); setHidden(first); }}
            why={tr(`${first} : avec un seul neurone, la perte de validation reste à ${num(sweep[0])} ; avec ${first}, elle tombe à ${num(sweep[first - 1])}. Avec ${START.wave.hidden}, ${num(sweep[START.wave.hidden - 1])} ; avec huit, ${num(sweep[7])} : au-delà, elle ne baisse plus.`,
              `${first}: with a single neuron, the validation loss stays at ${num(sweep[0])}; with ${first}, it falls to ${num(sweep[first - 1])}. With ${START.wave.hidden}, ${num(sweep[START.wave.hidden - 1])}; with eight, ${num(sweep[7])}: beyond that, it no longer falls.`)} />
          <Do><Slider question={HIDDEN} value={hidden} min={1} max={16} ends={["1", "16"]} onChange={setHidden} /></Do>
          <See>{tr(`${hidden} neurone${hidden > 1 ? "s" : ""}, dont ${bends} différent${bends > 1 ? "s" : ""} ; perte de validation ${num(fit.valid[fit.valid.length - 1])}.`, `${hidden} neuron${hidden > 1 ? "s" : ""}, ${bends} of them different; validation loss ${num(fit.valid[fit.valid.length - 1])}.`)}</See>
        </Step>

        <Step title={tr("Oublier l’activation", "Forgetting the activation")}
          keep={guessed.flat ? tr("sans activation, les couches s’emboîtent en un seul modèle linéaire : une droite. C’est l’activation qui permet les courbes.", "without an activation, the layers collapse into a single linear model: a straight line. The activation is what allows curves.") : undefined}>
          <p>{tr("Le même réseau, mais sans fonction après chaque somme : les couches ne sont plus que des sommes pondérées l’une après l’autre.", "The same network, but with no function after each sum: the layers are just weighted sums one after another.")}</p>
          <Quiz question={tr("Sans activation, la perte de validation finit, par rapport à celle de la ReLU…", "With no activation, the validation loss ends, compared with the ReLU’s…")}
            options={ordered(flatOrder)}
            right={flatOrder.indexOf(flatSide)}
            onAnswer={() => { guess("flat"); setActivation("none"); }}
            why={tr(`${capital(SIDES[flatSide])} : ${num(flatLoss)} sans activation, contre ${num(reluLoss)} avec la ReLU. Les couches s’emboîtent en une droite : ajouter des neurones ne la plie pas.`,
              `${capital(SIDES[flatSide])}: ${num(flatLoss)} with no activation, against ${num(reluLoss)} with the ReLU. The layers collapse into a straight line: adding neurons does not bend it.`)} />
          <Do><ActivationChoice value={activation} onChange={setActivation} /></Do>
          <See>{tr(`Perte de validation ${num(finalLoss("flat", flatKnobs))}, ${activation === "relu" ? "avec ReLU" : "sans activation"}.`, `Validation loss ${num(finalLoss("flat", flatKnobs))}, ${activation === "relu" ? "with ReLU" : "with no activation"}.`)}</See>
        </Step>

        <Step title={tr("Partir de poids égaux", "Starting from equal weights")}
          keep={guessed.equal ? tr("des neurones qui partent du même poids reçoivent la même correction et restent identiques. Partez de poids au hasard pour que chacun apporte son pli.", "neurons that start from the same weight get the same correction and stay identical. Start from random weights so that each adds its own bend.") : undefined}>
          <p>{tr(`Les ${count} neurones de la première couche partent tous du même poids.`, `The ${count} neurons of the first layer all start from the same weight.`)}</p>
          <Quiz question={tr("Après l’entraînement, combien de neurones différents restent dans la première couche ?", "After training, how many different neurons are left in the first layer?")}
            options={options2.map(String)}
            right={options2.indexOf(distinct)}
            onAnswer={() => { guess("equal"); setEqual(true); }}
            why={tr(`${distinct} : partis du même poids, les ${count} neurones reçoivent la même correction à chaque pas. Perte de validation ${num(finalLoss("equal", EQUAL.broken))}, contre ${num(finalLoss("equal", { ...EQUAL.broken, equal: false }))} avec un départ au hasard.`,
              `${distinct}: starting from the same weight, the ${count} neurons get the same correction at every step. Validation loss ${num(finalLoss("equal", EQUAL.broken))}, against ${num(finalLoss("equal", { ...EQUAL.broken, equal: false }))} with a random start.`)} />
          <Do><EqualChoice value={equal} onChange={setEqual} /></Do>
          <See>{tr(`${now} neurone${now > 1 ? "s" : ""} différent${now > 1 ? "s" : ""} sur ${count}.`, `${now} different neuron${now > 1 ? "s" : ""} out of ${count}.`)}</See>
        </Step>

        <Step title={tr("Oublier de standardiser", "Forgetting to standardize")}
          keep={guessed.raw ? tr("un réseau digère des entrées de l’ordre de l’unité : standardisez-les avant de les lui donner, sinon l’entraînement échoue sans prévenir.", "a network digests inputs of the order of one: standardize them before feeding it, or training fails without warning.") : undefined}>
          <p>{tr("Les entrées sont multipliées par 100, comme des montants laissés en euros. Rien d’autre ne change.", "The inputs are multiplied by 100, like amounts left in euros. Nothing else changes.")}</p>
          <Quiz question={tr("Avec les entrées × 100, la perte de validation finit, par rapport à celle des entrées à leur échelle…", "With inputs × 100, the validation loss ends, compared with that of inputs on their own scale…")}
            options={ordered(rawOrder)}
            right={rawOrder.indexOf(rawSide)}
            onAnswer={() => { guess("raw"); setRaw(true); }}
            why={tr(`${capital(SIDES[rawSide])} : ${num(rawLoss)} contre ${num(scaledLoss)}. L’échelle des entrées écrase l’entraînement.`,
              `${capital(SIDES[rawSide])}: ${num(rawLoss)} against ${num(scaledLoss)}. The scale of the inputs crushes the training.`)} />
          <Do><RawChoice value={raw} onChange={setRaw} /></Do>
          <See>{tr(`Perte de validation ${num(finalLoss("raw", rawKnobs))}, ${raw ? "entrées × 100" : "entrées à leur échelle"}.`, `Validation loss ${num(finalLoss("raw", rawKnobs))}, ${raw ? "inputs × 100" : "inputs on their own scale"}.`)}</See>
        </Step>

        <Step title={tr("Entraîner trop longtemps", "Training for too long")}
          keep={guessed.long ? tr("sur peu de points bruités, un réseau finit par apprendre le bruit : la perte de validation remonte alors que celle d’entraînement continue de tomber. Arrêtez-vous au plus bas de la validation.", "on few noisy points, a network ends up learning the noise: the validation loss climbs back while the training loss keeps falling. Stop at the lowest validation loss.") : undefined}>
          <p>{tr(`Seulement 15 points bruités, un réseau de 16 neurones sur deux couches, ${total.toLocaleString(LOCALE)} époques. Les courbes montrent la perte d’entraînement et celle de validation.`,
            `Only 15 noisy points, a network of 16 neurons over two layers, ${total.toLocaleString(LOCALE)} epochs. The curves show the training loss and the validation loss.`)}</p>
          <Quiz question={tr("À quelle époque la perte de validation est-elle au plus bas ?", "At which epoch is the validation loss lowest?")}
            options={longOrder.map((id) => longLabels[id])}
            right={longOrder.indexOf(where)}
            onAnswer={() => { guess("long"); setEpochs(100); }}
            why={tr(`À l’époque ${low}, avec ${num(long.run.valid[low])}. À la fin, elle remonte à ${num(long.run.valid[total])} pendant que l’entraînement tombe à ${num(long.run.train[total])} : le réseau apprend le bruit.`,
              `At epoch ${low}, with ${num(long.run.valid[low])}. At the end it climbs back to ${num(long.run.valid[total])} while the training loss falls to ${num(long.run.train[total])}: the network learns the noise.`)} />
          <Do><EpochsSlider value={epochs} onChange={setEpochs} /></Do>
          <See>{tr(`Perte de validation finale ${num(finalLoss("long", longKnobs))}, pour ${epochs.toLocaleString(LOCALE)} époques.`, `Final validation loss ${num(finalLoss("long", longKnobs))}, for ${epochs.toLocaleString(LOCALE)} epochs.`)}</See>
        </Step>

        <Step title={tr("Une graine n’est pas un réglage", "A seed is not a setting")}
          keep={guessed.best ? tr("une autre graine donne un autre réseau : celle qui gagne la validation ne gagne pas forcément sur du neuf. Moyennez plusieurs réseaux au lieu d’en choisir un.", "another seed gives another network: the one that wins on validation does not necessarily win on new data. Average several networks instead of picking one.") : undefined}>
          <p>{tr("Dix réseaux, mêmes données, mêmes réglages : seule la graine change. On garde celui qui gagne sur la validation.", "Ten networks, same data, same settings: only the seed changes. We keep the one that wins on validation.")}</p>
          <Quiz question={tr(`La graine ${winner + 1}, gagnante sur la validation, se trompe sur du neuf…`, `Seed ${winner + 1}, the validation winner, is wrong on new data…`)}
            options={bestOrder.map((id) => bestLabels[id])}
            right={bestOrder.indexOf(worse)}
            onAnswer={() => { guess("best"); setPick("mean"); }}
            why={tr(`${capital(bestLabels[worse])} : ${percent(luck)} des cas neufs, contre ${percent(ten.together)} pour la moyenne des dix réseaux. La graine n’est pas un réglage.`,
              `${capital(bestLabels[worse])}: ${percent(luck)} of the new cases, against ${percent(ten.together)} for the mean of the ten networks. The seed is not a setting.`)} />
          <Do><PickChoice value={pick} onChange={setPick} /></Do>
          <See>{tr(`Erreur sur du neuf : ${percent(pick === "best" ? luck : ten.together)} (${pick === "best" ? `graine ${winner + 1}` : "moyenne des dix"}).`, `Error on new data: ${percent(pick === "best" ? luck : ten.together)} (${pick === "best" ? `seed ${winner + 1}` : "mean of the ten"}).`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Avec ReLU, chaque neurone de la première couche…", "With ReLU, each neuron of the first layer…"),
          options: [tr("ajoute un pli à la courbe", "adds a bend to the curve"), tr("mémorise une observation", "memorizes an observation")], right: 0,
          why: tr(`Un seul neurone laisse ${num(sweep[0])} de perte de validation ; avec ${first}, ${num(sweep[first - 1])}.`, `A single neuron leaves a validation loss of ${num(sweep[0])}; with ${first}, ${num(sweep[first - 1])}.`),
        },
        {
          question: tr("Pour comparer deux réglages d’un réseau…", "To compare two settings of a network…"),
          options: [tr("on garde la graine qui gagne la validation", "we keep the seed that wins on validation"), tr("on moyenne plusieurs graines", "we average several seeds")], right: 1,
          why: tr(`La graine gagnante fait ${percent(luck)} d’erreur sur du neuf, la moyenne des dix réseaux ${percent(ten.together)}.`, `The winning seed makes ${percent(luck)} error on new data, the mean of the ten networks ${percent(ten.together)}.`),
        },
        {
          question: tr("Les entrées d’un réseau doivent être…", "The inputs of a network must be…"),
          options: [tr("laissées à leur échelle d’origine", "left on their original scale"), tr("standardisées", "standardized")], right: 1,
          why: tr(`Multipliées par 100, elles laissent ${num(rawLoss)} de perte de validation, contre ${num(scaledLoss)}.`, `Multiplied by 100, they leave a validation loss of ${num(rawLoss)}, against ${num(scaledLoss)}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Un neurone fait une somme pondérée puis la passe dans une fonction ; avec ReLU, chaque neurone ajoute un pli.", "A neuron takes a weighted sum and passes it through a function; with ReLU, each neuron adds a bend.")}</li>
          <li>{tr("Sans activation, les couches s’emboîtent en un seul modèle linéaire : l’activation est ce qui permet les courbes.", "Without an activation, the layers collapse into a single linear model: the activation is what allows curves.")}</li>
          <li>{tr("Standardisez les entrées et partez de poids au hasard, sinon l’entraînement échoue sans prévenir.", "Standardize the inputs and start from random weights, or training fails without warning.")}</li>
          <li>{tr("La perte a plusieurs vallées : une autre graine donne un autre réseau. Moyennez au lieu de choisir, et arrêtez-vous avant que la validation remonte.", "The loss has several valleys: another seed gives another network. Average instead of choosing, and stop before the validation loss climbs back.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct et le calcul à la main", "The idea in plain words, the formula live and the calculation by hand")}</summary>
          <Deeper net={fit.net} />
        </details>
      </div>
    </>
  );
}
