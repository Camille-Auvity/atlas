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
import { num, percentOf, thousandths } from "../lib/format";
import { tr } from "../lib/i18n";
import { blendReading, collapseReading, criterionReading, stepReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "steps", name: tr("Pas à pas", "Step by step") }, { id: "soft", name: tr("Des parts, pas un choix", "Shares, not a choice") },
  { id: "count", name: tr("Combien de composantes", "How many components") }, { id: "collapse", name: tr("Une composante sur un point", "A component on one point") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  steps: tr("Trois groupes de formes différentes, dont deux se touchent. Appuyez sur Lecture : chaque point reçoit une part de chaque composante, puis chaque composante est refaite avec ses parts.", "Three groups of different shapes, two of them touching. Press Play: each point gets a share from each component, then each component is rebuilt with its shares."),
  soft: tr("Les mêmes points, rangés par un mélange et par k-means. Changez la forme des nuages et celle des composantes, et voyez qui retrouve les vrais groupes.", "The same points, sorted by a mixture and by k-means. Change the shape of the clouds and of the components, and see which one finds the real groups."),
  count: tr("La log-vraisemblance monte toujours quand on ajoute des composantes : elle ne dit pas combien en garder. BIC retire un prix par paramètre.", "The log-likelihood always rises as components are added: it does not say how many to keep. BIC charges a price per parameter."),
  collapse: tr("Trois composantes, dont une posée sur une observation isolée. Que lui arrive-t-il quand on ne lui garde aucune largeur ?", "Three components, one of them sitting on an isolated observation. What happens to it when it is left no width?"),
};

const START_Q = tr("Quel départ au hasard ?", "Which random start?");
const COMPONENTS_Q = tr("Combien de composantes ?", "How many components?");
const SHAPE_Q = tr("Quelle forme de nuages ?", "Which shape of clouds?");
const KIND_Q = tr("Quelle forme de composantes ?", "Which shape of components?");
const FLOOR_Q = tr("Combien ajouter à chaque variance ?", "How much to add to each variance?");
const STARTS_Q = tr("Combien de départs essayer ?", "How many starts to try?");

const KIND_OPTIONS: [CovKind, string][] = [["spherical", tr("ronde", "round")], ["diagonal", tr("droite, étirée selon les axes", "straight, stretched along the axes")], ["full", tr("libre, étirée et inclinée", "free, stretched and tilted")]];
const SHAPE_OPTIONS = (Object.keys(SHAPES) as Shape[]).map((s): [Shape, string] => [s, SHAPES[s].name]);
const FLOOR_OPTIONS: [number, string][] = FLOORS.map((f) => [f, floorName(f)]);
const STARTS_OPTIONS: [number, string][] = STARTS.map((n) => [n, { 1: tr("un seul", "just one"), 3: tr("trois", "three"), 10: tr("dix", "ten") }[n] ?? String(n)]);

/** A start that reaches the best fit in a handful of rounds, to open on. */
const OPENING_SEED = 9;
const share = (v: number) => percentOf(v);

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
      <h3>{tr("La log-vraisemblance monte toujours", "The log-likelihood always rises")}</h3>
      <Curves xs={KS} selected={selected} xName={tr("nombre de composantes k", "number of components k")} label={tr("Meilleure log-vraisemblance selon k", "Best log-likelihood by k")} zero={false} format={(v) => num(v, 0)} onSelect={onSelect}
        lines={[{ name: tr("log-vraisemblance", "log-likelihood"), color: CORAL, dots: true, values: choices.map((c) => c.loglik) }]} />
      <h3>{tr("BIC retire un prix par paramètre", "BIC charges a price per parameter")}</h3>
      <Curves xs={KS} selected={selected} xName={tr("nombre de composantes k", "number of components k")} label={tr("BIC selon k", "BIC by k")} zero={false} format={(v) => num(v, 0)} onSelect={onSelect}
        lines={[{ name: "BIC", color: AMBER, dots: true, values: choices.map((c) => c.bic) }]} />
    </>
  );
}

