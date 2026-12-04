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
import { fr } from "../lib/format";
import { kindReading, radiusReading, spreadReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "kinds", name: "Les trois sortes de points" }, { id: "spread", name: "La propagation, pas à pas" }, { id: "radius", name: "Choisir le rayon" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  kinds: "Tracez un cercle autour d’un point et comptez ce qu’il contient. Touchez un point du plan pour le regarder.",
  spread: "Un point au cœur ouvre un groupe, qui gagne ses voisins, puis les voisins de ceux qui sont eux aussi au cœur.",
  radius: `Le même rayon vaut pour tout le monde. Cherchez celui qui retrouve chaque forme, avec ${SHAPE_MIN} voisins pour être au cœur.`,
};
const SHAPE_OPTIONS: [Shape, string][] = [["crescents", "Croissants"], ["rings", "Anneaux"], ["densities", "Densités inégales"]];
const KIND_NAMES: Record<Kind, string> = { core: "au cœur", border: "au bord", noise: "bruit" };
const RADIUS = "Quel rayon autour de chaque point (ε) ?";
const NEIGHBOURS = "Combien de voisins pour être au cœur (minPts) ?";

/** Eight values on a single measure, sorted by hand in the course sheet. */
const LINE_VALUES = [1, 2, 3, 4.5, 8, 9, 10, 15];
const HAND = { eps: 1.5, minPts: 3 };
const HAND_POINTS = LINE_VALUES.map((v) => [v]);
const HAND_RUN = dbscan(HAND_POINTS, HAND.eps, HAND.minPts);
const HAND_KIND: Record<Kind, string> = { core: "cœur", border: "bord", noise: "bruit" };

const percent = (v: number) => `${fr(v * 100, 0)} %`;
const written = (v: number) => v.toLocaleString("fr-FR", { maximumSignificantDigits: 3 });
const colourOf = (label: number) => (label < 0 ? MUTED : GROUP_COLORS[label % GROUP_COLORS.length]);

function Kinds(): JSX.Element {
  return <p className="muted small-text">Une couleur par groupe. Disque plein : au cœur. Anneau : au bord. Croix : bruit.</p>;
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
        label="Les observations, selon les groupes que DBSCAN leur donne" />
      {odd ? <p className="muted small-text">Cerclées : les journées vraiment anormales, que DBSCAN ne connaît pas. Croix : celles qu’il laisse en bruit. Il faut un rayon qui fasse coïncider les deux.</p> : <Kinds />}
    </>
  );
}

