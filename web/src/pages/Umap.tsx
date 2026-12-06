import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { MapPlot, TwinMaps } from "../components/lab/tsneCharts";
import { GraphPlane } from "../components/lab/umapCharts";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, GROUP_COLORS, MINT, SKY } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { NEAR, PLANE, SHAPES, UNFOLD, type Shape } from "../lib/challenges/tsne";
import {
  duelRun, EPOCHS, EVERY, graphOf, layoutRun, OPENING, PERPLEXITY, trialRun, UMAP_CHALLENGES,
  type UmapChallenge, type UmapKnobs,
} from "../lib/challenges/umap";
import { fitCurve, localScale } from "../lib/demos/umap";
import { fr } from "../lib/format";
import { duelReading, graphReading, layoutReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "graph", name: "Le graphe des voisins" }, { id: "layout", name: "La carte se dispose" }, { id: "duel", name: "Face à t-SNE" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  graph: "UMAP commence par relier chaque observation à ses voisines, d’un lien d’autant plus faible qu’elles sont loin. Touchez un point du plan.",
  layout: "Cinq groupes décrits par dix variables. La carte cherche des positions où les points liés se retrouvent proches, et les autres à l’écart.",
  duel: "Les mêmes observations, aplaties par deux méthodes qui regardent toutes deux les voisins.",
};
const SHAPE_OPTIONS: [Shape, string][] = [["ten", "Dix groupes"], ["ball", "Boule creuse"], ["chain", "Groupes alignés"]];
const SHAPE_NOTES: Record<Shape, string> = {
  ten: "Dix groupes décrits par dix variables.",
  ball: "Trois variables : une boule de points au centre d’une sphère creuse.",
  chain: "Cinq groupes décrits par dix variables, alignés dans l’ordre de leurs numéros.",
};

const percent = (v: number) => `${fr(v * 100, 0)} %`;
const tenth = (v: number) => `${fr(v * 100, 1)} %`;
const groupColour = (truth: number[]) => (i: number) => GROUP_COLORS[truth[i] % GROUP_COLORS.length];

/** A point with three neighbours at distances 1, 2 and 3, weighed in the course sheet; four are counted, itself included. */
const HAND = [1, 2, 3];
const HAND_SCALE = localScale(HAND, Math.log2(HAND.length + 1));
const HAND_WEIGHTS = HAND.map((d) => Math.exp(-(d - HAND_SCALE.rho) / HAND_SCALE.sigma));
/** What the second neighbour gives back, to join both ways into one link. */
const BACK = 0.3;
const HAND_LINK = HAND_WEIGHTS[1] + BACK - HAND_WEIGHTS[1] * BACK;

const NEIGHBOURS = "Combien de voisins relier à chaque point ?";
const SPACING = "Quelle distance minimale demander ?";

function Origins(): JSX.Element {
  return <p className="muted small-text">Une couleur par groupe d’origine, qu’UMAP ne connaît pas. La carte n’a ni axes ni unités : elle est recadrée à sa taille.</p>;
}

/** The map of a broken run. */
function Challenged({ challenge, knobs }: { challenge: UmapChallenge; knobs: UmapKnobs }): JSX.Element {
  const { cloud, map } = trialRun(challenge.id, knobs);
  return (
    <>
      <MapPlot map={map} colour={groupColour(cloud.truth)} groups={challenge.id === "order" ? cloud.truth : undefined} label="La carte obtenue avec ces réglages" />
      <Origins />
      {challenge.id === "crumbs" && <p className="muted small-text">Les paquets sont comptés sur la carte elle-même, par DBSCAN.</p>}
      {challenge.id === "piled" && <p className="muted small-text">Le rayon d’un paquet est la distance typique de ses points à son centre, dans les unités de la carte, celles de la distance minimale. Le dessin, lui, est recadré à sa taille.</p>}
      {challenge.id === "order" && <p className="muted small-text">Au départ, les groupes 1 à 5 sont alignés dans cet ordre, à égale distance. La carte dessinée est celle du tirage médian.</p>}
    </>
  );
}

