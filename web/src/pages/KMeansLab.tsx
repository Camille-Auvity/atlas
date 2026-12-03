import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { Curves } from "../components/lab/Curves";
import { GroupPlot, IndustryMap, NumberLine } from "../components/lab/kmeansCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, GROUP_COLORS, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  bestStart, CORNER, groupRun, industryRun, KMEANS_CHALLENGES, KS, percent, RUNS, renumbered, scaled, SEEDS, SHAPES, shown, whole,
  type KMeansChallenge, type KMeansKnobs, type Shape,
} from "../lib/challenges/kmeans";
import {
  agreement, best, correlationSplit, lloyd, manyStarts, nearest, randomStart, roundGroups, startReading,
  type Cloud, type Pt,
} from "../lib/demos/kmeans";
import { fr } from "../lib/format";
import { industryReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "steps", name: "Pas à pas" },
  { id: "shapes", name: "Des formes difficiles" },
  { id: "industries", name: "Les industries" },
  { id: "choose", name: "Choisir k et les départs" },
] as const;
type Part = (typeof PARTS)[number]["id"];

const END = Number.MAX_SAFE_INTEGER;
const LINE_POINTS = [1, 2, 3, 8, 10];
const ASK: Record<Part, string> = {
  steps: "Appuyez sur Lecture : chaque point rejoint le centre le plus proche, puis chaque centre va au milieu des siens. Glissez les carrés numérotés pour changer le départ.",
  shapes: "k-means suppose des groupes ronds, de tailles voisines, sans point isolé. Choisissez une forme et regardez où il se trompe.",
  industries: "49 industries simulées, 687 mois chacune. Cliquez deux industries pour comparer leur distance.",
  choose: "Le critère baisse toujours quand k grandit : il ne choisit pas k. Un seul départ non plus ne suffit pas : cliquez un lancement pour voir ses groupes.",
};

type Steps = { shape: Shape; cloud: Cloud; start: Pt[]; k: number; seed: number };
const fresh = (): Steps => ({ shape: "round", cloud: roundGroups(3), start: CORNER, k: 3, seed: 1 });

/** The chart of a challenge: the round groups, the groups of the industries, or the twenty single starts. */
function Challenged({ challenge, knobs }: { challenge: KMeansChallenge; knobs: KMeansKnobs }): JSX.Element {
  if (challenge.id === "trap" || challenge.id === "scale") {
    const { cloud, run } = groupRun(knobs);
    return (
      <>
        <GroupPlot points={cloud.points} labels={run.labels} centres={run.centres.map((c) => shown(c, knobs.stretched))} trails={[]}
          claim={(x, y) => nearest(scaled([x, y], knobs.stretched), run.centres)} />
        <div className="legend">
          <span><b>carrés numérotés : les centres à l’arrêt de l’algorithme</b></span>
          <span><b>fond : la région la plus proche de chaque centre</b></span>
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
        <h3>Un seul départ : 20 lancements avec k = 6</h3>
        <Curves xs={SEEDS} selected={knobs.starts === "single" ? ends.indexOf(Math.max(...ends)) + 1 : undefined} xName="lancement" label="Critère selon le lancement" zero={false} format={whole}
          lines={[
            { name: "un départ", color: SKY, dots: true, values: ends },
            { name: "meilleur", color: AMBER, dashed: true, values: SEEDS.map(() => target) },
          ]} />
        <div className="legend">
          <span><i style={{ background: SKY }} /><b>un seul départ</b></span>
          <span><i style={{ background: AMBER }} /><b>meilleur de 100 départs</b></span>
        </div>
      </>
    );
  }
  const found = best(grid[knobs.k - 2]);
  return (
    <>
      <IndustryMap coords={coords} labels={renumbered(found.labels)} names={data.names} />
      <h3>Choisir k : le critère baisse toujours</h3>
      <Curves xs={KS} selected={knobs.k} xName="nombre de groupes k" label="Meilleur critère selon k" zero={false} format={whole}
        lines={[{ name: "meilleur", color: CORAL, dots: true, values: grid.map((r) => best(r).wcss) }]} />
    </>
  );
}

