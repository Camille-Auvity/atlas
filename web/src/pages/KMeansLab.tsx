import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { Curves } from "../components/lab/Curves";
import { GroupPlot, IndustryMap } from "../components/lab/kmeansCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, GROUP_COLORS, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  groupRun, industryRun, KMEANS_CHALLENGES, KS, percent, RUNS, renumbered, scaled, SEEDS, SHAPES, shown, whole,
  type KMeansChallenge, type KMeansKnobs, type Shape,
} from "../lib/challenges/kmeans";
import { agreement, best, correlationSplit, nearest, randomStart, startReading } from "../lib/demos/kmeans";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { industryReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { KMeansLesson } from "./kmeans/Lesson";
import { KMeansMemo } from "./kmeans/Memo";
import { fresh, shapeReading, useGroups } from "./kmeans/useGroups";
import { dmath } from "../lib/dmath";

const PARTS = [
  { id: "steps", name: tr("Pas à pas", "Step by step") },
  { id: "shapes", name: tr("Des formes difficiles", "Difficult shapes") },
  { id: "industries", name: tr("Les industries", "The industries") },
  { id: "choose", name: tr("Choisir k et les départs", "Choosing k and the starts") },
] as const;
type Part = (typeof PARTS)[number]["id"];

/** The first family of industries is the catch-all one ("Divers"): its members are left unnamed on the map. */
const MISC = 0;
const ASK: Record<Part, string> = {
  steps: tr(
    "Appuyez sur Lecture : chaque point rejoint le centre le plus proche, puis chaque centre va au milieu des siens. Glissez les carrés numérotés pour changer le départ.",
    "Press Play: each point joins the nearest center, then each center moves to the middle of its points. Drag the numbered squares to change the start.",
  ),
  shapes: tr(
    "k-means suppose des groupes ronds, de tailles voisines, sans point isolé. Choisissez une forme et regardez où il se trompe.",
    "k-means assumes round groups of similar sizes, with no stray point. Pick a shape and see where it goes wrong.",
  ),
  industries: tr(
    "49 industries simulées, 687 mois chacune. Cliquez deux industries pour comparer leur distance.",
    "49 simulated industries, 687 months each. Click two industries to compare their distance.",
  ),
  choose: tr(
    "Le critère baisse toujours quand k grandit : il ne choisit pas k. Un seul départ non plus ne suffit pas : cliquez un lancement pour voir ses groupes.",
    "The criterion always goes down as k grows: it does not choose k. A single start is not enough either: click a run to see its groups.",
  ),
};

/** The chart of a challenge: the round groups, the groups of the industries, or the twenty single starts. */
function Challenged({ challenge, knobs }: { challenge: KMeansChallenge; knobs: KMeansKnobs }): JSX.Element {
  if (challenge.id === "trap" || challenge.id === "scale") {
    const { cloud, run } = groupRun(knobs);
    return (
      <>
        <GroupPlot points={cloud.points} labels={run.labels} centres={run.centres.map((c) => shown(c, knobs.stretched))} trails={[]}
          claim={(x, y) => nearest(scaled([x, y], knobs.stretched), run.centres)} />
        <div className="legend">
          <span><b>{tr("carrés numérotés : les centres à l’arrêt de l’algorithme", "numbered squares: the centers when the algorithm stops")}</b></span>
          <span><b>{tr("fond : la région la plus proche de chaque centre", "background: the region closest to each center")}</b></span>
        </div>
      </>
    );
  }
  const { data, coords, grid } = industryRun();
  const runs = grid[4];
  if (challenge.id === "once") {
    const ends = runs.slice(0, SEEDS.length).map((r) => r.wcss);
    const target = best(runs).wcss;
    return (
      <>
        <h3>{tr("Un seul départ : 20 lancements avec k = 6", "A single start: 20 runs with k = 6")}</h3>
        <Curves xs={SEEDS} selected={knobs.starts === "single" ? ends.indexOf(Math.max(...ends)) + 1 : undefined} xName={tr("lancement", "run")} label={tr("Critère selon le lancement", "Criterion by run")} zero={false} format={whole}
          lines={[
            { name: tr("un départ", "one start"), color: SKY, dots: true, values: ends },
            { name: tr("meilleur", "best"), color: AMBER, dashed: true, values: SEEDS.map(() => target) },
          ]} />
        <div className="legend">
          <span><i style={{ background: SKY }} /><b>{tr("un seul départ", "a single start")}</b></span>
          <span><i className="dashed" style={{ background: AMBER }} /><b>{tr("meilleur de 100 départs", "best of 100 starts")}</b></span>
        </div>
      </>
    );
  }
  const found = best(grid[knobs.k - 2]);
  return (
    <>
      <IndustryMap coords={coords} labels={renumbered(found.labels)} names={data.names} quiet={data.truth.map((f) => f === MISC)} />
      <h3>{tr("Choisir k : le critère baisse toujours", "Choosing k: the criterion always goes down")}</h3>
      <Curves xs={KS} selected={knobs.k} xName={tr("nombre de groupes k", "number of groups k")} label={tr("Meilleur critère selon k", "Best criterion by k")} zero={false} format={whole}
        lines={[{ name: tr("meilleur", "best"), color: CORAL, dots: true, values: grid.map((r) => best(r).wcss) }]} />
    </>
  );
}

export default function KMeansLab(): JSX.Element {
  useDocumentTitle(tr("Atlas — k-means", "Atlas — k-means"));

  const [part, setPart] = useState<Part>("steps");
  const [k, setK] = useState(6);
  const [single, setSingle] = useState<number | null>(null);
  const [picked, setPicked] = useState<[number, number]>([30, 31]);
  const [broken, setBroken] = useState(() => untouched(KMEANS_CHALLENGES));

  const { s, setS, run, top, stepper, frame, centres, trails, change, reshape } = useGroups();

  const onGroups = part === "steps" || part === "shapes";
  const { data, coords, grid } = useMemo(() => industryRun(), []);
  const runs = grid[k - 2];
  const champion = useMemo(() => best(runs), [runs]);
  const grouping = single === null ? champion : runs[single - 1];
  const colours = renumbered(grouping.labels);
  const split = correlationSplit(data.series, grouping.labels);

  const pair = useMemo(() => {
    const [a, b] = picked.map((i) => data.series[i]);
    const months = a.length;
    const rho = a.reduce((t, v, i) => t + v * b[i], 0) / (months - 1);
    const distance = coords[picked[0]].reduce((t, v, i) => t + dmath.pow(v - coords[picked[1]][i], 2), 0);
    return { months, rho, distance };
  }, [data, coords, picked]);

  const open = (next: Part) => {
    setPart(next);
    if (next === "steps" && s.shape !== "round") reshape("round");
    else if (next === "shapes" && s.shape === "round") reshape("long");
    else stepper.end();
  };
  const reset = () => {
    stepper.stop();
    setPart("steps");
    setS(fresh());
    setK(6);
    setSingle(null);
    setPicked([30, 31]);
    stepper.end();
  };

  const phase = frame.phase === "start"
    ? tr("départ", "start")
    : tr(`tour ${frame.round} : ${frame.phase === "assign" ? "affecter chaque point" : "déplacer les centres"}`, `round ${frame.round}: ${frame.phase === "assign" ? "assign each point" : "move the centers"}`);

  const kSlider = onGroups ? (
    <Slider question={tr("Combien de groupes ?", "How many groups?")} value={s.k} min={2} max={8} ends={["2", "8"]} onChange={(n) => change({ k: n, start: randomStart(s.cloud.points, n, s.seed) })} />
  ) : (
    <Slider question={tr("Combien de groupes ?", "How many groups?")} value={k} min={2} max={12} ends={["2", "12"]} onChange={(n) => { setSingle(null); setK(n); }} />
  );

  return (
    <FicheLayers to="/k-means" title="k-means" minutes={12}
      lead={tr("Aucune cible : on cherche des groupes dans les données. Chaque point rejoint le centre le plus proche, chaque centre se déplace au milieu des siens, et on recommence.",
        "No target: you look for groups in the data. Each point joins the nearest center, each center moves to the middle of its points, and you start again.")}
      goals={[
        tr("décrire les deux gestes de k-means et pourquoi il s’arrête ;", "describe the two moves of k-means and why it stops;"),
        tr("dire pourquoi un seul départ ne suffit pas ;", "say why a single start is not enough;"),
        tr("reconnaître les formes où k-means se trompe, et pourquoi il ne choisit pas k.", "recognize the shapes where k-means goes wrong, and why it does not choose k."),
      ]}
      needs={[{ to: "/mise-a-l-echelle", name: tr("Mise à l’échelle des variables", "Feature scaling") }]}
      lesson={(go) => <KMeansLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          controls={
            <>
              {part === "shapes" && (
                <Choice question={tr("Quelle forme ?", "Which shape?")} value={s.shape} options={(Object.keys(SHAPES) as Shape[]).filter((shape) => shape !== "round").map((shape) => [shape, SHAPES[shape].name])} onChange={reshape} />
              )}
              {kSlider}
              {!onGroups && (
                <Choice question={tr("Quels groupes afficher ?", "Which groups to show?")} value={single === null}
                  options={[[true, tr("meilleur de 100", "best of 100")], [false, single === null ? tr("un seul départ", "a single start") : tr(`lancement ${single}`, `run ${single}`)]]}
                  onChange={(all) => setSingle(all ? null : single === null ? 1 : (single % SEEDS.length) + 1)} />
              )}
              {onGroups && (
                <details className="more">
                  <summary>{tr("Un autre réglage", "Another setting")}</summary>
                  <button type="button" className="btn small control-block" onClick={() => change({ seed: s.seed + 1, start: randomStart(s.cloud.points, s.k, s.seed + 1) })}>{tr("Nouveau départ au hasard", "New random start")}</button>
                </details>
              )}
            </>
          }
          result={onGroups ? (
            <ResultCard headline={[tr("Critère WCSS", "WCSS criterion"), frame.wcss === null ? "–" : num(frame.wcss, 2)]}
              reading={part === "shapes" && s.shape !== "round" && stepper.step >= run.frames.length ? shapeReading(s, run) : startReading(frame.wcss, stepper.step >= run.frames.length, top.wcss, RUNS)}
              figures={[
                [tr(`Meilleur de ${RUNS} départs`, `Best of ${RUNS} starts`), num(top.wcss, 2)],
                [tr("Tours jusqu'à l'arrêt", "Rounds until it stops"), run.rounds],
                [tr("Bien classés (vrais groupes)", "Correctly classified (true groups)"), frame.labels ? percent(agreement(frame.labels, s.cloud.truth)) : "–"],
              ]} />
          ) : (
            <ResultCard wide headline={[tr("Critère affiché", "Criterion shown"), whole(grouping.wcss)]} reading={industryReading(single, grouping.wcss, champion.wcss, split.within, split.between)}
              figures={[
                [tr("Meilleur de 100 départs", "Best of 100 starts"), whole(champion.wcss), "train"],
                [tr("Départs sur 100 au meilleur", "Starts out of 100 at the best"), runs.filter((r) => r.wcss < champion.wcss + 1e-6).length],
                [tr("Corrélation dans un groupe", "Correlation within a group"), num(split.within, 2)],
                [tr("Corrélation entre groupes", "Correlation between groups"), num(split.between, 2)],
              ]} />
          )}>
          {onGroups && (
            <>
              <p className="hint">{tr("Double-clic : ajouter ou retirer un point.", "Double-click: add or remove a point.")}</p>
              <GroupPlot points={s.cloud.points} labels={frame.labels} centres={centres} trails={trails}
                claim={(x, y) => nearest([x, y], frame.centres)}
                onCentre={(index, x, y) => change({ start: s.start.map((c, i) => (i === index ? [x, y] : c)) })}
                onToggle={(index, x, y) => {
                  const { points: p, truth } = s.cloud;
                  if (index >= 0) {
                    if (p.length > s.k + 3) change({ cloud: { points: p.filter((_, i) => i !== index), truth: truth.filter((_, i) => i !== index) } });
                  } else {
                    // A new point belongs, in truth, to the group of its closest neighbour.
                    change({ cloud: { points: [...p, [x, y]], truth: [...truth, truth[nearest([x, y], p)]] } });
                  }
                }} />
              <div className="legend">
                <span><b>{tr("carrés numérotés : les centres, avec leur trajet en pointillés", "numbered squares: the centers, with their path dotted")}</b></span>
                <span><b>{tr("fond : la région la plus proche de chaque centre", "background: the region closest to each center")}</b></span>
              </div>
              <PlayBar playing={stepper.running} onToggle={stepper.toggle}
                onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
                onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={phase} />
              <h3>{tr("Le critère, demi-tour après demi-tour", "The criterion, half-step by half-step")}</h3>
              <Curves xs={run.frames.slice(1).map((_, i) => i + 1)} selected={stepper.step > 1 ? stepper.step - 1 : undefined} xName={tr("demi-tour", "half-step")} label={tr("Critère à chaque demi-tour", "Criterion at each half-step")}
                format={(v) => num(v, v >= 10 ? 0 : 1)} onSelect={(i) => stepper.go(i + 1)}
                lines={[{ name: "WCSS", color: CORAL, dots: true, values: run.frames.slice(1).map((f) => f.wcss!) }]} />
            </>
          )}
          {part === "industries" && (
            <>
              <IndustryMap coords={coords} labels={colours} names={data.names} quiet={data.truth.map((f) => f === MISC)} picked={picked}
                onPick={(i) => setPicked(([, b]) => [b, i])} />
              <div className="panel hand">
                <table aria-label={tr("Les groupes trouvés", "The groups found")}>
                  <thead><tr><th scope="col">{tr("Groupe", "Group")}</th><th scope="col">{tr("taille", "size")}</th><th scope="col">{tr("industries", "industries")}</th></tr></thead>
                  <tbody>
                    {Array.from({ length: k }, (_, g) => {
                      const inside = data.names.map((_, i) => i).filter((i) => colours[i] === g);
                      const members = inside.map((i) => data.names[i]);
                      const plain = inside.filter((i) => data.truth[i] === MISC).length;
                      const others = inside.filter((i) => data.truth[i] !== MISC).map((i) => data.names[i]);
                      return (
                        <tr key={g}>
                          <th scope="row"><span className="swatch" style={{ background: GROUP_COLORS[g] }} />{g + 1}</th>
                          <td>{members.length}</td>
                          <td>{[...others, ...(plain ? [tr(`${plain} ${plain > 1 ? "industries diverses" : "industrie diverse"}`, `${plain} miscellaneous ${plain > 1 ? "industries" : "industry"}`)] : [])].join(", ")}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <details className="more">
                <summary>{tr("La distance entre deux industries, en formule", "The distance between two industries, as a formula")}</summary>
                <div className="formula panel">
                  <Term expr={<>d<sup>2</sup></>} name={tr(`${data.names[picked[0]]} et ${data.names[picked[1]]}`, `${data.names[picked[0]]} and ${data.names[picked[1]]}`)} value={num(pair.distance, 0)} color={CORAL} />
                  <span>=</span>
                  <Term expr={<>2 (T − 1)</>} name={tr(`${pair.months} mois`, `${pair.months} months`)} value={String(2 * (pair.months - 1))} color={TEXT} />
                  <span>×</span>
                  <Term expr={<>(1 − ρ)</>} name={tr("1 moins leur corrélation", "1 minus their correlation")} value={num(1 - pair.rho, 3)} color={AMBER} />
                </div>
                <p className="muted small-text">{tr("Entre deux séries standardisées, la distance ne dépend que de leur corrélation : deux industries sont proches quand elles bougent ensemble.",
                  "Between two standardized series, the distance depends only on their correlation: two industries are close when they move together.")}</p>
              </details>
            </>
          )}
          {part === "choose" && (
            <>
              <h3>{tr("Choisir k : le critère baisse toujours", "Choosing k: the criterion always goes down")}</h3>
              <Curves xs={KS} selected={k} xName={tr("nombre de groupes k", "number of groups k")} label={tr("Meilleur critère selon k", "Best criterion by k")} zero={false} format={whole}
                onSelect={(n) => { setSingle(null); setK(n); }}
                lines={[{ name: tr("meilleur", "best"), color: CORAL, dots: true, values: grid.map((r) => best(r).wcss) }]} />
              <h3>{tr(`Un seul départ : 20 lancements avec k = ${k}`, `A single start: 20 runs with k = ${k}`)}</h3>
              <Curves xs={SEEDS} selected={single ?? undefined} xName={tr("lancement", "run")} label={tr("Critère selon le lancement", "Criterion by run")} zero={false} format={whole}
                onSelect={(seed) => setSingle(seed)}
                lines={[
                  { name: tr("un départ", "one start"), color: SKY, dots: true, values: runs.slice(0, SEEDS.length).map((r) => r.wcss) },
                  { name: tr("meilleur", "best"), color: AMBER, dashed: true, values: SEEDS.map(() => champion.wcss) },
                ]} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>{tr("un seul départ (cliquez pour voir ses groupes)", "a single start (click to see its groups)")}</b></span>
                <span><i className="dashed" style={{ background: AMBER }} /><b>{tr("meilleur de 100 départs", "best of 100 starts")}</b></span>
              </div>
              <button type="button" className="btn control-block" onClick={reset}>{tr("Réinitialiser", "Reset")}</button>
            </>
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={KMEANS_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("start") && (
                <Choice question={tr("Quel départ ?", "Which start?")} value={knobs.start} options={[["trap", tr("ce départ-là", "this start")], ["best", tr("le meilleur de 40 départs", "the best of 40 starts")]]} onChange={(start) => set({ start })} />
              )}
              {challenge.offers.includes("stretched") && (
                <Choice question={tr("Quelle unité pour x₂ ?", "Which unit for x₂?")} value={knobs.stretched} options={[[false, tr("comme x₁", "same as x₁")], [true, tr("10 fois plus fine", "10 times finer")]]} onChange={(stretched) => set({ stretched })} />
              )}
              {challenge.offers.includes("k") && (
                <Slider question={tr("Combien de groupes ?", "How many groups?")} value={knobs.k} min={2} max={12} ends={["2", "12"]} onChange={(n) => set({ k: n })} />
              )}
              {challenge.offers.includes("starts") && (
                <Choice question={tr("Combien de départs ?", "How many starts?")} value={knobs.starts} options={[["single", tr("un seul", "a single one")], ["best", tr("le meilleur de 100", "the best of 100")]]} onChange={(starts) => set({ starts })} />
              )}
            </>
          )} />
      )}
      memo={() => <KMeansMemo />} />
  );
}
