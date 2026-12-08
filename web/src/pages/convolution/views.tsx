import type { JSX } from "react";
import { Choice, Slider } from "../../components/lab/Controls";
import { OutputPlot, PixelGrid, PlacesGrid, SweepPlot, type Mark } from "../../components/lab/convCharts";
import { chartWidth } from "../../components/lab/frame";
import { PlayBar } from "../../components/lab/PlayBar";
import type { useStepper } from "../../components/lab/useStepper";
import { CORAL, MINT, AMBER } from "../../components/lab/view";
import { DIGIT, filterRun, PLACES, sizeRun, slideRun, trialRun, type ConvChallenge, type ConvKnobs } from "../../lib/challenges/convolution";
import { SHAPES, SQUARE, type FilterId } from "../../lib/demos/convolution";
import { tr } from "../../lib/i18n";
import { APPLIED, APPLY, MARGIN, rowSums, signed, SIZE, SLID, SLIDE, STRIDE } from "./settings";

/** The shapes found are framed whole; false alarms by their middle case only, or their frames would hide one another. */
const framed = (places: [number, number][]): Mark[] => places.map(([row, column]) => ({ row, column, size: 3, colour: MINT }));
const middles = (places: [number, number][]): Mark[] => places.map(([row, column]) => ({ row: row + 1, column: column + 1, size: 1, colour: CORAL }));

/** The picture of a broken filter. */
export function Challenged({ challenge, knobs }: { challenge: ConvChallenge; knobs: ConvKnobs }): JSX.Element {
  const trial = trialRun(challenge.id, knobs);
  if (challenge.id === "stride") {
    return (
      <>
        <div className="duo">
          <figure>
            <figcaption>{tr("L’image, la croix à sa première place", "The image, the cross in its first place")}</figcaption>
            <PixelGrid values={trial.image} label={tr("L’image dans laquelle la croix change de place", "The image in which the cross changes place")} />
          </figure>
          <figure>
            <figcaption>{tr(`Les ${trial.total} places possibles de la croix`, `The ${trial.total} possible places of the cross`)}</figcaption>
            <PlacesGrid placed={trial.placed} label={tr("Les places où la croix est trouvée ou manquée", "The places where the cross is found or missed")} />
          </figure>
        </div>
        <p className="muted small-text">{tr("À droite, chaque case est une place de la croix : en vert elle y est trouvée, en corail le filtre passe à côté.", "On the right, each cell is a place of the cross: in green it is found there, in coral the filter misses it.")}</p>
      </>
    );
  }
  return (
    <>
      <div className="kernels">
        {trial.filters.map((f, i) => <PixelGrid key={i} values={f} signed width={100} label={tr(`Filtre ${i + 1}`, `Filter ${i + 1}`)} />)}
      </div>
      <PixelGrid values={trial.image} width={chartWidth} cell={28} marks={[...framed(trial.right), ...middles(trial.wrong)]}
        label={tr("L’image et les places que le filtre signale", "The image and the places the filter flags")} />
      <p className="muted small-text">{tr(`En haut, ${trial.filters.length > 1 ? "les filtres" : "le filtre"} : poids positifs en bleu, négatifs en corail. Grand cadre vert : la forme cherchée, trouvée. Petit cadre corail : le centre d’une fausse alarme.`,
        `At the top, ${trial.filters.length > 1 ? "the filters" : "the filter"}: positive weights in blue, negative in coral. Large green frame: the shape looked for, found. Small coral frame: the center of a false alarm.`)}</p>
    </>
  );
}

/** The filter slid over the square, with the window and the sum under it. */
export function Slide({ slid, player }: { slid: FilterId; player: ReturnType<typeof useStepper> }): JSX.Element {
  const slide = slideRun(slid, player.step);
  return (
    <>
      <div className="duo">
        <figure>
          <figcaption>{tr("L’image, 8 × 8", "The image, 8 × 8")}</figcaption>
          <PixelGrid values={SQUARE} numbers marks={[{ row: slide.row, column: slide.column, size: 3, colour: AMBER }]} label={tr("L’image et la fenêtre du filtre", "The image and the filter’s window")} />
        </figure>
        <figure>
          <figcaption>{tr("La carte de sortie, 6 × 6", "The output map, 6 × 6")}</figcaption>
          <PixelGrid values={slide.map} signed numbers known={player.step} marks={[{ row: slide.row, column: slide.column, size: 1, colour: AMBER }]} label={tr("La carte de sortie, remplie jusqu’ici", "The output map, filled in so far")} />
        </figure>
      </div>
      <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
        onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
        label={tr(`Cases calculées : ${player.step} sur ${PLACES}`, `Cells computed: ${player.step} of ${PLACES}`)} />
      <div className="duo">
        <figure>
          <figcaption>{tr("Sous la fenêtre", "Under the window")}</figcaption>
          <PixelGrid values={slide.window} numbers cell={44} label={tr("Les neuf cases sous la fenêtre", "The nine cells under the window")} />
        </figure>
        <figure>
          <figcaption>{tr("Le filtre", "The filter")}</figcaption>
          <PixelGrid values={slide.filter} signed numbers cell={44} label={tr("Les neuf poids du filtre", "The nine weights of the filter")} />
        </figure>
      </div>
      <p className="muted small-text">{`${tr("Somme ligne par ligne : ", "Sum row by row: ")}${rowSums(slide.filter, slide.window).map(signed).join(" + ")} = ${signed(slide.value)}`}</p>
    </>
  );
}

