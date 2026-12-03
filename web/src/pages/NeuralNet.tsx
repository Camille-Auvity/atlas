import { useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { Curves } from "../components/lab/Curves";
import { FeaturePlane } from "../components/lab/FeaturePlane";
import { ResultCard } from "../components/lab/ResultCard";
import { CELLS, fx, fy, nearestRow, unitX, unitY } from "../components/lab/featureView";
import { HeatCells } from "../components/lab/HeatCells";
import { LabHead } from "../components/lab/LabHead";
import { NetDiagram, SeedStrips, WavePlot } from "../components/lab/netCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { Term } from "../components/lab/Term";
import { useStepper } from "../components/lab/useStepper";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../components/lab/view";
import { sampleRows, type Row } from "../lib/demos/cart";
import {
  backward, COURSE_NET, COURSE_SAMPLE, distinctNeurons, forward, gradientStep, lossOf, parameterCount, predict, train, waveSample, zeros,
  type Activation, type Net, type Sample, type Task,
} from "../lib/demos/net";
import { fr } from "../lib/format";
import { networkReading, seedsReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

type Tab = "wave" | "disk" | "seeds";
type Problem = "wave" | "disk";
type Settings = {
  hidden: number; layers: number; eta: number; decay: number; seed: number; activation: Activation; equal: boolean; raw: boolean;
  epochs: number; batch: number;
};

const END = Number.MAX_SAFE_INTEGER;
/** Above this (epochs × rows × parameters), one training is too slow to redo on every pointer move. */
const LIVE = 4e6;
const FRAMES = 60;
const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1);
const BASE = { decay: 0, activation: "relu" as Activation, equal: false, raw: false, batch: 16 };
const START: Record<Problem, Settings> = {
  wave: { ...BASE, hidden: 4, layers: 1, eta: 0.02, seed: 1, epochs: 500 },
  disk: { ...BASE, hidden: 8, layers: 2, eta: 0.03, seed: 1, epochs: 150 },
};
const WAVE = { n: 60, noise: 0.15, seed: 3 };
/** Few, noisy observations and a large network: the recipe for learning the noise. */
const SMALL = { n: 15, noise: 0.4, seed: 7 };
const LONG: Settings = { ...BASE, hidden: 16, layers: 2, eta: 0.03, seed: 2, epochs: 1500, batch: 8 };
const HINTS: Record<Tab, string> = {
  wave: "Glissez un point. Double-clic pour en ajouter ou en retirer.",
  disk: "Glissez un client. Double-clic pour en ajouter ou en retirer.",
  seeds: "Mêmes données, mêmes réglages : seule la graine change.",
};

const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
const hiddenOf = (s: Settings) => Array<number>(s.layers).fill(s.hidden);

/** What the inputs look like once they enter the network. */
const encodeWave = (rows: Sample[], raw: boolean): Sample[] => (raw ? rows.map((r) => ({ x: [r.x[0] * 100], y: r.y })) : rows);
const encodePoint = (x: number[], raw: boolean): number[] => x.map((v) => (raw ? v * 100 : (v - 0.5) * Math.sqrt(12)));
const encodeDisk = (rows: Row[], raw: boolean): Sample[] => rows.map((r) => ({ x: encodePoint(r.x, raw), y: r.y }));

const waveData = (set: typeof WAVE) => ({ ...set, rows: waveSample(set.seed, set.n, set.noise) });
const waveHeld = (set: typeof WAVE) => waveSample(900 + set.seed, 150, set.noise);
const VALID = sampleRows("disk", 502, 150);
const TEST = sampleRows("disk", 902, 600);

const frames = (epochs: number) => Array.from({ length: FRAMES }, (_, i) => Math.max(1, Math.round(epochs * ((i + 1) / FRAMES) ** 2)));
const options = (s: Settings) => ({ ...s, hidden: hiddenOf(s), keep: frames(s.epochs) });
const fitWave = (rows: Sample[], held: Sample[], s: Settings) => train(encodeWave(rows, s.raw), encodeWave(held, s.raw), "regression", options(s));
const fitDisk = (rows: Row[], s: Settings) => train(encodeDisk(rows, s.raw), encodeDisk(VALID, s.raw), "classification", options(s));

const probability = (net: Net, x: number[], s: Settings) => predict(net, encodePoint(x, s.raw), "classification", s.activation);
const mistakes = (rows: Row[], p: (x: number[]) => number) => rows.filter((r) => (p(r.x) > 0.5) !== (r.y === 1)).length / rows.length;
const lowest = (values: number[]) => values.reduce((best, v, i) => (v < values[best] ? i : best), 0);

function tenNetworks(rows: Row[], s: Settings) {
  const nets = SEEDS.map((seed) => fitDisk(rows, { ...s, seed }).net);
  const mean = (x: number[]) => nets.reduce((t, net) => t + probability(net, x, s), 0) / nets.length;
  return {
    nets,
    mean,
    valid: nets.map((net) => mistakes(VALID, (x) => probability(net, x, s))),
    test: nets.map((net) => mistakes(TEST, (x) => probability(net, x, s))),
    together: mistakes(TEST, mean),
  };
}

/** The line along which a first-layer neuron of the 2-D network switches on. */
function boundary(net: Net, neuron: number, raw: boolean): [number, number][] | null {
  const [w1, w2] = net[0].w[neuron];
  const b = net[0].b[neuron];
  const decode = (u: number) => (raw ? u / 100 : u / Math.sqrt(12) + 0.5);
  const ends = encodePoint([-1, 2], raw);
  if (Math.abs(w2) >= Math.abs(w1)) {
    if (w2 === 0) return null;
    return ends.map((u) => [decode(u), decode(-(b + w1 * u) / w2)]);
  }
  return ends.map((u) => [decode(-(b + w2 * u) / w1), decode(u)]);
}

export default function NeuralNet(): JSX.Element {
  useDocumentTitle("Atlas — Réseau de neurones");

  const [tab, setTab] = useState<Tab>("wave");
  const [all, setAll] = useState(START);
  const [wave, setWave] = useState(() => waveData(WAVE));
  const [rows, setRows] = useState(() => sampleRows("disk", 2, 150));
  const [reach, setReach] = useState(3);
  const [neuron, setNeuron] = useState(0);
  const [paint, setPaint] = useState<0 | 1>(1);
  const [handEta, setHandEta] = useState(0.05);
  const [verdict, setVerdict] = useState<string | null>(null);
  const drag = useRef<number | null>(null);
  const [pending, setPending] = useState<{ index: number; x: number[] } | null>(null);
  const draw = useRef(2);

  const problem: Problem = tab === "wave" ? "wave" : "disk";
  const task: Task = problem === "wave" ? "regression" : "classification";
  const s = all[problem];
  const held = useMemo(() => waveHeld(wave), [wave]);
  const run = useMemo(
    () => (problem === "wave" ? fitWave(wave.rows, held, all.wave) : fitDisk(rows, all.disk)),
    [problem, wave, held, rows, all.wave, all.disk],
  );
  const ten = useMemo(() => (tab === "seeds" ? tenNetworks(rows, all.disk) : null), [tab, rows, all.disk]);

  const stepper = useStepper(END, run.snapshots.length, 110);
  const snapshot = run.snapshots[stepper.step - 1];
  const { net, epoch } = snapshot;
  const best = lowest(run.valid);
  const chosen = Math.min(neuron, net[0].b.length - 1);
  const map = useMemo(() => (tab === "disk" ? CELLS.map((c) => probability(net, c, all.disk)) : null), [tab, net, all.disk]);
  const live = s.epochs * (problem === "wave" ? wave.rows : rows).length * parameterCount(net) < LIVE;
  const fresh = problem === "disk" ? mistakes(TEST, (x) => probability(net, x, s)) : null;

  /** Clients on which the ten networks disagree, from the worst case down. */
  const disputed = useMemo(() => {
    if (!ten) return [];
    const spread = rows.map((r, i) => {
      const values = ten.nets.map((n) => probability(n, r.x, all.disk));
      return { i, values, gap: Math.max(...values) - Math.min(...values) };
    }).sort((a, b) => b.gap - a.gap);
    return [0, 0.05, 0.15, 0.35, 0.7].map((q) => spread[Math.floor(q * (spread.length - 1))]).map((c) => ({
      name: `client ${c.i + 1}`, values: c.values, mean: c.values.reduce((t, v) => t + v, 0) / c.values.length,
    }));
  }, [ten, rows, all.disk]);

  const interrupt = () => {
    stepper.stop();
    setVerdict(null);
  };
  const change = (next: Partial<Settings>, which: Problem = problem) => {
    interrupt();
    setAll((a) => ({ ...a, [which]: { ...a[which], ...next } }));
    stepper.end();
  };
  const open = (next: Tab) => {
    setTab(next);
    stepper.end();
  };
  const reset = () => {
    interrupt();
    setAll(START);
    setWave(waveData(WAVE));
    draw.current = 2;
    setRows(sampleRows("disk", 2, 150));
    setReach(3);
    setNeuron(0);
    open("wave");
  };

  const breakWith = (scenario: "flat" | "equal" | "raw" | "long" | "outside" | "best") => {
    stepper.stop();
    stepper.end();
    const target: Problem = scenario === "long" || scenario === "outside" ? "wave" : scenario === "best" ? "disk" : problem;
    // These three start from the ordinary sine again if the overfitting demo is still loaded.
    const overfit = target === "wave" && wave.n === SMALL.n && (scenario === "flat" || scenario === "equal" || scenario === "raw");
    const data = overfit ? waveData(WAVE) : wave;
    const heldData = overfit ? waveHeld(WAVE) : held;
    if (overfit) setWave(data);
    /** The final loss on the sine, or the error on fresh clients. */
    const score = (settings: Settings) => {
      if (target === "wave") {
        const r = fitWave(data.rows, heldData, settings);
        return { net: r.net, text: fr(r.valid[settings.epochs]) };
      }
      const r = fitDisk(rows, settings);
      return { net: r.net, text: percent(mistakes(TEST, (x) => probability(r.net, x, settings))) };
    };
    const measure = target === "wave" ? "La perte de validation" : "L'erreur sur du neuf";
    const normal: Settings = { ...(overfit ? START.wave : all[target]), activation: "relu", equal: false, raw: false };
    const apply = (next: Settings, view: Tab = target) => {
      setAll((a) => ({ ...a, [target]: next }));
      setTab(view);
    };

    if (scenario === "flat") {
      const next: Settings = { ...normal, activation: "none" };
      const linear = score(next);
      apply(next);
      setReach(3);
      const nobody = target === "disk" && TEST.every((r) => probability(linear.net, r.x, next) <= 0.5);
      setVerdict(`Sans activation, les couches s'emboîtent en un seul modèle linéaire : ${target === "wave" ? "une droite" : "une frontière droite"}. ${nobody ? "Aucune droite n'isole les défauts : il classe tous les clients comme remboursés. " : ""}${measure} : ${linear.text}, contre ${score(normal).text} avec ReLU.`);
    } else if (scenario === "equal") {
      const next: Settings = { ...normal, equal: true };
      const result = score(next);
      apply(next);
      setReach(3);
      setVerdict(`Partis du même poids, les ${next.hidden} neurones de la première couche reçoivent la même correction : il reste ${distinctNeurons(result.net)} neurone différent. ${measure} : ${result.text}, contre ${score(normal).text} avec un départ au hasard.`);
    } else if (scenario === "raw") {
      const next: Settings = { ...normal, raw: true };
      apply(next);
      setReach(3);
      setVerdict(`Entrées multipliées par 100, comme des montants laissés en euros. ${measure} : ${score(next).text}, contre ${score(normal).text} avec des entrées à leur échelle. Standardisez toujours.`);
    } else if (scenario === "long") {
      const small = waveData(SMALL);
      const [free, penalised] = [0, 0.01].map((decay) => fitWave(small.rows, waveHeld(SMALL), { ...LONG, decay }));
      const low = lowest(free.valid);
      setWave(small);
      setReach(3);
      apply(LONG);
      setVerdict(
        `${SMALL.n} points bruités et un réseau de ${parameterCount(free.net)} paramètres. La validation est au plus bas à l'époque ${low} (${fr(free.valid[low])}), puis remonte à ${fr(free.valid[LONG.epochs])} pendant que l'entraînement tombe à ${fr(free.train[LONG.epochs])}. Avec une pénalité α = 0,01, elle finit à ${fr(penalised.valid[LONG.epochs])}.`,
      );
    } else if (scenario === "outside") {
      const next: Settings = { ...START.wave, hidden: 10 };
      const plain = waveData(WAVE);
      const trained = fitWave(plain.rows, waveHeld(WAVE), next).net;
      setWave(plain);
      setReach(6);
      apply(next);
      const at = (v: number) => `${fr(predict(trained, [v], "regression"), 2)} en x = ${fr(v, 0)} (sin : ${fr(Math.sin(v), 2)})`;
      setVerdict(`Hors des données, un réseau ReLU continue en ligne droite : il prédit ${at(-6)} et ${at(6)}. Il n'a rien appris de la période du sinus.`);
    } else {
      const result = tenNetworks(rows, normal);
      const pick = lowest(result.valid);
      const typical = result.test.reduce((t, v) => t + v, 0) / result.test.length;
      apply({ ...normal, seed: pick + 1 }, "seeds");
      setVerdict(
        `La graine ${pick + 1} gagne sur la validation (${percent(result.valid[pick])}). Sur du neuf elle fait ${percent(result.test[pick])}, un réseau en moyenne ${percent(typical)}, et la moyenne des dix réseaux ${percent(result.together)}. La graine n'est pas un réglage : moyennez au lieu de choisir.`,
      );
    }
  };

  const move = (index: number, x: number[]) => setRows((d) => d.map((r, i) => (i === index ? { ...r, x } : r)));
  const release = () => {
    if (pending) move(pending.index, pending.x);
    setPending(null);
    drag.current = null;
  };

  const planeHandlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      interrupt();
      const index = nearestRow(rows, ...svgPoint(event.currentTarget, event));
      if (index < 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = index;
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const index = drag.current;
      if (index === null) return;
      const [px, py] = svgPoint(event.currentTarget, event);
      const x = [unitX(px), unitY(py)];
      if (live) move(index, x);
      else setPending({ index, x });
    },
    onPointerUp: () => release(),
    onDoubleClick: (event: MouseEvent<SVGSVGElement>) => {
      interrupt();
      const [px, py] = svgPoint(event.currentTarget, event);
      const index = nearestRow(rows, px, py);
      setRows((d) => {
        if (index >= 0) return d.length > 20 ? d.filter((_, i) => i !== index) : d;
        return [...d, { x: [unitX(px), unitY(py)], y: paint }];
      });
    },
  };

  const first = net[0];
  const weights = first.w[chosen];
  const hand = useMemo(() => {
    const pass = forward(COURSE_NET, COURSE_SAMPLE.x);
    const slope = zeros(COURSE_NET);
    backward(COURSE_NET, COURSE_SAMPLE, "regression", slope);
    return { pass, slope };
  }, []);
  const stepped = gradientStep(COURSE_NET, [COURSE_SAMPLE], "regression", handEta);
  const after = forward(stepped, COURSE_SAMPLE.x).output;
  const corrections: [string, (n: Net) => number][] = [
    ["biais de sortie c", (n) => n[1].b[0]],
    ["poids de sortie v₁", (n) => n[1].w[0][0]],
    ["poids de sortie v₂", (n) => n[1].w[0][1]],
    ["neurone 1 : biais", (n) => n[0].b[0]],
    ["neurone 2 : biais", (n) => n[0].b[1]],
    ["neurone 2 : poids de x₁", (n) => n[0].w[1][0]],
    ["neurone 2 : poids de x₂", (n) => n[0].w[1][1]],
  ];

  return (
    <>
      <LabHead to="/reseau-de-neurones" title="Réseau de neurones"
        lead="Des sommes pondérées, une fonction qui plie, et des couches qui s'empilent. Entraînez le réseau et regardez les droites devenir des courbes." />

      <div className="lab">
        <section className="stage panel" aria-label="Graphique">
          <div className="stage-top">
            <div className="seg" role="tablist" aria-label="Graphique affiché">
              <button type="button" role="tab" aria-selected={tab === "wave"} onClick={() => open("wave")}>Les plis ReLU</button>
              <button type="button" role="tab" aria-selected={tab === "disk"} onClick={() => open("disk")}>Une frontière courbe</button>
              <button type="button" role="tab" aria-selected={tab === "seeds"} onClick={() => open("seeds")}>Dix graines</button>
            </div>
            <p className="hint">{HINTS[tab]}</p>
          </div>

          {tab === "wave" && (
            <>
              <WavePlot data={wave.rows} net={net} activation={s.activation} scale={s.raw ? 100 : 1} reach={reach} selected={chosen} live={live}
                onMove={(index, x, y) => { interrupt(); setWave((w) => ({ ...w, rows: w.rows.map((r, i) => (i === index ? { x: [x], y } : r)) })); }}
                onToggle={(index, x, y) => {
                  interrupt();
                  setWave((w) => {
                    if (index >= 0) return w.rows.length > 5 ? { ...w, rows: w.rows.filter((_, i) => i !== index) } : w;
                    return { ...w, rows: [...w.rows, { x: [x], y }] };
                  });
                }} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>réseau</b></span>
                <span><i style={{ background: MINT }} /><b>vraie courbe sin x (pointillés)</b></span>
                <span><i style={{ background: SKY }} /><b>observations</b></span>
                {s.layers === 1 && s.activation === "relu" && <span><i style={{ background: AMBER }} /><b>apport du neurone choisi, son pli en bas</b></span>}
              </div>
            </>
          )}
          {tab === "disk" && map && (
            <>
              <FeaturePlane label="Probabilité de défaut donnée par le réseau" rows={pending ? rows.map((r, i) => (i === pending.index ? { ...r, x: pending.x } : r)) : rows} background={<HeatCells values={map} />} handlers={planeHandlers}>
                {s.activation === "relu" && first.b.map((_, j) => {
                  const line = boundary(net, j, s.raw);
                  return line && <line key={j} x1={fx(line[0][0])} y1={fy(line[0][1])} x2={fx(line[1][0])} y2={fy(line[1][1])}
                    stroke={j === chosen ? AMBER : TEXT} strokeWidth={j === chosen ? 3 : 1} opacity={j === chosen ? 0.95 : 0.2} />;
                })}
                <ellipse cx={fx(0.56)} cy={fy(0.46)} rx={fx(0.87) - fx(0.56)} ry={fy(0.15) - fy(0.46)} fill="none" stroke={MINT} strokeWidth={3} strokeDasharray="10 8" />
              </FeaturePlane>
              <div className="legend">
                <span><i style={{ background: AMBER }} /><b>défaut (losanges)</b></span>
                <span><i style={{ background: SKY }} /><b>remboursé (ronds)</b></span>
                <span><i style={{ background: MINT }} /><b>vraie frontière (pointillés)</b></span>
                {s.activation === "relu" && <span><i style={{ background: TEXT }} /><b>droites : là où un neurone de la première couche s'allume</b></span>}
              </div>
            </>
          )}
          {tab === "seeds" && ten && (
            <>
              <h3>Erreur sur du neuf, graine par graine</h3>
              <Curves xs={SEEDS} selected={s.seed <= 10 ? s.seed : 1} xName="graine" label="Erreur selon la graine" zero={false} format={(v) => percent(v, 0)}
                onSelect={(seed) => change({ seed })}
                lines={[
                  { name: "test", color: CORAL, values: ten.test, dots: true },
                  { name: "valid", color: AMBER, values: ten.valid, dashed: true },
                  { name: "together", color: MINT, values: SEEDS.map(() => ten.together) },
                ]} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>sur du neuf</b></span>
                <span><i style={{ background: AMBER }} /><b>sur la validation (pointillés)</b></span>
                <span><i style={{ background: MINT }} /><b>moyenne des dix réseaux, sur du neuf</b></span>
              </div>
              <h3>Les mêmes clients, dix réseaux</h3>
              <p className="muted small-text">Probabilité de défaut des cinq clients choisis, du plus disputé au plus consensuel. Trait vert : la moyenne.</p>
              <SeedStrips clients={disputed} seed={s.seed} />
            </>
          )}

          {tab !== "seeds" && (
            <>
              <PlayBar playing={stepper.running} onToggle={() => { setVerdict(null); stepper.toggle(); }}
                onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
                onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={`époque ${epoch} / ${s.epochs}`} />
              <h3>La perte au fil de l'entraînement</h3>
              <Curves xs={run.train.map((_, i) => i)} selected={epoch} xName="époque" label="Perte selon l'époque" format={(v) => fr(v, 2)}
                marks={[{ x: best, text: `validation au plus bas : époque ${best}` }]}
                onSelect={(e) => {
                  interrupt();
                  const nearest = run.snapshots.reduce((m, snap, i) => (Math.abs(snap.epoch - e) < Math.abs(run.snapshots[m].epoch - e) ? i : m), 0);
                  stepper.go(nearest + 1);
                }}
                lines={[
                  { name: "train", color: SKY, values: run.train.map((v) => Math.min(v, 1)) },
                  { name: "valid", color: AMBER, values: run.valid.map((v) => Math.min(v, 1)) },
                ]} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>entraînement</b></span>
                <span><i style={{ background: AMBER }} /><b>validation</b></span>
                <span><b>{task === "regression" ? "perte ½(ŷ − y)²" : "perte logarithmique"}, coupée à 1</b></span>
              </div>
              <h3>Le réseau</h3>
              <p className="muted small-text">Cliquez un neurone de la première couche pour le suivre. Traits ambre : poids positifs ; bleus : négatifs.</p>
              <NetDiagram net={net} inputs={problem === "wave" ? ["x"] : ["x₁", "x₂"]} selected={chosen} onSelect={setNeuron} />
            </>
          )}
          {tab === "seeds" && <button type="button" className="btn control-block" onClick={reset}>Réinitialiser</button>}
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            <label className="slider">
              <span className="slider-label"><span>Combien de neurones par couche ?</span><output>{s.hidden}</output></span>
              <input type="range" min={1} max={32} step={1} value={s.hidden} aria-label="Combien de neurones par couche ?" onChange={(e) => change({ hidden: Number(e.target.value) })} />
              <span className="ends"><span>1</span><span>32</span></span>
            </label>
            <div className="control-block">
              <span className="slider-label">Combien de couches cachées ?</span>
              <div className="seg" role="group" aria-label="Combien de couches cachées ?">
                {[1, 2].map((n) => <button key={n} type="button" aria-pressed={s.layers === n} onClick={() => change({ layers: n })}>{n}</button>)}
              </div>
            </div>
            <label className="slider control-block">
              <span className="slider-label"><span>Quelle taille de pas (η, Adam) ?</span><output>{fr(s.eta)}</output></span>
              <input type="range" min={-3} max={0} step={0.01} value={Math.log10(s.eta)} aria-label="Quelle taille de pas (η, Adam) ?" onChange={(e) => change({ eta: Math.round(10 ** Number(e.target.value) * 1000) / 1000 })} />
              <span className="ends"><span>0,001</span><span>1</span></span>
            </label>
            <label className="slider control-block">
              <span className="slider-label"><span>Quelle pénalité sur les poids (α) ?</span><output>{fr(s.decay)}</output></span>
              <input type="range" min={0} max={0.03} step={0.001} value={s.decay} aria-label="Quelle pénalité sur les poids (α) ?" onChange={(e) => change({ decay: Number(e.target.value) })} />
              <span className="ends"><span>aucune</span><span>forte</span></span>
            </label>
            <div className="control-block">
              <span className="slider-label">Quelle activation ?</span>
              <div className="seg" role="group" aria-label="Quelle activation ?">
                <button type="button" aria-pressed={s.activation === "relu"} onClick={() => change({ activation: "relu" })}>ReLU</button>
                <button type="button" aria-pressed={s.activation === "none"} onClick={() => change({ activation: "none" })}>aucune</button>
              </div>
            </div>
            <div className="control-block">
              <span className="slider-label">Quels poids de départ ?</span>
              <div className="seg" role="group" aria-label="Quels poids de départ ?">
                <button type="button" aria-pressed={!s.equal} onClick={() => change({ equal: false })}>au hasard</button>
                <button type="button" aria-pressed={s.equal} onClick={() => change({ equal: true })}>tous égaux</button>
              </div>
            </div>
            <div className="control-block">
              <span className="slider-label">Quelle échelle pour les entrées ?</span>
              <div className="seg" role="group" aria-label="Quelle échelle pour les entrées ?">
                <button type="button" aria-pressed={!s.raw} onClick={() => change({ raw: false })}>à leur échelle</button>
                <button type="button" aria-pressed={s.raw} onClick={() => change({ raw: true })}>× 100</button>
              </div>
            </div>
            {tab === "disk" && (
              <div className="control-block">
                <span className="slider-label">Qu’ajoute un double-clic ?</span>
                <div className="seg" role="group" aria-label="Qu’ajoute un double-clic ?">
                  <button type="button" aria-pressed={paint === 1} onClick={() => setPaint(1)}>un défaut</button>
                  <button type="button" aria-pressed={paint === 0} onClick={() => setPaint(0)}>un remboursé</button>
                </div>
              </div>
            )}

            <div className="row control-block">
              {tab !== "seeds" && <button type="button" className="btn small" onClick={() => change({ seed: s.seed + 1 })}>Nouvelle graine</button>}
              <button type="button" className="btn small" onClick={() => {
                interrupt();
                if (problem === "wave") setWave((w) => waveData({ n: w.n, noise: w.noise, seed: w.seed + 1 }));
                else setRows(sampleRows("disk", ++draw.current, 150));
                stepper.end();
              }}>Nouveau tirage</button>
            </div>
          </div>

          {tab !== "seeds" && (
            <ResultCard headline={["Perte validation", fr(run.valid[epoch])]} reading={networkReading(epoch, run.train, run.valid)}
              figures={[
                ["Perte entraînement", fr(run.train[epoch]), "train"],
                fresh !== null && ["Erreur sur du neuf", percent(fresh)],
                ["Neurones différents, couche 1", `${distinctNeurons(net)} / ${first.b.length}`],
                ["Paramètres", parameterCount(net)],
                ["Graine", s.seed],
              ]} />
          )}
          {tab === "seeds" && ten && (
            <ResultCard headline={["Moyenne des dix réseaux", percent(ten.together)]} reading={seedsReading(ten.test, ten.together)}
              figures={[
                ["Un réseau, de", percent(Math.min(...ten.test))],
                ["à", percent(Math.max(...ten.test))],
                ["En moyenne", percent(ten.test.reduce((t, v) => t + v, 0) / ten.test.length), "test"],
              ]} />
          )}

          <div className="panel">
            <h3>Casse le modèle</h3>
            <div className="breaks">
              <button type="button" className="btn primary" onClick={() => breakWith("flat")}>Retirer l'activation</button>
              <button type="button" className="btn" onClick={() => breakWith("equal")}>Partir de poids égaux</button>
              <button type="button" className="btn" onClick={() => breakWith("raw")}>Oublier de standardiser</button>
              <button type="button" className="btn" onClick={() => breakWith("long")}>Entraîner trop longtemps</button>
              <button type="button" className="btn" onClick={() => breakWith("outside")}>Sortir des données</button>
              <button type="button" className="btn" onClick={() => breakWith("best")}>Garder la meilleure graine</button>
            </div>
            {verdict && <p className="verdict" role="status">{verdict}</p>}
          </div>
        </aside>
      </div>

      <div className="explain">
        <section>
          <h2>L'idée en mots simples</h2>
          <p>Un neurone fait une somme pondérée de ses entrées, comme une régression, puis la passe dans une fonction. Avec ReLU, il ne transmet rien en dessous de zéro : chaque neurone ajoute un pli, et le réseau construit une courbe avec des morceaux droits.</p>
          <p>L'entraînement est une descente de gradient. La rétropropagation fait remonter l'erreur de la sortie vers les entrées et corrige chaque poids en proportion de l'erreur qui l'atteint et de l'entrée qu'il a reçue.</p>
          <p>La perte a plusieurs vallées : une autre graine donne un autre réseau. Comparez les réglages sur plusieurs graines, moyennez les réseaux, et sur un tableau bruité de taille moyenne, confrontez-le toujours à une forêt et à une régression pénalisée.</p>
        </section>
        <section>
          <h2>La formule, en direct</h2>
          <div className="formula panel">
            <Term expr={<>z = b + {problem === "wave" ? "w x" : <>w<sub>1</sub>u<sub>1</sub> + w<sub>2</sub>u<sub>2</sub></>}</>} name={`neurone ${chosen + 1} de la première couche`}
              value={problem === "wave" ? `${fr(first.b[chosen], 2)} + (${fr(weights[0], 2)}) x` : `${fr(first.b[chosen], 2)} + (${fr(weights[0], 2)}) u₁ + (${fr(weights[1], 2)}) u₂`} color={CORAL} />
            <span>,</span>
            <Term expr={<>h = {s.activation === "relu" ? "max(0, z)" : "z"}</>} name={problem === "wave" && s.activation === "relu" ? "il plie en x = −b / w" : "ce qu'il transmet"}
              value={problem === "wave" && s.activation === "relu" ? fr(-first.b[chosen] / weights[0] / (s.raw ? 100 : 1), 2) : s.activation === "relu" ? "0 si z < 0" : "sans pli"} color={AMBER} />
          </div>
          <p className="muted small-text">
            {problem === "wave"
              ? (s.raw ? "Ici l'entrée du réseau est 100 fois x." : "Cliquez un autre neurone sur le dessin du réseau pour changer la formule.")
              : "u₁ et u₂ sont x₁ et x₂ tels qu'ils entrent dans le réseau, centrés réduits ou multipliés par 100. La sortie passe dans une sigmoïde pour donner une probabilité."}
          </p>
        </section>
        <section>
          <h2>Refaire le calcul à la main</h2>
          <p>L'exemple du cours : deux entrées x = (1 ; 2), deux neurones ReLU, une sortie, et la cible y = 2.</p>
          <div className="panel hand">
            <table aria-label="Passage avant du cours">
              <thead><tr><th scope="col">Étape</th><th scope="col">calcul</th><th scope="col">résultat</th></tr></thead>
              <tbody>
                <tr><th scope="row">Neurone 1</th><td>z = 1 + 0,5 × 1 − 1 × 2</td><td>z = {fr(hand.pass.z[0][0], 1)}, h = {fr(hand.pass.h[1][0], 0)}</td></tr>
                <tr><th scope="row">Neurone 2</th><td>z = −1 + 1 × 1 + 0,5 × 2</td><td>z = {fr(hand.pass.z[0][1], 0)}, h = {fr(hand.pass.h[1][1], 0)}</td></tr>
                <tr><th scope="row">Sortie</th><td>ŷ = 0,5 + 1 × 0 + 2 × 1</td><td>ŷ = {fr(hand.pass.output, 1)}</td></tr>
                <tr><th scope="row">Perte</th><td>½ (ŷ − y)²</td><td>{fr(lossOf(hand.pass.output, COURSE_SAMPLE.y, "regression"))}</td></tr>
              </tbody>
            </table>
          </div>
          <p>Puis le retour en arrière : la pente de la perte pour chaque poids, et un pas de descente. Le neurone 1 est éteint, il ne reçoit rien.</p>
          <label className="slider">
            <span className="slider-label"><span>Pas du calcul à la main</span><output>{fr(handEta, 2)}</output></span>
            <input type="range" min={0.01} max={0.2} step={0.01} value={handEta} aria-label="Pas du calcul à la main" onChange={(e) => setHandEta(Number(e.target.value))} />
          </label>
          <div className="panel hand">
            <table aria-label="Rétropropagation et un pas de descente">
              <thead><tr><th scope="col">Poids</th><th scope="col">avant</th><th scope="col">pente</th><th scope="col">après un pas</th></tr></thead>
              <tbody>
                {corrections.map(([name, read]) => <tr key={name}><th scope="row">{name}</th><td>{fr(read(COURSE_NET), 2)}</td><td>{fr(read(hand.slope), 2)}</td><td>{fr(read(stepped), 3)}</td></tr>)}
                <tr><th scope="row">Nouvelle perte</th><td colSpan={3}>ŷ = {fr(after)}, perte {fr(lossOf(after, COURSE_SAMPLE.y, "regression"))}{lossOf(after, COURSE_SAMPLE.y, "regression") > 0.125 ? " : le pas est trop grand, la perte monte" : ""}</td></tr>
              </tbody>
            </table>
          </div>
        </section>
        <p className="source">
          Source : Introduction to Machine Learning, séance 5. Données simulées, réseaux entraînés en JavaScript dans votre navigateur.{" "}
          <Link to="/descente-de-gradient">Revoir la descente de gradient</Link>
        </p>
      </div>
    </>
  );
}
