import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { Curves } from "../components/lab/Curves";
import { MixturePlot } from "../components/lab/mixtureCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, GROUP_COLORS, MINT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  aloneFit, ALONE, choicesOf, floorName, FLOORS, groupsFound, MIXED, MIXTURE_CHALLENGES, startFit, STARTS, topFit,
  type MixtureChallenge, type MixtureKnobs,
} from "../lib/challenges/mixture";
import {
  axes, bestOf, chosen, COVARIANCES, collapsed, em, KS, logDensity, parameters, SHAPES, softAgainstHard, startAt, TINY, unsure,
  type CovKind, type Fit, type Shape,
} from "../lib/demos/mixture";
import { fr, thousandths } from "../lib/format";
import { blendReading, collapseReading, criterionReading, stepReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "steps", name: "Pas à pas" }, { id: "soft", name: "Des parts, pas un choix" },
  { id: "count", name: "Combien de composantes" }, { id: "collapse", name: "Une composante sur un point" },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  steps: "Trois groupes de formes différentes, dont deux se touchent. Appuyez sur Lecture : chaque point reçoit une part de chaque composante, puis chaque composante est refaite avec ses parts.",
  soft: "Les mêmes points, rangés par un mélange et par k-means. Changez la forme des nuages et celle des composantes, et voyez qui retrouve les vrais groupes.",
  count: "La log-vraisemblance monte toujours quand on ajoute des composantes : elle ne dit pas combien en garder. BIC retire un prix par paramètre.",
  collapse: "Trois composantes, dont une posée sur une observation isolée. Que lui arrive-t-il quand on ne lui garde aucune largeur ?",
};

const START_Q = "Quel départ au hasard ?";
const COMPONENTS_Q = "Combien de composantes ?";
const SHAPE_Q = "Quelle forme de nuages ?";
const KIND_Q = "Quelle forme de composantes ?";
const FLOOR_Q = "Combien ajouter à chaque variance ?";
const STARTS_Q = "Combien de départs essayer ?";

const KIND_OPTIONS: [CovKind, string][] = [["spherical", "ronde"], ["diagonal", "droite, étirée selon les axes"], ["full", "libre, étirée et inclinée"]];
const SHAPE_OPTIONS = (Object.keys(SHAPES) as Shape[]).map((s): [Shape, string] => [s, SHAPES[s].name]);
const FLOOR_OPTIONS: [number, string][] = FLOORS.map((f) => [f, floorName(f)]);
const STARTS_OPTIONS: [number, string][] = STARTS.map((n) => [n, { 1: "un seul", 3: "trois", 10: "dix" }[n] ?? String(n)]);

/** A start that reaches the best fit in a handful of rounds, to open on. */
const OPENING_SEED = 9;
const share = (v: number) => `${fr(v * 100, 0)} %`;

const fits = new Map<number, Fit>();
/** The best of ten random starts for k components on the three groups. */
const fitFor = (k: number): Fit => {
  let fit = fits.get(k);
  if (!fit) {
    fit = bestOf(MIXED.points, k, "full", TINY, 10);
    fits.set(k, fit);
  }
  return fit;
};

function BicCurves({ selected, onSelect }: { selected: number; onSelect?: (index: number) => void }): JSX.Element {
  const choices = choicesOf();
  return (
    <>
      <h3>La log-vraisemblance monte toujours</h3>
      <Curves xs={KS} selected={selected} xName="nombre de composantes k" label="Meilleure log-vraisemblance selon k" zero={false} format={(v) => fr(v, 0)} onSelect={onSelect}
        lines={[{ name: "log-vraisemblance", color: CORAL, dots: true, values: choices.map((c) => c.loglik) }]} />
      <h3>BIC retire un prix par paramètre</h3>
      <Curves xs={KS} selected={selected} xName="nombre de composantes k" label="BIC selon k" zero={false} format={(v) => fr(v, 0)} onSelect={onSelect}
        lines={[{ name: "BIC", color: AMBER, dots: true, values: choices.map((c) => c.bic) }]} />
    </>
  );
}

