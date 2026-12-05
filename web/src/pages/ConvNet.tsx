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

const PARTS = [{ id: "chain", name: "La chaîne, étage après étage" }, { id: "learn", name: "Les filtres s’apprennent" }, { id: "view", name: "Ce que voit une case" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  chain: `Un réseau déjà entraîné à nommer trois barres, dans une image de ${SIDE} cases de côté. Dessinez-en une et déplacez-la.`,
  learn: "Le même réseau, depuis le début. Personne ne choisit ses filtres : faites défiler les passages sur les exemples et regardez-les se former.",
  view: `Une image de ${DIGIT} cases de côté, comme un chiffre manuscrit. Empilez des filtres de 3 sur 3 et regardez ce qu’une case finit par voir.`,
};
const BARS: [number, string][] = [[0, "Barre debout"], [1, "Barre couchée"], [2, "Barre penchée"]];
const POOLING: [boolean, string][] = [[false, "Non"], [true, "Oui"]];
const ONCE_OPTIONS: [OnceFix, string][] = [["none", "Rien"], ["wider", "Quatre fois plus de neurones"], ["longer", "Dix fois plus de passages"], ["conv", "Des filtres qui glissent"]];
const PLACE_OPTIONS: [PlaceFix, string][] = [["none", "Rien"], ["more", "Trois fois plus de filtres"], ["longer", "Cinq fois plus de passages"], ["halves", "Un maximum en haut, un en bas"]];
const FIELD_OPTIONS: [FieldFix, string][] = [["none", "Rien"], ["more", "Trois fois plus de filtres"], ["wide", "Un filtre de 7 sur 7"], ["deeper", "Une seconde couche de filtres"]];

const BAR = "Quelle barre dessiner ?";
const HEIGHT = "À quelle hauteur ?";
const ACROSS = "Plus à gauche ou à droite ?";
const LAYERS = "Combien de couches de filtres ?";
const POOL = "Un regroupement 2 × 2 après chaque couche ?";
const ONCE = "Que changer au réseau relié à tout ?";
const PLACE = "Que changer pour la hauteur ?";
const FIELD = "Que changer pour voir l’écart ?";

const percent = (v: number) => `${Math.round(v * 100)} %`;
const written = (v: number) => v.toLocaleString("fr-FR");
const largest = (grids: Image[]) => Math.max(1e-9, ...grids.flat(2).map(Math.abs));

/** The network linked to every pixel that the sheet counts against the one of four filters. */
const LINKED: Shape = { side: SIDE, blocks: [{ filters: 16, size: SIDE, pool: false }], gather: "whole", classes: 3 };

/** The small map pooled by hand on the sheet. */
const HAND: Image = [[1, 3, 0, 2], [2, 0, 1, 1], [0, 0, 4, 0], [5, 1, 0, 2]];
const BLOCKS = ["Haut gauche", "Haut droite", "Bas gauche", "Bas droite"].map((name, i) => {
  const [r, c] = [2 * Math.floor(i / 2), 2 * (i % 2)];
  const kept = pooled(HAND)[r / 2][c / 2];
  return [name, `max(${[HAND[r][c], HAND[r][c + 1], HAND[r + 1][c], HAND[r + 1][c + 1]].join(" ; ")})`, String(kept)];
});

/** A few examples learnt, then new images with what the network answers. */
function Challenged({ challenge, knobs }: { challenge: CnnChallenge; knobs: CnnKnobs }): JSX.Element {
  const trial = trialRun(challenge.id, knobs);
  return (
    <>
      <p className="muted small-text">Trois des exemples appris :</p>
      <div className="shots">
        {trial.taught.map((image, i) => <PixelGrid key={i} values={image} width={200} label={`Exemple appris ${i + 1}`} />)}
      </div>
      <p className="muted small-text">Six images jamais vues, et ce que le réseau répond :</p>
      <div className="shots">
        {trial.shown.map((shot, i) => {
          const right = shot.answer === shot.label;
          return (
            <figure key={i}>
              <PixelGrid values={shot.image} width={200} label={`Nouvelle image ${i + 1} : ${trial.names[shot.label]}, réponse ${trial.names[shot.answer]}`} />
              <figcaption className={right ? "right" : "wrong"}>{right ? `✓ ${trial.names[shot.answer]}` : `✗ répond\u00a0: ${trial.names[shot.answer]}`}</figcaption>
            </figure>
          );
        })}
      </div>
    </>
  );
}

export default function ConvNet(): JSX.Element {
  useDocumentTitle("Atlas — Réseaux convolutifs");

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
        <ResultCard wide headline={["Forme reconnue", NAMES[chain.answer]]} reading={chainReading({ drawn: NAMES[shape], read: NAMES[chain.answer] })}
          figures={[["Probabilité", percent(chain.probabilities[chain.answer])], ["Poids et biais", String(chain.weights)]]} />
      );
    }
    if (part === "learn") {
      return (
        <ResultCard wide headline={["Justesse sur de nouvelles images", percent(training.accuracy[epoch])]} reading={filtersReading({ epoch, accuracy: training.accuracy[epoch] })}
          figures={[["Exemples appris", "150"], ["Images d’essai", "300"]]} />
      );
    }
    return (
      <ResultCard wide headline={["Côté vu par une case", `${field.view} cases`]} reading={viewReading({ view: field.view, side: DIGIT })}
        figures={[["Poids et biais des filtres", written(field.weights)], ["Côté de l’image", `${DIGIT} cases`]]} />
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
              <figcaption>1. L’image, {SIDE} × {SIDE}</figcaption>
              <PixelGrid values={chain.image} label="L’image donnée au réseau" />
            </figure>
            <p className="muted small-text">2. Chaque filtre glisse sur l’image et donne une carte ; la ReLU met à zéro les réponses négatives. 3. De chaque carte, seul le maximum est gardé, encadré en ambre.</p>
          </div>
          <div className="maps">
            {filters.map((filter, i) => (
              <figure key={i}>
                <figcaption>Filtre {i + 1} · maximum {chain.features[i].toFixed(1).replace(".", ",")}</figcaption>
                <div className="small-filter"><PixelGrid values={filter} signed width={100} scale={weights} label={`Filtre ${i + 1}`} /></div>
                <PixelGrid values={chain.maps[0][i]} signed width={180} scale={answers} marks={[{ row: chain.peaks[i][0], column: chain.peaks[i][1], size: 1, colour: AMBER }]} label={`Carte du filtre ${i + 1}`} />
              </figure>
            ))}
          </div>
          <figure>
            <figcaption>4. Les probabilités : une couche reliée aux quatre maxima, puis un softmax</figcaption>
            <ClassBars names={NAMES} probabilities={chain.probabilities} label="Les probabilités des trois formes" />
          </figure>
          <p className="muted small-text">Poids et réponses positifs en bleu, négatifs en corail ; plus la teinte est dense, plus la valeur est forte.</p>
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
                <figcaption>Filtre {i + 1}</figcaption>
                <PixelGrid values={filter} signed numbers width={180} scale={weights} label={`Filtre ${i + 1}, ses neuf poids`} />
              </figure>
            ))}
          </div>
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={`Passages : ${epoch} sur ${EPOCHS}`} />
          <AccuracyPlot accuracy={training.accuracy} epoch={epoch} label="La justesse sur de nouvelles images, passage après passage" />
          <p className="muted small-text">Un passage montre une fois les 150 exemples au réseau. La justesse est mesurée sur 300 autres images.</p>
        </>
      );
    }
    return (
      <>
        <div className="duo">
          <figure>
            <figcaption>Ce que voit une case de la dernière carte</figcaption>
            <FieldPlot side={DIGIT} view={field.view} label="L’image et le carré vu par une case de la dernière carte" />
          </figure>
          <figure>
            <figcaption>Les étages empilés</figcaption>
            <ol className="layer-list">
              <li>Image {DIGIT} × {DIGIT}</li>
              {Array.from({ length: layers }, (_, i) => <li key={i}>Couche {i + 1} : {PER_LAYER} filtres 3 × 3, ReLU{pool ? ", regroupement 2 × 2" : ""}</li>)}
            </ol>
          </figure>
        </div>
        <p className="muted small-text">On suppose une marge autour des images et des cartes, pour qu’elles ne rétrécissent pas jusqu’à disparaître. Le carré est le même pour chaque case, centré ici.</p>
      </>
    );
  };

  const controls = () => {
    if (part === "chain") {
      return (
        <>
          <Choice question={BAR} value={shape} options={BARS} onChange={setShape} />
          <Slider question={HEIGHT} value={row} min={0} max={SIDE - 3} ends={["en haut", "en bas"]} onChange={setRow} />
          <Slider question={ACROSS} value={column} min={0} max={SIDE - 3} ends={["à gauche", "à droite"]} onChange={setColumn} />
        </>
      );
    }
    if (part === "learn") return undefined;
    return (
      <>
        <Slider question={LAYERS} value={layers} min={1} max={4} ends={["une", "quatre"]} onChange={setLayers} />
        <Choice question={POOL} value={pool} options={POOLING} onChange={setPool} />
      </>
    );
  };

  return (
    <ThreeMoments to="/reseaux-convolutifs" title="Réseaux convolutifs"
      lead="Des filtres que personne ne dessine : le réseau les apprend, les empile, et reconnaît une forme où qu’elle soit."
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
          retain={[
            "Un réseau convolutif apprend les poids de ses filtres, comme tous les autres poids.",
            "La chaîne : filtres, ReLU, regroupement, puis une couche reliée qui donne les probabilités.",
            "Le même filtre sert à toutes les places : peu de poids, et un motif reconnu où qu’il soit.",
            "Plus on empile de couches, plus une case voit large : des traits, puis des formes.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 5, partie F, qui les cite en une phrase parmi les autres types de réseaux. La fiche et les trois défis vont plus loin que le cours. Petites images dessinées par le code, avec du bruit ; réseaux réellement entraînés en JavaScript dans votre navigateur, avec Adam.{" "}
            <Link to="/convolution">Voir aussi la convolution</Link> · <Link to="/reseau-de-neurones">le réseau de neurones</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>La fiche convolution choisit ses filtres à la main. Ici, ils partent au hasard et sont corrigés exemple après exemple, jusqu’à repérer ce qui aide à répondre.</p>
            <p>Le cours en cite des usages en finance : images satellites, documents numérisés, graphiques.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>(k² · c + 1) · f</>} name="les poids d’une couche de f filtres" value={`${PER_LAYER * 10} pour la première`} color={SKY} />
              <span>,</span>
              <Term expr={<>r ← r + (k − 1) · saut</>} name="le côté vu par une case" value={String(field.view)} color={MINT} />
              <span>,</span>
              <Term expr={<>p = softmax(W · maxima + b)</>} name="la probabilité de la forme reconnue" value={percent(chain.probabilities[chain.answer])} color={AMBER} />
            </div>
            <p>k est le côté du filtre et c le nombre de cartes qui entrent dans la couche. Le saut vaut 1 au départ et double à chaque regroupement, qui ajoute lui-même un saut au côté vu.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Le regroupement par maximum : la carte de 4 sur 4 est coupée en quatre blocs de 2 sur 2, et chaque bloc ne garde que sa plus grande valeur.</p>
            <div className="duo">
              <figure><figcaption>La carte</figcaption><PixelGrid values={HAND} signed numbers cell={44} label="La carte avant le regroupement" /></figure>
              <figure><figcaption>Après le regroupement</figcaption><PixelGrid values={pooled(HAND)} signed numbers cell={44} scale={5} label="La carte après le regroupement" /></figure>
            </div>
            <div className="panel hand">
              <table className="fit" aria-label="Un regroupement à la main">
                <thead><tr><th scope="col">bloc</th><th scope="col">calcul</th><th scope="col">gardé</th></tr></thead>
                <tbody>{BLOCKS.map(([name, work, kept]) => <tr key={name}><th scope="row">{name}</th><td>{work}</td><td className="whole">{kept}</td></tr>)}</tbody>
              </table>
            </div>
            <p>Le réseau des deux premières parties tient en {parameterCount(training.steps[0])} nombres. Un réseau de 16 neurones reliés chacun aux {SIDE * SIDE} pixels en demande {written(parameterCount(LINKED))}.</p>
            <div className="panel hand">
              <table className="fit" aria-label="Les poids à compter">
                <thead><tr><th scope="col">réseau</th><th scope="col">première couche</th><th scope="col">sortie</th><th scope="col">total</th></tr></thead>
                <tbody>
                  <tr><th scope="row">4 filtres</th><td>4 × (9 + 1) = 40</td><td>3 × 4 + 3 = 15</td><td className="whole">55</td></tr>
                  <tr><th scope="row">relié à tout</th><td>16 × (100 + 1) = 1 616</td><td>3 × 16 + 3 = 51</td><td className="whole">1 667</td></tr>
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Le maximum d’une carte dit qu’un motif est là, pas où. Si la place compte, il faut la garder.</p>
            <p>Une case ne voit qu’un carré de l’image. Deux indices plus éloignés que ce carré ne peuvent pas être réunis par un filtre.</p>
            <p>Un réseau relié à chaque pixel n’apprend que les places qu’on lui montre.</p>
            <p>Les filtres suivent un motif qui se déplace, pas un motif tourné ou agrandi : il faut le leur montrer ainsi.</p>
            <p>Les réseaux de cette fiche sont minuscules. Ceux qui lisent de vraies images empilent bien plus de couches et de filtres, et comptent des millions de poids.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
