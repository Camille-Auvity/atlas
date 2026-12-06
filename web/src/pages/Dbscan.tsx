import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { DensityPlane, ReachChart, type Mark } from "../components/lab/dbscanCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, GROUP_COLORS, MINT, MUTED, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  DBSCAN_CHALLENGES, groupCount, HANDFUL, LOOKED, noiseCount, OPENING, SHAPE_MIN, shapeRun, trialRun,
  type DbscanChallenge, type DbscanKnobs, type Shape,
} from "../lib/challenges/dbscan";
import { dbscan, neighbours, type Dbscan as Run, type Kind } from "../lib/demos/dbscan";
import { num, percentOf } from "../lib/format";
import { kindReading, radiusReading, spreadReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LOCALE, tr } from "../lib/i18n";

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
const SHAPE_OPTIONS: [Shape, string][] = [["crescents", tr("Croissants", "Crescents")], ["rings", tr("Anneaux", "Rings")], ["densities", tr("Densités inégales", "Uneven densities")]];
const KIND_NAMES: Record<Kind, string> = { core: tr("au cœur", "at the core"), border: tr("au bord", "on the border"), noise: tr("bruit", "noise") };
const RADIUS = tr("Quel rayon autour de chaque point (ε) ?", "What radius around each point (ε)?");
const NEIGHBOURS = tr("Combien de voisins pour être au cœur (minPts) ?", "How many neighbors to be at the core (minPts)?");

/** Eight values on a single measure, sorted by hand in the course sheet. */
const LINE_VALUES = [1, 2, 3, 4.5, 8, 9, 10, 15];
const HAND = { eps: 1.5, minPts: 3 };
const HAND_POINTS = LINE_VALUES.map((v) => [v]);
const HAND_RUN = dbscan(HAND_POINTS, HAND.eps, HAND.minPts);
const HAND_KIND: Record<Kind, string> = { core: tr("cœur", "core"), border: tr("bord", "border"), noise: tr("bruit", "noise") };