function Challenged({ challenge, knobs }: { challenge: MixtureChallenge; knobs: MixtureKnobs }): JSX.Element {
  if (challenge.id === "start") {
    const fit = startFit(knobs.starts);
    return (
      <>
        <MixturePlot points={MIXED.points} comps={fit.comps} resp={fit.resp} label="Les trois groupes et les composantes trouvées" />
        <div className="legend">
          <span><b>cercles : un et deux écarts-types de chaque composante</b></span>
          <span><b>point cerclé : aucune composante n’en a 90 %</b></span>
        </div>
      </>
    );
  }
  if (challenge.id === "many") {
    const fit = fitFor(knobs.k);
    return (
      <>
        <MixturePlot points={MIXED.points} comps={fit.comps} resp={fit.resp} label="Les trois groupes et les composantes trouvées" />
        <BicCurves selected={knobs.k} />
      </>
    );
  }
  const fit = aloneFit(knobs.floor);
  return (
    <>
      <MixturePlot points={ALONE.points} comps={fit.comps} resp={fit.resp} label="Deux groupes, une observation isolée et les composantes trouvées" />
      <div className="legend"><span><b>l’observation isolée est en haut à droite : la composante posée dessus devient un point</b></span></div>
    </>
  );
}

export default function Mixture(): JSX.Element {
  useDocumentTitle("Atlas — Mélanges gaussiens");

  const [part, setPart] = useState<Part>("steps");
  const [k, setK] = useState(3);
  const [seed, setSeed] = useState(OPENING_SEED);
  const [shape, setShape] = useState<Shape>("long");
  const [kind, setKind] = useState<CovKind>("spherical");
  const [count, setCount] = useState(6);
  const [floor, setFloor] = useState<number>(TINY);
  const [broken, setBroken] = useState(() => untouched(MIXTURE_CHALLENGES));

  const run = useMemo(() => em(MIXED.points, startAt(MIXED.points, k, seed)), [k, seed]);
  const reference = fitFor(k);
  const stepper = useStepper(1, run.frames.length, 600);
  const frame = run.frames[stepper.step - 1];
  const finished = stepper.step >= run.frames.length;
  const trails = frame.comps.map((_, c) => run.frames.slice(0, stepper.step).map((f) => f.comps[c].mean));
  const logs = run.frames.filter((f) => f.phase === "expect").map((f) => f.loglik!);
  const unsureNow = frame.resp ? unsure(frame.resp) : 0;
  const phase = frame.phase === "start" ? "départ" : `tour ${frame.round} : ${frame.phase === "expect" ? "donner les parts" : "refaire les composantes"}`;

  const cloud = useMemo(() => SHAPES[shape].make(3), [shape]);
  const blend = useMemo(() => softAgainstHard(cloud, SHAPES[shape].k, kind), [cloud, shape, kind]);
  const blended = useMemo(() => bestOf(cloud.points, SHAPES[shape].k, kind, TINY, 10), [cloud, shape, kind]);

  const choices = choicesOf();
  const best = chosen(choices);
  const here = choices[count - 1];
  const countFit = fitFor(count);

  const alone = aloneFit(floor);
  const stuck = collapsed(alone.comps);
  const narrow = Math.min(...alone.comps.map((c) => axes(c).short));
  const found = groupsFound(alone);

  const restart = (next: { k?: number; seed?: number }) => {
    if (next.k !== undefined) setK(next.k);
    if (next.seed !== undefined) setSeed(next.seed);
    stepper.go(1);
  };

  // The most doubtful point of the best fit of three, and what each component makes of it.
  const doubt = useMemo(() => {
    const fit = topFit();
    const i = fit.resp.reduce((low, r, j) => (Math.max(...r) < Math.max(...fit.resp[low]) ? j : low), 0);
    const parts = fit.comps.map((c, j) => ({ j, value: c.weight * Math.exp(logDensity(c, MIXED.points[i])) }));
    const total = parts.reduce((t, p) => t + p.value, 0);
    return { parts: [...parts].sort((a, b) => b.value - a.value), total };
  }, []);

  const result = () => {
    if (part === "steps") {
      const loglik = finished ? run.loglik : frame.loglik;
      return (
        <ResultCard wide headline={["Log-vraisemblance", loglik === null ? "–" : fr(loglik, 1)]}
          reading={stepReading({ phase: frame.phase, loglik, unsure: unsureNow, finished, top: reference.loglik })}
          figures={[
            [`Meilleur de dix départs`, fr(reference.loglik, 1)], ["Tours jusqu’à l’arrêt", run.rounds],
            ["Points partagés (aucune part de 90 %)", frame.resp ? unsureNow : "–"],
          ]} />
      );
    }
    if (part === "soft") {
      return (
        <ResultCard wide headline={["Points bien rangés par le mélange", share(blend.mixture)]}
          reading={blendReading({ shape, kind, mixture: blend.mixture, kmeans: blend.kmeans, unsure: blend.unsure })}
          figures={[["Points bien rangés par k-means", share(blend.kmeans)], ["Points partagés (aucune part de 90 %)", blend.unsure]]} />
      );
    }
    if (part === "count") {
      return (
        <ResultCard wide headline={["Critère BIC", fr(here.bic, 0)]}
          reading={criterionReading({ k: count, best, loglik: here.loglik, bic: here.bic, bestBic: choices[best - 1].bic })}
          figures={[["Log-vraisemblance", fr(here.loglik, 1)], ["Paramètres libres", parameters(count, "full")], [`Meilleur BIC (${best} composantes)`, fr(choices[best - 1].bic, 0)]]} />
      );
    }
    return (
      <ResultCard wide headline={["Composantes sur un seul point", stuck]}
        reading={collapseReading({ stuck, narrow, floor: floorName(floor), found, loglik: alone.loglik })}
        figures={[["Log-vraisemblance", fr(alone.loglik, 1)], ["Écart-type de la plus étroite", thousandths(narrow)], ["Points des vrais groupes bien rangés", share(found)]]} />
    );
  };

  const chart = () => {
    if (part === "steps") {
      return (
        <>
          <MixturePlot points={MIXED.points} comps={frame.comps} resp={frame.resp} trails={trails} label="Les observations, les composantes et leurs parts" />
          <div className="legend">
            <span><b>cercles : un et deux écarts-types de chaque composante</b></span>
            <span><b>couleur pâle ou point cerclé : une part partagée entre deux composantes</b></span>
          </div>
          <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
            onReset={() => { restart({ k: 3, seed: OPENING_SEED }); }} speed={stepper.speed} onSpeed={stepper.setSpeed} label={phase} />
          <h3>La log-vraisemblance, tour après tour</h3>
          <Curves xs={logs.map((_, i) => i + 1)} selected={frame.round > 0 ? frame.round : undefined} xName="tour" label="Log-vraisemblance à chaque tour" zero={false}
            format={(v) => fr(v, 0)} onSelect={(i) => stepper.go(2 * (i + 1))}
            lines={[{ name: "log-vraisemblance", color: CORAL, dots: true, values: logs }]} />
        </>
      );
    }
    if (part === "soft") {
      return (
        <>
          <MixturePlot points={cloud.points} comps={blended.comps} resp={blended.resp} label="Les observations et les composantes du mélange" />
          <div className="legend">
            <span><b>cercles : un et deux écarts-types de chaque composante</b></span>
            <span><b>point cerclé : aucune composante n’en a 90 %</b></span>
          </div>
        </>
      );
    }
    if (part === "count") {
      return (
        <>
          <MixturePlot points={MIXED.points} comps={countFit.comps} resp={countFit.resp} label="Les observations et les composantes trouvées" />
          <BicCurves selected={count} onSelect={(i) => setCount(i + 1)} />
        </>
      );
    }
    return (
      <>
        <MixturePlot points={ALONE.points} comps={alone.comps} resp={alone.resp} label="Deux groupes, une observation isolée et les composantes trouvées" />
        <div className="legend"><span><b>l’observation isolée est en haut à droite : la composante posée dessus devient un point</b></span></div>
      </>
    );
  };

  const controls = () => {
    if (part === "steps") {
      return (
        <>
          <Slider question={COMPONENTS_Q} value={k} output={String(k)} min={2} max={5} ends={["2", "5"]} onChange={(next) => restart({ k: next })} />
          <Slider question={START_Q} value={seed} output={`n° ${seed}`} min={1} max={25} ends={["1", "25"]} onChange={(next) => restart({ seed: next })} />
        </>
      );
    }
    if (part === "soft") {
      return (
        <>
          <Choice question={SHAPE_Q} value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
          <Choice question={KIND_Q} value={kind} options={KIND_OPTIONS} onChange={setKind} />
        </>
      );
    }
    if (part === "count") return <Slider question={COMPONENTS_Q} value={count} output={String(count)} min={1} max={8} ends={["1", "8"]} onChange={setCount} />;
    return <Choice question={FLOOR_Q} value={floor} options={FLOOR_OPTIONS} onChange={setFloor} />;
  };

  return (
    <ThreeMoments to="/melanges-gaussiens" title="Mélanges gaussiens et algorithme EM"
      lead="Des groupes qui se chevauchent, de formes et de tailles différentes. Chaque point reçoit une part de chaque groupe, et chaque groupe est refait avec ses parts, jusqu’à ce que plus rien ne bouge."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={MIXTURE_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            if (challenge.id === "start") return <Choice question={STARTS_Q} value={knobs.starts} options={STARTS_OPTIONS} onChange={(next) => set({ starts: next })} />;
            if (challenge.id === "many") return <Slider question={COMPONENTS_Q} value={knobs.k} output={String(knobs.k)} min={1} max={8} ends={["1", "8"]} onChange={(next) => set({ k: next })} />;
            return <Choice question={FLOOR_Q} value={knobs.floor} options={FLOOR_OPTIONS} onChange={(next) => set({ floor: next })} />;
          }} />
      )}
      course={() => <MixtureCourse doubt={doubt} />}
    />
  );
}

