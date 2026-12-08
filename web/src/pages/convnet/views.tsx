import type { JSX } from "react";
import { AccuracyPlot, ClassBars, FieldPlot } from "../../components/lab/cnnCharts";
import { Choice, Slider } from "../../components/lab/Controls";
import { PixelGrid } from "../../components/lab/convCharts";
import { PlayBar } from "../../components/lab/PlayBar";
import type { useStepper } from "../../components/lab/useStepper";
import { AMBER } from "../../components/lab/view";
import { chainRun, DIGIT, EPOCHS, learnt, PER_LAYER, SIDE, trialRun, type CnnChallenge, type CnnKnobs, type FieldFix, type OnceFix, type PlaceFix } from "../../lib/challenges/cnn";
import { filtersOf, NAMES } from "../../lib/demos/cnn";
import { fixed } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { ACROSS, BAR, BARS, FIELD, FIELD_OPTIONS, HEIGHT, LAYERS, largest, ONCE, ONCE_OPTIONS, PLACE, PLACE_OPTIONS, POOL, POOLING } from "./settings";

/** A few examples learnt, then new images with what the network answers. */
export function Challenged({ challenge, knobs }: { challenge: CnnChallenge; knobs: CnnKnobs }): JSX.Element {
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
              <figcaption className={right ? "right" : "wrong"}>{right ? `✓ ${trial.names[shot.answer]}` : tr(`✗ répond : ${trial.names[shot.answer]}`, `✗ answers: ${trial.names[shot.answer]}`)}</figcaption>
            </figure>
          );
        })}
      </div>
    </>
  );
}

/** One bar followed through the trained network: filters, maps, kept maxima, probabilities. */
export function Chain({ shape, row, column }: { shape: number; row: number; column: number }): JSX.Element {
  const chain = chainRun(shape, row, column);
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

/** The four filters at one pass of the training, and the accuracy curve. */
export function Learn({ player }: { player: ReturnType<typeof useStepper> }): JSX.Element {
  const training = learnt();
  const epoch = player.step - 1;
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

/** The square one cell of the last map sees, and the stacked stages. */
export function View({ view, layers, pool }: { view: number; layers: number; pool: boolean }): JSX.Element {
  return (
    <>
      <div className="duo">
        <figure>
          <figcaption>{tr("Ce que voit une case de la dernière carte", "What one cell of the last map sees")}</figcaption>
          <FieldPlot side={DIGIT} view={view} label={tr("L’image et le carré vu par une case de la dernière carte", "The image and the square seen by one cell of the last map")} />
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
}

export const BarChoice = ({ value, onChange }: { value: number; onChange: (v: number) => void }): JSX.Element => (
  <Choice question={BAR} value={value} options={BARS} onChange={onChange} />
);
export const BarSliders = ({ row, column, onRow, onColumn }: { row: number; column: number; onRow: (v: number) => void; onColumn: (v: number) => void }): JSX.Element => (
  <>
    <Slider question={HEIGHT} value={row} min={0} max={SIDE - 3} ends={tr(["en haut", "en bas"], ["high", "low"])} onChange={onRow} />
    <Slider question={ACROSS} value={column} min={0} max={SIDE - 3} ends={tr(["à gauche", "à droite"], ["left", "right"])} onChange={onColumn} />
  </>
);
export const LayerControls = ({ layers, pool, onLayers, onPool }: { layers: number; pool: boolean; onLayers: (v: number) => void; onPool: (v: boolean) => void }): JSX.Element => (
  <>
    <Slider question={LAYERS} value={layers} min={1} max={4} ends={tr(["une", "quatre"], ["one", "four"])} onChange={onLayers} />
    <Choice question={POOL} value={pool} options={POOLING} onChange={onPool} />
  </>
);
export const OnceChoice = ({ value, onChange }: { value: OnceFix; onChange: (v: OnceFix) => void }): JSX.Element => (
  <Choice question={ONCE} value={value} options={ONCE_OPTIONS} onChange={onChange} />
);
export const PlaceChoice = ({ value, onChange }: { value: PlaceFix; onChange: (v: PlaceFix) => void }): JSX.Element => (
  <Choice question={PLACE} value={value} options={PLACE_OPTIONS} onChange={onChange} />
);
export const FieldChoice = ({ value, onChange }: { value: FieldFix; onChange: (v: FieldFix) => void }): JSX.Element => (
  <Choice question={FIELD} value={value} options={FIELD_OPTIONS} onChange={onChange} />
);
