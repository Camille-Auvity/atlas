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
import { fr } from "../lib/format";
import { linkReading, mergeReading, stockReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "merge", name: "Fusionner pas à pas" }, { id: "linkage", name: "Choisir le lien" }, { id: "stocks", name: "L’arbre des secteurs" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  merge: "Chaque point part seul. À chaque pas, les deux groupes les plus proches fusionnent, et l’arbre garde la trace.",
  linkage: "La distance entre deux groupes peut se mesurer de plusieurs façons : c’est le «\u00a0lien\u00a0». Changez-en sur trois formes de nuages.",
  stocks: "Douze titres simulés, deux ans de rendements. Deux titres sont proches quand ils montent et baissent ensemble.",
};
const LINK_OPTIONS: [Linkage, string][] = [["single", "Simple"], ["complete", "Complet"], ["average", "Moyen"], ["ward", "Ward"]];
const LINK_QUESTION = "Comment mesurer la distance entre deux groupes ?";
const SHAPE_OPTIONS: [Shape, string][] = [["round", "Ronds"], ["long", "Allongés"], ["unequal", "Inégaux"]];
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

const percent = (v: number) => `${fr(v * 100, 0)} %`;
const orDash = (v: number) => (Number.isFinite(v) ? fr(v, 2) : "—");
/** A number of any size, written out in full with three significant figures. */
const written = (v: number) => v.toLocaleString("fr-FR", { maximumSignificantDigits: 3 });
const listed = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} et ${names[names.length - 1]}` : names[0]);
const sizes = (labels: number[]) => Array.from({ length: Math.max(...labels) + 1 }, (_, g) => labels.filter((l) => l === g).length);
const colourOf = (group: number) => GROUP_COLORS[group % GROUP_COLORS.length];

/** What the second merge of the four values brings together, link by link. */
function secondMerges(): string {
  const groups = new Map<string, string[]>();
  for (const linkage of LINKAGES) {
    const together = listed(members(HAND_TREES[linkage], HAND.length + 1).sort((a, b) => a - b).map((i) => HAND_NAMES[i]));
    groups.set(together, [...(groups.get(together) ?? []), LINKAGE_NAMES[linkage]]);
  }
  return [...groups].map(([together, links]) => `${together} avec le lien ${listed(links)}`).join(" ; ");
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
        dots={period.returns.sector.map((s) => SECTOR_COLORS[s])} branch={(i) => (i < made ? TEXT : MUTED)} label={`L’arbre des titres, ${title}`} />
    </>
  );
}

/** The chart of a broken tree. */
function Challenged({ challenge, knobs }: { challenge: HierarchyChallenge; knobs: HierarchyKnobs }): JSX.Element {
  if (challenge.id === "short") {
    const run = shortRun(knobs.days);
    return (
      <>
        <PeriodTree period={run.first} title={`première période de ${knobs.days} jours`} />
        <PeriodTree period={run.second} title={`une autre période de ${knobs.days} jours`} />
        <SectorKey />
        <p className="muted small-text">En clair, les fusions faites quand on garde quatre groupes. La pastille dit le vrai secteur, que l’arbre ne voit pas.</p>
      </>
    );
  }
  const run = challenge.id === "chain" ? chainRun(knobs.linkage) : strayRun(knobs.groups);
  return (
    <>
      <GroupPlane points={run.cloud.points} colours={run.labels.map(colourOf)} label="Les observations, colorées selon les groupes de l’arbre coupé" />
      <p className="muted small-text">Une couleur par groupe, une fois l’arbre coupé.{challenge.id === "stray" && " Le lien utilisé est le lien moyen."}</p>
    </>
  );
}

export default function Hierarchy(): JSX.Element {
  useDocumentTitle("Atlas — Classification hiérarchique");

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
        <ResultCard wide headline={["Groupes restants", String(STEPS - done)]}
          reading={mergeReading({ done, groups: STEPS - done, last: last ?? 0, next })}
          figures={[
            ["Fusions faites", String(done)],
            ["Distance de la dernière fusion", last === null ? "—" : fr(last, 2)],
            ["Distance de la prochaine", next === null ? "—" : fr(next, 2)],
          ]} />
      );
    }
    if (part === "linkage") {
      return (
        <ResultCard wide headline={["Points dans le bon groupe", percent(shaped.found)]} reading={linkReading({ linkage, found: shaped.found })}
          figures={[
            ["Groupes demandés", String(k)],
            ["k-means, pour comparer", percent(found(best(manyStarts(shaped.cloud.points, k, 10)).labels, shaped.cloud.truth))],
            ["Taille des groupes", sizes(shaped.labels).join(", ")],
          ]} />
      );
    }
    const split = correlationSplit(returns.series, cut);
    return (
      <ResultCard wide headline={["Nombre de groupes", String(left)]}
        reading={stockReading({ groups: left, stocks: cut.length, sectors: left === returns.sectors.length && found(cut, returns.sector) === 1 })}
        figures={[
          ["Corrélation qui correspond à la coupe", fr(1 - (height * height) / 2, 2)],
          ["Corrélation moyenne dans un groupe", orDash(split.within)],
          ["Corrélation moyenne entre les groupes", orDash(split.between)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "merge") {
      return (
        <>
          <GroupPlane points={points} names={names} colours={colours} links={madeLinks(done)} label="Les quatorze points et les groupes déjà formés" />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={`${done} fusions sur ${merges.length}`} />
          <Tree merges={merges} names={names} done={done} colour={(leaf) => colours[leaf]} label="L’arbre des fusions déjà faites" />
          <p className="muted small-text">En bas, l’arbre : la hauteur d’une fusion est la distance entre les deux groupes réunis (lien moyen).</p>
        </>
      );
    }
    if (part === "linkage") {
      return (
        <>
          <GroupPlane points={shaped.cloud.points} colours={shaped.labels.map(colourOf)} label="Le nuage, coloré selon les groupes de l’arbre coupé" />
          <p className="muted small-text">L’arbre est coupé en {k} groupes, le vrai nombre. {shaped.cloud.points.length} observations simulées ; k-means est lancé dix fois et on garde le meilleur essai.</p>
        </>
      );
    }
    return (
      <>
        <SideTree merges={tree} names={returns.names} from={FROM} to={TO} cut={height}
          branch={(i) => (i < madeAtCut && grouped[cut[firstLeaf(i)]] > 1 ? colourOf(cut[firstLeaf(i)]) : MUTED)} label="L’arbre des douze titres et la hauteur de coupe" />
        <p className="muted small-text">Distance entre deux titres : √(2 (1 − corrélation)), de 0 s’ils bougent exactement ensemble à 1,41 s’ils s’ignorent. Le trait pointillé coupe l’arbre ; chaque couleur est un groupe.</p>
      </>
    );
  };

  return (
    <ThreeMoments to="/classification-hierarchique" title="Classification hiérarchique"
      lead="Partir de chaque observation seule et réunir, pas à pas, les deux groupes les plus proches. L’arbre obtenu donne ensuite autant de groupes qu’on veut."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "merge" ? (
            <p className="muted small-text">Les lettres du plan sont les feuilles de l’arbre. À chaque fusion, un trait relie les deux points les plus proches des groupes réunis.</p>
          ) : part === "linkage" ? (
            <>
              <Choice question="Quelle forme ont les groupes ?" value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
              <Choice question={LINK_QUESTION} value={linkage} options={LINK_OPTIONS} onChange={setLinkage} />
              <p className="muted small-text">Simple : les deux points les plus proches. Complet : les deux plus éloignés. Moyen : la moyenne de toutes les paires. Ward : la fusion qui disperse le moins les groupes.</p>
            </>
          ) : (
            <Slider question="À quelle distance couper l’arbre ?" value={height} output={fr(height, 2)} min={0.85} max={1.2} step={0.01}
              ends={["bas : beaucoup de groupes", "haut : un seul"]} onChange={setHeight} />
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
                <Slider question="Combien de jours de rendements observer ?" value={DAYS.indexOf(knobs.days)} output={`${knobs.days} jours`}
                  min={0} max={DAYS.length - 1} ends={["quelques semaines", "quatre ans"]} onChange={(i) => set({ days: DAYS[i] })} />
              )}
              {challenge.offers.includes("groups") && (
                <Slider question="En combien de groupes couper l’arbre ?" value={knobs.groups} min={GROUPS.min} max={GROUPS.max}
                  ends={["peu", "beaucoup"]} onChange={(next) => set({ groups: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "On part d’un groupe par observation et on réunit toujours les deux plus proches : l’arbre garde chaque fusion et sa distance.",
            "Le nombre de groupes se choisit après coup, en coupant l’arbre ; un grand saut de distance signale une coupe naturelle.",
            "Le lien change tout : le simple suit les formes allongées mais s’enchaîne au moindre pont, Ward et le complet préfèrent des groupes compacts.",
            "Un arbre se dessine toujours, même sur du bruit : vérifiez que les groupes reviennent sur d’autres données.",
          ]}
          source={<>Au-delà des diapositives : la séance 6 d’Introduction to Machine Learning traite k-means, pas la classification hiérarchique ; elle mesure la même distance entre séries de rendements, qui ne dépend que de leur corrélation. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/k-means">Voir aussi k-means</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>C’est un arbre de famille des observations. Les plus ressemblantes se réunissent les premières, puis les familles se réunissent entre elles, jusqu’à n’en faire qu’une.</p>
            <p>Contrairement à k-means, rien n’est tiré au hasard et on ne donne pas le nombre de groupes au départ.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <p>La distance entre les groupes G = {"{A, B}"} et H = {"{C, D}"} des quatre valeurs ci-dessous, selon le lien.</p>
            <div className="formula panel">
              <Term expr={<>min d(i, j)</>} name="lien simple : la paire la plus proche" value={written(APART.single)} color={SKY} />
              <span>,</span>
              <Term expr={<>max d(i, j)</>} name="lien complet : la paire la plus éloignée" value={written(APART.complete)} color={AMBER} />
              <span>,</span>
              <Term expr={<>moyenne d(i, j)</>} name="lien moyen : toutes les paires" value={written(APART.average)} color={MINT} />
              <span>,</span>
              <Term expr={<>√(2 n<sub>G</sub> n<sub>H</sub> / (n<sub>G</sub> + n<sub>H</sub>)) ‖μ<sub>G</sub> − μ<sub>H</sub>‖</>} name="Ward : l’écart des centres, pesé par les effectifs" value={written(APART.ward)} color={CORAL} />
            </div>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Quatre valeurs : {HAND_NAMES.map((name, i) => `${name} = ${written(HAND[i])}`).join(", ")}. Voici la distance de chacune des trois fusions.</p>
            <div className="panel hand">
              <table className="fit" aria-label="Le calcul à la main">
                <thead><tr><th scope="col">lien</th><th scope="col">1re</th><th scope="col">2e</th><th scope="col">3e</th></tr></thead>
                <tbody>
                  {LINKAGES.map((l) => <tr key={l}><th scope="row">{LINKAGE_NAMES[l]}</th>{HAND_TREES[l].map((m, i) => <td key={i}>{written(m.height)}</td>)}</tr>)}
                </tbody>
              </table>
            </div>
            <p>La première fusion réunit toujours A et B. La deuxième sépare les liens : elle donne {secondMerges()}.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Une fusion n’est jamais défaite : une mauvaise réunion au début reste dans tout l’arbre. Et comme pour k-means, standardisez les variables, sinon l’unité la plus grande décide seule des distances.</p>
            <p>Le calcul compare toutes les paires : confortable pour quelques milliers d’observations, trop lourd pour des millions.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
