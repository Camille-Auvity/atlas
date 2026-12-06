import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { OutputPlot, PixelGrid, PlacesGrid, SweepPlot, type Mark } from "../components/lab/convCharts";
import { CourseSheet } from "../components/lab/CourseSheet";
import { chartWidth } from "../components/lab/frame";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, SKY } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  CONV_CHALLENGES, DIGIT, filterRun, number, OPENING, PLACES, sizeRun, slideRun, trialRun,
  type BrightFix, type ConvChallenge, type ConvKnobs, type StrideFix, type TurnedFix,
} from "../lib/challenges/convolution";
import { SHAPES, SQUARE, windowAt, type FilterId, type Grid } from "../lib/demos/convolution";
import { tr } from "../lib/i18n";
import { appliedReading, sizeReading, slideReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "slide", name: tr("Le filtre, case après case", "The filter, cell by cell") },
  { id: "applied", name: tr("Chaque filtre voit autre chose", "Each filter sees something else") },
  { id: "size", name: tr("Taille, pas et marge", "Size, stride and padding") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  slide: tr("Une image de 8 cases de côté, un carré clair au milieu, et un filtre de 3 sur 3. Choisissez le filtre, puis faites-le avancer case après case.",
    "An image 8 cells on a side, a light square in the middle, and a 3 by 3 filter. Pick the filter, then move it along cell by cell."),
  applied: tr("Le même dessin, quatre filtres. Voyez ce que chacun fait ressortir.", "The same drawing, four filters. See what each one brings out."),
  size: tr(`Une image de ${DIGIT} cases de côté, comme un chiffre manuscrit. Réglez le balayage et regardez la taille de la carte.`,
    `An image ${DIGIT} cells on a side, like a handwritten digit. Set the sweep and watch the size of the map.`),
};
const SLID: [FilterId, string][] = [["vertical", tr("Bords verticaux", "Vertical edges")], ["horizontal", tr("Bords horizontaux", "Horizontal edges")]];
const APPLIED: [FilterId, string][] = [...SLID, ["blur", tr("Flou", "Blur")], ["sharpen", tr("Netteté", "Sharpen")]];
const BRIGHT_OPTIONS: [BrightFix, string][] = [
  ["none", tr("Rien", "Nothing")], ["threshold", tr("Un seuil plus haut", "A higher threshold")],
  ["double", tr("Doubler les poids", "Double the weights")], ["centre", tr("Retirer la moyenne des poids", "Subtract the mean of the weights")],
];
const STRIDE_OPTIONS: [StrideFix, string][] = [
  ["none", tr("Rien", "Nothing")], ["low", tr("Un seuil deux fois plus bas", "A threshold twice as low")],
  ["two", tr("Un pas de 2", "A stride of 2")], ["one", tr("Un pas de 1", "A stride of 1")],
];
const TURNED_OPTIONS: [TurnedFix, string][] = [
  ["none", tr("Rien", "Nothing")], ["low", tr("Un seuil deux fois plus bas", "A threshold twice as low")],
  ["double", tr("Doubler les poids", "Double the weights")], ["four", tr("Quatre filtres, un par sens", "Four filters, one per direction")],
];

const SLIDE = tr("Quel filtre faire glisser ?", "Which filter to slide?");
const APPLY = tr("Quel filtre appliquer ?", "Which filter to apply?");
const SIZE = tr("Quelle taille de filtre ?", "What filter size?");
const STRIDE = tr("De combien avance-t-il à chaque pas ?", "How far does it move at each step?");
const MARGIN = tr("Quelle marge autour de l’image ?", "How much padding around the image?");
const BRIGHT = tr("Que changer au filtre ?", "What to change in the filter?");
const SCAN = tr("Que changer au balayage ?", "What to change in the sweep?");
const DETECT = tr("Que changer à la détection ?", "What to change in the detection?");

const signed = (v: number) => number(v);
/** "−1×0 + 0×1 + 1×1": one row of the filter against the row of the window under it. */
const products = (weights: number[], pixels: number[]) => weights.map((w, i) => `${signed(w)}×${signed(pixels[i])}`).join(" + ");
const rowSums = (filter: Grid, window: Grid) => filter.map((row, r) => row.reduce((t, w, c) => t + w * window[r][c], 0));

/** The window of the slides of the sheet: the corner of the square. */
const HAND = (() => {
  const { filter } = slideRun("vertical", 1);
  const window = windowAt(SQUARE, 1, 1, 3);
  const sums = rowSums(filter, window);
  const rows = [tr("En haut", "Top"), tr("Au milieu", "Middle"), tr("En bas", "Bottom")].map((name, r) => [name, products(filter[r], window[r]), signed(sums[r])]);
  return [...rows, [tr("Somme", "Sum"), sums.map(signed).join(" + "), signed(sums.reduce((a, b) => a + b, 0))]];
})();

