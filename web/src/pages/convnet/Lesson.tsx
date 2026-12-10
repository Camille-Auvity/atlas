import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { useStepper } from "../../components/lab/useStepper";
import { chainRun, CNN_CHALLENGES, DIGIT, EPOCHS, fieldRun, learnt, OPENING, SIDE, trialRun, type CnnKnobs } from "../../lib/challenges/cnn";
import { NAMES } from "../../lib/demos/cnn";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { percent, written } from "./settings";
import { BarChoice, BarSliders, Chain, Challenged, FieldChoice, LayerControls, Learn, OnceChoice, PlaceChoice, View } from "./views";
import { dmath } from "../../lib/dmath";

const challenge = (id: string) => CNN_CHALLENGES.find((c) => c.id === id)!;
const ONCE = challenge("once");
const PLACE = challenge("place");
const FIELD = challenge("field");
const BROKEN = ONCE.broken;

/** The lesson of the convolutional networks: a chain of filters, filters that learn, what a cell sees, and three ways the chain fails. */
export function ConvNetLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [shape, setShape] = useState(OPENING.shape);
  const [row, setRow] = useState(OPENING.row);
  const [column, setColumn] = useState(OPENING.column);
  const [layers, setLayers] = useState(OPENING.layers);
  const [pool, setPool] = useState(OPENING.pool);
  const [once, setOnce] = useState(BROKEN.once);
  const [place, setPlace] = useState(BROKEN.place);
  const [field, setField] = useState(BROKEN.field);
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));
  // Step 1 is the network before any pass.
  const player = useStepper(1, EPOCHS + 1, 350);

  // Every answer below is read from the networks themselves, not written down.
  const chain = chainRun(shape, row, column);
  const places = Array.from({ length: dmath.pow(SIDE - 2, 2) }, (_, i) => [Math.floor(i / (SIDE - 2)), i % (SIDE - 2)]);
  const found = places.filter(([r, c]) => chainRun(0, r, c).answer === 0).length;
  const options0 = [...new Set([places.length / 2, found, places.length / 8])];

  const training = learnt();
  const epoch = player.step - 1;
  const options1 = [training.accuracy[1], training.accuracy[EPOCHS], training.accuracy[0]];
  const first = [...new Set(options1.map(percent))];

  const wide = fieldRun(layers, pool);
  const two = fieldRun(2, false);
  const one = fieldRun(1, false);
  const options2 = [...new Set([one.view, two.view, 2 * 3])];

  const onceTrial = trialRun("once", BROKEN);
  const slides = trialRun("once", { ...BROKEN, once: "conv" });
  const optionsOnce = [...new Set([onceTrial.seen, onceTrial.fresh, 1 / 3].map(percent))];
  const placeTrial = trialRun("place", BROKEN);
  const halves = trialRun("place", { ...BROKEN, place: "halves" });
  const optionsPlace = [...new Set([1, placeTrial.seen, placeTrial.fresh].map(percent))];
  const fieldTrial = trialRun("field", BROKEN);
  const deeper = trialRun("field", { ...BROKEN, field: "deeper" });
  const optionsField = [...new Set([fieldTrial.fresh, fieldTrial.seen, 1].map(percent))];

  const onceKnobs: CnnKnobs = { ...BROKEN, once };
  const placeKnobs: CnnKnobs = { ...BROKEN, place };
  const fieldKnobs: CnnKnobs = { ...BROKEN, field };
  const steps = [ONCE, PLACE, FIELD];
  const knobs = [onceKnobs, placeKnobs, fieldKnobs];

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("forme reconnue", "shape recognized")} <b>{NAMES[chain.answer]}</b></span>
          <span>{tr("probabilité", "probability")} <b>{percent(chain.probabilities[chain.answer])}</b></span>
          <span>{tr("poids et biais", "weights and biases")} <b>{chain.weights}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("passages", "passes")} <b>{epoch} / {EPOCHS}</b></span>
          <span>{tr("justesse sur du neuf", "accuracy on new images")} <b>{percent(training.accuracy[epoch])}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("côté vu par une case", "side seen by one cell")} <b>{tr(`${wide.view} cases`, `${wide.view} cells`)}</b></span>
          <span>{tr("poids et biais des filtres", "weights and biases of the filters")} <b>{written(wide.weights)}</b></span>
        </div>
      );
    }
    const judged = steps[active - 3].judge(knobs[active - 3]);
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
      {active === 0 && <Chain shape={shape} row={row} column={column} />}
      {active === 1 && <Learn player={player} />}
      {active === 2 && <View view={wide.view} layers={layers} pool={pool} />}
      {active === 3 && <Challenged challenge={ONCE} knobs={onceKnobs} />}
      {active === 4 && <Challenged challenge={PLACE} knobs={placeKnobs} />}
      {active === 5 && <Challenged challenge={FIELD} knobs={fieldKnobs} />}
    </>
  );

  const shown = (t: ReturnType<typeof trialRun>) => percent(t.fresh);

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("La chaîne, étage après étage", "The chain, stage by stage")}
          keep={guessed.chain ? tr("quatre filtres glissent sur l’image, la ReLU met à zéro les réponses négatives, on garde le maximum de chaque carte, et une couche reliée en tire les probabilités. Les mêmes filtres servent partout.", "four filters slide over the image, the ReLU sets negative responses to zero, the maximum of each map is kept, and a fully connected layer turns them into probabilities. The same filters are used everywhere.") : undefined}>
          <p>{tr(`Un réseau déjà entraîné à nommer trois barres (debout, couchée, penchée) dans une image de ${SIDE} cases de côté. Quatre filtres de 3 sur 3 glissent sur l’image ; de chaque carte on ne garde que le maximum ; une couche reliée aux quatre maxima donne les probabilités.`,
            `A network already trained to name three bars (vertical, horizontal, diagonal) in an image ${SIDE} cells on a side. Four 3-by-3 filters slide over the image; from each map only the maximum is kept; a layer connected to the four maxima gives the probabilities.`)}</p>
          <Quiz question={tr(`Sur les ${places.length} places où l’on peut dessiner la barre debout, combien le réseau en reconnaît-il ?`, `Of the ${places.length} places where the vertical bar can be drawn, how many does the network recognize?`)}
            options={options0.map(String)}
            right={options0.indexOf(found)}
            onAnswer={() => { guess("chain"); setShape(0); setRow(SIDE - 3); setColumn(0); }}
            why={tr(`${found} sur ${places.length} : les mêmes quatre filtres glissent partout, et c’est le maximum de chaque carte qui est gardé, quelle que soit sa place. Le réseau n’a pourtant que ${chain.weights} poids et biais.`,
              `${found} of ${places.length}: the same four filters slide everywhere, and it is the maximum of each map that is kept, wherever it is. The network has only ${chain.weights} weights and biases.`)} />
          <Do>
            <BarChoice value={shape} onChange={setShape} />
            <BarSliders row={row} column={column} onRow={setRow} onColumn={setColumn} />
          </Do>
          <See>{tr(`${NAMES[shape][0].toUpperCase()}${NAMES[shape].slice(1)} dessinée à la ligne ${row + 1}, colonne ${column + 1} : le réseau répond « ${NAMES[chain.answer]} », ${percent(chain.probabilities[chain.answer])}.`,
            `${NAMES[shape][0].toUpperCase()}${NAMES[shape].slice(1)} drawn at row ${row + 1}, column ${column + 1}: the network answers “${NAMES[chain.answer]}”, ${percent(chain.probabilities[chain.answer])}.`)}</See>
        </Step>

        <Step title={tr("Les filtres s’apprennent", "Filters are learned")}
          keep={guessed.learn ? tr("personne ne dessine les filtres : ils partent au hasard et sont corrigés exemple après exemple, comme tous les autres poids.", "nobody draws the filters: they start at random and are corrected example after example, like all the other weights.") : undefined}>
          <p>{tr("Le même réseau, avant tout entraînement : ses filtres sont tirés au hasard. Un passage montre une fois les 150 exemples au réseau, et la justesse est mesurée sur 300 autres images.", "The same network, before any training: its filters are drawn at random. One pass shows the network the 150 examples once, and the accuracy is measured on 300 other images.")}</p>
          <Quiz question={tr("Après un seul passage sur les exemples, quelle justesse sur de nouvelles images ?", "After a single pass over the examples, what accuracy on new images?")}
            options={first}
            right={first.indexOf(percent(training.accuracy[1]))}
            onAnswer={() => { guess("learn"); player.go(2); }}
            why={tr(`${percent(training.accuracy[1])} : avant tout passage, ${percent(training.accuracy[0])}, le hasard pour trois formes. Après trois passages ${percent(training.accuracy[3])}, après dix ${percent(training.accuracy[10])}.`,
              `${percent(training.accuracy[1])}: before any pass, ${percent(training.accuracy[0])}, chance for three shapes. After three passes ${percent(training.accuracy[3])}, after ten ${percent(training.accuracy[10])}.`)} />
          <Do><p className="muted small-text">{tr("Faites défiler les passages avec les boutons sous les filtres : les poids se forment un à un.", "Step through the passes with the buttons under the filters: the weights form one by one.")}</p></Do>
          <See>{tr(`Après ${epoch} passage${epoch > 1 ? "s" : ""}, justesse ${percent(training.accuracy[epoch])} sur de nouvelles images.`, `After ${epoch} pass${epoch > 1 ? "es" : ""}, accuracy ${percent(training.accuracy[epoch])} on new images.`)}</See>
        </Step>

        <Step title={tr("Ce que voit une case", "What a cell sees")}
          keep={guessed.view ? tr("plus on empile de couches, plus une case de la dernière carte voit large : un regroupement double encore l’effet. Des traits d’abord, des formes ensuite.", "the more layers you stack, the wider one cell of the last map sees: a pooling doubles the effect again. Strokes first, shapes next.") : undefined}>
          <p>{tr(`Une image de ${DIGIT} cases de côté, comme un chiffre manuscrit, et des filtres de 3 sur 3. Une case de la première carte ne voit que 3 cases de côté. Que voit une case de la deuxième carte ?`, `An image ${DIGIT} cells on a side, like a handwritten digit, and 3-by-3 filters. A cell of the first map only sees 3 cells on a side. What does a cell of the second map see?`)}</p>
          <Quiz question={tr("Avec deux couches de filtres 3 × 3, sans regroupement, quel côté voit une case de la dernière carte ?", "With two layers of 3 × 3 filters, with no pooling, what side does one cell of the last map see?")}
            options={options2.map(String)}
            right={options2.indexOf(two.view)}
            onAnswer={() => { guess("view"); setLayers(2); setPool(false); }}
            why={tr(`${two.view} cases : la première couche voit 3 cases, chaque couche suivante en ajoute 2. Avec un regroupement 2 × 2 après chaque couche, ${fieldRun(2, true).view} cases ; avec quatre couches regroupées, ${fieldRun(4, true).view}.`,
              `${two.view} cells: the first layer sees 3 cells, each following layer adds 2. With a 2 × 2 pooling after each layer, ${fieldRun(2, true).view} cells; with four pooled layers, ${fieldRun(4, true).view}.`)} />
          <Do><LayerControls layers={layers} pool={pool} onLayers={setLayers} onPool={setPool} /></Do>
          <See>{tr(`${layers} couche${layers > 1 ? "s" : ""}${pool ? " regroupées" : ""} : une case voit ${wide.view} cases de côté, avec ${written(wide.weights)} poids et biais.`, `${layers} layer${layers > 1 ? "s" : ""}${pool ? " pooled" : ""}: one cell sees ${wide.view} cells on a side, with ${written(wide.weights)} weights and biases.`)}</See>
        </Step>

        <Step title={tr("Appris à une seule place", "Learned in one place only")}
          keep={guessed.once ? tr("un réseau relié à chaque pixel a des poids pour chaque place : ceux des places jamais vues n’ont rien appris. Des filtres qui glissent servent partout.", "a network connected to every pixel has weights for each position: those of positions never seen have learned nothing. Sliding filters serve everywhere.") : undefined}>
          <p>{tr(`Un réseau relié à chaque pixel n’a vu des barres que dans le coin en haut à gauche. Il nomme juste ${percent(onceTrial.seen)} de ses exemples. On le teste sur des barres placées n’importe où.`, `A network wired to every pixel has only seen bars in the top-left corner. It names ${percent(onceTrial.seen)} of its examples correctly. It is tested on bars placed anywhere.`)}</p>
          <Quiz question={tr("Quelle justesse sur des barres placées n’importe où ?", "What accuracy on bars placed anywhere?")}
            options={optionsOnce}
            right={optionsOnce.indexOf(percent(onceTrial.fresh))}
            onAnswer={() => { guess("once"); setOnce("conv"); }}
            why={tr(`${percent(onceTrial.fresh)} : le hasard est à ${percent(1 / 3)}. Quatre fois plus de neurones ou dix fois plus de passages n’y changent rien ; des filtres qui glissent donnent ${shown(slides)}, avec ${written(slides.weights)} poids contre ${written(onceTrial.weights)}.`,
              `${percent(onceTrial.fresh)}: chance is ${percent(1 / 3)}. Four times as many neurons or ten times as many passes change nothing; sliding filters give ${shown(slides)}, with ${written(slides.weights)} weights against ${written(onceTrial.weights)}.`)} />
          <Do><OnceChoice value={once} onChange={setOnce} /></Do>
          <See>{tr(`Justesse sur de nouvelles images : ${shown(trialRun("once", onceKnobs))}, avec ${written(trialRun("once", onceKnobs).weights)} poids et biais.`, `Accuracy on new images: ${shown(trialRun("once", onceKnobs))}, with ${written(trialRun("once", onceKnobs).weights)} weights and biases.`)}</See>
        </Step>

        <Step title={tr("La place effacée", "The position erased")}
          keep={guessed.place ? tr("le maximum d’une carte dit qu’un motif est là, jamais où. Si la réponse dépend de la place, gardez-la : par exemple un maximum en haut et un en bas.", "a map’s maximum says that a pattern is there, never where. If the answer depends on the position, keep it: for example one maximum on top and one on the bottom.") : undefined}>
          <p>{tr(`La question devient : la barre est-elle en haut ou en bas ? Le réseau ne garde qu’un maximum par carte. Il reconnaît ${percent(placeTrial.seen)} de ses exemples.`, `The question becomes: is the bar high or low? The network keeps only one maximum per map. It gets ${percent(placeTrial.seen)} of its examples right.`)}</p>
          <Quiz question={tr("Sur de nouvelles images, quelle justesse pour dire si la barre est en haut ou en bas ?", "On new images, what accuracy at telling whether the bar is high or low?")}
            options={optionsPlace}
            right={optionsPlace.indexOf(percent(placeTrial.fresh))}
            onAnswer={() => { guess("place"); setPlace("halves"); }}
            why={tr(`${percent(placeTrial.fresh)} : autant que pile ou face. Trois fois plus de filtres donnent ${shown(trialRun("place", { ...BROKEN, place: "more" }))}, cinq fois plus de passages ${shown(trialRun("place", { ...BROKEN, place: "longer" }))} ; un maximum en haut et un en bas, ${shown(halves)}.`,
              `${percent(placeTrial.fresh)}: no better than a coin toss. Three times as many filters give ${shown(trialRun("place", { ...BROKEN, place: "more" }))}, five times as many passes ${shown(trialRun("place", { ...BROKEN, place: "longer" }))}; one maximum on top and one on the bottom, ${shown(halves)}.`)} />
          <Do><PlaceChoice value={place} onChange={setPlace} /></Do>
          <See>{tr(`Justesse sur de nouvelles images : ${shown(trialRun("place", placeKnobs))}.`, `Accuracy on new images: ${shown(trialRun("place", placeKnobs))}.`)}</See>
        </Step>

        <Step title={tr("Le champ trop étroit", "The field too narrow")}
          keep={guessed.field ? tr("une case ne voit qu’un carré de l’image : deux indices plus éloignés ne sont jamais réunis. Un filtre plus large ou une couche de plus élargit ce carré.", "a cell sees only a square of the image: two clues farther apart are never brought together. A wider filter or one more layer widens that square.") : undefined}>
          <p>{tr(`Deux barres debout sont-elles proches ou éloignées ? Les filtres font 3 sur 3 : une case ne voit que ${fieldTrial.view} cases de côté. Le réseau reconnaît ${percent(fieldTrial.seen)} de ses exemples.`, `Are two vertical bars close or far apart? The filters are 3 by 3: a cell only sees ${fieldTrial.view} cells on a side. The network gets ${percent(fieldTrial.seen)} of its examples right.`)}</p>
          <Quiz question={tr("Sur de nouvelles images, quelle justesse pour dire si les deux barres sont proches ou éloignées ?", "On new images, what accuracy at telling whether the two bars are close or far apart?")}
            options={optionsField}
            right={optionsField.indexOf(percent(fieldTrial.fresh))}
            onAnswer={() => { guess("field"); setField("deeper"); }}
            why={tr(`${percent(fieldTrial.fresh)} : aucune case ne voit les deux barres à la fois. Trois fois plus de filtres donnent ${shown(trialRun("field", { ...BROKEN, field: "more" }))} ; une seconde couche, ${shown(deeper)}, parce qu’une case y voit ${deeper.view} cases de côté.`,
              `${percent(fieldTrial.fresh)}: no cell sees both bars at once. Three times as many filters give ${shown(trialRun("field", { ...BROKEN, field: "more" }))}; a second layer, ${shown(deeper)}, because a cell there sees ${deeper.view} cells on a side.`)} />
          <Do><FieldChoice value={field} onChange={setField} /></Do>
          <See>{tr(`Justesse sur de nouvelles images : ${shown(trialRun("field", fieldKnobs))}, une case voit ${trialRun("field", fieldKnobs).view} cases de côté.`, `Accuracy on new images: ${shown(trialRun("field", fieldKnobs))}, one cell sees ${trialRun("field", fieldKnobs).view} cells on a side.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Les poids des filtres d’un réseau convolutif…", "The weights of the filters of a convolutional network…"),
          options: [tr("sont dessinés à la main", "are drawn by hand"), tr("sont appris, comme tous les autres", "are learned, like all the others")], right: 1,
          why: tr(`Tirés au hasard, ils donnent ${percent(training.accuracy[0])} de justesse ; après ${EPOCHS} passages, ${percent(training.accuracy[EPOCHS])}.`, `Drawn at random, they give ${percent(training.accuracy[0])} accuracy; after ${EPOCHS} passes, ${percent(training.accuracy[EPOCHS])}.`),
        },
        {
          question: tr("Le maximum d’une carte dit…", "A map’s maximum says…"),
          options: [tr("qu’un motif est là, pas où", "that a pattern is there, not where"), tr("où le motif se trouve", "where the pattern is")], right: 0,
          why: tr(`Pour dire « en haut » ou « en bas », le réseau à un seul maximum est à ${percent(placeTrial.fresh)} ; avec un maximum en haut et un en bas, ${shown(halves)}.`, `To say “high” or “low”, the network with a single maximum is at ${percent(placeTrial.fresh)}; with one maximum on top and one on the bottom, ${shown(halves)}.`),
        },
        {
          question: tr("Pour réunir deux indices éloignés, il faut…", "To bring two distant clues together, you need…"),
          options: [tr("plus de filtres de la même taille", "more filters of the same size"), tr("qu’une case voie plus large", "a cell that sees wider")], right: 1,
          why: tr(`Trois fois plus de filtres 3 × 3 : ${shown(trialRun("field", { ...BROKEN, field: "more" }))} ; une seconde couche, ${shown(deeper)}.`, `Three times as many 3 × 3 filters: ${shown(trialRun("field", { ...BROKEN, field: "more" }))}; a second layer, ${shown(deeper)}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Un réseau convolutif apprend les poids de ses filtres, comme tous les autres poids.", "A convolutional network learns the weights of its filters, like all the other weights.")}</li>
          <li>{tr("La chaîne : filtres, ReLU, regroupement, puis une couche reliée qui donne les probabilités.", "The chain: filters, ReLU, pooling, then a fully connected layer that gives the probabilities.")}</li>
          <li>{tr("Le même filtre sert à toutes les places : peu de poids, et un motif reconnu où qu’il soit.", "The same filter serves every position: few weights, and a pattern recognized wherever it is.")}</li>
          <li>{tr("Plus on empile de couches, plus une case voit large : des traits, puis des formes.", "The more layers you stack, the wider a cell sees: strokes first, then shapes.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct et le calcul à la main", "The idea in plain words, the formula live and the calculation by hand")}</summary>
          <Deeper shape={shape} row={row} column={column} layers={layers} pool={pool} />
        </details>
      </div>
    </>
  );
}