const percent = (v: number) => percentOf(v);
/** 5 becomes 5th. */
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10 > 3 ? 0 : n % 10]}`;
const written = (v: number) => v.toLocaleString(LOCALE, { maximumSignificantDigits: 3 });
const colourOf = (label: number) => (label < 0 ? MUTED : GROUP_COLORS[label % GROUP_COLORS.length]);

function Kinds(): JSX.Element {
  return <p className="muted small-text">{tr("Une couleur par groupe. Disque plein : au cœur. Anneau : au bord. Croix : bruit.", "One color per group. Filled disc: at the core. Ring: on the border. Cross: noise.")}</p>;
}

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
    <ThreeMoments to="/dbscan" title="DBSCAN"
      lead={tr("Un groupe est une zone dense, de n’importe quelle forme. Les observations isolées ne sont rattachées à rien : elles restent du bruit.", "A group is a dense area, of any shape. Isolated observations are attached to nothing: they stay noise.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "kinds" ? (
            <>
              <Slider question={tr("Quel point regarder ?", "Which point to look at?")} value={looked + 1} min={1} max={points.length} onChange={(n) => setLooked(n - 1)} />
              {settings}
            </>
          ) : part === "spread" ? settings : (
            <>
              <Choice question={tr("Quelle forme ont les groupes ?", "What shape are the groups?")} value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
              <Slider question={tr("Quel rayon essayer sur ces formes (ε) ?", "What radius to try on these shapes (ε)?")} value={radius} output={num(radius, 3)} min={0.01} max={0.2} step={0.005}
                ends={[tr("petit", "small"), tr("grand", "large")]} onChange={setRadius} />
            </>
          )}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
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
      course={() => (
        <CourseSheet
          retain={[
            tr("Un point est au cœur s’il compte assez de voisins dans son rayon ; au bord s’il est à portée d’un point au cœur ; sinon c’est du bruit.", "A point is at the core if it has enough neighbors within its radius; on the border if it is within reach of a core point; otherwise it is noise."),
            tr("Un groupe se propage de point au cœur en point au cœur : il peut prendre n’importe quelle forme, et leur nombre n’est pas donné au départ.", "A group spreads from core point to core point: it can take any shape, and their number is not given at the start."),
            tr("Un rayon trop court brise les groupes, trop long les soude ; la courbe des distances au voisin aide à le choisir.", "A radius that is too short breaks groups apart, one that is too long fuses them; the curve of neighbor distances helps choose it."),
            tr("Un seul rayon vaut pour tout le monde : des groupes de densités très différentes le mettent en échec.", "A single radius applies to everyone: groups of very different densities defeat it."),
          ]}
          source={tr(<>Au-delà des diapositives : la séance 6 d’Introduction to Machine Learning traite k-means et les mélanges gaussiens, pas DBSCAN. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/classification-hierarchique">Voir aussi la classification hiérarchique</Link></>,
            <>Beyond the slides: session 6 of Introduction to Machine Learning covers k-means and Gaussian mixtures, not DBSCAN. Simulated data, computed in JavaScript in your browser.{" "}
            <Link to="/classification-hierarchique">See also hierarchical clustering</Link></>)}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Une foule sur une place : là où les gens se touchent presque, c’est un groupe, quelle que soit sa forme. Un passant à l’écart n’appartient à aucun.", "A crowd in a square: where people almost touch, that is a group, whatever its shape. A passer-by standing apart belongs to none.")}</p>
            <p>{tr("k-means découpe l’espace autour de centres et range tout le monde ; DBSCAN suit les zones denses et accepte de laisser des points de côté.", "k-means cuts the space around centers and files everyone; DBSCAN follows the dense areas and is happy to leave points aside.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>N<sub>ε</sub>(p) = {"{"} q : d(p, q) ≤ ε {"}"}</>} name={tr("les voisins du point regardé, lui compris", "the neighbors of the point looked at, itself included")} value={tr(`${near} points`, `${near} ${near === 1 ? "point" : "points"}`)} color={MINT} />
              <span>,</span>
              <Term expr={<>ε</>} name={tr("le rayon", "the radius")} value={num(eps, 3)} color={AMBER} />
              <span>,</span>
              <Term expr={<>{tr("au cœur si", "at the core if")} |N<sub>ε</sub>(p)| ≥ minPts</>} name={tr(`minPts = ${minPts} : le point est ${KIND_NAMES[kind]}`, `minPts = ${minPts}: the point is ${KIND_NAMES[kind]}`)} value={`${near} ${near >= minPts ? "≥" : "<"} ${minPts}`} color={TEXT} />
            </div>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr(`Huit valeurs sur une seule mesure, un rayon ε = ${written(HAND.eps)} et minPts = ${HAND.minPts}. On compte les voisins de chaque valeur, elle comprise.`, `Eight values on a single measure, a radius ε = ${written(HAND.eps)} and minPts = ${HAND.minPts}. We count the neighbors of each value, itself included.`)}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Le calcul à la main", "The calculation by hand")}>
                <thead><tr><th scope="col">{tr("valeur", "value")}</th><th scope="col">{tr("voisins", "neighbors")}</th><th scope="col">{tr("nature", "kind")}</th><th scope="col">{tr("groupe", "group")}</th></tr></thead>
                <tbody>
                  {LINE_VALUES.map((v, i) => (
                    <tr key={v}><th scope="row">{written(v)}</th><td>{neighbours(HAND_POINTS, i, HAND.eps).length}</td><td>{HAND_KIND[HAND_RUN.kinds[i]]}</td>
                      <td>{HAND_RUN.labels[i] < 0 ? "—" : HAND_RUN.labels[i] + 1}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>{tr("Les pièges", "The pitfalls")}</h2>
            <p>{tr("Les distances décident de tout : standardisez les variables, et méfiez-vous des données à très nombreuses colonnes, où tous les points finissent à peu près aussi loin les uns des autres.", "Distances decide everything: standardize the features, and beware of data with a very large number of columns, where all the points end up about equally far from one another.")}</p>
            <p>{tr("Un point au bord, à portée de deux groupes, va au premier qui l’atteint : il peut changer de camp si l’on change l’ordre des données.", "A border point within reach of two groups goes to the first one that reaches it: it can switch sides if you change the order of the data.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
