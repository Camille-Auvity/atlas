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
import { appliedReading, sizeReading, slideReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "slide", name: "Le filtre, case après case" }, { id: "applied", name: "Chaque filtre voit autre chose" }, { id: "size", name: "Taille, pas et marge" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  slide: "Une image de 8 cases de côté, un carré clair au milieu, et un filtre de 3 sur 3. Choisissez le filtre, puis faites-le avancer case après case.",
  applied: "Le même dessin, quatre filtres. Voyez ce que chacun fait ressortir.",
  size: `Une image de ${DIGIT} cases de côté, comme un chiffre manuscrit. Réglez le balayage et regardez la taille de la carte.`,
};
const SLID: [FilterId, string][] = [["vertical", "Bords verticaux"], ["horizontal", "Bords horizontaux"]];
const APPLIED: [FilterId, string][] = [...SLID, ["blur", "Flou"], ["sharpen", "Netteté"]];
const BRIGHT_OPTIONS: [BrightFix, string][] = [["none", "Rien"], ["threshold", "Un seuil plus haut"], ["double", "Doubler les poids"], ["centre", "Retirer la moyenne des poids"]];
const STRIDE_OPTIONS: [StrideFix, string][] = [["none", "Rien"], ["low", "Un seuil deux fois plus bas"], ["two", "Un pas de 2"], ["one", "Un pas de 1"]];
const TURNED_OPTIONS: [TurnedFix, string][] = [["none", "Rien"], ["low", "Un seuil deux fois plus bas"], ["double", "Doubler les poids"], ["four", "Quatre filtres, un par sens"]];

const SLIDE = "Quel filtre faire glisser ?";
const APPLY = "Quel filtre appliquer ?";
const SIZE = "Quelle taille de filtre ?";
const STRIDE = "De combien avance-t-il à chaque pas ?";
const MARGIN = "Quelle marge autour de l’image ?";
const BRIGHT = "Que changer au filtre ?";
const SCAN = "Que changer au balayage ?";
const DETECT = "Que changer à la détection ?";

const signed = (v: number) => number(v);
/** "−1×0 + 0×1 + 1×1": one row of the filter against the row of the window under it. */
const products = (weights: number[], pixels: number[]) => weights.map((w, i) => `${signed(w)}×${signed(pixels[i])}`).join(" + ");
const rowSums = (filter: Grid, window: Grid) => filter.map((row, r) => row.reduce((t, w, c) => t + w * window[r][c], 0));

