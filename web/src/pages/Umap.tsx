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
import { num, percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { duelReading, graphReading, layoutReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "graph", name: tr("Le graphe des voisins", "The neighbor graph") },
  { id: "layout", name: tr("La carte se dispose", "The map lays itself out") },
  { id: "duel", name: tr("Face à t-SNE", "Against t-SNE") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  graph: tr(
    "UMAP commence par relier chaque observation à ses voisines, d’un lien d’autant plus faible qu’elles sont loin. Touchez un point du plan.",
    "UMAP starts by linking each observation to its neighbors, with a link that is weaker the farther they are. Touch a point on the plane.",
  ),
  layout: tr(
    "Cinq groupes décrits par dix variables. La carte cherche des positions où les points liés se retrouvent proches, et les autres à l’écart.",
    "Five groups described by ten features. The map looks for positions where linked points end up close, and the others apart.",
  ),
  duel: tr(
    "Les mêmes observations, aplaties par deux méthodes qui regardent toutes deux les voisins.",
    "The same observations, flattened by two methods that both look at the neighbors.",
  ),
};
const SHAPE_OPTIONS: [Shape, string][] = [["ten", tr("Dix groupes", "Ten groups")], ["ball", tr("Boule creuse", "Hollow ball")], ["chain", tr("Groupes alignés", "Lined-up groups")]];
const SHAPE_NOTES: Record<Shape, string> = {
  ten: tr("Dix groupes décrits par dix variables.", "Ten groups described by ten features."),
  ball: tr("Trois variables : une boule de points au centre d’une sphère creuse.", "Three features: a ball of points at the center of a hollow sphere."),
  chain: tr("Cinq groupes décrits par dix variables, alignés dans l’ordre de leurs numéros.", "Five groups described by ten features, lined up in the order of their numbers."),
};

const percent = (v: number) => percentOf(v);
const tenth = (v: number) => percentOf(v, 1);
const groupColour = (truth: number[]) => (i: number) => GROUP_COLORS[truth[i] % GROUP_COLORS.length];

/** A point with three neighbours at distances 1, 2 and 3, weighed in the course sheet; four are counted, itself included. */
const HAND = [1, 2, 3];
const HAND_SCALE = localScale(HAND, Math.log2(HAND.length + 1));
const HAND_WEIGHTS = HAND.map((d) => Math.exp(-(d - HAND_SCALE.rho) / HAND_SCALE.sigma));
/** What the second neighbour gives back, to join both ways into one link. */
const BACK = 0.3;
const HAND_LINK = HAND_WEIGHTS[1] + BACK - HAND_WEIGHTS[1] * BACK;

const FEW_MANY = tr<[string, string]>(["quelques-uns", "beaucoup"], ["a few", "many"]);
const NONE_WIDE = tr<[string, string]>(["aucune", "large"], ["none", "wide"]);
const NEIGHBOURS = tr("Combien de voisins relier à chaque point ?", "How many neighbors should be linked to each point?");
const SPACING = tr("Quelle distance minimale demander ?", "What minimum distance should be asked for?");

function Origins(): JSX.Element {
  return <p className="muted small-text">{tr("Une couleur par groupe d’origine, qu’UMAP ne connaît pas. La carte n’a ni axes ni unités : elle est recadrée à sa taille.", "One color per original group, which UMAP does not know. The map has no axes or units: it is rescaled to fit.")}</p>;
}

/** The map of a broken run. */
function Challenged({ challenge, knobs }: { challenge: UmapChallenge; knobs: UmapKnobs }): JSX.Element {
  const { cloud, map } = trialRun(challenge.id, knobs);
  return (
    <>
      <MapPlot map={map} colour={groupColour(cloud.truth)} groups={challenge.id === "order" ? cloud.truth : undefined} label={tr("La carte obtenue avec ces réglages", "The map obtained with these settings")} />
      <Origins />
      {challenge.id === "crumbs" && <p className="muted small-text">{tr("Les paquets sont comptés sur la carte elle-même, par DBSCAN.", "The clumps are counted on the map itself, by DBSCAN.")}</p>}
      {challenge.id === "piled" && <p className="muted small-text">{tr("Le rayon d’un paquet est la distance typique de ses points à son centre, dans les unités de la carte, celles de la distance minimale. Le dessin, lui, est recadré à sa taille.", "The radius of a clump is the typical distance from its points to its center, in map units, those of the minimum distance. The drawing itself is rescaled to fit.")}</p>}
      {challenge.id === "order" && <p className="muted small-text">{tr("Au départ, les groupes 1 à 5 sont alignés dans cet ordre, à égale distance. La carte dessinée est celle du tirage médian.", "At the start, groups 1 to 5 are lined up in that order, at equal distances. The map drawn is that of the median draw.")}</p>}
    </>
  );
}

export default function Umap(): JSX.Element {
  useDocumentTitle(tr("Atlas — UMAP", "Atlas — UMAP"));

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
        <ResultCard wide headline={[tr("Morceaux du graphe", "Pieces of the graph"), String(graph.pieces)]} reading={graphReading({ pieces: graph.pieces })}
          figures={[
            [tr("Liens du graphe", "Links in the graph"), String(graph.links.length)],
            [tr("Distance à son plus proche voisin (ρ)", "Distance to its nearest neighbor (ρ)"), num(scale.rho, 3)],
            [tr("Largeur au-delà (σ)", "Width beyond it (σ)"), num(scale.sigma, 3)],
          ]} />
      );
    }
    if (part === "layout") {
      const run = layoutRun(neighbours, minDist);
      return (
        <ResultCard wide headline={[tr(`Voisins gardés (sur ${NEAR})`, `Neighbors kept (out of ${NEAR})`), percent(run.frames[player.step - 1].kept)]} reading={layoutReading({ epoch, last: EPOCHS })}
          figures={[[tr("Itération", "Iteration"), String(epoch)], [tr("Morceaux du graphe", "Pieces of the graph"), String(run.pieces)]]} />
      );
    }
    const run = duelRun(shape, duel);
    const orders: [string, string][] = run.order ? [[tr("Ordre des groupes, UMAP", "Order of the groups, UMAP"), num(run.order.umap, 2)], [tr("Ordre des groupes, t-SNE", "Order of the groups, t-SNE"), num(run.order.tsne, 2)]] : [];
    return (
      <ResultCard wide headline={[tr("Voisins gardés par UMAP", "Neighbors kept by UMAP"), percent(run.kept.umap)]} reading={duelReading({ shape, kept: run.kept, order: run.order?.umap ?? null })}
        figures={[[tr("Gardés par t-SNE", "Kept by t-SNE"), percent(run.kept.tsne)], ...orders]} />
    );
  };

  const chart = () => {
    if (part === "graph") {
      return (
        <>
          <GraphPlane points={PLANE.points} links={graph.links} piece={graph.piece} at={looked} onSelect={setLooked}
            label={tr("Le graphe des voisins, chaque lien d’autant plus marqué qu’il est fort", "The neighbor graph, each link drawn bolder the stronger it is")} />
          <p className="muted small-text">{tr("En encre (la couleur du texte), le point regardé et ses liens. Une couleur par morceau du graphe. Le point lui-même compte parmi ses voisins.", "In ink (the text color), the point being looked at and its links. One color per piece of the graph. The point itself counts among its neighbors.")}</p>
        </>
      );
    }
    if (part === "layout") {
      return (
        <>
          <MapPlot map={layoutRun(neighbours, minDist).frames[player.step - 1].points} colour={groupColour(UNFOLD.truth)} label={tr("La carte en train de se disposer", "The map laying itself out")} />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`${epoch} sur ${EPOCHS}`, `${epoch} of ${EPOCHS}`)} />
          <Origins />
        </>
      );
    }
    const run = duelRun(shape, duel);
    return (
      <>
        <TwinMaps maps={[{ title: "UMAP", map: run.umap }, { title: tr(`t-SNE, perplexité ${PERPLEXITY}`, `t-SNE, perplexity ${PERPLEXITY}`), map: run.tsne }]} colour={groupColour(run.cloud.truth)}
          groups={shape === "chain" ? SHAPES.chain.truth : undefined} label={tr("Les mêmes observations sur la carte d’UMAP et sur celle de t-SNE", "The same observations on the UMAP map and on the t-SNE map")} />
        <p className="muted small-text">{SHAPE_NOTES[shape]} {tr("Un seul tirage par réglage : l’ordre entre les groupes peut beaucoup changer de l’un à l’autre.", "Only one draw per setting: the order between the groups can change a lot from one to the next.")}</p>
        <Origins />
      </>
    );
  };

  return (
    <ThreeMoments to="/umap" title="UMAP"
      lead={tr("Relier chaque observation à ses voisines, puis chercher sur une feuille des positions où ces liens se retrouvent.", "Link each observation to its neighbors, then look for positions on a sheet where those links are found again.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "graph" ? (
            <>
              <Slider question={tr("Quel point regarder ?", "Which point should you look at?")} value={looked + 1} min={1} max={PLANE.points.length} onChange={(n) => setLooked(n - 1)} />
              <Slider question={tr("Combien de voisins compter pour chaque point ?", "How many neighbors should be counted for each point?")} value={reach} min={3} max={30} ends={FEW_MANY} onChange={setReach} />
            </>
          ) : part === "layout" ? (
            <>
              <Slider question={NEIGHBOURS} value={neighbours} min={3} max={50} ends={FEW_MANY} onChange={setNeighbours} />
              <Slider question={tr("Quelle distance minimale laisser sur la carte ?", "What minimum distance should be left on the map?")} value={minDist} output={num(minDist, 2)} min={0} max={0.95} step={0.05} ends={NONE_WIDE} onChange={setMinDist} />
            </>
          ) : (
            <>
              <Choice question={tr("Quelles observations aplatir ?", "Which observations should be flattened?")} value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
              <Slider question={tr("Combien de voisins relier face à t-SNE ?", "How many neighbors should be linked against t-SNE?")} value={duel} min={5} max={100} step={5} ends={tr<[string, string]>(["voisinage étroit", "voisinage large"], ["narrow neighborhood", "wide neighborhood"])} onChange={setDuel} />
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
                  ends={FEW_MANY} onChange={(next) => set({ neighbours: next })} />
              )}
              {challenge.offers.includes("minDist") && (
                <Slider question={SPACING} value={knobs.minDist} output={num(knobs.minDist, 2)} min={0} max={0.95} step={0.05} ends={NONE_WIDE} onChange={(next) => set({ minDist: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "UMAP relie chaque point à ses voisins, puis cherche une carte où les points liés se retrouvent proches.",
            "Le nombre de voisins règle jusqu’où chaque point voit : trop faible, le graphe tombe en morceaux ; plus grand, la disposition d’ensemble a plus de chances de tenir.",
            "La distance minimale règle surtout le dessin : à zéro les points se tassent, plus haut ils s’écartent.",
            "Ni la taille des paquets, ni l’espace qui les sépare, ni les axes ne se lisent sans précaution.",
          ], [
            "UMAP links each point to its neighbors, then looks for a map where the linked points end up close.",
            "The number of neighbors sets how far each point sees: too few and the graph falls into pieces; more, and the overall layout has a better chance of holding.",
            "The minimum distance mostly sets the look of the drawing: at zero the points pack together, higher they spread apart.",
            "Neither the size of the clumps, nor the space between them, nor the axes can be read without caution.",
          ])}
          source={tr(
            <>Au-delà des diapositives : la séance 6 d’Introduction to Machine Learning traite la PCA et les autoencodeurs, pas UMAP. Données simulées ; le calcul, réécrit en JavaScript pour votre navigateur, reprend les règles de la bibliothèque umap-learn.{" "}
              <Link to="/t-sne">Voir aussi t-SNE</Link></>,
            <>Beyond the slides: session 6 of Introduction to Machine Learning covers PCA and autoencoders, not UMAP. Simulated data; the computation, rewritten in JavaScript for your browser, follows the rules of the umap-learn library.{" "}
              <Link to="/t-sne">See also t-SNE</Link></>,
          )}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Dessiner un réseau d’amitiés : on note d’abord qui est proche de qui, puis on déplace les noms sur la feuille jusqu’à ce que les amis soient côte à côte.", "Think of drawing a network of friendships: first you note who is close to whom, then you move the names around on the sheet until friends sit side by side.")}</p>
            <p>{tr("Chaque point mesure les distances à sa façon : son plus proche voisin compte toujours pour 1, et les suivants de moins en moins. Les zones serrées et les zones vides sont ainsi traitées de la même manière.", "Each point measures distances in its own way: its nearest neighbor always counts for 1, and the next ones less and less. Crowded areas and empty areas are thus treated the same way.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>w<sub>j|i</sub> = exp(−max(0, d<sub>ij</sub> − ρ<sub>i</sub>) / σ<sub>i</sub>)</>} name={tr("le poids donné à un voisin", "the weight given to a neighbor")} value={`σ = ${num(scale.sigma, 3)}`} color={MINT} />
              <span>,</span>
              <Term expr={<>w<sub>ij</sub> = w<sub>j|i</sub> + w<sub>i|j</sub> − w<sub>j|i</sub> w<sub>i|j</sub></>} name={tr("le lien entre deux points", "the link between two points")} value={tr(`${graph.links.length} liens`, `${graph.links.length} links`)} color={AMBER} />
              <span>,</span>
              <Term expr={<>v<sub>ij</sub> = 1 / (1 + a ‖y<sub>i</sub> − y<sub>j</sub>‖<sup>2b</sup>)</>} name={tr("la force lue sur la carte", "the strength read on the map")} value={`a = ${num(curve.a, 2)} ; b = ${num(curve.b, 2)}`} color={SKY} />
            </div>
            <p>{tr("La carte est réglée pour que v ressemble à w. Chaque lien tire ses deux extrémités, d’autant plus souvent qu’il est fort ; à chaque fois, quelques points pris au hasard sont repoussés. La distance minimale ne change que a et b.", "The map is tuned so that v resembles w. Each link pulls its two ends together, more often the stronger it is; each time, a few randomly picked points are pushed away. The minimum distance only changes a and b.")}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr(<>Un point a trois voisins, aux distances 1, 2 et 3, et se compte lui-même : quatre en tout. Le plus proche fixe ρ = 1. La largeur σ est choisie pour que les trois poids fassent en tout log₂ 4 = 2 : ici σ = {num(HAND_SCALE.sigma, 2)}.</>, <>A point has three neighbors, at distances 1, 2 and 3, and counts itself: four in all. The nearest fixes ρ = 1. The width σ is chosen so that the three weights add up to log₂ 4 = 2: here σ = {num(HAND_SCALE.sigma, 2)}.</>)}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Le calcul à la main", "The calculation by hand")}>
                <thead><tr><th scope="col">{tr("voisin", "neighbor")}</th><th scope="col">distance</th><th scope="col">{tr("au-delà de ρ", "beyond ρ")}</th><th scope="col">{tr("poids", "weight")}</th></tr></thead>
                <tbody>
                  {HAND.map((d, i) => <tr key={d}><th scope="row">{"ABC"[i]}</th><td>{d}</td><td>{d - HAND_SCALE.rho}</td><td>{tenth(HAND_WEIGHTS[i])}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>{tr(<>Si B, de son côté, ne donne à ce point qu’un poids de {percent(BACK)}, le lien entre eux vaut {tenth(HAND_LINK)} : il suffit qu’un des deux tienne à l’autre pour que le lien compte.</>, <>If B, for its part, gives this point a weight of only {percent(BACK)}, the link between them is worth {tenth(HAND_LINK)}: it is enough for either one to care about the other for the link to count.</>)}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr(<>On lit souvent qu’UMAP garde mieux que t-SNE la disposition d’ensemble. Sur les données de cette fiche, ce n’est pas acquis : avec {OPENING.duel} voisins, la chaîne perd son ordre, et t-SNE garde davantage de voisins sur les trois jeux. Tant que le voisinage reste étroit, cet ordre change aussi beaucoup d’un tirage à l’autre.</>, <>You often read that UMAP preserves the overall layout better than t-SNE. On the data of this entry, that is not a given: with {OPENING.duel} neighbors, the chain loses its order, and t-SNE keeps more neighbors on all three datasets. As long as the neighborhood stays narrow, that order also changes a lot from one draw to the next.</>)}</p>
            <p>{tr("La carte dépend du nombre de voisins, du point de départ et du tirage. Essayez plusieurs réglages avant de croire un dessin.", "The map depends on the number of neighbors, the starting point and the draw. Try several settings before believing a drawing.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
