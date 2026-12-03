import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Curves } from "../components/lab/Curves";
import { GroupPlot, IndustryMap, NumberLine } from "../components/lab/kmeansCharts";
import { LabHead } from "../components/lab/LabHead";
import { PlayBar } from "../components/lab/PlayBar";
import { Term } from "../components/lab/Term";
import { useStepper } from "../components/lab/useStepper";
import { AMBER, CORAL, GROUP_COLORS, SKY, TEXT } from "../components/lab/view";
import {
  agreement, best, compact, correlationSplit, industries, lloyd, longGroups, manyStarts, nearest, randomStart, roundGroups, startReading, strayPoint, unequalGroups,
  type Cloud, type Pt, type Run,
} from "../lib/demos/kmeans";
import { fr } from "../lib/format";
import { useDocumentTitle } from "../lib/useDocumentTitle";

type Tab = "steps" | "industries";
type Shape = "round" | "long" | "unequal" | "stray";

const END = Number.MAX_SAFE_INTEGER;
const RUNS = 40;
const KS = Array.from({ length: 11 }, (_, i) => i + 2);
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const SHAPES: Record<Shape, { name: string; make: (seed: number) => Cloud; k: number }> = {
  round: { name: "ronds", make: roundGroups, k: 3 },
  long: { name: "allongés", make: longGroups, k: 2 },
  unequal: { name: "inégaux", make: unequalGroups, k: 2 },
  stray: { name: "point isolé", make: strayPoint, k: 2 },
};
/** All three centres in the same corner, far from two of the groups. */
const CORNER: Pt[] = [[0.08, 0.9], [0.15, 0.82], [0.1, 0.75]];
/** Two centres share one group and the third is left with the two others. */
const TRAP: Pt[] = [[0.2, 0.25], [0.28, 0.35], [0.62, 0.5]];
const LINE_POINTS = [1, 2, 3, 8, 10];
const HINTS: Record<Tab, string> = {
  steps: "Glissez les carrés numérotés pour changer le départ. Double-clic : ajouter ou retirer un point.",
  industries: "49 industries simulées, 687 mois chacune. Cliquez deux industries pour comparer leur distance.",
};

const percent = (v: number, digits = 0) => `${fr(v * 100, digits)} %`;
/** The industry criteria run into the thousands: written in full, where `fr` would switch to powers of ten. */
const whole = (v: number) => Math.round(v).toLocaleString("fr-FR");
/** The cloud as the algorithm sees it: the second variable possibly in a unit ten times finer. */
const scaled = (p: Pt, stretched: boolean): Pt => (stretched ? [p[0], p[1] * 10] : p);
const shown = (p: Pt, stretched: boolean): Pt => (stretched ? [p[0], p[1] / 10] : p);
const bestStart = (points: Pt[], k: number): { start: Pt[]; run: Run } => {
  const runs = manyStarts(points, k, RUNS);
  const top = best(runs);
  return { start: randomStart(points, k, runs.indexOf(top) + 1), run: top };
};
/** Groups numbered in the order their first member appears, so colours stay put. */
function renumbered(labels: number[]): number[] {
  const names = new Map<number, number>();
  return labels.map((l) => {
    if (!names.has(l)) names.set(l, names.size);
    return names.get(l)!;
  });
}

type Steps = { shape: Shape; cloud: Cloud; start: Pt[]; k: number; stretched: boolean; seed: number };
const fresh = (): Steps => ({ shape: "round", cloud: roundGroups(3), start: CORNER, k: 3, stretched: false, seed: 1 });