export default function Umap(): JSX.Element {
  useDocumentTitle("Atlas — UMAP");

  const [part, setPart] = useState<Part>("graph");
  const [looked, setLooked] = useState(OPENING.point);
  const [reach, setReach] = useState(OPENING.graph);
  const [neighbours, setNeighbours] = useState(OPENING.neighbours);
  const [minDist, setMinDist] = useState(OPENING.minDist);
  const [shape, setShape] = useState<Shape>("ten");
  const [duel, setDuel] = useState(OPENING.duel);
  const [broken, setBroken] = useState(() => untouched(UMAP_CHALLENGES));

  const graph = graphOf(reach);
  const scale = graph.scales[looked];
  const curve = fitCurve(minDist);

  const last = EPOCHS / EVERY + 1;
  const player = useStepper(last, last, 180);
  const epoch = (player.step - 1) * EVERY;

  const result = () => {
    if (part === "graph") {
      return (
        <ResultCard wide headline={["Morceaux du graphe", String(graph.pieces)]} reading={graphReading({ pieces: graph.pieces })}
          figures={[["Liens du graphe", String(graph.links.length)], ["Distance à son plus proche voisin (ρ)", fr(scale.rho, 3)], ["Largeur au-delà (σ)", fr(scale.sigma, 3)]]} />
      );
    }
    if (part === "layout") {
      const run = layoutRun(neighbours, minDist);
      return (
        <ResultCard wide headline={[`Voisins gardés (sur ${NEAR})`, percent(run.frames[player.step - 1].kept)]} reading={layoutReading({ epoch, last: EPOCHS })}
          figures={[["Itération", String(epoch)], ["Morceaux du graphe", String(run.pieces)]]} />
      );
    }
    const run = duelRun(shape, duel);
    const orders: [string, string][] = run.order ? [["Ordre des groupes, UMAP", fr(run.order.umap, 2)], ["Ordre des groupes, t-SNE", fr(run.order.tsne, 2)]] : [];
    return (
      <ResultCard wide headline={["Voisins gardés par UMAP", percent(run.kept.umap)]} reading={duelReading({ shape, kept: run.kept, order: run.order?.umap ?? null })}
        figures={[["Gardés par t-SNE", percent(run.kept.tsne)], ...orders]} />
    );
  };

  const chart = () => {
    if (part === "graph") {
      return (
        <>
          <GraphPlane points={PLANE.points} links={graph.links} piece={graph.piece} at={looked} onSelect={setLooked}
            label="Le graphe des voisins, chaque lien d’autant plus marqué qu’il est fort" />
          <p className="muted small-text">En encre (la couleur du texte), le point regardé et ses liens. Une couleur par morceau du graphe. Le point lui-même compte parmi ses voisins.</p>
        </>
      );
    }
    if (part === "layout") {
      return (
        <>
          <MapPlot map={layoutRun(neighbours, minDist).frames[player.step - 1].points} colour={groupColour(UNFOLD.truth)} label="La carte en train de se disposer" />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={`${epoch} sur ${EPOCHS}`} />
          <Origins />
        </>
      );
    }
    const run = duelRun(shape, duel);
    return (
      <>
        <TwinMaps maps={[{ title: "UMAP", map: run.umap }, { title: `t-SNE, perplexité ${PERPLEXITY}`, map: run.tsne }]} colour={groupColour(run.cloud.truth)}
          groups={shape === "chain" ? SHAPES.chain.truth : undefined} label="Les mêmes observations sur la carte d’UMAP et sur celle de t-SNE" />
        <p className="muted small-text">{SHAPE_NOTES[shape]} Un seul tirage par réglage : l’ordre entre les groupes peut beaucoup changer de l’un à l’autre.</p>
        <Origins />
      </>
    );
  };

  return (
    <ThreeMoments to="/umap" title="UMAP"
      lead="Relier chaque observation à ses voisines, puis chercher sur une feuille des positions où ces liens se retrouvent."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "graph" ? (
            <>
              <Slider question="Quel point regarder ?" value={looked + 1} min={1} max={PLANE.points.length} onChange={(n) => setLooked(n - 1)} />
              <Slider question="Combien de voisins compter pour chaque point ?" value={reach} min={3} max={30} ends={["quelques-uns", "beaucoup"]} onChange={setReach} />
            </>
          ) : part === "layout" ? (
            <>
              <Slider question={NEIGHBOURS} value={neighbours} min={3} max={50} ends={["quelques-uns", "beaucoup"]} onChange={setNeighbours} />
              <Slider question="Quelle distance minimale laisser sur la carte ?" value={minDist} output={fr(minDist, 2)} min={0} max={0.95} step={0.05} ends={["aucune", "large"]} onChange={setMinDist} />
            </>
          ) : (
            <>
              <Choice question="Quelles observations aplatir ?" value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
              <Slider question="Combien de voisins relier face à t-SNE ?" value={duel} min={5} max={100} step={5} ends={["voisinage étroit", "voisinage large"]} onChange={setDuel} />
            </>
          )}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={UMAP_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("neighbours") && (
                <Slider question={NEIGHBOURS} value={knobs.neighbours} min={challenge.id === "order" ? 5 : 2} max={challenge.id === "order" ? 120 : 30} step={challenge.id === "order" ? 5 : 1}
                  ends={["quelques-uns", "beaucoup"]} onChange={(next) => set({ neighbours: next })} />
              )}
              {challenge.offers.includes("minDist") && (
                <Slider question={SPACING} value={knobs.minDist} output={fr(knobs.minDist, 2)} min={0} max={0.95} step={0.05} ends={["aucune", "large"]} onChange={(next) => set({ minDist: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "UMAP relie chaque point à ses voisins, puis cherche une carte où les points liés se retrouvent proches.",
            "Le nombre de voisins règle jusqu’où chaque point voit : trop faible, le graphe tombe en morceaux ; plus grand, la disposition d’ensemble a plus de chances de tenir.",
            "La distance minimale règle surtout le dessin : à zéro les points se tassent, plus haut ils s’écartent.",
            "Ni la taille des paquets, ni l’espace qui les sépare, ni les axes ne se lisent sans précaution.",
          ]}
          source={<>Au-delà des diapositives : la séance 6 d’Introduction to Machine Learning traite la PCA et les autoencodeurs, pas UMAP. Données simulées ; le calcul, réécrit en JavaScript pour votre navigateur, reprend les règles de la bibliothèque umap-learn.{" "}
            <Link to="/t-sne">Voir aussi t-SNE</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Dessiner un réseau d’amitiés : on note d’abord qui est proche de qui, puis on déplace les noms sur la feuille jusqu’à ce que les amis soient côte à côte.</p>
            <p>Chaque point mesure les distances à sa façon : son plus proche voisin compte toujours pour 1, et les suivants de moins en moins. Les zones serrées et les zones vides sont ainsi traitées de la même manière.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>w<sub>j|i</sub> = exp(−max(0, d<sub>ij</sub> − ρ<sub>i</sub>) / σ<sub>i</sub>)</>} name="le poids donné à un voisin" value={`σ = ${fr(scale.sigma, 3)}`} color={MINT} />
              <span>,</span>
              <Term expr={<>w<sub>ij</sub> = w<sub>j|i</sub> + w<sub>i|j</sub> − w<sub>j|i</sub> w<sub>i|j</sub></>} name="le lien entre deux points" value={`${graph.links.length} liens`} color={AMBER} />
              <span>,</span>
              <Term expr={<>v<sub>ij</sub> = 1 / (1 + a ‖y<sub>i</sub> − y<sub>j</sub>‖<sup>2b</sup>)</>} name="la force lue sur la carte" value={`a = ${fr(curve.a, 2)} ; b = ${fr(curve.b, 2)}`} color={SKY} />
            </div>
            <p>La carte est réglée pour que v ressemble à w. Chaque lien tire ses deux extrémités, d’autant plus souvent qu’il est fort ; à chaque fois, quelques points pris au hasard sont repoussés. La distance minimale ne change que a et b.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Un point a trois voisins, aux distances 1, 2 et 3, et se compte lui-même : quatre en tout. Le plus proche fixe ρ = 1. La largeur σ est choisie pour que les trois poids fassent en tout log₂ 4 = 2 : ici σ = {fr(HAND_SCALE.sigma, 2)}.</p>
            <div className="panel hand">
              <table className="fit" aria-label="Le calcul à la main">
                <thead><tr><th scope="col">voisin</th><th scope="col">distance</th><th scope="col">au-delà de ρ</th><th scope="col">poids</th></tr></thead>
                <tbody>
                  {HAND.map((d, i) => <tr key={d}><th scope="row">{"ABC"[i]}</th><td>{d}</td><td>{d - HAND_SCALE.rho}</td><td>{tenth(HAND_WEIGHTS[i])}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>Si B, de son côté, ne donne à ce point qu’un poids de {percent(BACK)}, le lien entre eux vaut {tenth(HAND_LINK)} : il suffit qu’un des deux tienne à l’autre pour que le lien compte.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>On lit souvent qu’UMAP garde mieux que t-SNE la disposition d’ensemble. Sur les données de cette fiche, ce n’est pas acquis : avec {OPENING.duel} voisins, la chaîne perd son ordre, et t-SNE garde davantage de voisins sur les trois jeux. Tant que le voisinage reste étroit, cet ordre change aussi beaucoup d’un tirage à l’autre.</p>
            <p>La carte dépend du nombre de voisins, du point de départ et du tirage. Essayez plusieurs réglages avant de croire un dessin.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
