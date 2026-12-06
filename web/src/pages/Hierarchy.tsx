import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { GroupPlane, SideTree, Tree } from "../components/lab/hierarchyCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, GROUP_COLORS, MINT, MUTED, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  chainRun, DAYS, GROUPS, groupsOf, HIERARCHY_CHALLENGES, LINKAGE_NAMES, MERGING, SECTORS, shapeRun, shortRun, strayRun,
  type HierarchyChallenge, type HierarchyKnobs, type Period, type Shape,
} from "../lib/challenges/hierarchy";
import { agglomerate, cutAt, cutInto, distances, found, LINKAGES, members, mergeColours, type Linkage, type Merge } from "../lib/demos/hierarchy";
import { best, correlationSplit, manyStarts } from "../lib/demos/kmeans";
import { num, percentOf } from "../lib/format";
import { linkReading, mergeReading, stockReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LOCALE, tr } from "../lib/i18n";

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
const LINK_OPTIONS: [Linkage, string][] = [["single", tr("Simple", "Single")], ["complete", tr("Complet", "Complete")], ["average", tr("Moyen", "Average")], ["ward", "Ward"]];
const LINK_QUESTION = tr("Comment mesurer la distance entre deux groupes ?", "How should the distance between two groups be measured?");
const SHAPE_OPTIONS: [Shape, string][] = [["round", tr("Ronds", "Round")], ["long", tr("Allongés", "Elongated")], ["unequal", tr("Inégaux", "Unequal")]];
const SECTOR_COLORS = [SKY, AMBER, CORAL, MINT];
const STEPS = MERGING.points.length;
/** The tree of the stocks lies between these distances. */
const FROM = 0.8;
const TO = 1.25;

/** Four values on a single measure, merged by hand in the course sheet. */
const HAND = [0, 2, 5, 9.5];
const HAND_NAMES = ["A", "B", "C", "D"];
const HAND_DISTANCES = distances(HAND.map((v) => [v]));
const HAND_TREES = Object.fromEntries(LINKAGES.map((l) => [l, agglomerate(HAND_DISTANCES, l)])) as Record<Linkage, Merge[]>;
/** Between {A, B} and {C, D}, under each link. */
const PAIRS = [0, 1].flatMap((i) => [2, 3].map((j) => HAND_DISTANCES[i][j]));
const APART = {
  single: Math.min(...PAIRS),
  complete: Math.max(...PAIRS),
  average: PAIRS.reduce((a, b) => a + b, 0) / PAIRS.length,
  ward: Math.SQRT2 * ((HAND[2] + HAND[3]) / 2 - (HAND[0] + HAND[1]) / 2),
};

const percent = (v: number) => percentOf(v);
const orDash = (v: number) => (Number.isFinite(v) ? num(v, 2) : "—");
/** A number of any size, written out in full with three significant figures. */
const written = (v: number) => v.toLocaleString(LOCALE, { maximumSignificantDigits: 3 });
const listed = (names: string[]) => {
  if (names.length < 2) return names[0];
  const last = names[names.length - 1];
  const head = names.slice(0, -1).join(", ");
  return tr(`${head} et ${last}`, names.length > 2 ? `${head}, and ${last}` : `${head} and ${last}`);
};
const sizes = (labels: number[]) => Array.from({ length: Math.max(...labels) + 1 }, (_, g) => labels.filter((l) => l === g).length);
const colourOf = (group: number) => GROUP_COLORS[group % GROUP_COLORS.length];

/** What the second merge of the four values brings together, link by link. */
function secondMerges(): string {
  const groups = new Map<string, string[]>();
  for (const linkage of LINKAGES) {
    const together = listed(members(HAND_TREES[linkage], HAND.length + 1).sort((a, b) => a - b).map((i) => HAND_NAMES[i]));
    groups.set(together, [...(groups.get(together) ?? []), LINKAGE_NAMES[linkage]]);
  }
  return [...groups].map(([together, links]) => tr(`${together} avec le lien ${listed(links)}`, `${together} with the ${listed(links)} linkage`)).join(tr(" ; ", "; "));
}

/** The two closest members of the two groups of each merge made. */
function madeLinks(done: number): [number, number][] {
  const { points, merges } = MERGING;
  const d = distances(points);
  return merges.slice(0, done).map((m) => {
    const pairs = members(merges, m.a).flatMap((i) => members(merges, m.b).map((j): [number, number] => [i, j]));
    return pairs.reduce((a, b) => (d[b[0]][b[1]] < d[a[0]][a[1]] ? b : a));
  });
}