/** The window of the slides of the sheet: the corner of the square. */
const HAND = (() => {
  const { filter } = slideRun("vertical", 1);
  const window = windowAt(SQUARE, 1, 1, 3);
  const sums = rowSums(filter, window);
  const rows = ["En haut", "Au milieu", "En bas"].map((name, r) => [name, products(filter[r], window[r]), signed(sums[r])]);
  return [...rows, ["Somme", sums.map(signed).join(" + "), signed(sums.reduce((a, b) => a + b, 0))]];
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
            <figcaption>L’image, la croix à sa première place</figcaption>
            <PixelGrid values={trial.image} label="L’image dans laquelle la croix change de place" />
          </figure>
          <figure>
            <figcaption>Les {trial.total} places possibles de la croix</figcaption>
            <PlacesGrid placed={trial.placed} label="Les places où la croix est trouvée ou manquée" />
          </figure>
        </div>
        <p className="muted small-text">À droite, chaque case est une place de la croix : en vert elle y est trouvée, en corail le filtre passe à côté.</p>
      </>
    );
  }
  return (
    <>
      <div className="kernels">
        {trial.filters.map((f, i) => <PixelGrid key={i} values={f} signed width={100} label={`Filtre ${i + 1}`} />)}
      </div>
      <PixelGrid values={trial.image} width={chartWidth} cell={28} marks={[...framed(trial.right), ...middles(trial.wrong)]}
        label="L’image et les places que le filtre signale" />
      <p className="muted small-text">En haut, {trial.filters.length > 1 ? "les filtres" : "le filtre"} : poids positifs en bleu, négatifs en corail. Grand cadre vert : la forme cherchée, trouvée. Petit cadre corail : le centre d’une fausse alarme.</p>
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
        <ResultCard wide headline={["Valeur de la case", signed(slide.value)]} reading={slideReading({ filter: slid, value: slide.value })}
          figures={[["Case", `ligne ${slide.row + 1}, colonne ${slide.column + 1}`], ["Poids utilisés", "9, partout les mêmes"]]} />
      );
    }
    if (part === "applied") {
      return (
        <ResultCard wide headline={["Réponse la plus forte", number(drawn.strongest)]} reading={appliedReading(applied)}
          figures={[["Somme des poids", number(drawn.sum)], ["Taille de la carte", `${drawn.map.length} × ${drawn.map.length}`]]} />
      );
    }
    return (
      <ResultCard wide headline={["Côté de la carte de sortie", String(swept.side)]} reading={sizeReading({ side: swept.side, stride, unread: swept.unread })}
        figures={[["Poids et biais du filtre", String(swept.weights)], ["Couche entièrement reliée", number(swept.dense)]]} />
    );
  };

  const chart = () => {
    if (part === "slide") {
      return (
        <>
          <div className="duo">
            <figure>
              <figcaption>L’image, 8 × 8</figcaption>
              <PixelGrid values={SQUARE} numbers marks={[{ row: slide.row, column: slide.column, size: 3, colour: AMBER }]} label="L’image et la fenêtre du filtre" />
            </figure>
            <figure>
              <figcaption>La carte de sortie, 6 × 6</figcaption>
              <PixelGrid values={slide.map} signed numbers known={player.step} marks={[{ row: slide.row, column: slide.column, size: 1, colour: AMBER }]} label="La carte de sortie, remplie jusqu’ici" />
            </figure>
          </div>
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={`Cases calculées : ${player.step} sur ${PLACES}`} />
          <div className="duo">
            <figure>
              <figcaption>Sous la fenêtre</figcaption>
              <PixelGrid values={slide.window} numbers cell={44} label="Les neuf cases sous la fenêtre" />
            </figure>
            <figure>
              <figcaption>Le filtre</figcaption>
              <PixelGrid values={slide.filter} signed numbers cell={44} label="Les neuf poids du filtre" />
            </figure>
          </div>
          <p className="muted small-text">{`Somme ligne par ligne : ${rowSums(slide.filter, slide.window).map(signed).join(" + ")} = ${signed(slide.value)}`}</p>
        </>
      );
    }
    if (part === "applied") {
      return (
        <>
          <div className="duo">
            <figure>
              <figcaption>Le dessin, 16 × 16</figcaption>
              <PixelGrid values={SHAPES} label="Le dessin de départ" />
            </figure>
            <figure>
              <figcaption>La carte, {drawn.map.length} × {drawn.map.length}</figcaption>
              <PixelGrid values={drawn.map} signed label="La carte produite par le filtre" />
            </figure>
          </div>
          <div className="duo">
            <figure>
              <figcaption>Le filtre</figcaption>
              <PixelGrid values={drawn.filter} signed numbers cell={44} label="Les neuf poids du filtre" />
            </figure>
          </div>
          <p className="muted small-text">Réponses positives en bleu, négatives en corail ; plus la teinte est dense, plus la réponse est forte.</p>
        </>
      );
    }
    return (
      <>
        <div className="duo">
          <figure>
            <figcaption>L’image {DIGIT} × {DIGIT} et sa marge</figcaption>
            <SweepPlot image={DIGIT} size={size} stride={stride} pad={pad} unread={swept.unread} label="L’image, sa marge et les deux premières places du filtre" />
          </figure>
          <figure>
            <figcaption>La carte de sortie, {swept.side} × {swept.side}</figcaption>
            <OutputPlot side={swept.side} label="La carte de sortie à la même échelle" />
          </figure>
        </div>
        <p className="muted small-text">En ambre, la première place du filtre et la case qu’elle donne ; en pointillé, la suivante. En corail, les colonnes jamais lues.</p>
      </>
    );
  };

  const controls = () => {
    if (part === "slide") return <Choice question={SLIDE} value={slid} options={SLID} onChange={setSlid} />;
    if (part === "applied") return <Choice question={APPLY} value={applied} options={APPLIED} onChange={setApplied} />;
    return (
      <>
        <Slider question={SIZE} value={size} output={`${size} × ${size}`} min={3} max={7} step={2} ends={["petit", "grand"]} onChange={setSize} />
        <Slider question={STRIDE} value={stride} min={1} max={4} ends={["d’une case", "de quatre"]} onChange={setStride} />
        <Slider question={MARGIN} value={pad} min={0} max={3} ends={["aucune", "trois cases"]} onChange={setPad} />
      </>
    );
  };

  return (
    <ThreeMoments to="/convolution" title="Convolution"
      lead="Une petite grille de poids promenée sur une image : comment un réseau repère un motif, où qu’il soit."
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
          retain={[
            "Un filtre est une petite grille de poids que l’on fait glisser sur l’image.",
            "Chaque case de la carte est la somme des produits entre le filtre et la fenêtre qu’il recouvre.",
            "Les mêmes poids servent partout : un motif est repéré où qu’il soit, avec très peu de paramètres.",
            "La taille de la carte dépend de celle du filtre, du pas et de la marge.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 5, partie F, qui la cite en une phrase parmi les autres types de réseaux. Le reste de la fiche et les trois défis vont plus loin que le cours. Images dessinées à la main, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/propagation-avant">Voir aussi la propagation avant</Link> · <Link to="/reseau-de-neurones">le réseau de neurones</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Une loupe qu’on promène sur une image, avec toujours la même question : « ce motif est-il ici ? ». La réponse, place après place, forme une nouvelle image.</p>
            <p>Un réseau qui relie chaque pixel à tout apprendrait la même chose à chaque endroit, séparément. Le filtre ne l’apprend qu’une fois.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>s(i, j) = Σ w · x</>} name="une case de la carte" value={signed(slide.value)} color={SKY} />
              <span>,</span>
              <Term expr={<>⌊(n + 2p − k) / s⌋ + 1</>} name="le côté de la carte" value={String(swept.side)} color={MINT} />
              <span>,</span>
              <Term expr={<>k² + 1</>} name="les poids d’un filtre et son biais" value={String(swept.weights)} color={AMBER} />
            </div>
            <p>La somme porte sur les cases de la fenêtre. n est le côté de l’image, k celui du filtre, p la marge et s le pas.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>La case de la ligne 2, colonne 2, avec le filtre des bords verticaux : la fenêtre touche le coin du carré.</p>
            <div className="panel hand">
              <table className="fit" aria-label="Une case à la main">
                <thead><tr><th scope="col">ligne</th><th scope="col">poids × pixels</th><th scope="col">somme</th></tr></thead>
                <tbody>
                  {HAND.map(([name, work, found]) => <tr key={name}><th scope="row">{name}</th><td>{work}</td><td className="whole">{found}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>La case vaut 2 : le bord du carré passe sous deux des trois lignes de la fenêtre.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Un filtre aux poids tous positifs répond à la clarté autant qu’au motif. Des poids de somme nulle répondent aux contrastes.</p>
            <p>Un pas long saute des places, et un motif tourné ou agrandi n’est pas reconnu par le même filtre.</p>
            <p>Ce que les réseaux appellent convolution ne retourne pas le filtre : en mathématiques, c’est une corrélation croisée.</p>
            <p>Dans un réseau convolutif, les poids des filtres ne sont pas choisis à la main : ils sont appris, comme les autres.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