export default function KMeansLab(): JSX.Element {
  useDocumentTitle("Atlas — k-means");

  const [part, setPart] = useState<Part>("steps");
  const [s, setS] = useState<Steps>(fresh);
  const [k, setK] = useState(6);
  const [single, setSingle] = useState<number | null>(null);
  const [picked, setPicked] = useState<[number, number]>([30, 31]);
  const [hand, setHand] = useState<[number, number]>([1, 2]);
  const [broken, setBroken] = useState(() => untouched(KMEANS_CHALLENGES));

  const points = s.cloud.points;
  const run = useMemo(() => lloyd(points, s.start), [points, s.start]);
  const top = useMemo(() => best(manyStarts(points, s.k, RUNS)), [points, s.k]);
  const stepper = useStepper(END, run.frames.length, 800);
  const frame = run.frames[stepper.step - 1];
  const centres = frame.centres;
  const trails = centres.map((_, c) => run.frames.slice(0, stepper.step).map((f) => f.centres[c]));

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
    const distance = coords[picked[0]].reduce((t, v, i) => t + (v - coords[picked[1]][i]) ** 2, 0);
    return { months, rho, distance };
  }, [data, coords, picked]);

  const line = lloyd(LINE_POINTS.map((v) => [v]), [[hand[0]], [hand[1]]]);

  const change = (next: Partial<Steps>) => {
    stepper.stop();
    setS((old) => ({ ...old, ...next }));
    stepper.end();
  };
  const reshape = (shape: Shape) => {
    const cloud = SHAPES[shape].make(3);
    const n = SHAPES[shape].k;
    change({ shape, cloud, k: n, start: shape === "round" ? CORNER : bestStart(cloud.points, n).start });
  };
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
    setHand([1, 2]);
    stepper.end();
  };

  /** What the shape does to the groups found from the start shown. */
  const shapeReading = (): string => {
    const size = (g: number) => run.labels.filter((l) => l === g).length;
    const last = run.labels[run.labels.length - 1];
    const good = percent(agreement(run.labels, s.cloud.truth));
    if (s.shape === "long") return `Deux bandes allongées : ${good} des points sont bien classés. La frontière passe à mi-chemin des centres et coupe les bandes en travers.`;
    if (s.shape === "unequal") return `15 points serrés à côté de 150 points étalés : le groupe du petit amas reçoit ${size(last)} points. La frontière à mi-chemin des centres mord sur le grand groupe.`;
    return `Une seule observation lointaine prend un centre pour elle (groupe de ${size(last)}) : ${good} des points sont bien classés, les deux vrais groupes sont fusionnés.`;
  };

  const groupSums = frame.labels
    ? frame.centres.map((c, g) => points.reduce((t, p, i) => (frame.labels![i] === g ? t + p.reduce((u, v, j) => u + (v - c[j]) ** 2, 0) : t), 0))
    : [];
  const phase = frame.phase === "start" ? "départ" : `tour ${frame.round} : ${frame.phase === "assign" ? "affecter chaque point" : "déplacer les centres"}`;
  const lineFrames = line.frames.slice(1);

  const kSlider = onGroups ? (
    <Slider question="Combien de groupes ?" value={s.k} min={2} max={8} ends={["2", "8"]} onChange={(n) => change({ k: n, start: randomStart(s.cloud.points, n, s.seed) })} />
  ) : (
    <Slider question="Combien de groupes ?" value={k} min={2} max={12} ends={["2", "12"]} onChange={(n) => { setSingle(null); setK(n); }} />
  );

  return (
    <ThreeMoments to="/k-means" title="k-means"
      lead="Aucune cible : on cherche des groupes dans les données. Chaque point rejoint le centre le plus proche, chaque centre se déplace au milieu des siens, et on recommence."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
          controls={
            <>
              {part === "shapes" && (
                <Choice question="Quelle forme ?" value={s.shape} options={(Object.keys(SHAPES) as Shape[]).filter((shape) => shape !== "round").map((shape) => [shape, SHAPES[shape].name])} onChange={reshape} />
              )}
              {kSlider}
              {!onGroups && (
                <Choice question="Quels groupes afficher ?" value={single === null} options={[[true, "meilleur de 100"], [false, single === null ? "un seul départ" : `lancement ${single}`]]}
                  onChange={(all) => setSingle(all ? null : single === null ? 1 : (single % SEEDS.length) + 1)} />
              )}
              {onGroups && (
                <details className="more">
                  <summary>Un autre réglage</summary>
                  <button type="button" className="btn small control-block" onClick={() => change({ seed: s.seed + 1, start: randomStart(s.cloud.points, s.k, s.seed + 1) })}>Nouveau départ au hasard</button>
                </details>
              )}
            </>
          }
          result={onGroups ? (
            <ResultCard headline={["Critère WCSS", frame.wcss === null ? "–" : fr(frame.wcss, 2)]}
              reading={part === "shapes" && s.shape !== "round" && stepper.step >= run.frames.length ? shapeReading() : startReading(frame.wcss, stepper.step >= run.frames.length, top.wcss, RUNS)}
              figures={[
                [`Meilleur de ${RUNS} départs`, fr(top.wcss, 2)],
                ["Tours jusqu'à l'arrêt", run.rounds],
                ["Bien classés (vrais groupes)", frame.labels ? percent(agreement(frame.labels, s.cloud.truth)) : "–"],
              ]} />
          ) : (
            <ResultCard wide headline={["Critère affiché", whole(grouping.wcss)]} reading={industryReading(single, grouping.wcss, champion.wcss, split.within, split.between)}
              figures={[
                ["Meilleur de 100 départs", whole(champion.wcss), "train"],
                ["Départs sur 100 au meilleur", runs.filter((r) => r.wcss < champion.wcss + 1e-6).length],
                ["Corrélation dans un groupe", fr(split.within, 2)],
                ["Corrélation entre groupes", fr(split.between, 2)],
              ]} />
          )}>
          {onGroups && (
            <>
              <p className="hint">Double-clic : ajouter ou retirer un point.</p>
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
                <span><b>carrés numérotés : les centres, avec leur trajet en pointillés</b></span>
                <span><b>fond : la région la plus proche de chaque centre</b></span>
              </div>
              <PlayBar playing={stepper.running} onToggle={stepper.toggle}
                onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
                onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={phase} />
              <h3>Le critère, demi-tour après demi-tour</h3>
              <Curves xs={run.frames.slice(1).map((_, i) => i + 1)} selected={stepper.step > 1 ? stepper.step - 1 : undefined} xName="demi-tour" label="Critère à chaque demi-tour"
                format={(v) => fr(v, v >= 10 ? 0 : 1)} onSelect={(i) => stepper.go(i + 1)}
                lines={[{ name: "WCSS", color: CORAL, dots: true, values: run.frames.slice(1).map((f) => f.wcss!) }]} />
            </>
          )}
          {part === "industries" && (
            <>
              <IndustryMap coords={coords} labels={colours} names={data.names} picked={picked}
                onPick={(i) => setPicked(([, b]) => [b, i])} />
              <div className="panel hand">
                <table aria-label="Les groupes trouvés">
                  <thead><tr><th scope="col">Groupe</th><th scope="col">taille</th><th scope="col">industries</th></tr></thead>
                  <tbody>
                    {Array.from({ length: k }, (_, g) => {
                      const members = data.names.filter((_, i) => colours[i] === g);
                      const plain = members.filter((n) => n.startsWith("Divers")).length;
                      const others = members.filter((n) => !n.startsWith("Divers"));
                      return (
                        <tr key={g}>
                          <th scope="row"><span className="swatch" style={{ background: GROUP_COLORS[g] }} />{g + 1}</th>
                          <td>{members.length}</td>
                          <td>{[...others, ...(plain ? [`${plain} ${plain > 1 ? "industries diverses" : "industrie diverse"}`] : [])].join(", ")}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {part === "choose" && (
            <>
              <h3>Choisir k : le critère baisse toujours</h3>
              <Curves xs={KS} selected={k} xName="nombre de groupes k" label="Meilleur critère selon k" zero={false} format={whole}
                onSelect={(n) => { setSingle(null); setK(n); }}
                lines={[{ name: "meilleur", color: CORAL, dots: true, values: grid.map((r) => best(r).wcss) }]} />
              <h3>Un seul départ : 20 lancements avec k = {k}</h3>
              <Curves xs={SEEDS} selected={single ?? undefined} xName="lancement" label="Critère selon le lancement" zero={false} format={whole}
                onSelect={(seed) => setSingle(seed)}
                lines={[
                  { name: "un départ", color: SKY, dots: true, values: runs.slice(0, SEEDS.length).map((r) => r.wcss) },
                  { name: "meilleur", color: AMBER, dashed: true, values: SEEDS.map(() => champion.wcss) },
                ]} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>un seul départ (cliquez pour voir ses groupes)</b></span>
                <span><i style={{ background: AMBER }} /><b>meilleur de 100 départs</b></span>
              </div>
              <button type="button" className="btn control-block" onClick={reset}>Réinitialiser</button>
            </>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={KMEANS_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("start") && (
                <Choice question="Quel départ ?" value={knobs.start} options={[["trap", "ce départ-là"], ["best", "le meilleur de 40 départs"]]} onChange={(start) => set({ start })} />
              )}
              {challenge.offers.includes("stretched") && (
                <Choice question="Quelle unité pour x₂ ?" value={knobs.stretched} options={[[false, "comme x₁"], [true, "10 fois plus fine"]]} onChange={(stretched) => set({ stretched })} />
              )}
              {challenge.offers.includes("k") && (
                <Slider question="Combien de groupes ?" value={knobs.k} min={2} max={12} ends={["2", "12"]} onChange={(n) => set({ k: n })} />
              )}
              {challenge.offers.includes("starts") && (
                <Choice question="Combien de départs ?" value={knobs.starts} options={[["single", "un seul"], ["best", "le meilleur de 100"]]} onChange={(starts) => set({ starts })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Chaque point rejoint le centre le plus proche, chaque centre va à la moyenne des siens : le critère baisse à chaque demi-tour.",
            "L’algorithme s’arrête toujours, mais sur un minimum local : lancez beaucoup de départs et gardez le meilleur.",
            "k-means suppose des groupes ronds, de tailles voisines, dans une même unité : standardisez d’abord.",
            "Le critère baisse toujours avec k : il ne choisit pas k. Cherchez un coude, et des groupes qui se racontent.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 6. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/detection-de-regimes">Fiche suivante : la détection de régimes</Link></>}>
        <section>
          <h2>L'idée en mots simples</h2>
          <p>On choisit k, on pose k centres au hasard, puis on alterne deux gestes : chaque point rejoint le centre le plus proche ; chaque centre va à la moyenne de ses points. On s'arrête quand plus rien ne change.</p>
          <p>Chaque geste fait baisser le critère, donc l'algorithme s'arrête toujours. Mais il s'arrête à un minimum local, qui dépend du départ : on le lance de nombreuses fois et on garde le meilleur.</p>
          <p>k-means suppose des groupes ronds, de tailles voisines, mesurés dans la même unité, et force chaque point dans un seul groupe. Pour des industries, des groupes évitent de croire qu'on diversifie en achetant dix titres qui bougent ensemble.</p>
        </section>
        <section>
          <h2>La formule, en direct</h2>
          {onGroups ? (
            <>
              <div className="formula panel">
                <Term expr={<>WCSS</>} name="somme des carrés dans les groupes" value={frame.wcss === null ? "–" : fr(frame.wcss, 2)} color={CORAL} />
                <span>=</span>
                {frame.labels
                  ? groupSums.map((v, g) => <Term key={g} expr={<>Σ ‖x − µ<sub>{g + 1}</sub>‖²</>} name={`${g ? "+ " : ""}groupe ${g + 1}`} value={fr(v, 2)} color={GROUP_COLORS[g]} />)
                  : <span>les points ne sont pas encore affectés</span>}
              </div>
              <p className="muted small-text">Le centre µ d'un groupe est la moyenne de ses points : c'est le point dont la somme des carrés des distances aux autres est la plus petite.</p>
            </>
          ) : (
            <>
              <div className="formula panel">
                <Term expr={<>d<sup>2</sup></>} name={`${data.names[picked[0]]} et ${data.names[picked[1]]}`} value={fr(pair.distance, 0)} color={CORAL} />
                <span>=</span>
                <Term expr={<>2 (T − 1)</>} name={`${pair.months} mois`} value={String(2 * (pair.months - 1))} color={TEXT} />
                <span>×</span>
                <Term expr={<>(1 − ρ)</>} name="1 moins leur corrélation" value={fr(1 - pair.rho, 3)} color={AMBER} />
              </div>
              <p className="muted small-text">Entre deux séries standardisées, la distance ne dépend que de leur corrélation : deux industries sont proches quand elles bougent ensemble.</p>
            </>
          )}
        </section>
        <section>
          <h2>Refaire le calcul à la main</h2>
          <p>Cinq nombres, 1, 2, 3, 8 et 10, et deux centres de départ à placer vous-même.</p>
          {([0, 1] as const).map((i) => (
            <label key={i} className="slider control-block">
              <span className="slider-label"><span>Centre de départ {i + 1}</span><output>{hand[i]}</output></span>
              <input type="range" min={0} max={12} step={1} value={hand[i]} aria-label={`Centre de départ ${i + 1}`} onChange={(e) => setHand((h) => (i === 0 ? [Number(e.target.value), h[1]] : [h[0], Number(e.target.value)]))} />
            </label>
          ))}
          <NumberLine values={LINE_POINTS} labels={line.labels} centres={line.centres.map((c) => c[0])} />
          <div className="panel hand">
            <table aria-label="k-means à la main">
              <thead><tr><th scope="col">Étape</th><th scope="col">groupe 1</th><th scope="col">groupe 2</th><th scope="col">centres</th><th scope="col">critère</th></tr></thead>
              <tbody>
                {lineFrames.map((f, i) => (
                  <tr key={i}>
                    <th scope="row">{f.round} · {f.phase === "assign" ? "affecter" : "déplacer"}</th>
                    {[0, 1].map((g) => <td key={g}>{LINE_POINTS.filter((_, n) => f.labels![n] === g).join(", ") || "vide"}</td>)}
                    <td>{f.centres.map((c) => fr(c[0], 2)).join(" ; ")}</td>
                    <td>{fr(f.wcss!, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        </CourseSheet>
      )} />
  );
}
