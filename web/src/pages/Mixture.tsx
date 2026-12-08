import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { Curves } from "../components/lab/Curves";
import { MixturePlot } from "../components/lab/mixtureCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { CORAL } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  aloneFit, ALONE, choicesOf, floorName, groupsFound, MIXED, MIXTURE_CHALLENGES, startFit,
  type MixtureChallenge, type MixtureKnobs,
} from "../lib/challenges/mixture";
import {
  axes, bestOf, chosen, collapsed, em, parameters, SHAPES, softAgainstHard, startAt, TINY, unsure,
  type CovKind, type Shape,
} from "../lib/demos/mixture";
import { num, thousandths } from "../lib/format";
import { tr } from "../lib/i18n";
import { blendReading, collapseReading, criterionReading, stepReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { MixtureLesson } from "./mixture/Lesson";
import { MixtureMemo } from "./mixture/Memo";
import { COMPONENTS_Q, FLOOR_OPTIONS, FLOOR_Q, fitFor, KIND_OPTIONS, KIND_Q, OPENING_SEED, share, SHAPE_OPTIONS, SHAPE_Q, START_Q, STARTS_OPTIONS, STARTS_Q } from "./mixture/settings";
import { BicCurves } from "./mixture/views";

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
    <FicheLayers to="/melanges-gaussiens" title={tr("Mélanges gaussiens et algorithme EM", "Gaussian mixtures and the EM algorithm")} minutes={24}
      lead={tr("Des groupes qui se chevauchent, de formes et de tailles différentes. Chaque point reçoit une part de chaque groupe, et chaque groupe est refait avec ses parts, jusqu’à ce que plus rien ne bouge.", "Groups that overlap, with different shapes and sizes. Each point gets a share of each group, and each group is rebuilt with its shares, until nothing moves any more.")}
      goals={[
        tr("expliquer ce que sont les parts d’un point et comment EM alterne les deux étapes ;", "explain what the shares of a point are and how EM alternates the two steps;"),
        tr("dire pourquoi un seul départ ne suffit pas et pourquoi la vraisemblance ne choisit pas le nombre de composantes ;", "say why a single start is not enough and why the likelihood does not choose the number of components;"),
        tr("reconnaître k-means comme cas limite et l’effondrement d’une composante sur un point.", "recognize k-means as the limiting case and the collapse of a component onto a point."),
      ]}
      needs={[{ to: "/k-means", name: "k-means" }]}
      lesson={(go) => <MixtureLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={MIXTURE_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            if (challenge.id === "start") return <Choice question={STARTS_Q} value={knobs.starts} options={STARTS_OPTIONS} onChange={(next) => set({ starts: next })} />;
            if (challenge.id === "many") return <Slider question={COMPONENTS_Q} value={knobs.k} output={String(knobs.k)} min={1} max={8} ends={["1", "8"]} onChange={(next) => set({ k: next })} />;
            return <Choice question={FLOOR_Q} value={knobs.floor} options={FLOOR_OPTIONS} onChange={(next) => set({ floor: next })} />;
          }} />
      )}
      memo={() => <MixtureMemo />} />
  );
}
