import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { AccuracyPlot, ClassBars, FieldPlot } from "../components/lab/cnnCharts";
import { Choice, Slider } from "../components/lab/Controls";
import { PixelGrid } from "../components/lab/convCharts";
import { CourseSheet } from "../components/lab/CourseSheet";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, MINT, SKY } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  chainRun, CNN_CHALLENGES, DIGIT, EPOCHS, fieldRun, learnt, OPENING, PER_LAYER, SIDE, trialRun,
  type CnnChallenge, type CnnKnobs, type FieldFix, type OnceFix, type PlaceFix,
} from "../lib/challenges/cnn";
import { filtersOf, NAMES, parameterCount, pooled, type Image, type Shape } from "../lib/demos/cnn";
import { chainReading, filtersReading, viewReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { fixed, percentOf } from "../lib/format";
import { LOCALE, tr } from "../lib/i18n";

const PARTS = [
  { id: "chain", name: tr("La chaîne, étage après étage", "The chain, stage by stage") },
  { id: "learn", name: tr("Les filtres s’apprennent", "Filters are learned") },
  { id: "view", name: tr("Ce que voit une case", "What a cell sees") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  chain: tr(
    `Un réseau déjà entraîné à nommer trois barres, dans une image de ${SIDE} cases de côté. Dessinez-en une et déplacez-la.`,
    `A network already trained to name three bars, in an image ${SIDE} cells on a side. Draw one and move it around.`,
  ),
  learn: tr(
    "Le même réseau, depuis le début. Personne ne choisit ses filtres : faites défiler les passages sur les exemples et regardez-les se former.",
    "The same network, from the start. Nobody chooses its filters: step through the passes over the examples and watch them form.",
  ),
  view: tr(
    `Une image de ${DIGIT} cases de côté, comme un chiffre manuscrit. Empilez des filtres de 3 sur 3 et regardez ce qu’une case finit par voir.`,
    `An image ${DIGIT} cells on a side, like a handwritten digit. Stack 3-by-3 filters and see what a cell ends up seeing.`,
  ),
};
const BARS: [number, string][] = [[0, tr("Barre debout", "Vertical bar")], [1, tr("Barre couchée", "Horizontal bar")], [2, tr("Barre penchée", "Diagonal bar")]];
const POOLING: [boolean, string][] = [[false, tr("Non", "No")], [true, tr("Oui", "Yes")]];
const NOTHING = tr("Rien", "Nothing");
const ONCE_OPTIONS: [OnceFix, string][] = [
  ["none", NOTHING], ["wider", tr("Quatre fois plus de neurones", "Four times as many neurons")],
  ["longer", tr("Dix fois plus de passages", "Ten times as many passes")], ["conv", tr("Des filtres qui glissent", "Sliding filters")],
];
const PLACE_OPTIONS: [PlaceFix, string][] = [
  ["none", NOTHING], ["more", tr("Trois fois plus de filtres", "Three times as many filters")],
  ["longer", tr("Cinq fois plus de passages", "Five times as many passes")], ["halves", tr("Un maximum en haut, un en bas", "One maximum on top, one on the bottom")],
];
const FIELD_OPTIONS: [FieldFix, string][] = [
  ["none", NOTHING], ["more", tr("Trois fois plus de filtres", "Three times as many filters")],
  ["wide", tr("Un filtre de 7 sur 7", "A 7-by-7 filter")], ["deeper", tr("Une seconde couche de filtres", "A second layer of filters")],
];

const BAR = tr("Quelle barre dessiner ?", "Which bar should be drawn?");
const HEIGHT = tr("À quelle hauteur ?", "At what height?");
const ACROSS = tr("Plus à gauche ou à droite ?", "Further left or right?");
const LAYERS = tr("Combien de couches de filtres ?", "How many layers of filters?");
const POOL = tr("Un regroupement 2 × 2 après chaque couche ?", "A 2 × 2 pooling after each layer?");
const ONCE = tr("Que changer au réseau relié à tout ?", "What should change in the fully connected network?");
const PLACE = tr("Que changer pour la hauteur ?", "What should change for the height?");
const FIELD = tr("Que changer pour voir l’écart ?", "What should change to see the gap?");

const percent = (v: number) => percentOf(v);
const written = (v: number) => v.toLocaleString(LOCALE);
const largest = (grids: Image[]) => Math.max(1e-9, ...grids.flat(2).map(Math.abs));

/** The network linked to every pixel that the sheet counts against the one of four filters. */
const LINKED: Shape = { side: SIDE, blocks: [{ filters: 16, size: SIDE, pool: false }], gather: "whole", classes: 3 };

/** The small map pooled by hand on the sheet. */
const HAND: Image = [[1, 3, 0, 2], [2, 0, 1, 1], [0, 0, 4, 0], [5, 1, 0, 2]];
const BLOCKS = tr(["Haut gauche", "Haut droite", "Bas gauche", "Bas droite"], ["Top left", "Top right", "Bottom left", "Bottom right"]).map((name, i) => {
  const [r, c] = [2 * Math.floor(i / 2), 2 * (i % 2)];
  const kept = pooled(HAND)[r / 2][c / 2];
  return [name, `max(${[HAND[r][c], HAND[r][c + 1], HAND[r + 1][c], HAND[r + 1][c + 1]].join(tr(" ; ", "; "))})`, String(kept)];
});

/** A few examples learnt, then new images with what the network answers. */
function Challenged({ challenge, knobs }: { challenge: CnnChallenge; knobs: CnnKnobs }): JSX.Element {
  const trial = trialRun(challenge.id, knobs);
  return (
    <>
      <p className="muted small-text">{tr("Trois des exemples appris :", "Three of the examples learned:")}</p>
      <div className="shots">
        {trial.taught.map((image, i) => <PixelGrid key={i} values={image} width={200} label={tr(`Exemple appris ${i + 1}`, `Learned example ${i + 1}`)} />)}
      </div>
      <p className="muted small-text">{tr("Six images jamais vues, et ce que le réseau répond :", "Six images never seen, and what the network answers:")}</p>
      <div className="shots">
        {trial.shown.map((shot, i) => {
          const right = shot.answer === shot.label;
          return (
            <figure key={i}>
              <PixelGrid values={shot.image} width={200} label={tr(`Nouvelle image ${i + 1} : ${trial.names[shot.label]}, réponse ${trial.names[shot.answer]}`, `New image ${i + 1}: ${trial.names[shot.label]}, answer ${trial.names[shot.answer]}`)} />
              <figcaption className={right ? "right" : "wrong"}>{right ? `✓ ${trial.names[shot.answer]}` : tr(`✗ répond\u00a0: ${trial.names[shot.answer]}`, `✗ answers: ${trial.names[shot.answer]}`)}</figcaption>
            </figure>
          );
        })}
      </div>
    </>
  );
}

export default function ConvNet(): JSX.Element {
  useDocumentTitle(tr("Atlas — Réseaux convolutifs", "Atlas — Convolutional networks"));

  const [part, setPart] = useState<Part>("chain");
  const [shape, setShape] = useState(OPENING.shape);
  const [row, setRow] = useState(OPENING.row);
  const [column, setColumn] = useState(OPENING.column);
  const [layers, setLayers] = useState(OPENING.layers);
  const [pool, setPool] = useState(OPENING.pool);
  const [broken, setBroken] = useState(() => untouched(CNN_CHALLENGES));
  // Step 1 is the network before any pass.
  const player = useStepper(OPENING.epoch + 1, EPOCHS + 1, 350);
  const epoch = player.step - 1;

  const chain = chainRun(shape, row, column);
  const training = learnt();
  const field = fieldRun(layers, pool);

  const result = () => {
    if (part === "chain") {
      return (
        <ResultCard wide headline={[tr("Forme reconnue", "Shape recognized"), NAMES[chain.answer]]} reading={chainReading({ drawn: NAMES[shape], read: NAMES[chain.answer] })}
          figures={[[tr("Probabilité", "Probability"), percent(chain.probabilities[chain.answer])], [tr("Poids et biais", "Weights and biases"), String(chain.weights)]]} />
      );
    }
    if (part === "learn") {
      return (
        <ResultCard wide headline={[tr("Justesse sur de nouvelles images", "Accuracy on new images"), percent(training.accuracy[epoch])]} reading={filtersReading({ epoch, accuracy: training.accuracy[epoch] })}
          figures={[[tr("Exemples appris", "Examples learned"), "150"], [tr("Images d’essai", "Test images"), "300"]]} />
      );
    }
    return (
      <ResultCard wide headline={[tr("Côté vu par une case", "Side seen by one cell"), tr(`${field.view} cases`, `${field.view} cells`)]} reading={viewReading({ view: field.view, side: DIGIT })}
        figures={[[tr("Poids et biais des filtres", "Weights and biases of the filters"), written(field.weights)], [tr("Côté de l’image", "Side of the image"), tr(`${DIGIT} cases`, `${DIGIT} cells`)]]} />
    );
  };

  const chart = () => {
    if (part === "chain") {
      const filters = filtersOf(chain.net);
      const [weights, answers] = [largest(filters), largest(chain.maps[0])];
      return (
        <>
          <div className="fed">
            <figure>
              <figcaption>{tr("1. L’image", "1. The image")}, {SIDE} × {SIDE}</figcaption>
              <PixelGrid values={chain.image} label={tr("L’image donnée au réseau", "The image given to the network")} />
            </figure>
            <p className="muted small-text">{tr("2. Chaque filtre glisse sur l’image et donne une carte ; la ReLU met à zéro les réponses négatives. 3. De chaque carte, seul le maximum est gardé, encadré en ambre.", "2. Each filter slides over the image and gives a map; the ReLU sets negative responses to zero. 3. From each map, only the maximum is kept, outlined in amber.")}</p>
          </div>
          <div className="maps">
            {filters.map((filter, i) => (
              <figure key={i}>
                <figcaption>{tr("Filtre", "Filter")} {i + 1} · maximum {fixed(chain.features[i], 1)}</figcaption>
                <div className="small-filter"><PixelGrid values={filter} signed width={100} scale={weights} label={tr(`Filtre ${i + 1}`, `Filter ${i + 1}`)} /></div>
                <PixelGrid values={chain.maps[0][i]} signed width={180} scale={answers} marks={[{ row: chain.peaks[i][0], column: chain.peaks[i][1], size: 1, colour: AMBER }]} label={tr(`Carte du filtre ${i + 1}`, `Map of filter ${i + 1}`)} />
              </figure>
            ))}
          </div>
          <figure>
            <figcaption>{tr("4. Les probabilités : une couche reliée aux quatre maxima, puis un softmax", "4. The probabilities: a layer connected to the four maxima, then a softmax")}</figcaption>
            <ClassBars names={NAMES} probabilities={chain.probabilities} label={tr("Les probabilités des trois formes", "The probabilities of the three shapes")} />
          </figure>
          <p className="muted small-text">{tr("Poids et réponses positifs en bleu, négatifs en corail ; plus la teinte est dense, plus la valeur est forte.", "Positive weights and responses in blue, negative ones in coral; the denser the shade, the stronger the value.")}</p>
        </>
      );
    }
    if (part === "learn") {
      const filters = filtersOf(training.steps[epoch]);
      const weights = largest(filtersOf(training.steps[EPOCHS]));
      return (
        <>
          <div className="maps">
            {filters.map((filter, i) => (
              <figure key={i}>
                <figcaption>{tr("Filtre", "Filter")} {i + 1}</figcaption>
                <PixelGrid values={filter} signed numbers width={180} scale={weights} label={tr(`Filtre ${i + 1}, ses neuf poids`, `Filter ${i + 1}, its nine weights`)} />
              </figure>
            ))}
          </div>
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`Passages : ${epoch} sur ${EPOCHS}`, `Passes: ${epoch} of ${EPOCHS}`)} />
          <AccuracyPlot accuracy={training.accuracy} epoch={epoch} label={tr("La justesse sur de nouvelles images, passage après passage", "The accuracy on new images, pass after pass")} />
          <p className="muted small-text">{tr("Un passage montre une fois les 150 exemples au réseau. La justesse est mesurée sur 300 autres images.", "One pass shows the network the 150 examples once. The accuracy is measured on 300 other images.")}</p>
        </>
      );
    }
    return (
      <>
        <div className="duo">
          <figure>
            <figcaption>{tr("Ce que voit une case de la dernière carte", "What one cell of the last map sees")}</figcaption>
            <FieldPlot side={DIGIT} view={field.view} label={tr("L’image et le carré vu par une case de la dernière carte", "The image and the square seen by one cell of the last map")} />
          </figure>
          <figure>
            <figcaption>{tr("Les étages empilés", "The stacked stages")}</figcaption>
            <ol className="layer-list">
              <li>{tr("Image", "Image")} {DIGIT} × {DIGIT}</li>
              {Array.from({ length: layers }, (_, i) => <li key={i}>{tr(`Couche ${i + 1} : ${PER_LAYER} filtres 3 × 3, ReLU${pool ? ", regroupement 2 × 2" : ""}`, `Layer ${i + 1}: ${PER_LAYER} 3 × 3 filters, ReLU${pool ? ", 2 × 2 pooling" : ""}`)}</li>)}
            </ol>
          </figure>
        </div>
        <p className="muted small-text">{tr("On suppose une marge autour des images et des cartes, pour qu’elles ne rétrécissent pas jusqu’à disparaître. Le carré est le même pour chaque case, centré ici.", "A margin is assumed around the images and maps, so they do not shrink until they vanish. The square is the same for every cell, centered here.")}</p>
      </>
    );
  };

  const controls = () => {
    if (part === "chain") {
      return (
        <>
          <Choice question={BAR} value={shape} options={BARS} onChange={setShape} />
          <Slider question={HEIGHT} value={row} min={0} max={SIDE - 3} ends={tr(["en haut", "en bas"], ["high", "low"])} onChange={setRow} />
          <Slider question={ACROSS} value={column} min={0} max={SIDE - 3} ends={tr(["à gauche", "à droite"], ["left", "right"])} onChange={setColumn} />
        </>
      );
    }
    if (part === "learn") return undefined;
    return (
      <>
        <Slider question={LAYERS} value={layers} min={1} max={4} ends={tr(["une", "quatre"], ["one", "four"])} onChange={setLayers} />
        <Choice question={POOL} value={pool} options={POOLING} onChange={setPool} />
      </>
    );
  };

  return (
    <ThreeMoments to="/reseaux-convolutifs" title={tr("Réseaux convolutifs", "Convolutional networks")}
      lead={tr("Des filtres que personne ne dessine : le réseau les apprend, les empile, et reconnaît une forme où qu’elle soit.", "Filters that nobody draws: the network learns them, stacks them, and recognizes a shape wherever it is.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={CNN_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("once") && <Choice question={ONCE} value={knobs.once} options={ONCE_OPTIONS} onChange={(once) => set({ once })} />}
              {challenge.offers.includes("place") && <Choice question={PLACE} value={knobs.place} options={PLACE_OPTIONS} onChange={(place) => set({ place })} />}
              {challenge.offers.includes("field") && <Choice question={FIELD} value={knobs.field} options={FIELD_OPTIONS} onChange={(next) => set({ field: next })} />}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "Un réseau convolutif apprend les poids de ses filtres, comme tous les autres poids.",
            "La chaîne : filtres, ReLU, regroupement, puis une couche reliée qui donne les probabilités.",
            "Le même filtre sert à toutes les places : peu de poids, et un motif reconnu où qu’il soit.",
            "Plus on empile de couches, plus une case voit large : des traits, puis des formes.",
          ], [
            "A convolutional network learns the weights of its filters, like all the other weights.",
            "The chain: filters, ReLU, pooling, then a fully connected layer that gives the probabilities.",
            "The same filter serves every position: few weights, and a pattern recognized wherever it is.",
            "The more layers you stack, the wider a cell sees: strokes first, then shapes.",
          ])}
          source={tr(
            <>Source : Introduction to Machine Learning, séance 5, partie F, qui les cite en une phrase parmi les autres types de réseaux. La fiche et les trois défis vont plus loin que le cours. Petites images dessinées par le code, avec du bruit ; réseaux réellement entraînés en JavaScript dans votre navigateur, avec Adam.{" "}
              <Link to="/convolution">Voir aussi la convolution</Link> · <Link to="/reseau-de-neurones">le réseau de neurones</Link></>,
            <>Source: Introduction to Machine Learning, session 5, part F, which mentions them in one sentence among the other types of networks. The entry and the three challenges go further than the course. Small images drawn by the code, with noise; networks genuinely trained in JavaScript in your browser, with Adam.{" "}
              <Link to="/convolution">See also convolution</Link> · <Link to="/reseau-de-neurones">the neural network</Link></>,
          )}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("La fiche convolution choisit ses filtres à la main. Ici, ils partent au hasard et sont corrigés exemple après exemple, jusqu’à repérer ce qui aide à répondre.", "The convolution entry picks its filters by hand. Here, they start at random and are corrected example after example, until they pick out what helps to answer.")}</p>
            <p>{tr("Le cours en cite des usages en finance : images satellites, documents numérisés, graphiques.", "The course mentions uses in finance: satellite images, scanned documents, charts.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>(k² · c + 1) · f</>} name={tr("les poids d’une couche de f filtres", "the weights of a layer of f filters")} value={tr(`${PER_LAYER * 10} pour la première`, `${PER_LAYER * 10} for the first`)} color={SKY} />
              <span>,</span>
              <Term expr={<>r ← r + (k − 1) · {tr("saut", "jump")}</>} name={tr("le côté vu par une case", "the side seen by one cell")} value={String(field.view)} color={MINT} />
              <span>,</span>
              <Term expr={<>p = softmax(W · maxima + b)</>} name={tr("la probabilité de la forme reconnue", "the probability of the shape recognized")} value={percent(chain.probabilities[chain.answer])} color={AMBER} />
            </div>
            <p>{tr("k est le côté du filtre et c le nombre de cartes qui entrent dans la couche. Le saut vaut 1 au départ et double à chaque regroupement, qui ajoute lui-même un saut au côté vu.", "k is the side of the filter and c the number of maps entering the layer. The jump is 1 at the start and doubles at each pooling, which itself adds one jump to the side seen.")}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr("Le regroupement par maximum : la carte de 4 sur 4 est coupée en quatre blocs de 2 sur 2, et chaque bloc ne garde que sa plus grande valeur.", "Max pooling: the 4-by-4 map is cut into four 2-by-2 blocks, and each block keeps only its largest value.")}</p>
            <div className="duo">
              <figure><figcaption>{tr("La carte", "The map")}</figcaption><PixelGrid values={HAND} signed numbers cell={44} label={tr("La carte avant le regroupement", "The map before pooling")} /></figure>
              <figure><figcaption>{tr("Après le regroupement", "After pooling")}</figcaption><PixelGrid values={pooled(HAND)} signed numbers cell={44} scale={5} label={tr("La carte après le regroupement", "The map after pooling")} /></figure>
            </div>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Un regroupement à la main", "A pooling by hand")}>
                <thead><tr><th scope="col">{tr("bloc", "block")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("gardé", "kept")}</th></tr></thead>
                <tbody>{BLOCKS.map(([name, work, kept]) => <tr key={name}><th scope="row">{name}</th><td>{work}</td><td className="whole">{kept}</td></tr>)}</tbody>
              </table>
            </div>
            <p>{tr(<>Le réseau des deux premières parties tient en {parameterCount(training.steps[0])} nombres. Un réseau de 16 neurones reliés chacun aux {SIDE * SIDE} pixels en demande {written(parameterCount(LINKED))}.</>, <>The network of the first two parts fits in {parameterCount(training.steps[0])} numbers. A network of 16 neurons, each connected to all {SIDE * SIDE} pixels, needs {written(parameterCount(LINKED))}.</>)}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Les poids à compter", "The weights to count")}>
                <thead><tr><th scope="col">{tr("réseau", "network")}</th><th scope="col">{tr("première couche", "first layer")}</th><th scope="col">{tr("sortie", "output")}</th><th scope="col">total</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("4 filtres", "4 filters")}</th><td>4 × (9 + 1) = 40</td><td>3 × 4 + 3 = 15</td><td className="whole">55</td></tr>
                  <tr><th scope="row">{tr("relié à tout", "fully connected")}</th><td>{tr("16 × (100 + 1) = 1 616", "16 × (100 + 1) = 1,616")}</td><td>3 × 16 + 3 = 51</td><td className="whole">{tr("1 667", "1,667")}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("Le maximum d’une carte dit qu’un motif est là, pas où. Si la place compte, il faut la garder.", "A map’s maximum says that a pattern is there, not where. If the position matters, it has to be kept.")}</p>
            <p>{tr("Une case ne voit qu’un carré de l’image. Deux indices plus éloignés que ce carré ne peuvent pas être réunis par un filtre.", "A cell sees only a square of the image. Two clues farther apart than that square cannot be brought together by a filter.")}</p>
            <p>{tr("Un réseau relié à chaque pixel n’apprend que les places qu’on lui montre.", "A network connected to every pixel learns only the positions it is shown.")}</p>
            <p>{tr("Les filtres suivent un motif qui se déplace, pas un motif tourné ou agrandi : il faut le leur montrer ainsi.", "Filters follow a pattern that moves, not one that is rotated or enlarged: they have to be shown it that way.")}</p>
            <p>{tr("Les réseaux de cette fiche sont minuscules. Ceux qui lisent de vraies images empilent bien plus de couches et de filtres, et comptent des millions de poids.", "The networks in this entry are tiny. Those that read real images stack far more layers and filters, and count millions of weights.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