/** The drawing, and the map one filter makes of it. */
export function Applied({ applied }: { applied: FilterId }): JSX.Element {
  const drawn = filterRun(applied);
  return (
    <>
      <div className="duo">
        <figure>
          <figcaption>{tr("Le dessin, 16 × 16", "The drawing, 16 × 16")}</figcaption>
          <PixelGrid values={SHAPES} label={tr("Le dessin de départ", "The starting drawing")} />
        </figure>
        <figure>
          <figcaption>{tr("La carte, ", "The map, ")}{drawn.map.length} × {drawn.map.length}</figcaption>
          <PixelGrid values={drawn.map} signed label={tr("La carte produite par le filtre", "The map produced by the filter")} />
        </figure>
      </div>
      <div className="duo">
        <figure>
          <figcaption>{tr("Le filtre", "The filter")}</figcaption>
          <PixelGrid values={drawn.filter} signed numbers cell={44} label={tr("Les neuf poids du filtre", "The nine weights of the filter")} />
        </figure>
      </div>
      <p className="muted small-text">{tr("Réponses positives en bleu, négatives en corail ; plus la teinte est dense, plus la réponse est forte.", "Positive responses in blue, negative in coral; the denser the tint, the stronger the response.")}</p>
    </>
  );
}

/** The image with its padding and the places of the filter, beside the output map. */
export function Sweep({ size, stride, pad }: { size: number; stride: number; pad: number }): JSX.Element {
  const swept = sizeRun(size, stride, pad);
  return (
    <>
      <div className="duo">
        <figure>
          <figcaption>{tr(`L’image ${DIGIT} × ${DIGIT} et sa marge`, `The ${DIGIT} × ${DIGIT} image and its padding`)}</figcaption>
          <SweepPlot image={DIGIT} size={size} stride={stride} pad={pad} unread={swept.unread} label={tr("L’image, sa marge et les deux premières places du filtre", "The image, its padding and the first two places of the filter")} />
        </figure>
        <figure>
          <figcaption>{tr("La carte de sortie, ", "The output map, ")}{swept.side} × {swept.side}</figcaption>
          <OutputPlot side={swept.side} label={tr("La carte de sortie à la même échelle", "The output map at the same scale")} />
        </figure>
      </div>
      <p className="muted small-text">{tr("En ambre, la première place du filtre et la case qu’elle donne ; en pointillé, la suivante. En corail, les colonnes jamais lues.", "In amber, the first place of the filter and the cell it gives; dashed, the next one. In coral, the columns never read.")}</p>
    </>
  );
}

export const SlideChoice = ({ value, onChange }: { value: FilterId; onChange: (v: FilterId) => void }): JSX.Element => (
  <Choice question={SLIDE} value={value} options={SLID} onChange={onChange} />
);
export const AppliedChoice = ({ value, onChange }: { value: FilterId; onChange: (v: FilterId) => void }): JSX.Element => (
  <Choice question={APPLY} value={value} options={APPLIED} onChange={onChange} />
);
export const SizeSliders = ({ size, stride, pad, onSize, onStride, onPad }: { size: number; stride: number; pad: number; onSize: (v: number) => void; onStride: (v: number) => void; onPad: (v: number) => void }): JSX.Element => (
  <>
    <Slider question={SIZE} value={size} output={`${size} × ${size}`} min={3} max={7} step={2} ends={[tr("petit", "small"), tr("grand", "large")]} onChange={onSize} />
    <Slider question={STRIDE} value={stride} min={1} max={4} ends={[tr("d’une case", "one cell"), tr("de quatre", "four cells")]} onChange={onStride} />
    <Slider question={MARGIN} value={pad} min={0} max={3} ends={[tr("aucune", "none"), tr("trois cases", "three cells")]} onChange={onPad} />
  </>
);