function Challenged({ challenge, knobs }: { challenge: MixtureChallenge; knobs: MixtureKnobs }): JSX.Element {
  if (challenge.id === "start") {
    const fit = startFit(knobs.starts);
    return (
      <>
        <MixturePlot points={MIXED.points} comps={fit.comps} resp={fit.resp} label={tr("Les trois groupes et les composantes trouvées", "The three groups and the components found")} />
        <div className="legend">
          <span><b>{tr("cercles : un et deux écarts-types de chaque composante", "circles: one and two standard deviations of each component")}</b></span>
          <span><b>{tr("point cerclé : aucune composante n’en a 90 %", "circled point: no component has 90% of it")}</b></span>
        </div>
      </>
    );
  }
  if (challenge.id === "many") {
    const fit = fitFor(knobs.k);
    return (
      <>
        <MixturePlot points={MIXED.points} comps={fit.comps} resp={fit.resp} label={tr("Les trois groupes et les composantes trouvées", "The three groups and the components found")} />
        <BicCurves selected={knobs.k} />
      </>
    );
  }
  const fit = aloneFit(knobs.floor);
  return (
    <>
      <MixturePlot points={ALONE.points} comps={fit.comps} resp={fit.resp} label={tr("Deux groupes, une observation isolée et les composantes trouvées", "Two groups, an isolated observation and the components found")} />
      <div className="legend"><span><b>{tr("l’observation isolée est en haut à droite : la composante posée dessus devient un point", "the isolated observation is at the top right: the component placed on it becomes a point")}</b></span></div>
    </>
  );
}

