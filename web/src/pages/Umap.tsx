import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { MapPlot, TwinMaps } from "../components/lab/tsneCharts";
import { GraphPlane } from "../components/lab/umapCharts";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { NEAR, PLANE, SHAPES, UNFOLD, type Shape } from "../lib/challenges/tsne";
import {
  duelRun, EPOCHS, EVERY, graphOf, layoutRun, OPENING, PERPLEXITY, trialRun, UMAP_CHALLENGES,
  type UmapChallenge, type UmapKnobs,
} from "../lib/challenges/umap";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { duelReading, graphReading, layoutReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { UmapLesson } from "./umap/Lesson";
import { UmapMemo } from "./umap/Memo";
import { FEW_MANY, groupColour, NARROW_WIDE, NEIGHBOURS, NONE_WIDE, percent } from "./umap/settings";
import { Origins } from "./umap/views";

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

const SPACING = tr("Quelle distance minimale demander ?", "What minimum distance should be asked for?");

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
    <FicheLayers to="/umap" title="UMAP" minutes={20}
      lead={tr("Relier chaque observation à ses voisines, puis chercher sur une feuille des positions où ces liens se retrouvent.", "Link each observation to its neighbors, then look for positions on a sheet where those links are found again.")}
      goals={[
        tr("décrire le graphe des voisins et dire quand il tombe en morceaux ;", "describe the neighbor graph and say when it falls into pieces;"),
        tr("dire ce que règlent le nombre de voisins et la distance minimale ;", "say what the number of neighbors and the minimum distance set;"),
        tr("comparer UMAP et t-SNE sans croire qu’un des deux gagne toujours.", "compare UMAP and t-SNE without believing that either one always wins."),
      ]}
      needs={[{ to: "/t-sne", name: "t-SNE" }]}
      lesson={(go) => <UmapLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()}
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
              <Slider question={tr("Combien de voisins relier face à t-SNE ?", "How many neighbors should be linked against t-SNE?")} value={duel} min={5} max={100} step={5} ends={NARROW_WIDE} onChange={setDuel} />
            </>
          )}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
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
      memo={() => <UmapMemo />} />
  );
}