/** The shapes found are framed whole; false alarms by their middle case only, or their frames would hide one another. */
const framed = (places: [number, number][]): Mark[] => places.map(([row, column]) => ({ row, column, size: 3, colour: MINT }));
const middles = (places: [number, number][]): Mark[] => places.map(([row, column]) => ({ row: row + 1, column: column + 1, size: 1, colour: CORAL }));

/** The picture of a broken filter. */
function Challenged({ challenge, knobs }: { challenge: ConvChallenge; knobs: ConvKnobs }): JSX.Element {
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

export default function Convolution(): JSX.Element {
  useDocumentTitle("Atlas — Convolution");

  const [part, setPart] = useState<Part>("slide");
  const [slid, setSlid] = useState(OPENING.slide);
  const [applied, setApplied] = useState(OPENING.applied);
  const [size, setSize] = useState(OPENING.size);
  const [stride, setStride] = useState(OPENING.stride);
  const [pad, setPad] = useState(OPENING.pad);
  const [broken, setBroken] = useState(() => untouched(CONV_CHALLENGES));
  const player = useStepper(OPENING.step, PLACES, 500);

  const slide = slideRun(slid, player.step);
  const drawn = filterRun(applied);
  const swept = sizeRun(size, stride, pad);

  const result = () => {
    if (part === "slide") {
      return (
        <ResultCard wide headline={[tr("Valeur de la case", "Value of the cell"), signed(slide.value)]} reading={slideReading({ filter: slid, value: slide.value })}
          figures={[[tr("Case", "Cell"), tr(`ligne ${slide.row + 1}, colonne ${slide.column + 1}`, `row ${slide.row + 1}, column ${slide.column + 1}`)], [tr("Poids utilisés", "Weights used"), tr("9, partout les mêmes", "9, the same everywhere")]]} />
      );
    }
    if (part === "applied") {
      return (
        <ResultCard wide headline={[tr("Réponse la plus forte", "Strongest response"), number(drawn.strongest)]} reading={appliedReading(applied)}
          figures={[[tr("Somme des poids", "Sum of the weights"), number(drawn.sum)], [tr("Taille de la carte", "Size of the map"), `${drawn.map.length} × ${drawn.map.length}`]]} />
      );
    }
    return (
      <ResultCard wide headline={[tr("Côté de la carte de sortie", "Side of the output map"), String(swept.side)]} reading={sizeReading({ side: swept.side, stride, unread: swept.unread })}
        figures={[[tr("Poids et biais du filtre", "Weights and bias of the filter"), String(swept.weights)], [tr("Couche entièrement reliée", "Fully connected layer"), number(swept.dense)]]} />
    );
  };

  const chart = () => {
    if (part === "slide") {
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
    if (part === "applied") {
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
  };

  const controls = () => {
    if (part === "slide") return <Choice question={SLIDE} value={slid} options={SLID} onChange={setSlid} />;
    if (part === "applied") return <Choice question={APPLY} value={applied} options={APPLIED} onChange={setApplied} />;
    return (
      <>
        <Slider question={SIZE} value={size} output={`${size} × ${size}`} min={3} max={7} step={2} ends={[tr("petit", "small"), tr("grand", "large")]} onChange={setSize} />
        <Slider question={STRIDE} value={stride} min={1} max={4} ends={[tr("d’une case", "one cell"), tr("de quatre", "four cells")]} onChange={setStride} />
        <Slider question={MARGIN} value={pad} min={0} max={3} ends={[tr("aucune", "none"), tr("trois cases", "three cells")]} onChange={setPad} />
      </>
    );
  };

  return (
    <ThreeMoments to="/convolution" title="Convolution"
      lead={tr("Une petite grille de poids promenée sur une image : comment un réseau repère un motif, où qu’il soit.", "A small grid of weights moved across an image: how a network spots a pattern, wherever it is.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={CONV_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("bright") && <Choice question={BRIGHT} value={knobs.bright} options={BRIGHT_OPTIONS} onChange={(bright) => set({ bright })} />}
              {challenge.offers.includes("stride") && <Choice question={SCAN} value={knobs.stride} options={STRIDE_OPTIONS} onChange={(next) => set({ stride: next })} />}
              {challenge.offers.includes("turned") && <Choice question={DETECT} value={knobs.turned} options={TURNED_OPTIONS} onChange={(turned) => set({ turned })} />}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "Un filtre est une petite grille de poids que l’on fait glisser sur l’image.",
            "Chaque case de la carte est la somme des produits entre le filtre et la fenêtre qu’il recouvre.",
            "Les mêmes poids servent partout : un motif est repéré où qu’il soit, avec très peu de paramètres.",
            "La taille de la carte dépend de celle du filtre, du pas et de la marge.",
          ], [
            "A filter is a small grid of weights that you slide across the image.",
            "Each cell of the map is the sum of the products between the filter and the window it covers.",
            "The same weights are used everywhere: a pattern is spotted wherever it is, with very few parameters.",
            "The size of the map depends on that of the filter, the stride and the padding.",
          ])}
          source={<>{tr("Source : Introduction to Machine Learning, séance 5, partie F, qui la cite en une phrase parmi les autres types de réseaux. Le reste de la fiche et les trois défis vont plus loin que le cours. Images dessinées à la main, calculs en JavaScript dans votre navigateur.",
            "Source: Introduction to Machine Learning, session 5, part F, which mentions it in one sentence among the other types of networks. The rest of the entry and the three challenges go further than the course. Hand-drawn images, computed in JavaScript in your browser.")}{" "}
            <Link to="/propagation-avant">{tr("Voir aussi la propagation avant", "See also the forward pass")}</Link> · <Link to="/reseau-de-neurones">{tr("le réseau de neurones", "the neural network")}</Link></>}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Une loupe qu’on promène sur une image, avec toujours la même question : « ce motif est-il ici ? ». La réponse, place après place, forme une nouvelle image.", "A magnifying glass moved across an image, always asking the same question: “is this pattern here?”. The answer, place after place, forms a new image.")}</p>
            <p>{tr("Un réseau qui relie chaque pixel à tout apprendrait la même chose à chaque endroit, séparément. Le filtre ne l’apprend qu’une fois.", "A network that connects every pixel to everything would learn the same thing at each place, separately. The filter learns it only once.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>s(i, j) = Σ w · x</>} name={tr("une case de la carte", "a cell of the map")} value={signed(slide.value)} color={SKY} />
              <span>,</span>
              <Term expr={<>⌊(n + 2p − k) / s⌋ + 1</>} name={tr("le côté de la carte", "the side of the map")} value={String(swept.side)} color={MINT} />
              <span>,</span>
              <Term expr={<>k² + 1</>} name={tr("les poids d’un filtre et son biais", "the weights of a filter and its bias")} value={String(swept.weights)} color={AMBER} />
            </div>
            <p>{tr("La somme porte sur les cases de la fenêtre. n est le côté de l’image, k celui du filtre, p la marge et s le pas.", "The sum runs over the cells of the window. n is the side of the image, k that of the filter, p the padding and s the stride.")}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr("La case de la ligne 2, colonne 2, avec le filtre des bords verticaux : la fenêtre touche le coin du carré.", "The cell at row 2, column 2, with the vertical-edge filter: the window touches the corner of the square.")}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Une case à la main", "A cell by hand")}>
                <thead><tr><th scope="col">{tr("ligne", "row")}</th><th scope="col">{tr("poids × pixels", "weights × pixels")}</th><th scope="col">{tr("somme", "sum")}</th></tr></thead>
                <tbody>
                  {HAND.map(([name, work, found]) => <tr key={name}><th scope="row">{name}</th><td>{work}</td><td className="whole">{found}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>{tr("La case vaut 2 : le bord du carré passe sous deux des trois lignes de la fenêtre.", "The cell is worth 2: the edge of the square runs under two of the three rows of the window.")}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "The pitfalls")}</h2>
            <p>{tr("Un filtre aux poids tous positifs répond à la clarté autant qu’au motif. Des poids de somme nulle répondent aux contrastes.", "A filter whose weights are all positive responds to brightness as much as to the pattern. Weights that sum to zero respond to contrasts.")}</p>
            <p>{tr("Un pas long saute des places, et un motif tourné ou agrandi n’est pas reconnu par le même filtre.", "A long stride skips places, and a pattern that is turned or enlarged is not recognized by the same filter.")}</p>
            <p>{tr("Ce que les réseaux appellent convolution ne retourne pas le filtre : en mathématiques, c’est une corrélation croisée.", "What networks call convolution does not flip the filter: in mathematics, it is a cross-correlation.")}</p>
            <p>{tr("Dans un réseau convolutif, les poids des filtres ne sont pas choisis à la main : ils sont appris, comme les autres.", "In a convolutional network, the weights of the filters are not chosen by hand: they are learned, like the others.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
