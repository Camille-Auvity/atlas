import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { cutRun, FIRST_NEIGHBOURS, GROUPS, graphRun, groupsIn, nearZero, NEIGHBOURS, percent, SPECTRAL_CHALLENGES, type Shape } from "../lib/challenges/spectral";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { linksReading, partitionReading, spectrumReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { SpectralLesson } from "./spectral/Lesson";
import { SpectralMemo } from "./spectral/Memo";
import { ASK, GROUPS_ENDS, GROUPS_Q, METHOD_OPTIONS, METHOD_Q, NEIGHBOURS_ENDS, NEIGHBOURS_Q, PARTS, SHAPE_OPTIONS, SHAPE_Q, type Method, type Part } from "./spectral/settings";
import { Challenged, CutStage, GraphStage, SpectrumStage } from "./spectral/views";

/** A slider that walks a list of round values. */
const walk = (question: string, list: number[], value: number, ends: [string, string], onChange: (next: number) => void) => (
  <Slider question={question} value={list.indexOf(value)} output={String(value)} min={0} max={list.length - 1} ends={ends} onChange={(i) => onChange(list[i])} />
);

export default function SpectralClustering(): JSX.Element {
  useDocumentTitle(tr("Atlas — Clustering spectral", "Atlas — Spectral clustering"));

  const [part, setPart] = useState<Part>("graph");
  const [shape, setShape] = useState<Shape>("rings");
  const [neighbours, setNeighbours] = useState(FIRST_NEIGHBOURS);
  const [method, setMethod] = useState<Method>("spectral");
  const [asked, setAsked] = useState<number | null>(null);
  const [broken, setBroken] = useState(() => untouched(SPECTRAL_CHALLENGES));

  const groups = groupsIn(shape);
  const g = graphRun(shape, neighbours);
  const c = cutRun(shape, neighbours, asked ?? groups);

  const result = () => {
    if (part === "graph") {
      return (
        <ResultCard wide headline={[tr("Poids qui relie deux groupes", "Weight that joins two groups"), percent(g.cross, 1)]}
          reading={linksReading({ neighbours, pieces: g.pieces, groups, cross: g.cross })}
          figures={[
            [tr("Morceaux du graphe", "Pieces of the graph"), String(g.pieces)],
            [tr("Groupes réels", "Real groups"), String(groups)],
            [tr("Liens", "Links"), String(g.count)],
          ]} />
      );
    }
    if (part === "spectrum") {
      const near = nearZero(g.values);
      return (
        <ResultCard wide headline={[tr("Valeurs propres presque nulles", "Almost null eigenvalues"), String(near)]}
          reading={spectrumReading({ near, groups, suggested: g.suggested })}
          figures={[
            [tr("Groupes réels", "Real groups"), String(groups)],
            [tr("Groupes suggérés par le plus grand saut", "Groups suggested by the largest jump"), String(g.suggested)],
            [tr("Première valeur propre non nulle", "First non-null eigenvalue"), num(g.values[Math.max(near, 1)], 3)],
          ]} />
      );
    }
    const score = method === "spectral" ? c.right : c.plain;
    return (
      <ResultCard wide headline={[tr("Points bien regroupés", "Points rightly grouped"), percent(score)]}
        reading={partitionReading({ right: c.right, plain: c.plain, neighbours, pieces: g.pieces, groups, asked: asked ?? groups })}
        figures={[
          [tr("Clustering spectral", "Spectral clustering"), percent(c.right)],
          [tr("k-means sur les points", "k-means on the points"), percent(c.plain)],
          [tr("Coupe normalisée : spectral, k-means", "Normalised cut: spectral, k-means"), `${num(c.cut, 3)} ; ${num(c.plainCut, 3)}`],
        ]} />
    );
  };

  return (
    <FicheLayers to="/clustering-spectral" title={tr("Clustering spectral", "Spectral clustering")} minutes={20}
      lead={tr("Des groupes reconnus à ce qu’on passe de voisin en voisin sans les quitter, pas à la distance à un centre : un graphe des plus proches voisins, coupé là où il tient le moins.", "Groups recognised by the fact that you move from neighbour to neighbour without leaving them, not by the distance to a centre: a graph of the nearest neighbours, cut where it holds the least.")}
      goals={[
        tr("comprendre pourquoi k-means coupe en deux un anneau ou un croissant, et ce que le graphe de voisins change ;", "understand why k-means cuts a ring or a crescent in two, and what the graph of neighbours changes;"),
        tr("lire les valeurs propres du graphe, qui comptent ses morceaux presque séparés, et le placement des points sur les vecteurs propres ;", "read the eigenvalues of the graph, which count its nearly separate pieces, and the placement of the points on the eigenvectors;"),
        tr("régler le nombre de voisins, entre un graphe en miettes et un graphe qui relie tout.", "set the number of neighbours, between a graph in crumbs and a graph that links everything."),
      ]}
      needs={[{ to: "/k-means", name: "k-means" }, { to: "/umap", name: "UMAP" }]}
      lesson={(go) => <SpectralLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()}
          controls={(
            <>
              <Choice question={SHAPE_Q} value={shape} options={SHAPE_OPTIONS} onChange={(s) => { setShape(s); setAsked(null); }} />
              {walk(NEIGHBOURS_Q, NEIGHBOURS, neighbours, NEIGHBOURS_ENDS, setNeighbours)}
              {part === "groups" && <Choice question={METHOD_Q} value={method} options={METHOD_OPTIONS} onChange={setMethod} />}
              {part === "groups" && walk(GROUPS_Q, GROUPS, asked ?? groups, GROUPS_ENDS, (k) => setAsked(k === groups ? null : k))}
            </>
          )}>
          {part === "graph" ? <GraphStage shape={shape} neighbours={neighbours} />
            : part === "spectrum" ? <SpectrumStage shape={shape} neighbours={neighbours} />
              : <CutStage shape={shape} neighbours={neighbours} k={asked ?? groups} method={method} />}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={SPECTRAL_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("neighbours") && walk(NEIGHBOURS_Q, NEIGHBOURS, knobs.neighbours, NEIGHBOURS_ENDS, (n) => set({ neighbours: n }))}
              {challenge.offers.includes("groups") && walk(GROUPS_Q, GROUPS, knobs.groups, GROUPS_ENDS, (k) => set({ groups: k }))}
            </>
          )} />
      )}
      memo={() => <SpectralMemo />} />
  );
}