function SectorKey(): JSX.Element {
  return (
    <div className="legend">
      {SECTORS.returns.sectors.map((name, k) => <span key={name}><i style={{ background: SECTOR_COLORS[k] }} /><b>{name}</b></span>)}
    </div>
  );
}

function PeriodTree({ period, title }: { period: Period; title: string }): JSX.Element {
  const made = period.merges.length + 1 - period.returns.sectors.length;
  const highest = period.merges[period.merges.length - 1].height;
  return (
    <>
      <p className="muted small-text">{title}</p>
      <SideTree merges={period.merges} names={period.returns.names} from={0.4} to={Math.max(1.4, highest)}
        dots={period.returns.sector.map((s) => SECTOR_COLORS[s])} branch={(i) => (i < made ? TEXT : MUTED)} label={tr(`L’arbre des titres, ${title}`, `The tree of the stocks, ${title}`)} />
    </>
  );
}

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
    <ThreeMoments to="/classification-hierarchique" title={tr("Classification hiérarchique", "Hierarchical clustering")}
      lead={tr(
        "Partir de chaque observation seule et réunir, pas à pas, les deux groupes les plus proches. L’arbre obtenu donne ensuite autant de groupes qu’on veut.",
        "Start from each observation alone and join, step by step, the two closest groups. The resulting tree then gives as many groups as you want.",
      )}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "merge" ? (
            <p className="muted small-text">{tr("Les lettres du plan sont les feuilles de l’arbre. À chaque fusion, un trait relie les deux points les plus proches des groupes réunis.", "The letters on the plane are the leaves of the tree. At each merge, a line joins the two closest points of the groups joined.")}</p>
          ) : part === "linkage" ? (
            <>
              <Choice question={tr("Quelle forme ont les groupes ?", "What shape are the groups?")} value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
              <Choice question={LINK_QUESTION} value={linkage} options={LINK_OPTIONS} onChange={setLinkage} />
              <p className="muted small-text">{tr("Simple : les deux points les plus proches. Complet : les deux plus éloignés. Moyen : la moyenne de toutes les paires. Ward : la fusion qui disperse le moins les groupes.", "Single: the two closest points. Complete: the two farthest. Average: the mean of all pairs. Ward: the merge that spreads the groups least.")}</p>
            </>
          ) : (
            <Slider question={tr("À quelle distance couper l’arbre ?", "At what distance should the tree be cut?")} value={height} output={num(height, 2)} min={0.85} max={1.2} step={0.01}
              ends={tr(["bas : beaucoup de groupes", "haut : un seul"], ["low: many groups", "high: just one"])} onChange={setHeight} />
          )}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={HIERARCHY_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("linkage") && <Choice question={LINK_QUESTION} value={knobs.linkage} options={LINK_OPTIONS} onChange={(next) => set({ linkage: next })} />}
              {challenge.offers.includes("days") && (
                <Slider question={tr("Combien de jours de rendements observer ?", "How many days of returns should you observe?")} value={DAYS.indexOf(knobs.days)} output={tr(`${knobs.days} jours`, `${knobs.days} days`)}
                  min={0} max={DAYS.length - 1} ends={tr(["quelques semaines", "quatre ans"], ["a few weeks", "four years"])} onChange={(i) => set({ days: DAYS[i] })} />
              )}
              {challenge.offers.includes("groups") && (
                <Slider question={tr("En combien de groupes couper l’arbre ?", "Into how many groups should the tree be cut?")} value={knobs.groups} min={GROUPS.min} max={GROUPS.max}
                  ends={tr(["peu", "beaucoup"], ["few", "many"])} onChange={(next) => set({ groups: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "On part d’un groupe par observation et on réunit toujours les deux plus proches : l’arbre garde chaque fusion et sa distance.",
            "Le nombre de groupes se choisit après coup, en coupant l’arbre ; un grand saut de distance signale une coupe naturelle.",
            "Le lien change tout : le simple suit les formes allongées mais s’enchaîne au moindre pont, Ward et le complet préfèrent des groupes compacts.",
            "Un arbre se dessine toujours, même sur du bruit : vérifiez que les groupes reviennent sur d’autres données.",
          ], [
            "You start with one group per observation and always join the two closest: the tree keeps every merge and its distance.",
            "The number of groups is chosen afterward, by cutting the tree; a big jump in distance signals a natural cut.",
            "The linkage changes everything: single follows elongated shapes but chains together at the slightest bridge; Ward and complete prefer compact groups.",
            "A tree can always be drawn, even on noise: check that the groups come back on other data.",
          ])}
          source={tr(
            <>Au-delà des diapositives : la séance 6 d’Introduction to Machine Learning traite k-means, pas la classification hiérarchique ; elle mesure la même distance entre séries de rendements, qui ne dépend que de leur corrélation. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
              <Link to="/k-means">Voir aussi k-means</Link></>,
            <>Beyond the slides: session 6 of Introduction to Machine Learning covers k-means, not hierarchical clustering; it measures the same distance between return series, which depends only on their correlation. Simulated data, computed in JavaScript in your browser.{" "}
              <Link to="/k-means">See also k-means</Link></>,
          )}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("C’est un arbre de famille des observations. Les plus ressemblantes se réunissent les premières, puis les familles se réunissent entre elles, jusqu’à n’en faire qu’une.", "It is a family tree of the observations. The most alike are joined first, then the families join one another, until only one is left.")}</p>
            <p>{tr("Contrairement à k-means, rien n’est tiré au hasard et on ne donne pas le nombre de groupes au départ.", "Unlike k-means, nothing is drawn at random and you do not give the number of groups at the start.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <p>{tr(<>La distance entre les groupes G = {"{A, B}"} et H = {"{C, D}"} des quatre valeurs ci-dessous, selon le lien.</>, <>The distance between the groups G = {"{A, B}"} and H = {"{C, D}"} of the four values below, by linkage.</>)}</p>
            <div className="formula panel">
              <Term expr={<>min d(i, j)</>} name={tr("lien simple : la paire la plus proche", "single linkage: the closest pair")} value={written(APART.single)} color={SKY} />
              <span>,</span>
              <Term expr={<>max d(i, j)</>} name={tr("lien complet : la paire la plus éloignée", "complete linkage: the farthest pair")} value={written(APART.complete)} color={AMBER} />
              <span>,</span>
              <Term expr={<>{tr("moyenne", "mean")} d(i, j)</>} name={tr("lien moyen : toutes les paires", "average linkage: all the pairs")} value={written(APART.average)} color={MINT} />
              <span>,</span>
              <Term expr={<>√(2 n<sub>G</sub> n<sub>H</sub> / (n<sub>G</sub> + n<sub>H</sub>)) ‖μ<sub>G</sub> − μ<sub>H</sub>‖</>} name={tr("Ward : l’écart des centres, pesé par les effectifs", "Ward: the gap between the centers, weighted by the sizes")} value={written(APART.ward)} color={CORAL} />
            </div>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr("Quatre valeurs", "Four values")}{tr(" : ", ": ")}{HAND_NAMES.map((name, i) => `${name} = ${written(HAND[i])}`).join(", ")}. {tr("Voici la distance de chacune des trois fusions.", "Here is the distance of each of the three merges.")}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Le calcul à la main", "The calculation by hand")}>
                <thead><tr><th scope="col">{tr("lien", "linkage")}</th><th scope="col">{tr("1re", "1st")}</th><th scope="col">{tr("2e", "2nd")}</th><th scope="col">{tr("3e", "3rd")}</th></tr></thead>
                <tbody>
                  {LINKAGES.map((l) => <tr key={l}><th scope="row">{LINKAGE_NAMES[l]}</th>{HAND_TREES[l].map((m, i) => <td key={i}>{written(m.height)}</td>)}</tr>)}
                </tbody>
              </table>
            </div>
            <p>{tr("La première fusion réunit toujours A et B. La deuxième sépare les liens : elle donne ", "The first merge always joins A and B. The second tells the linkages apart: it gives ")}{secondMerges()}.</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("Une fusion n’est jamais défaite : une mauvaise réunion au début reste dans tout l’arbre. Et comme pour k-means, standardisez les variables, sinon l’unité la plus grande décide seule des distances.", "A merge is never undone: a bad merge early on stays in the whole tree. And as with k-means, standardize the features, otherwise the largest unit alone decides the distances.")}</p>
            <p>{tr("Le calcul compare toutes les paires : confortable pour quelques milliers d’observations, trop lourd pour des millions.", "The computation compares all pairs: comfortable for a few thousand observations, too heavy for millions.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
