import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { GroupPlane, SideTree, Tree } from "../components/lab/hierarchyCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { MUTED } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  chainRun, DAYS, GROUPS, groupsOf, HIERARCHY_CHALLENGES, MERGING, SECTORS, shapeRun, shortRun, strayRun,
  type HierarchyChallenge, type HierarchyKnobs, type Shape,
} from "../lib/challenges/hierarchy";
import { cutAt, cutInto, found, members, mergeColours, type Linkage } from "../lib/demos/hierarchy";
import { best, correlationSplit, manyStarts } from "../lib/demos/kmeans";
import { num } from "../lib/format";
import { linkReading, mergeReading, stockReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { tr } from "../lib/i18n";
import { HierarchyLesson } from "./hierarchy/Lesson";
import { HierarchyMemo } from "./hierarchy/Memo";
import {
  colourOf, DAYS_QUESTION, FROM, HEIGHT_QUESTION, LINK_OPTIONS, LINK_QUESTION, madeLinks, orDash, percent, SHAPE_OPTIONS, SHAPE_QUESTION, sizes, STEPS, TO,
} from "./hierarchy/settings";
import { PeriodTree, SectorKey } from "./hierarchy/views";

const PARTS = [
  { id: "merge", name: tr("Fusionner pas à pas", "Merge step by step") },
  { id: "linkage", name: tr("Choisir le lien", "Choose the linkage") },
  { id: "stocks", name: tr("L’arbre des secteurs", "The tree of sectors") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  merge: tr(
    "Chaque point part seul. À chaque pas, les deux groupes les plus proches fusionnent, et l’arbre garde la trace.",
    "Every point starts alone. At each step, the two closest groups merge, and the tree keeps the trace.",
  ),
  linkage: tr(
    "La distance entre deux groupes peut se mesurer de plusieurs façons : c’est le «\u00a0lien\u00a0». Changez-en sur trois formes de nuages.",
    "The distance between two groups can be measured in several ways: that is the “linkage”. Try different ones on three shapes of clouds.",
  ),
  stocks: tr(
    "Douze titres simulés, deux ans de rendements. Deux titres sont proches quand ils montent et baissent ensemble.",
    "Twelve simulated stocks, two years of returns. Two stocks are close when they rise and fall together.",
  ),
};
/** The chart of a broken tree. */
function Challenged({ challenge, knobs }: { challenge: HierarchyChallenge; knobs: HierarchyKnobs }): JSX.Element {
  if (challenge.id === "short") {
    const run = shortRun(knobs.days);
    return (
      <>
        <PeriodTree period={run.first} title={tr(`première période de ${knobs.days} jours`, `first period of ${knobs.days} days`)} />
        <PeriodTree period={run.second} title={tr(`une autre période de ${knobs.days} jours`, `another period of ${knobs.days} days`)} />
        <SectorKey />
        <p className="muted small-text">{tr("En clair, les fusions faites quand on garde quatre groupes. La pastille dit le vrai secteur, que l’arbre ne voit pas.", "In dark ink, the merges made when four groups are kept. The dot shows the true sector, which the tree cannot see.")}</p>
      </>
    );
  }
  const run = challenge.id === "chain" ? chainRun(knobs.linkage) : strayRun(knobs.groups);
  return (
    <>
      <GroupPlane points={run.cloud.points} colours={run.labels.map(colourOf)} label={tr("Les observations, colorées selon les groupes de l’arbre coupé", "The observations, colored by the groups of the cut tree")} />
      <p className="muted small-text">{tr("Une couleur par groupe, une fois l’arbre coupé.", "One color per group, once the tree is cut.")}{challenge.id === "stray" && tr(" Le lien utilisé est le lien moyen.", " The linkage used is average linkage.")}</p>
    </>
  );
}

export default function Hierarchy(): JSX.Element {
  useDocumentTitle(tr("Atlas — Classification hiérarchique", "Atlas — Hierarchical clustering"));

  const [part, setPart] = useState<Part>("merge");
  const [shape, setShape] = useState<Shape>("long");
  const [linkage, setLinkage] = useState<Linkage>("average");
  const [height, setHeight] = useState(0.9);
  const [broken, setBroken] = useState(() => untouched(HIERARCHY_CHALLENGES));
  const player = useStepper(7, STEPS, 800);

  const done = player.step - 1;
  const { points, names, merges } = MERGING;
  const colours = mergeColours(merges, done).map((c) => (c === null ? MUTED : colourOf(c)));

  const shaped = shapeRun(shape, linkage);
  const k = groupsOf(shaped.cloud);

  const { returns, merges: tree } = SECTORS;
  const left = cutAt(tree, height);
  const cut = cutInto(tree, left);
  const madeAtCut = tree.length + 1 - left;
  const grouped = sizes(cut);
  const firstLeaf = (merge: number) => members(tree, tree.length + 1 + merge)[0];

  const result = () => {
    if (part === "merge") {
      const last = done > 0 ? merges[done - 1].height : null;
      const next = done < merges.length ? merges[done].height : null;
      return (
        <ResultCard wide headline={[tr("Groupes restants", "Groups left"), String(STEPS - done)]}
          reading={mergeReading({ done, groups: STEPS - done, last: last ?? 0, next })}
          figures={[
            [tr("Fusions faites", "Merges made"), String(done)],
            [tr("Distance de la dernière fusion", "Distance of the last merge"), last === null ? "—" : num(last, 2)],
            [tr("Distance de la prochaine", "Distance of the next one"), next === null ? "—" : num(next, 2)],
          ]} />
      );
    }
    if (part === "linkage") {
      return (
        <ResultCard wide headline={[tr("Points dans le bon groupe", "Points in the right group"), percent(shaped.found)]} reading={linkReading({ linkage, found: shaped.found })}
          figures={[
            [tr("Groupes demandés", "Groups requested"), String(k)],
            [tr("k-means, pour comparer", "k-means, for comparison"), percent(found(best(manyStarts(shaped.cloud.points, k, 10)).labels, shaped.cloud.truth))],
            [tr("Taille des groupes", "Size of the groups"), sizes(shaped.labels).join(", ")],
          ]} />
      );
    }
    const split = correlationSplit(returns.series, cut);
    return (
      <ResultCard wide headline={[tr("Nombre de groupes", "Number of groups"), String(left)]}
        reading={stockReading({ groups: left, stocks: cut.length, sectors: left === returns.sectors.length && found(cut, returns.sector) === 1 })}
        figures={[
          [tr("Corrélation qui correspond à la coupe", "Correlation that matches the cut"), num(1 - (height * height) / 2, 2)],
          [tr("Corrélation moyenne dans un groupe", "Average correlation within a group"), orDash(split.within)],
          [tr("Corrélation moyenne entre les groupes", "Average correlation between groups"), orDash(split.between)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "merge") {
      return (
        <>
          <GroupPlane points={points} names={names} colours={colours} links={madeLinks(done)} label={tr("Les quatorze points et les groupes déjà formés", "The fourteen points and the groups already formed")} />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`${done} fusions sur ${merges.length}`, `${done} merges out of ${merges.length}`)} />
          <Tree merges={merges} names={names} done={done} colour={(leaf) => colours[leaf]} label={tr("L’arbre des fusions déjà faites", "The tree of the merges already made")} />
          <p className="muted small-text">{tr("En bas, l’arbre : la hauteur d’une fusion est la distance entre les deux groupes réunis (lien moyen).", "Below, the tree: the height of a merge is the distance between the two groups joined (average linkage).")}</p>
        </>
      );
    }
    if (part === "linkage") {
      return (
        <>
          <GroupPlane points={shaped.cloud.points} colours={shaped.labels.map(colourOf)} label={tr("Le nuage, coloré selon les groupes de l’arbre coupé", "The cloud, colored by the groups of the cut tree")} />
          <p className="muted small-text">{tr(
            <>L’arbre est coupé en {k} groupes, le vrai nombre. {shaped.cloud.points.length} observations simulées ; k-means est lancé dix fois et on garde le meilleur essai.</>,
            <>The tree is cut into {k} groups, the true number. {shaped.cloud.points.length} simulated observations; k-means is run ten times and the best attempt is kept.</>,
          )}</p>
        </>
      );
    }
    return (
      <>
        <SideTree merges={tree} names={returns.names} from={FROM} to={TO} cut={height}
          branch={(i) => (i < madeAtCut && grouped[cut[firstLeaf(i)]] > 1 ? colourOf(cut[firstLeaf(i)]) : MUTED)} label={tr("L’arbre des douze titres et la hauteur de coupe", "The tree of the twelve stocks and the cut height")} />
        <p className="muted small-text">{tr(
          "Distance entre deux titres : √(2 (1 − corrélation)), de 0 s’ils bougent exactement ensemble à 1,41 s’ils s’ignorent. Le trait pointillé coupe l’arbre ; chaque couleur est un groupe.",
          "Distance between two stocks: √(2 (1 − correlation)), from 0 if they move exactly together to 1.41 if they ignore each other. The dotted line cuts the tree; each color is a group.",
        )}</p>
      </>
    );
  };

  return (
    <FicheLayers to="/classification-hierarchique" title={tr("Classification hiérarchique", "Hierarchical clustering")} minutes={20}
      lead={tr(
        "Partir de chaque observation seule et réunir, pas à pas, les deux groupes les plus proches. L’arbre obtenu donne ensuite autant de groupes qu’on veut.",
        "Start from each observation alone and join, step by step, the two closest groups. The resulting tree then gives as many groups as you want.",
      )}
      goals={[
        tr("décrire comment l’arbre se construit en réunissant toujours les deux groupes les plus proches ;", "describe how the tree is built by always joining the two closest groups;"),
        tr("choisir le nombre de groupes après coup, en coupant l’arbre, et dire ce que change le lien ;", "choose the number of groups afterward, by cutting the tree, and say what the linkage changes;"),
        tr("savoir qu’un arbre se dessine même sur du bruit, et vérifier que les groupes tiennent.", "know that a tree can be drawn even on noise, and check that the groups hold."),
      ]}
      needs={[{ to: "/k-means", name: "k-means" }]}
      lesson={(go) => <HierarchyLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()}
          controls={part === "merge" ? (
            <p className="muted small-text">{tr("Les lettres du plan sont les feuilles de l’arbre. À chaque fusion, un trait relie les deux points les plus proches des groupes réunis.", "The letters on the plane are the leaves of the tree. At each merge, a line joins the two closest points of the groups joined.")}</p>
          ) : part === "linkage" ? (
            <>
              <Choice question={SHAPE_QUESTION} value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
              <Choice question={LINK_QUESTION} value={linkage} options={LINK_OPTIONS} onChange={setLinkage} />
              <p className="muted small-text">{tr("Simple : les deux points les plus proches. Complet : les deux plus éloignés. Moyen : la moyenne de toutes les paires. Ward : la fusion qui disperse le moins les groupes.", "Single: the two closest points. Complete: the two farthest. Average: the mean of all pairs. Ward: the merge that spreads the groups least.")}</p>
            </>
          ) : (
            <Slider question={HEIGHT_QUESTION} value={height} output={num(height, 2)} min={0.85} max={1.2} step={0.01}
              ends={tr(["bas : beaucoup de groupes", "haut : un seul"], ["low: many groups", "high: just one"])} onChange={setHeight} />
          )}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={HIERARCHY_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("linkage") && <Choice question={LINK_QUESTION} value={knobs.linkage} options={LINK_OPTIONS} onChange={(next) => set({ linkage: next })} />}
              {challenge.offers.includes("days") && (
                <Slider question={DAYS_QUESTION} value={DAYS.indexOf(knobs.days)} output={tr(`${knobs.days} jours`, `${knobs.days} days`)}
                  min={0} max={DAYS.length - 1} ends={tr(["quelques semaines", "quatre ans"], ["a few weeks", "four years"])} onChange={(i) => set({ days: DAYS[i] })} />
              )}
              {challenge.offers.includes("groups") && (
                <Slider question={tr("En combien de groupes couper l’arbre ?", "Into how many groups should the tree be cut?")} value={knobs.groups} min={GROUPS.min} max={GROUPS.max}
                  ends={tr(["peu", "beaucoup"], ["few", "many"])} onChange={(next) => set({ groups: next })} />
              )}
            </>
          )} />
      )}
      memo={() => <HierarchyMemo />} />
  );
}