export default function KMeansLab(): JSX.Element {
  useDocumentTitle("Atlas — k-means");

  const [tab, setTab] = useState<Tab>("steps");
  const [s, setS] = useState<Steps>(fresh);
  const [k, setK] = useState(6);
  const [single, setSingle] = useState<number | null>(null);
  const [picked, setPicked] = useState<[number, number]>([30, 31]);
  const [hand, setHand] = useState<[number, number]>([1, 2]);
  const [verdict, setVerdict] = useState<string | null>(null);

  const points = useMemo(() => s.cloud.points.map((p) => scaled(p, s.stretched)), [s.cloud, s.stretched]);
  const run = useMemo(() => lloyd(points, s.start.map((c) => scaled(c, s.stretched))), [points, s.start, s.stretched]);
  const top = useMemo(() => best(manyStarts(points, s.k, RUNS)), [points, s.k]);
  const stepper = useStepper(END, run.frames.length, 800);
  const frame = run.frames[stepper.step - 1];
  const centres = frame.centres.map((c) => shown(c, s.stretched));
  const trails = centres.map((_, c) => run.frames.slice(0, stepper.step).map((f) => shown(f.centres[c], s.stretched)));

  const data = useMemo(() => industries(), []);
  const coords = useMemo(() => compact(data.series), [data]);
  const open = tab === "industries";
  const grid = useMemo(() => (open ? KS.map((n) => manyStarts(coords, n, 100)) : null), [open, coords]);
  const runs = grid?.[k - 2] ?? null;
  const champion = useMemo(() => (runs ? best(runs) : null), [runs]);
  const grouping = runs && champion ? (single === null ? champion : runs[single - 1]) : null;
  const colours = grouping ? renumbered(grouping.labels) : null;
  const split = grouping ? correlationSplit(data.series, grouping.labels) : null;

  const pair = useMemo(() => {
    const [a, b] = picked.map((i) => data.series[i]);
    const months = a.length;
    const rho = a.reduce((t, v, i) => t + v * b[i], 0) / (months - 1);
    const distance = coords[picked[0]].reduce((t, v, i) => t + (v - coords[picked[1]][i]) ** 2, 0);
    return { months, rho, distance };
  }, [data, coords, picked]);

  const line = lloyd(LINE_POINTS.map((v) => [v]), [[hand[0]], [hand[1]]]);

  const interrupt = () => {
    stepper.stop();
    setVerdict(null);
  };
  const change = (next: Partial<Steps>) => {
    interrupt();
    setS((old) => ({ ...old, ...next }));
    stepper.end();
  };
  const reshape = (shape: Shape) => {
    const cloud = SHAPES[shape].make(3);
    const n = SHAPES[shape].k;
    change({ shape, cloud, k: n, stretched: false, start: shape === "round" ? CORNER : randomStart(cloud.points, n, s.seed) });
  };
  const reset = () => {
    interrupt();
    setTab("steps");
    setS(fresh());
    setK(6);
    setSingle(null);
    setPicked([30, 31]);
    setHand([1, 2]);
    stepper.end();
  };

  const breakWith = (scenario: "trap" | "long" | "unequal" | "stray" | "scale" | "most" | "once") => {
    stepper.stop();
    if (scenario === "most" || scenario === "once") {
      const all = KS.map((n) => manyStarts(coords, n, 100));
      setTab("industries");
      if (scenario === "most") {
        const values = all.map((r) => best(r).wcss);
        setK(12);
        setSingle(null);
        setVerdict(`Le critère baisse toujours : ${whole(values[0])} avec 2 groupes, ${whole(values[10])} avec 12, et 0 avec 49, un groupe par industrie. On ne peut pas choisir k en le minimisant : cherchez un coude, et des groupes qui se racontent.`);
      } else {
        const six = all[4];
        const target = best(six).wcss;
        const ends = six.slice(0, SEEDS.length).map((r) => r.wcss);
        const hits = ends.filter((v) => v < target + 1e-6).length;
        const worst = ends.indexOf(Math.max(...ends));
        setK(6);
        setSingle(worst + 1);
        setVerdict(`Sur ${SEEDS.length} lancements à un seul départ, ${hits === 0 ? "aucun n'atteint" : `${hits} atteignent`} le meilleur des 100 (${whole(target)}) : ils finissent entre ${whole(Math.min(...ends))} et ${whole(Math.max(...ends))}. Voici le pire. Lancez toujours beaucoup de départs.`);
      }
      return;
    }
    setTab("steps");
    stepper.end();
    if (scenario === "trap") {
      const cloud = roundGroups(3);
      const stuck = lloyd(cloud.points, TRAP);
      setS({ shape: "round", cloud, start: TRAP, k: 3, stretched: false, seed: s.seed });
      setVerdict(`Deux centres partent dans le même groupe : l'algorithme s'arrête avec un critère de ${fr(stuck.wcss, 2)}, contre ${fr(best(manyStarts(cloud.points, 3, RUNS)).wcss, 2)} pour le meilleur de ${RUNS} départs. Il n'a trouvé qu'un minimum local. Appuyez sur Lecture.`);
      return;
    }
    if (scenario === "scale") {
      const cloud = roundGroups(3);
      const stretched = cloud.points.map((p) => scaled(p, true));
      const found = bestStart(stretched, 3);
      setS({ shape: "round", cloud, start: found.start.map((c) => shown(c, true)), k: 3, stretched: true, seed: s.seed });
      setVerdict(`x₂ exprimée dans une unité dix fois plus fine : les distances ne voient presque plus x₁. Même le meilleur de ${RUNS} départs ne classe bien que ${percent(agreement(found.run.labels, cloud.truth))} des points, contre ${percent(agreement(best(manyStarts(cloud.points, 3, RUNS)).labels, cloud.truth))} à la même échelle. Standardisez d'abord.`);
      return;
    }
    const cloud = SHAPES[scenario].make(3);
    const found = bestStart(cloud.points, 2);
    setS({ shape: scenario, cloud, start: found.start, k: 2, stretched: false, seed: s.seed });
    const sizes = [0, 1].map((c) => found.run.labels.filter((l) => l === c).length);
    if (scenario === "long") {
      setVerdict(`Deux bandes allongées : même le meilleur de ${RUNS} départs ne classe bien que ${percent(agreement(found.run.labels, cloud.truth))} des points. La frontière passe à mi-chemin des centres et coupe les bandes en travers.`);
    } else if (scenario === "unequal") {
      const small = found.run.labels[found.run.labels.length - 1];
      setVerdict(`15 points serrés à côté de 150 points étalés : k-means donne ${sizes[small]} points au groupe du petit amas. La frontière à mi-chemin des centres mord sur le grand groupe.`);
    } else {
      const alone = found.run.labels[found.run.labels.length - 1];
      setVerdict(`Une seule observation lointaine prend un centre pour elle (groupe de ${sizes[alone]}) : les deux vrais groupes, ${sizes[1 - alone]} points, sont fusionnés. C'est le meilleur de ${RUNS} départs.`);
    }
  };

  const groupSums = frame.labels
    ? frame.centres.map((c, g) => points.reduce((t, p, i) => (frame.labels![i] === g ? t + p.reduce((u, v, j) => u + (v - c[j]) ** 2, 0) : t), 0))
    : [];
  const phase = frame.phase === "start" ? "départ" : `tour ${frame.round} : ${frame.phase === "assign" ? "affecter chaque point" : "déplacer les centres"}`;
  const lineFrames = line.frames.slice(1);

  return (
    <>
      <LabHead to="/k-means" title="k-means"
        lead="Aucune cible : on cherche des groupes dans les données. Chaque point rejoint le centre le plus proche, chaque centre se déplace au milieu des siens, et on recommence." />

      <div className="lab">
        <section className="stage panel" aria-label="Graphique">
          <div className="stage-top">
            <div className="seg" role="tablist" aria-label="Graphique affiché">
              <button type="button" role="tab" aria-selected={tab === "steps"} onClick={() => { interrupt(); setTab("steps"); }}>Pas à pas</button>
              <button type="button" role="tab" aria-selected={tab === "industries"} onClick={() => { interrupt(); setTab("industries"); }}>Les industries</button>
            </div>
            <p className="hint">{HINTS[tab]}</p>
          </div>

          {tab === "steps" ? (
            <>
              <GroupPlot points={s.cloud.points} labels={frame.labels} centres={centres} trails={trails}
                claim={(x, y) => nearest(scaled([x, y], s.stretched), frame.centres)}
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
              <PlayBar playing={stepper.running} onToggle={() => { setVerdict(null); stepper.toggle(); }}
                onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
                onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={phase} />
              <h3>Le critère, demi-tour après demi-tour</h3>
              <Curves xs={run.frames.slice(1).map((_, i) => i + 1)} selected={stepper.step > 1 ? stepper.step - 1 : undefined} xName="demi-tour" label="Critère à chaque demi-tour"
                format={(v) => fr(v, v >= 10 ? 0 : 1)} onSelect={(i) => { setVerdict(null); stepper.go(i + 1); }}
                lines={[{ name: "WCSS", color: CORAL, dots: true, values: run.frames.slice(1).map((f) => f.wcss!) }]} />
            </>
          ) : grouping && colours && champion && runs && grid ? (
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
              <h3>Choisir k : le critère baisse toujours</h3>
              <Curves xs={KS} selected={k} xName="nombre de groupes k" label="Meilleur critère selon k" zero={false} format={whole}
                onSelect={(n) => { setVerdict(null); setSingle(null); setK(n); }}
                lines={[{ name: "meilleur", color: CORAL, dots: true, values: grid.map((r) => best(r).wcss) }]} />
              <h3>Un seul départ : 20 lancements avec k = {k}</h3>
              <Curves xs={SEEDS} selected={single ?? undefined} xName="lancement" label="Critère selon le lancement" zero={false} format={whole}
                onSelect={(seed) => { setVerdict(null); setSingle(seed); }}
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
          ) : null}
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            {tab === "steps" ? (
              <>
                <label className="slider">
                  <span className="slider-label"><span>Combien de groupes ?</span><output>{s.k}</output></span>
                  <input type="range" min={2} max={8} step={1} value={s.k} aria-label="Combien de groupes ?" onChange={(e) => { const n = Number(e.target.value); change({ k: n, start: randomStart(s.cloud.points, n, s.seed) }); }} />
                  <span className="ends"><span>2</span><span>8</span></span>
                </label>
                <div className="control-block">
                  <span className="slider-label">Quelle forme ?</span>
                  <div className="seg" role="group" aria-label="Quelle forme ?">
                    {(Object.keys(SHAPES) as Shape[]).map((shape) => <button key={shape} type="button" aria-pressed={s.shape === shape} onClick={() => reshape(shape)}>{SHAPES[shape].name}</button>)}
                  </div>
                </div>
                <div className="control-block">
                  <span className="slider-label">Quelle unité pour x₂ ?</span>
                  <div className="seg" role="group" aria-label="Quelle unité pour x₂ ?">
                    <button type="button" aria-pressed={!s.stretched} onClick={() => change({ stretched: false })}>comme x₁</button>
                    <button type="button" aria-pressed={s.stretched} onClick={() => change({ stretched: true })}>10 fois plus fine</button>
                  </div>
                </div>
                <button type="button" className="btn small control-block" onClick={() => change({ seed: s.seed + 1, start: randomStart(s.cloud.points, s.k, s.seed + 1) })}>Nouveau départ au hasard</button>
              </>
            ) : grouping && champion && runs && split ? (
              <>
                <label className="slider">
                  <span className="slider-label"><span>Combien de groupes ?</span><output>{k}</output></span>
                  <input type="range" min={2} max={12} step={1} value={k} aria-label="Combien de groupes ?" onChange={(e) => { setVerdict(null); setSingle(null); setK(Number(e.target.value)); }} />
                  <span className="ends"><span>2</span><span>12</span></span>
                </label>
                <div className="control-block">
                  <span className="slider-label">Groupes affichés</span>
                  <div className="seg" role="group" aria-label="Groupes affichés">
                    <button type="button" aria-pressed={single === null} onClick={() => { setVerdict(null); setSingle(null); }}>meilleur de 100</button>
                    <button type="button" aria-pressed={single !== null} onClick={() => { setVerdict(null); setSingle(single === null ? 1 : (single % SEEDS.length) + 1); }}>{single === null ? "un seul départ" : `lancement ${single}`}</button>
                  </div>
                </div>
                <dl className="stats">
                  <div><dt>Critère affiché</dt><dd className="test">{whole(grouping.wcss)}</dd></div>
                  <div><dt>Meilleur de 100 départs</dt><dd className="train">{whole(champion.wcss)}</dd></div>
                  <div><dt>Corrélation dans un groupe</dt><dd>{fr(split.within, 2)}</dd></div>
                  <div><dt>Corrélation entre groupes</dt><dd>{fr(split.between, 2)}</dd></div>
                  <div><dt>Départs sur 100 au meilleur</dt><dd>{runs.filter((r) => r.wcss < champion.wcss + 1e-6).length}</dd></div>
                </dl>
              </>
            ) : null}
          </div>

          {tab === "steps" && (
            <section className="result" aria-label="Résultat">
              <dl className="headline">
                <div><dt>Critère WCSS</dt><dd>{frame.wcss === null ? "–" : fr(frame.wcss, 2)}</dd></div>
              </dl>
              <p aria-live="polite">{startReading(frame.wcss, stepper.step >= run.frames.length, top.wcss, RUNS)}</p>
              <dl>
                <div><dt>Meilleur de {RUNS} départs</dt><dd>{fr(top.wcss, 2)}</dd></div>
                <div><dt>Tours jusqu'à l'arrêt</dt><dd>{run.rounds}</dd></div>
                <div><dt>Bien classés (vrais groupes)</dt><dd>{frame.labels ? percent(agreement(frame.labels, s.cloud.truth)) : "–"}</dd></div>
              </dl>
            </section>
          )}

          <div className="panel">
            <h3>Casse le modèle</h3>
            <div className="breaks">
              <button type="button" className="btn primary" onClick={() => breakWith("trap")}>Un mauvais départ</button>
              <button type="button" className="btn" onClick={() => breakWith("long")}>Des groupes allongés</button>
              <button type="button" className="btn" onClick={() => breakWith("unequal")}>Des tailles inégales</button>
              <button type="button" className="btn" onClick={() => breakWith("stray")}>Un point isolé</button>
              <button type="button" className="btn" onClick={() => breakWith("scale")}>Oublier de standardiser</button>
              <button type="button" className="btn" onClick={() => breakWith("most")}>Minimiser le critère pour choisir k</button>
              <button type="button" className="btn" onClick={() => breakWith("once")}>Se contenter d'un départ</button>
            </div>
            {verdict && <p className="verdict" role="status">{verdict}</p>}
          </div>
        </aside>
      </div>

      <div className="explain">
        <section>
          <h2>L'idée en mots simples</h2>
          <p>On choisit k, on pose k centres au hasard, puis on alterne deux gestes : chaque point rejoint le centre le plus proche ; chaque centre va à la moyenne de ses points. On s'arrête quand plus rien ne change.</p>
          <p>Chaque geste fait baisser le critère, donc l'algorithme s'arrête toujours. Mais il s'arrête à un minimum local, qui dépend du départ : on le lance de nombreuses fois et on garde le meilleur.</p>
          <p>k-means suppose des groupes ronds, de tailles voisines, mesurés dans la même unité, et force chaque point dans un seul groupe. Pour des industries, des groupes évitent de croire qu'on diversifie en achetant dix titres qui bougent ensemble.</p>
        </section>
        <section>
          <h2>La formule, en direct</h2>
          {tab === "steps" ? (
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
        <p className="source">
          Source : Introduction to Machine Learning, séance 6. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
          <Link to="/detection-de-regimes">Fiche suivante : la détection de régimes</Link>
        </p>
      </div>
    </>
  );
}