export default function Dbscan(): JSX.Element {
  useDocumentTitle("Atlas — DBSCAN");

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
      <Slider question={RADIUS} value={eps} output={fr(eps, 3)} min={0.02} max={0.2} step={0.005} ends={["petit cercle", "grand cercle"]} onChange={setEps} />
      <Slider question={NEIGHBOURS} value={minPts} min={2} max={15} ends={["peu exigeant", "exigeant"]} onChange={setMinPts} />
    </>
  );

  const result = () => {
    if (part === "kinds") {
      return (
        <ResultCard wide headline={["Voisins dans son cercle", String(near)]} reading={kindReading({ kind, near, min: minPts })}
          figures={[["Nature du point", KIND_NAMES[kind]], ["Points au cœur", String(count("core"))], ["Points au bord", String(count("border"))], ["Points de bruit", String(count("noise"))]]} />
      );
    }
    if (part === "spread") {
      return (
        <ResultCard wide headline={["Points rattachés", String(done)]} reading={spreadReading({ done, total, groups: groupCount(run.labels) })}
          figures={[["Groupes ouverts", String(opened)], ["Points qui resteront du bruit", String(noiseCount(run.labels))]]} />
      );
    }
    const truth = Math.max(...shaped.cloud.truth) + 1;
    return (
      <ResultCard wide headline={["Points dans le bon groupe", percent(shaped.found)]}
        reading={radiusReading({ found: shaped.found, groups: groupCount(shaped.run.labels), truth, uneven: shape === "densities" })}
        figures={[[`Groupes trouvés (${truth}\u00a0attendus)`, String(groupCount(shaped.run.labels))], ["Points de bruit", String(noiseCount(shaped.run.labels))], ["k-means, pour comparer", percent(shaped.kmeans)]]} />
    );
  };

  const chart = () => {
    if (part === "kinds") {
      return (
        <>
          <DensityPlane points={points} mark={(i) => run.kinds[i]} colour={(i) => colourOf(run.labels[i])} circle={{ at: looked, eps }} onSelect={setLooked}
            label="Les observations et le cercle du point regardé" />
          <Kinds />
        </>
      );
    }
    if (part === "spread") {
      return (
        <>
          <DensityPlane points={points} mark={mark} colour={(i) => (joined.has(i) ? colourOf(run.labels[i]) : MUTED)}
            circle={latest === null ? undefined : { at: latest, eps }} label="Les groupes en train de se propager" />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={`${done} sur ${total}`} />
          <p className="muted small-text">Le cercle entoure le dernier point rattaché. S’il est au cœur, ses voisins suivent ; au bord, la propagation s’arrête là.</p>
        </>
      );
    }
    return (
      <>
        <DensityPlane points={shaped.cloud.points} mark={(i) => shaped.run.kinds[i]} colour={(i) => colourOf(shaped.run.labels[i])} label="La forme choisie, groupée avec le rayon essayé" />
        <Kinds />
        <ReachChart values={shaped.reach} eps={radius} label="Le rayon dont chaque point a besoin pour être au cœur, et le rayon essayé" />
        <p className="muted small-text">En bas, la distance de chaque point à son {SHAPE_MIN}e plus proche voisin, lui compris. Sous le trait pointillé, il est au cœur. Un coude dans la courbe suggère un rayon.</p>
      </>
    );
  };

  return (
    <ThreeMoments to="/dbscan" title="DBSCAN"
      lead="Un groupe est une zone dense, de n’importe quelle forme. Les observations isolées ne sont rattachées à rien : elles restent du bruit."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "kinds" ? (
            <>
              <Slider question="Quel point regarder ?" value={looked + 1} min={1} max={points.length} onChange={(n) => setLooked(n - 1)} />
              {settings}
            </>
          ) : part === "spread" ? settings : (
            <>
              <Choice question="Quelle forme ont les groupes ?" value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
              <Slider question="Quel rayon essayer sur ces formes (ε) ?" value={radius} output={fr(radius, 3)} min={0.01} max={0.2} step={0.005}
                ends={["petit", "grand"]} onChange={setRadius} />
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
                <Slider question={RADIUS} value={knobs.eps} output={fr(knobs.eps, 3)} min={challenge.radius.min} max={challenge.radius.max} step={0.005}
                  ends={["petit cercle", "grand cercle"]} onChange={(next) => set({ eps: next })} />
              )}
              {challenge.offers.includes("minPts") && (
                <Slider question={NEIGHBOURS} value={knobs.minPts} min={1} max={60} ends={["peu exigeant", "très exigeant"]} onChange={(next) => set({ minPts: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Un point est au cœur s’il compte assez de voisins dans son rayon ; au bord s’il est à portée d’un point au cœur ; sinon c’est du bruit.",
            "Un groupe se propage de point au cœur en point au cœur : il peut prendre n’importe quelle forme, et leur nombre n’est pas donné au départ.",
            "Un rayon trop court brise les groupes, trop long les soude ; la courbe des distances au voisin aide à le choisir.",
            "Un seul rayon vaut pour tout le monde : des groupes de densités très différentes le mettent en échec.",
          ]}
          source={<>Au-delà des diapositives : la séance 6 d’Introduction to Machine Learning traite k-means et les mélanges gaussiens, pas DBSCAN. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/classification-hierarchique">Voir aussi la classification hiérarchique</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Une foule sur une place : là où les gens se touchent presque, c’est un groupe, quelle que soit sa forme. Un passant à l’écart n’appartient à aucun.</p>
            <p>k-means découpe l’espace autour de centres et range tout le monde ; DBSCAN suit les zones denses et accepte de laisser des points de côté.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>N<sub>ε</sub>(p) = {"{"} q : d(p, q) ≤ ε {"}"}</>} name="les voisins du point regardé, lui compris" value={`${near} points`} color={MINT} />
              <span>,</span>
              <Term expr={<>ε</>} name="le rayon" value={fr(eps, 3)} color={AMBER} />
              <span>,</span>
              <Term expr={<>au cœur si |N<sub>ε</sub>(p)| ≥ minPts</>} name={`minPts = ${minPts} : le point est ${KIND_NAMES[kind]}`} value={`${near} ${near >= minPts ? "≥" : "<"} ${minPts}`} color={TEXT} />
            </div>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Huit valeurs sur une seule mesure, un rayon ε = {written(HAND.eps)} et minPts = {HAND.minPts}. On compte les voisins de chaque valeur, elle comprise.</p>
            <div className="panel hand">
              <table className="fit" aria-label="Le calcul à la main">
                <thead><tr><th scope="col">valeur</th><th scope="col">voisins</th><th scope="col">nature</th><th scope="col">groupe</th></tr></thead>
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
            <h2>Les pièges</h2>
            <p>Les distances décident de tout : standardisez les variables, et méfiez-vous des données à très nombreuses colonnes, où tous les points finissent à peu près aussi loin les uns des autres.</p>
            <p>Un point au bord, à portée de deux groupes, va au premier qui l’atteint : il peut changer de camp si l’on change l’ordre des données.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