export default function Mixture(): JSX.Element {
  useDocumentTitle(tr("Atlas — Mélanges gaussiens", "Atlas — Gaussian mixtures"));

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
  const phase = frame.phase === "start" ? tr("départ", "start") : tr(`tour ${frame.round} : ${frame.phase === "expect" ? "donner les parts" : "refaire les composantes"}`, `round ${frame.round}: ${frame.phase === "expect" ? "give the shares" : "rebuild the components"}`);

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
        <ResultCard wide headline={[tr("Log-vraisemblance", "Log-likelihood"), loglik === null ? "–" : num(loglik, 1)]}
          reading={stepReading({ phase: frame.phase, loglik, unsure: unsureNow, finished, top: reference.loglik })}
          figures={[
            [tr("Meilleur de dix départs", "Best of ten starts"), num(reference.loglik, 1)], [tr("Tours jusqu’à l’arrêt", "Rounds until it stops"), run.rounds],
            [tr("Points partagés (aucune part de 90 %)", "Split points (no share of 90%)"), frame.resp ? unsureNow : "–"],
          ]} />
      );
    }
    if (part === "soft") {
      return (
        <ResultCard wide headline={[tr("Points bien rangés par le mélange", "Points placed right by the mixture"), share(blend.mixture)]}
          reading={blendReading({ shape, kind, mixture: blend.mixture, kmeans: blend.kmeans, unsure: blend.unsure })}
          figures={[[tr("Points bien rangés par k-means", "Points placed right by k-means"), share(blend.kmeans)], [tr("Points partagés (aucune part de 90 %)", "Split points (no share of 90%)"), blend.unsure]]} />
      );
    }
    if (part === "count") {
      return (
        <ResultCard wide headline={[tr("Critère BIC", "BIC criterion"), num(here.bic, 0)]}
          reading={criterionReading({ k: count, best, loglik: here.loglik, bic: here.bic, bestBic: choices[best - 1].bic })}
          figures={[[tr("Log-vraisemblance", "Log-likelihood"), num(here.loglik, 1)], [tr("Paramètres libres", "Free parameters"), parameters(count, "full")], [tr(`Meilleur BIC (${best} composantes)`, `Best BIC (${best} components)`), num(choices[best - 1].bic, 0)]]} />
      );
    }
    return (
      <ResultCard wide headline={[tr("Composantes sur un seul point", "Components on a single point"), stuck]}
        reading={collapseReading({ stuck, narrow, floor: floorName(floor), found, loglik: alone.loglik })}
        figures={[[tr("Log-vraisemblance", "Log-likelihood"), num(alone.loglik, 1)], [tr("Écart-type de la plus étroite", "Standard deviation of the narrowest"), thousandths(narrow)], [tr("Points des vrais groupes bien rangés", "Points of the real groups placed right"), share(found)]]} />
    );
  };

  const chart = () => {
    if (part === "steps") {
      return (
        <>
          <MixturePlot points={MIXED.points} comps={frame.comps} resp={frame.resp} trails={trails} label={tr("Les observations, les composantes et leurs parts", "The observations, the components and their shares")} />
          <div className="legend">
            <span><b>{tr("cercles : un et deux écarts-types de chaque composante", "circles: one and two standard deviations of each component")}</b></span>
            <span><b>{tr("couleur pâle ou point cerclé : une part partagée entre deux composantes", "pale color or circled point: a share split between two components")}</b></span>
          </div>
          <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
            onReset={() => { restart({ k: 3, seed: OPENING_SEED }); }} speed={stepper.speed} onSpeed={stepper.setSpeed} label={phase} />
          <h3>{tr("La log-vraisemblance, tour après tour", "The log-likelihood, round after round")}</h3>
          <Curves xs={logs.map((_, i) => i + 1)} selected={frame.round > 0 ? frame.round : undefined} xName={tr("tour", "round")} label={tr("Log-vraisemblance à chaque tour", "Log-likelihood at each round")} zero={false}
            format={(v) => num(v, 0)} onSelect={(i) => stepper.go(2 * (i + 1))}
            lines={[{ name: tr("log-vraisemblance", "log-likelihood"), color: CORAL, dots: true, values: logs }]} />
        </>
      );
    }
    if (part === "soft") {
      return (
        <>
          <MixturePlot points={cloud.points} comps={blended.comps} resp={blended.resp} label={tr("Les observations et les composantes du mélange", "The observations and the components of the mixture")} />
          <div className="legend">
            <span><b>{tr("cercles : un et deux écarts-types de chaque composante", "circles: one and two standard deviations of each component")}</b></span>
            <span><b>{tr("point cerclé : aucune composante n’en a 90 %", "circled point: no component has 90% of it")}</b></span>
          </div>
        </>
      );
    }
    if (part === "count") {
      return (
        <>
          <MixturePlot points={MIXED.points} comps={countFit.comps} resp={countFit.resp} label={tr("Les observations et les composantes trouvées", "The observations and the components found")} />
          <BicCurves selected={count} onSelect={(i) => setCount(i + 1)} />
        </>
      );
    }
    return (
      <>
        <MixturePlot points={ALONE.points} comps={alone.comps} resp={alone.resp} label={tr("Deux groupes, une observation isolée et les composantes trouvées", "Two groups, an isolated observation and the components found")} />
        <div className="legend"><span><b>{tr("l’observation isolée est en haut à droite : la composante posée dessus devient un point", "the isolated observation is at the top right: the component placed on it becomes a point")}</b></span></div>
      </>
    );
  };

  const controls = () => {
    if (part === "steps") {
      return (
        <>
          <Slider question={COMPONENTS_Q} value={k} output={String(k)} min={2} max={5} ends={["2", "5"]} onChange={(next) => restart({ k: next })} />
          <Slider question={START_Q} value={seed} output={tr(`n° ${seed}`, `#${seed}`)} min={1} max={25} ends={["1", "25"]} onChange={(next) => restart({ seed: next })} />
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
    <ThreeMoments to="/melanges-gaussiens" title={tr("Mélanges gaussiens et algorithme EM", "Gaussian mixtures and the EM algorithm")}
      lead={tr("Des groupes qui se chevauchent, de formes et de tailles différentes. Chaque point reçoit une part de chaque groupe, et chaque groupe est refait avec ses parts, jusqu’à ce que plus rien ne bouge.", "Groups that overlap, with different shapes and sizes. Each point gets a share of each group, and each group is rebuilt with its shares, until nothing moves any more.")}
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
      retain={tr([
        "Un mélange gaussien décrit les données comme plusieurs lois normales : chaque composante a un poids, un centre et une forme (covariance). Chaque point reçoit de chaque composante une part, la responsabilité.",
        "EM alterne deux étapes : donner les parts avec les composantes actuelles (E), refaire les composantes avec les parts (M). La log-vraisemblance ne baisse jamais, mais ne monte qu’au sommet le plus proche du départ : on essaie plusieurs départs.",
        "k-means est le cas limite : composantes rondes de même taille, parts tout ou rien. Un mélange à formes libres suit des groupes allongés, inclinés ou de tailles différentes.",
        "La vraisemblance monte toujours avec le nombre de composantes : pour le choisir, BIC ou AIC retirent un prix par paramètre.",
        "Une composante qui ne décrit qu’un point voit sa variance tomber à zéro et la vraisemblance monter sans fin : on garde un plancher sous les variances.",
      ], [
        "A Gaussian mixture describes the data as several normal distributions: each component has a weight, a center and a shape (covariance). Each point gets a share from each component, the responsibility.",
        "EM alternates two steps: give the shares with the current components (E), rebuild the components with the shares (M). The log-likelihood never goes down, but only climbs to the peak nearest the start: try several starts.",
        "k-means is the limiting case: round components of the same size, all-or-nothing shares. A mixture with free shapes follows groups that are elongated, tilted or of different sizes.",
        "The likelihood always rises with the number of components: to choose it, BIC or AIC charge a price per parameter.",
        "A component that describes a single point sees its variance fall to zero and the likelihood climb without end: keep a floor under the variances.",
      ])}
      source={<>{tr("Source : Introduction to Machine Learning, séance 6 : le modèle à deux régimes, dont les paramètres sont estimés par EM, et k-means. Les mélanges à deux dimensions, les parts, le choix du nombre de composantes par BIC, l’effondrement d’une composante et les trois défis vont au-delà des diapositives. Observations simulées, calculs en JavaScript dans votre navigateur. Voir aussi", "Source: Introduction to Machine Learning, session 6: the two-regime model, whose parameters are estimated by EM, and k-means. Two-dimensional mixtures, the shares, choosing the number of components by BIC, the collapse of a component and the three challenges go beyond the slides. Simulated observations, computed in JavaScript in your browser. See also")}{" "}
        <Link to="/k-means">k-means</Link> · <Link to="/detection-de-regimes">{tr("la détection de régimes", "regime detection")}</Link> · <Link to="/dbscan">DBSCAN</Link></>}>
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("k-means range chaque point dans un groupe, sans nuance, avec des groupes ronds. Un mélange gaussien garde la nuance : un point entre deux groupes reçoit une part de chacun, et chaque groupe a sa taille, sa forme et son poids.", "k-means puts each point in one group, with no nuance, and with round groups. A Gaussian mixture keeps the nuance: a point between two groups gets a share of each, and each group has its own size, shape and weight.")}</p>
        <p>{tr("On ne connaît ni les groupes ni les parts, et pour trouver l’un il faut l’autre. EM s’en sort en alternant : des parts avec les groupes du moment, puis des groupes avec les parts du moment.", "We know neither the groups nor the shares, and to find one you need the other. EM gets out of it by alternating: shares from the current groups, then groups from the current shares.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p>{tr("Étape E : la part d’une composante dans un point est son poids fois sa densité en ce point, divisés par la somme sur toutes les composantes. Pour le point le plus douteux du meilleur ajustement à trois composantes :", "E step: a component’s share in a point is its weight times its density at that point, divided by the sum over all components. For the most doubtful point of the best three-component fit:")}</p>
        <div className="formula panel">
          <Term expr={<>π<sub>{first.j + 1}</sub> 𝒩(x)</>} name={tr(`poids × densité, composante ${first.j + 1}`, `weight × density, component ${first.j + 1}`)} value={num(first.value, 2)} color={GROUP_COLORS[first.j]} />
          <span>,</span>
          <Term expr={<>π<sub>{second.j + 1}</sub> 𝒩(x)</>} name={tr(`poids × densité, composante ${second.j + 1}`, `weight × density, component ${second.j + 1}`)} value={num(second.value, 2)} color={GROUP_COLORS[second.j]} />
          <span>,</span>
          <Term expr={<>π<sub>{third.j + 1}</sub> 𝒩(x)</>} name={tr(`poids × densité, composante ${third.j + 1}`, `weight × density, component ${third.j + 1}`)} value={num(third.value, 2)} color={GROUP_COLORS[third.j]} />
          <span>⇒</span>
          <Term expr={<>r<sub>{first.j + 1}</sub></>} name={tr(`sa part dans la composante ${first.j + 1}`, `its share in component ${first.j + 1}`)} value={share(first.value / doubt.total)} color={MINT} />
        </div>
        <p>{tr(<>Étape M : avec les parts r<sub>ik</sub> comme poids, la composante k reprend N<sub>k</sub> = Σ<sub>i</sub> r<sub>ik</sub> points, un poids N<sub>k</sub> / n, pour centre la moyenne des points pesés par leurs parts, et pour covariance leur dispersion pesée de la même façon.</>, <>M step: with the shares r<sub>ik</sub> as weights, component k takes over N<sub>k</sub> = Σ<sub>i</sub> r<sub>ik</sub> points, a weight N<sub>k</sub> / n, as its center the mean of the points weighted by their shares, and as its covariance their spread weighted the same way.</>)}</p>
      </section>
      <section>
        <h2>{tr("Plusieurs formes de composantes", "Several shapes of components")}</h2>
        <p>{tr("Part des points rangés dans leur vrai groupe, de k-means et d’un mélange dont les composantes sont rondes (une variance), droites (une variance par axe) ou libres (une covariance complète). Le meilleur de dix départs pour chacun.", "Share of points placed in their true group, by k-means and by a mixture whose components are round (one variance), straight (one variance per axis) or free (a full covariance). The best of ten starts for each.")}</p>
        <div className="panel hand">
          <table aria-label={tr("Part des points bien rangés selon la forme des composantes", "Share of points placed right by shape of components")}>
            <thead><tr><th scope="col">{tr("Nuages", "Clouds")}</th><th scope="col">k-means</th><th scope="col">{tr("ronde", "round")}</th><th scope="col">{tr("droite", "straight")}</th><th scope="col">{tr("libre", "free")}</th></tr></thead>
            <tbody>
              {table.map((row) => <tr key={row.shape}><th scope="row">{SHAPES[row.shape].name}</th><td>{share(row.kmeans)}</td>{row.kinds.map((v, i) => <td key={i}>{share(v)}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
        <p>{tr("Une composante libre compte 3 paramètres de forme, une droite 2, une ronde 1 : plus de liberté suit plus de formes, au prix de plus de paramètres à estimer.", "A free component has 3 shape parameters, a straight one 2, a round one 1: more freedom follows more shapes, at the price of more parameters to estimate.")}</p>
      </section>
      <section>
        <h2>{tr("Combien de composantes", "How many components")}</h2>
        <div className="panel hand">
          <table aria-label={tr("La log-vraisemblance et BIC selon le nombre de composantes", "The log-likelihood and BIC by number of components")}>
            <thead><tr><th scope="col">{tr("Composantes", "Components")}</th><th scope="col">{tr("paramètres", "parameters")}</th><th scope="col">{tr("log-vraisemblance", "log-likelihood")}</th><th scope="col">BIC</th></tr></thead>
            <tbody>
              {choices.map((c) => <tr key={c.k}><th scope="row">{c.k}</th><td>{parameters(c.k, "full")}</td><td>{num(c.loglik, 1)}</td><td>{num(c.bic, 0)}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p>{tr(<>BIC vaut −2 fois la log-vraisemblance, plus le nombre de paramètres fois le logarithme du nombre de points. Le plus bas gagne : ici, {chosen(choices)} composantes, soit le vrai nombre de groupes.</>, <>BIC equals −2 times the log-likelihood, plus the number of parameters times the logarithm of the number of points. The lowest wins: here, {chosen(choices)} components, the true number of groups.</>)}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "The traps")}</h2>
        <p>{tr("Le sommet le plus proche. EM ne cesse de monter, mais vers le sommet le plus proche de son départ. Plusieurs départs, ou un départ donné par k-means, et on garde le meilleur.", "The nearest peak. EM keeps climbing, but toward the peak nearest its start. Try several starts, or a start given by k-means, and keep the best.")}</p>
        <p>{tr("La vraisemblance seule. Elle monte avec le nombre de composantes et finirait par une composante par point. Il faut un critère qui pèse les paramètres, ou une validation.", "The likelihood alone. It rises with the number of components and would end with one component per point. You need a criterion that weighs the parameters, or a validation.")}</p>
        <p>{tr("La composante sur un point. Sa variance tombe à zéro, sa densité devient infinie : un plancher sous les variances, ajouté à chacune, l’empêche. Trop haut, il gonfle les vrais groupes.", "The component on a point. Its variance falls to zero, its density becomes infinite: a floor under the variances, added to each, prevents it. Too high, and it inflates the real groups.")}</p>
        <p>{tr("Des composantes sans nom. Les composantes 1, 2 et 3 d’un départ ne sont pas celles d’un autre : seules comptent les formes, pas les numéros.", "Nameless components. Components 1, 2 and 3 of one start are not those of another: only the shapes count, not the numbers.")}</p>
        <p>{tr("Des groupes qui ne sont pas gaussiens. Une composante ronde ou ellipse décrit mal un croissant ou un anneau : le mélange en met plusieurs pour le suivre, et le nombre de composantes ne dit plus le nombre de groupes.", "Groups that are not Gaussian. A round or elliptical component describes a crescent or a ring poorly: the mixture uses several to follow it, and the number of components no longer tells the number of groups.")}</p>
      </section>
    </CourseSheet>
  );
}
