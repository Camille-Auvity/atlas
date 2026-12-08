import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { DensityPlane, ReachChart, type Mark } from "../components/lab/dbscanCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { CORAL, MUTED } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  DBSCAN_CHALLENGES, groupCount, HANDFUL, LOOKED, noiseCount, OPENING, SHAPE_MIN, shapeRun, trialRun,
  type DbscanChallenge, type DbscanKnobs, type Shape,
} from "../lib/challenges/dbscan";
import { dbscan, neighbours, type Dbscan as Run, type Kind } from "../lib/demos/dbscan";
import { num } from "../lib/format";
import { kindReading, radiusReading, spreadReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { tr } from "../lib/i18n";
import { DbscanLesson } from "./dbscan/Lesson";
import { DbscanMemo } from "./dbscan/Memo";
import { colourOf, KIND_NAMES, LOOK, NEIGHBOURS, percent, RADIUS, SHAPE_OPTIONS, SHAPE_Q, TRY_RADIUS } from "./dbscan/settings";
import { Kinds } from "./dbscan/views";

const PARTS = [
  { id: "kinds", name: tr("Les trois sortes de points", "The three kinds of points") },
  { id: "spread", name: tr("La propagation, pas à pas", "The spreading, step by step") },
  { id: "radius", name: tr("Choisir le rayon", "Choosing the radius") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  kinds: tr("Tracez un cercle autour d’un point et comptez ce qu’il contient. Touchez un point du plan pour le regarder.",
    "Draw a circle around a point and count what it holds. Touch a point of the plane to look at it."),
  spread: tr("Un point au cœur ouvre un groupe, qui gagne ses voisins, puis les voisins de ceux qui sont eux aussi au cœur.",
    "A core point opens a group, which gains its neighbors, then the neighbors of those that are also at the core."),
  radius: tr(`Le même rayon vaut pour tout le monde. Cherchez celui qui retrouve chaque forme, avec ${SHAPE_MIN} voisins pour être au cœur.`,
    `The same radius applies to everyone. Look for the one that finds each shape again, with ${SHAPE_MIN} neighbors to be at the core.`),
};
/** 5 becomes 5th. */
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10 > 3 ? 0 : n % 10]}`;

/** The chart of a broken run. */
function Challenged({ challenge, knobs }: { challenge: DbscanChallenge; knobs: DbscanKnobs }): JSX.Element {
  const { cloud, run } = trialRun(challenge.id, knobs);
  const odd = challenge.id === "odd";
  return (
    <>
      <DensityPlane points={cloud.points} mark={(i) => run.kinds[i]}
        colour={(i) => (odd && run.labels[i] < 0 ? CORAL : colourOf(run.labels[i]))}
        ringed={odd ? cloud.truth.flatMap((t, i) => (t < 0 ? [i] : [])) : []}
        label={tr("Les observations, selon les groupes que DBSCAN leur donne", "The observations, by the groups DBSCAN gives them")} />
      {odd ? <p className="muted small-text">{tr("Cerclées : les journées vraiment anormales, que DBSCAN ne connaît pas. Croix : celles qu’il laisse en bruit. Il faut un rayon qui fasse coïncider les deux.", "Circled: the days that are truly abnormal, which DBSCAN does not know about. Crosses: the ones it leaves as noise. You need a radius that makes the two coincide.")}</p> : <Kinds />}
    </>
  );
}

export default function Dbscan(): JSX.Element {
  useDocumentTitle(tr("Atlas — DBSCAN", "Atlas — DBSCAN"));

  const [part, setPart] = useState<Part>("kinds");
  const [eps, setEps] = useState(OPENING.eps);
  const [minPts, setMinPts] = useState(OPENING.minPts);
  const [looked, setLooked] = useState(LOOKED);
  const [shape, setShape] = useState<Shape>("crescents");
  const [radius, setRadius] = useState(0.03);
  const [broken, setBroken] = useState(() => untouched(DBSCAN_CHALLENGES));

  const { points } = HANDFUL.cloud;
  const run: Run = dbscan(points, eps, minPts);
  const near = neighbours(points, looked, eps).length;
  const kind = run.kinds[looked];
  const count = (k: Kind) => run.kinds.filter((v) => v === k).length;

  const total = run.order.length;
  const player = useStepper(points.length + 1, total + 1, 90);
  const done = player.step - 1;
  const joined = new Set(run.order.slice(0, done));
  const opened = new Set(run.order.slice(0, done).map((i) => run.labels[i])).size;
  const latest = done > 0 && done < total ? run.order[done - 1] : null;
  const mark = (i: number): Mark => (joined.has(i) ? run.kinds[i] : done === total ? "noise" : "waiting");

  const shaped = shapeRun(shape, radius);

  const settings = (
    <>
      <Slider question={RADIUS} value={eps} output={num(eps, 3)} min={0.02} max={0.2} step={0.005} ends={[tr("petit cercle", "small circle"), tr("grand cercle", "large circle")]} onChange={setEps} />
      <Slider question={NEIGHBOURS} value={minPts} min={2} max={15} ends={[tr("peu exigeant", "not demanding"), tr("exigeant", "demanding")]} onChange={setMinPts} />
    </>
  );

  const result = () => {
    if (part === "kinds") {
      return (
        <ResultCard wide headline={[tr("Voisins dans son cercle", "Neighbors in its circle"), String(near)]} reading={kindReading({ kind, near, min: minPts })}
          figures={[[tr("Nature du point", "Kind of point"), KIND_NAMES[kind]], [tr("Points au cœur", "Core points"), String(count("core"))], [tr("Points au bord", "Border points"), String(count("border"))], [tr("Points de bruit", "Noise points"), String(count("noise"))]]} />
      );
    }
    if (part === "spread") {
      return (
        <ResultCard wide headline={[tr("Points rattachés", "Points attached"), String(done)]} reading={spreadReading({ done, total, groups: groupCount(run.labels) })}
          figures={[[tr("Groupes ouverts", "Groups opened"), String(opened)], [tr("Points qui resteront du bruit", "Points that will stay noise"), String(noiseCount(run.labels))]]} />
      );
    }
    const truth = Math.max(...shaped.cloud.truth) + 1;
    return (
      <ResultCard wide headline={[tr("Points dans le bon groupe", "Points in the right group"), percent(shaped.found)]}
        reading={radiusReading({ found: shaped.found, groups: groupCount(shaped.run.labels), truth, uneven: shape === "densities" })}
        figures={[[tr(`Groupes trouvés (${truth}\u00a0attendus)`, `Groups found (${truth} expected)`), String(groupCount(shaped.run.labels))], [tr("Points de bruit", "Noise points"), String(noiseCount(shaped.run.labels))], [tr("k-means, pour comparer", "k-means, for comparison"), percent(shaped.kmeans)]]} />
    );
  };

  const chart = () => {
    if (part === "kinds") {
      return (
        <>
          <DensityPlane points={points} mark={(i) => run.kinds[i]} colour={(i) => colourOf(run.labels[i])} circle={{ at: looked, eps }} onSelect={setLooked}
            label={tr("Les observations et le cercle du point regardé", "The observations and the circle of the point being looked at")} />
          <Kinds />
        </>
      );
    }
    if (part === "spread") {
      return (
        <>
          <DensityPlane points={points} mark={mark} colour={(i) => (joined.has(i) ? colourOf(run.labels[i]) : MUTED)}
            circle={latest === null ? undefined : { at: latest, eps }} label={tr("Les groupes en train de se propager", "The groups as they spread")} />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`${done} sur ${total}`, `${done} of ${total}`)} />
          <p className="muted small-text">{tr("Le cercle entoure le dernier point rattaché. S’il est au cœur, ses voisins suivent ; au bord, la propagation s’arrête là.", "The circle surrounds the last point attached. If it is at the core, its neighbors follow; on the border, the spreading stops there.")}</p>
        </>
      );
    }
    return (
      <>
        <DensityPlane points={shaped.cloud.points} mark={(i) => shaped.run.kinds[i]} colour={(i) => colourOf(shaped.run.labels[i])} label={tr("La forme choisie, groupée avec le rayon essayé", "The chosen shape, grouped with the radius tried")} />
        <Kinds />
        <ReachChart values={shaped.reach} eps={radius} label={tr("Le rayon dont chaque point a besoin pour être au cœur, et le rayon essayé", "The radius each point needs to be at the core, and the radius tried")} />
        <p className="muted small-text">{tr(<>En bas, la distance de chaque point à son {SHAPE_MIN}e plus proche voisin, lui compris. Sous le trait pointillé, il est au cœur. Un coude dans la courbe suggère un rayon.</>,
          <>Below, the distance from each point to its {ordinal(SHAPE_MIN)} nearest neighbor, itself included. Under the dashed line, it is at the core. An elbow in the curve suggests a radius.</>)}</p>
      </>
    );
  };

  return (
    <FicheLayers to="/dbscan" title="DBSCAN" minutes={22}
      lead={tr("Un groupe est une zone dense, de n’importe quelle forme. Les observations isolées ne sont rattachées à rien : elles restent du bruit.", "A group is a dense area, of any shape. Isolated observations are attached to nothing: they stay noise.")}
      goals={[
        tr("dire ce qui fait d’un point un point au cœur, au bord ou du bruit ;", "say what makes a point a core, border or noise point;"),
        tr("expliquer comment un groupe se propage, et pourquoi son nombre et sa forme ne sont pas donnés au départ ;", "explain how a group spreads, and why its number and shape are not given at the start;"),
        tr("choisir un rayon, et reconnaître les cas où un seul rayon ne suffit pas.", "choose a radius, and recognize the cases where a single radius is not enough."),
      ]}
      needs={[{ to: "/k-means", name: "k-means" }]}
      lesson={(go) => <DbscanLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()}
          controls={part === "kinds" ? (
            <>
              <Slider question={LOOK} value={looked + 1} min={1} max={points.length} onChange={(n) => setLooked(n - 1)} />
              {settings}
            </>
          ) : part === "spread" ? settings : (
            <>
              <Choice question={SHAPE_Q} value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
              <Slider question={TRY_RADIUS} value={radius} output={num(radius, 3)} min={0.01} max={0.2} step={0.005}
                ends={[tr("petit", "small"), tr("grand", "large")]} onChange={setRadius} />
            </>
          )}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={DBSCAN_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("eps") && (
                <Slider question={RADIUS} value={knobs.eps} output={num(knobs.eps, 3)} min={challenge.radius.min} max={challenge.radius.max} step={0.005}
                  ends={[tr("petit cercle", "small circle"), tr("grand cercle", "large circle")]} onChange={(next) => set({ eps: next })} />
              )}
              {challenge.offers.includes("minPts") && (
                <Slider question={NEIGHBOURS} value={knobs.minPts} min={1} max={60} ends={[tr("peu exigeant", "not demanding"), tr("très exigeant", "very demanding")]} onChange={(next) => set({ minPts: next })} />
              )}
            </>
          )} />
      )}
      memo={() => <DbscanMemo />} />
  );
}