/** The course: the idea, the two formulas with live numbers, the shapes and the counts, the traps. */
function MixtureCourse({ doubt }: { doubt: { parts: { j: number; value: number }[]; total: number } }): JSX.Element {
  const table = useMemo(() => (Object.keys(SHAPES) as Shape[]).map((s) => {
    const cloud = SHAPES[s].make(3);
    const by = COVARIANCES.map((kind) => softAgainstHard(cloud, SHAPES[s].k, kind));
    return { shape: s, kmeans: by[0].kmeans, kinds: by.map((b) => b.mixture) };
  }), []);
  const choices = choicesOf();
  const [first, second, third] = doubt.parts;
  return (
    <CourseSheet
      retain={[
        "Un mélange gaussien décrit les données comme plusieurs lois normales : chaque composante a un poids, un centre et une forme (covariance). Chaque point reçoit de chaque composante une part, la responsabilité.",
        "EM alterne deux étapes : donner les parts avec les composantes actuelles (E), refaire les composantes avec les parts (M). La log-vraisemblance ne baisse jamais, mais ne monte qu’au sommet le plus proche du départ : on essaie plusieurs départs.",
        "k-means est le cas limite : composantes rondes de même taille, parts tout ou rien. Un mélange à formes libres suit des groupes allongés, inclinés ou de tailles différentes.",
        "La vraisemblance monte toujours avec le nombre de composantes : pour le choisir, BIC ou AIC retirent un prix par paramètre.",
        "Une composante qui ne décrit qu’un point voit sa variance tomber à zéro et la vraisemblance monter sans fin : on garde un plancher sous les variances.",
      ]}
      source={<>Source : Introduction to Machine Learning, séance 6 : le modèle à deux régimes, dont les paramètres sont estimés par EM, et k-means. Les mélanges à deux dimensions, les parts, le choix du nombre de composantes par BIC, l’effondrement d’une composante et les trois défis vont au-delà des diapositives. Observations simulées, calculs en JavaScript dans votre navigateur. Voir aussi{" "}
        <Link to="/k-means">k-means</Link> · <Link to="/detection-de-regimes">la détection de régimes</Link> · <Link to="/dbscan">DBSCAN</Link></>}>
      <section>
        <h2>L'idée en mots simples</h2>
        <p>k-means range chaque point dans un groupe, sans nuance, avec des groupes ronds. Un mélange gaussien garde la nuance : un point entre deux groupes reçoit une part de chacun, et chaque groupe a sa taille, sa forme et son poids.</p>
        <p>On ne connaît ni les groupes ni les parts, et pour trouver l’un il faut l’autre. EM s’en sort en alternant : des parts avec les groupes du moment, puis des groupes avec les parts du moment.</p>
      </section>
      <section>
        <h2>La formule, en direct</h2>
        <p>Étape E : la part d’une composante dans un point est son poids fois sa densité en ce point, divisés par la somme sur toutes les composantes. Pour le point le plus douteux du meilleur ajustement à trois composantes :</p>
        <div className="formula panel">
          <Term expr={<>π<sub>{first.j + 1}</sub> 𝒩(x)</>} name={`poids × densité, composante ${first.j + 1}`} value={fr(first.value, 2)} color={GROUP_COLORS[first.j]} />
          <span>,</span>
          <Term expr={<>π<sub>{second.j + 1}</sub> 𝒩(x)</>} name={`poids × densité, composante ${second.j + 1}`} value={fr(second.value, 2)} color={GROUP_COLORS[second.j]} />
          <span>,</span>
          <Term expr={<>π<sub>{third.j + 1}</sub> 𝒩(x)</>} name={`poids × densité, composante ${third.j + 1}`} value={fr(third.value, 2)} color={GROUP_COLORS[third.j]} />
          <span>⇒</span>
          <Term expr={<>r<sub>{first.j + 1}</sub></>} name={`sa part dans la composante ${first.j + 1}`} value={share(first.value / doubt.total)} color={MINT} />
        </div>
        <p>Étape M : avec les parts r<sub>ik</sub> comme poids, la composante k reprend N<sub>k</sub> = Σ<sub>i</sub> r<sub>ik</sub> points, un poids N<sub>k</sub> / n, pour centre la moyenne des points pesés par leurs parts, et pour covariance leur dispersion pesée de la même façon.</p>
      </section>
      <section>
        <h2>Plusieurs formes de composantes</h2>
        <p>Part des points rangés dans leur vrai groupe, de k-means et d’un mélange dont les composantes sont rondes (une variance), droites (une variance par axe) ou libres (une covariance complète). Le meilleur de dix départs pour chacun.</p>
        <div className="panel hand">
          <table aria-label="Part des points bien rangés selon la forme des composantes">
            <thead><tr><th scope="col">Nuages</th><th scope="col">k-means</th><th scope="col">ronde</th><th scope="col">droite</th><th scope="col">libre</th></tr></thead>
            <tbody>
              {table.map((row) => <tr key={row.shape}><th scope="row">{SHAPES[row.shape].name}</th><td>{share(row.kmeans)}</td>{row.kinds.map((v, i) => <td key={i}>{share(v)}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
        <p>Une composante libre compte 3 paramètres de forme, une droite 2, une ronde 1 : plus de liberté suit plus de formes, au prix de plus de paramètres à estimer.</p>
      </section>
      <section>
        <h2>Combien de composantes</h2>
        <div className="panel hand">
          <table aria-label="La log-vraisemblance et BIC selon le nombre de composantes">
            <thead><tr><th scope="col">Composantes</th><th scope="col">paramètres</th><th scope="col">log-vraisemblance</th><th scope="col">BIC</th></tr></thead>
            <tbody>
              {choices.map((c) => <tr key={c.k}><th scope="row">{c.k}</th><td>{parameters(c.k, "full")}</td><td>{fr(c.loglik, 1)}</td><td>{fr(c.bic, 0)}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p>BIC vaut −2 fois la log-vraisemblance, plus le nombre de paramètres fois le logarithme du nombre de points. Le plus bas gagne : ici, {chosen(choices)} composantes, soit le vrai nombre de groupes.</p>
      </section>
      <section>
        <h2>Les pièges</h2>
        <p>Le sommet le plus proche. EM ne cesse de monter, mais vers le sommet le plus proche de son départ. Plusieurs départs, ou un départ donné par k-means, et on garde le meilleur.</p>
        <p>La vraisemblance seule. Elle monte avec le nombre de composantes et finirait par une composante par point. Il faut un critère qui pèse les paramètres, ou une validation.</p>
        <p>La composante sur un point. Sa variance tombe à zéro, sa densité devient infinie : un plancher sous les variances, ajouté à chacune, l’empêche. Trop haut, il gonfle les vrais groupes.</p>
        <p>Des composantes sans nom. Les composantes 1, 2 et 3 d’un départ ne sont pas celles d’un autre : seules comptent les formes, pas les numéros.</p>
        <p>Des groupes qui ne sont pas gaussiens. Une composante ronde ou ellipse décrit mal un croissant ou un anneau : le mélange en met plusieurs pour le suivre, et le nombre de composantes ne dit plus le nombre de groupes.</p>
      </section>
    </CourseSheet>
  );
}
