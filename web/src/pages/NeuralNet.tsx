import { useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { Curves } from "../components/lab/Curves";
import { FeaturePlane } from "../components/lab/FeaturePlane";
import { ResultCard } from "../components/lab/ResultCard";
import { CELLS, fx, fy, nearestRow, unitX, unitY } from "../components/lab/featureView";
import { HeatCells } from "../components/lab/HeatCells";
import { NetDiagram, SeedStrips, WavePlot } from "../components/lab/netCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  encodePoint, fitDisk, fitWave, lowest, mistakes, NET_CHALLENGES, percent, probability, seedsRun, SEEDS, START, tenNetworks, TEST, waveData, waveHeld, waveRun, WAVE,
  type NetChallenge, type NetKnobs, type Problem, type Settings,
} from "../lib/challenges/net";
import { sampleRows } from "../lib/demos/cart";
import {
  backward, COURSE_NET, COURSE_SAMPLE, distinctNeurons, forward, gradientStep, lossOf, parameterCount, zeros,
  type Net, type Task,
} from "../lib/demos/net";
import { num } from "../lib/format";
import { LOCALE, tr } from "../lib/i18n";
import { networkReading, seedsReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "wave", name: tr("Les plis ReLU", "The ReLU bends") },
  { id: "disk", name: tr("Une frontière courbe", "A curved boundary") },
  { id: "seeds", name: tr("Dix graines", "Ten seeds") },
] as const;
type Part = (typeof PARTS)[number]["id"];

const END = Number.MAX_SAFE_INTEGER;
/** Above this (epochs × rows × parameters), one training is too slow to redo on every pointer move. */
const LIVE = 4e6;
const ASK: Record<Part, string> = {
  wave: tr("Appuyez sur Lecture : chaque neurone ajoute un pli, et la courbe corail se construit pli après pli. Glissez un point pour voir le réseau suivre.", "Press Play: each neuron adds a bend, and the coral curve builds up bend after bend. Drag a point to watch the network follow."),
  disk: tr("Un réseau sépare ce qu’aucune droite ne sépare. Glissez un client, ou double-cliquez pour en ajouter ou en retirer.", "A network separates what no straight line can. Drag a client, or double-click to add or remove one."),
  seeds: tr("Mêmes données, mêmes réglages : seule la graine change. Cliquez une graine pour la voir en détail.", "Same data, same settings: only the seed changes. Click a seed to see it in detail."),
};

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

/** Where the step size sits on its log slider. */
function EtaSlider({ value, onChange }: { value: number; onChange: (eta: number) => void }): JSX.Element {
  return (
    <Slider question={tr("Quelle taille de pas (η, Adam) ?", "What step size (η, Adam)?")} value={Math.log10(value)} output={num(value)} min={-3} max={0} step={0.01} ends={[tr("0,001", "0.001"), "1"]}
      onChange={(v) => onChange(Math.round(10 ** v * 1000) / 1000)} />
  );
}
const DecaySlider = ({ value, onChange }: { value: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={tr("Quelle pénalité sur les poids (α) ?", "What penalty on the weights (α)?")} value={value} output={num(value)} min={0} max={0.03} step={0.001} ends={[tr("aucune", "none"), tr("forte", "strong")]} onChange={onChange} />
);

/** The chart of a challenge: the fit on the sine, the loss when the length is the point, or the ten networks. */
function Challenged({ challenge, knobs }: { challenge: NetChallenge; knobs: NetKnobs }): JSX.Element {
  if (challenge.id === "best") {
    const { ten, settings } = seedsRun(knobs);
    const chosen = knobs.pick === "best" ? lowest(ten.valid) + 1 : settings.seed;
    return (
      <>
        <h3>{tr("Erreur sur du neuf, graine par graine", "Error on new data, seed by seed")}</h3>
        <Curves xs={SEEDS} selected={chosen} xName={tr("graine", "seed")} label={tr("Erreur selon la graine", "Error by seed")} zero={false} format={(v) => percent(v, 0)}
          lines={[
            { name: "test", color: CORAL, values: ten.test, dots: true },
            { name: "valid", color: AMBER, values: ten.valid, dashed: true },
            { name: "together", color: MINT, values: SEEDS.map(() => ten.together) },
          ]} />
        <div className="legend">
          <span><i style={{ background: CORAL }} /><b>{tr("sur du neuf", "on new data")}</b></span>
          <span><i style={{ background: AMBER }} /><b>{tr("sur la validation (pointillés)", "on validation (dashed)")}</b></span>
          <span><i style={{ background: MINT }} /><b>{tr("moyenne des dix réseaux, sur du neuf", "mean of the ten networks, on new data")}</b></span>
        </div>
      </>
    );
  }
  const { rows, run, settings } = waveRun(challenge.id, knobs);
  const outside = challenge.id === "outside";
  return (
    <>
      <WavePlot data={rows} net={run.net} activation={knobs.activation} scale={knobs.raw ? 100 : 1} reach={outside ? 6 : 3} covered={outside ? knobs.range : 3}
        selected={0} live />
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr("réseau", "network")}</b></span>
        <span><i style={{ background: MINT }} /><b>{tr("vraie courbe sin x (pointillés)", "true curve sin x (dashed)")}</b></span>
        <span><i style={{ background: SKY }} /><b>{tr("observations", "observations")}</b></span>
      </div>
      {challenge.id === "long" && (
        <>
          <h3>{tr("La perte au fil de l’entraînement", "The loss over the course of training")}</h3>
          <Curves xs={run.train.map((_, i) => i)} xName={tr("époque", "epoch")} label={tr("Perte selon l’époque", "Loss by epoch")} format={(v) => num(v, 2)}
            marks={[{ x: lowest(run.valid), text: tr(`validation au plus bas : époque ${lowest(run.valid)}`, `validation lowest: epoch ${lowest(run.valid)}`) }]}
            lines={[
              { name: "train", color: SKY, values: run.train.map((v) => Math.min(v, 1)) },
              { name: "valid", color: AMBER, values: run.valid.map((v) => Math.min(v, 1)) },
            ]} />
          <div className="legend">
            <span><i style={{ background: SKY }} /><b>{tr("entraînement", "training")}</b></span>
            <span><i style={{ background: AMBER }} /><b>{tr("validation", "validation")}</b></span>
            <span><b>{tr(`${settings.epochs} époques, perte ½(ŷ − y)² coupée à 1`, `${settings.epochs.toLocaleString(LOCALE)} epochs, loss ½(ŷ − y)² capped at 1`)}</b></span>
          </div>
        </>
      )}
    </>
  );
}

export default function NeuralNet(): JSX.Element {
  useDocumentTitle(tr("Atlas — Réseau de neurones", "Atlas — Neural network"));

  const [part, setPart] = useState<Part>("wave");
  const [all, setAll] = useState(START);
  const [wave, setWave] = useState(() => waveData(WAVE));
  const [rows, setRows] = useState(() => sampleRows("disk", 2, 150));
  const [neuron, setNeuron] = useState(0);
  const [paint, setPaint] = useState<0 | 1>(1);
  const [handEta, setHandEta] = useState(0.05);
  const [broken, setBroken] = useState(() => untouched(NET_CHALLENGES));
  const drag = useRef<number | null>(null);
  const [pending, setPending] = useState<{ index: number; x: number[] } | null>(null);
  const draw = useRef(2);

  const problem: Problem = part === "wave" ? "wave" : "disk";
  const task: Task = problem === "wave" ? "regression" : "classification";
  const s = all[problem];
  const held = useMemo(() => waveHeld(wave), [wave]);
  const run = useMemo(
    () => (problem === "wave" ? fitWave(wave.rows, held, all.wave) : fitDisk(rows, all.disk)),
    [problem, wave, held, rows, all.wave, all.disk],
  );
  const ten = useMemo(() => (part === "seeds" ? tenNetworks(rows, all.disk) : null), [part, rows, all.disk]);

  const stepper = useStepper(END, run.snapshots.length, 110);
  const snapshot = run.snapshots[stepper.step - 1];
  const { net, epoch } = snapshot;
  const best = lowest(run.valid);
  const chosen = Math.min(neuron, net[0].b.length - 1);
  const map = useMemo(() => (part === "disk" ? CELLS.map((c) => probability(net, c, all.disk)) : null), [part, net, all.disk]);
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

  const interrupt = () => stepper.stop();
  const change = (next: Partial<Settings>, which: Problem = problem) => {
    interrupt();
    setAll((a) => ({ ...a, [which]: { ...a[which], ...next } }));
    stepper.end();
  };
  const open = (next: Part) => {
    setPart(next);
    stepper.end();
  };
  const reset = () => {
    interrupt();
    setAll(START);
    setWave(waveData(WAVE));
    draw.current = 2;
    setRows(sampleRows("disk", 2, 150));
    setNeuron(0);
    open("wave");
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
    [tr("biais de sortie c", "output bias c"), (n) => n[1].b[0]],
    [tr("poids de sortie v₁", "output weight v₁"), (n) => n[1].w[0][0]],
    [tr("poids de sortie v₂", "output weight v₂"), (n) => n[1].w[0][1]],
    [tr("neurone 1 : biais", "neuron 1: bias"), (n) => n[0].b[0]],
    [tr("neurone 2 : biais", "neuron 2: bias"), (n) => n[0].b[1]],
    [tr("neurone 2 : poids de x₁", "neuron 2: weight of x₁"), (n) => n[0].w[1][0]],
    [tr("neurone 2 : poids de x₂", "neuron 2: weight of x₂"), (n) => n[0].w[1][1]],
  ];

  const redraw = () => {
    interrupt();
    if (problem === "wave") setWave((w) => waveData({ n: w.n, noise: w.noise, seed: w.seed + 1 }));
    else setRows(sampleRows("disk", ++draw.current, 150));
    stepper.end();
  };

  return (
    <ThreeMoments to="/reseau-de-neurones" title={tr("Réseau de neurones", "Neural network")}
      lead={tr("Des sommes pondérées, une fonction qui plie, et des couches qui s'empilent. Entraînez le réseau et regardez les droites devenir des courbes.", "Weighted sums, a function that bends, and layers that stack up. Train the network and watch straight lines turn into curves.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
          controls={
            <>
              <Slider question={tr("Combien de neurones par couche ?", "How many neurons per layer?")} value={s.hidden} min={1} max={32} ends={["1", "32"]} onChange={(v) => change({ hidden: v })} />
              {part !== "seeds" && (
                <Choice question={tr("Combien de couches cachées ?", "How many hidden layers?")} value={s.layers} options={[[1, "1"], [2, "2"]]} onChange={(layers) => change({ layers })} />
              )}
              <details className="more">
                <summary>{tr("Les autres réglages", "More settings")}</summary>
                {part === "seeds" && (
                  <Choice question={tr("Combien de couches cachées ?", "How many hidden layers?")} value={s.layers} options={[[1, "1"], [2, "2"]]} onChange={(layers) => change({ layers })} />
                )}
                <EtaSlider value={s.eta} onChange={(eta) => change({ eta })} />
                <DecaySlider value={s.decay} onChange={(decay) => change({ decay })} />
                {part === "disk" && <Choice question={tr("Qu’ajoute un double-clic ?", "What does a double-click add?")} value={paint} options={[[1, tr("un défaut", "a default")], [0, tr("un remboursé", "a repaid")]]} onChange={setPaint} />}
                <div className="row control-block">
                  {part !== "seeds" && <button type="button" className="btn small" onClick={() => change({ seed: s.seed + 1 })}>{tr("Nouvelle graine", "New seed")}</button>}
                  <button type="button" className="btn small" onClick={redraw}>{tr("Nouveau tirage", "New draw")}</button>
                </div>
              </details>
            </>
          }
          result={
            part !== "seeds" ? (
              <ResultCard headline={[tr("Perte validation", "Validation loss"), num(run.valid[epoch])]} reading={networkReading(epoch, run.train, run.valid)}
                figures={[
                  [tr("Perte entraînement", "Training loss"), num(run.train[epoch]), "train"],
                  fresh !== null && [tr("Erreur sur du neuf", "Error on new data"), percent(fresh)],
                  [tr("Neurones différents, couche 1", "Different neurons, layer 1"), `${distinctNeurons(net)} / ${first.b.length}`],
                  [tr("Paramètres", "Parameters"), parameterCount(net)],
                  [tr("Graine", "Seed"), s.seed],
                ]} />
            ) : ten && (
              <ResultCard headline={[tr("Moyenne des dix réseaux", "Mean of the ten networks"), percent(ten.together)]} reading={seedsReading(ten.test, ten.together)}
                figures={[
                  [tr("Un réseau, de", "One network, from"), percent(Math.min(...ten.test))],
                  [tr("à", "to"), percent(Math.max(...ten.test))],
                  [tr("En moyenne", "On average"), percent(ten.test.reduce((t, v) => t + v, 0) / ten.test.length), "test"],
                ]} />
            )
          }>
          {part === "wave" && (
            <>
              <p className="hint">{tr("Glissez un point. Double-clic pour en ajouter ou en retirer.", "Drag a point. Double-click to add or remove one.")}</p>
              <WavePlot data={wave.rows} net={net} activation={s.activation} scale={1} reach={3} selected={chosen} live={live}
                onMove={(index, x, y) => { interrupt(); setWave((w) => ({ ...w, rows: w.rows.map((r, i) => (i === index ? { x: [x], y } : r)) })); }}
                onToggle={(index, x, y) => {
                  interrupt();
                  setWave((w) => {
                    if (index >= 0) return w.rows.length > 5 ? { ...w, rows: w.rows.filter((_, i) => i !== index) } : w;
                    return { ...w, rows: [...w.rows, { x: [x], y }] };
                  });
                }} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>{tr("réseau", "network")}</b></span>
                <span><i style={{ background: MINT }} /><b>{tr("vraie courbe sin x (pointillés)", "true curve sin x (dashed)")}</b></span>
                <span><i style={{ background: SKY }} /><b>{tr("observations", "observations")}</b></span>
                {s.layers === 1 && <span><i style={{ background: AMBER }} /><b>{tr("apport du neurone choisi, son pli en bas", "contribution of the chosen neuron, its bend at the bottom")}</b></span>}
              </div>
            </>
          )}
          {part === "disk" && map && (
            <>
              <p className="hint">{tr("Glissez un client. Double-clic pour en ajouter ou en retirer.", "Drag a client. Double-click to add or remove one.")}</p>
              <FeaturePlane label={tr("Probabilité de défaut donnée par le réseau", "Default probability given by the network")} rows={pending ? rows.map((r, i) => (i === pending.index ? { ...r, x: pending.x } : r)) : rows} background={<HeatCells values={map} />} handlers={planeHandlers}>
                {first.b.map((_, j) => {
                  const line = boundary(net, j, s.raw);
                  return line && <line key={j} x1={fx(line[0][0])} y1={fy(line[0][1])} x2={fx(line[1][0])} y2={fy(line[1][1])}
                    stroke={j === chosen ? AMBER : TEXT} strokeWidth={j === chosen ? 3 : 1} opacity={j === chosen ? 0.95 : 0.2} />;
                })}
                <ellipse cx={fx(0.56)} cy={fy(0.46)} rx={fx(0.87) - fx(0.56)} ry={fy(0.15) - fy(0.46)} fill="none" stroke={MINT} strokeWidth={3} strokeDasharray="10 8" />
              </FeaturePlane>
              <div className="legend">
                <span><i style={{ background: AMBER }} /><b>{tr("défaut (losanges)", "default (diamonds)")}</b></span>
                <span><i style={{ background: SKY }} /><b>{tr("remboursé (ronds)", "repaid (circles)")}</b></span>
                <span><i style={{ background: MINT }} /><b>{tr("vraie frontière (pointillés)", "true boundary (dashed)")}</b></span>
                <span><i style={{ background: TEXT }} /><b>{tr("droites : là où un neurone de la première couche s'allume", "lines: where a first-layer neuron switches on")}</b></span>
              </div>
            </>
          )}
          {part === "seeds" && ten && (
            <>
              <h3>{tr("Erreur sur du neuf, graine par graine", "Error on new data, seed by seed")}</h3>
              <Curves xs={SEEDS} selected={s.seed <= 10 ? s.seed : 1} xName={tr("graine", "seed")} label={tr("Erreur selon la graine", "Error by seed")} zero={false} format={(v) => percent(v, 0)}
                onSelect={(seed) => change({ seed })}
                lines={[
                  { name: "test", color: CORAL, values: ten.test, dots: true },
                  { name: "valid", color: AMBER, values: ten.valid, dashed: true },
                  { name: "together", color: MINT, values: SEEDS.map(() => ten.together) },
                ]} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>{tr("sur du neuf", "on new data")}</b></span>
                <span><i style={{ background: AMBER }} /><b>{tr("sur la validation (pointillés)", "on validation (dashed)")}</b></span>
                <span><i style={{ background: MINT }} /><b>{tr("moyenne des dix réseaux, sur du neuf", "mean of the ten networks, on new data")}</b></span>
              </div>
              <h3>{tr("Les mêmes clients, dix réseaux", "The same clients, ten networks")}</h3>
              <p className="muted small-text">{tr("Probabilité de défaut des cinq clients choisis, du plus disputé au plus consensuel. Trait vert : la moyenne.", "Default probability for the five chosen clients, from the most disputed to the most agreed on. Green mark: the mean.")}</p>
              <SeedStrips clients={disputed} seed={s.seed} />
              <button type="button" className="btn control-block" onClick={reset}>{tr("Réinitialiser", "Reset")}</button>
            </>
          )}

          {part !== "seeds" && (
            <>
              <PlayBar playing={stepper.running} onToggle={stepper.toggle}
                onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
                onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={tr(`époque ${epoch} / ${s.epochs}`, `epoch ${epoch} / ${s.epochs}`)} />
              <h3>{tr("La perte au fil de l'entraînement", "The loss over the course of training")}</h3>
              <Curves xs={run.train.map((_, i) => i)} selected={epoch} xName={tr("époque", "epoch")} label={tr("Perte selon l'époque", "Loss by epoch")} format={(v) => num(v, 2)}
                marks={[{ x: best, text: tr(`validation au plus bas : époque ${best}`, `validation lowest: epoch ${best}`) }]}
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
                <span><i style={{ background: SKY }} /><b>{tr("entraînement", "training")}</b></span>
                <span><i style={{ background: AMBER }} /><b>{tr("validation", "validation")}</b></span>
                <span><b>{task === "regression" ? tr("perte ½(ŷ − y)²", "loss ½(ŷ − y)²") : tr("perte logarithmique", "log loss")}{tr(", coupée à 1", ", capped at 1")}</b></span>
              </div>
              <h3>{tr("Le réseau", "The network")}</h3>
              <p className="muted small-text">{tr("Cliquez un neurone de la première couche pour le suivre. Traits ambre : poids positifs ; bleus : négatifs.", "Click a neuron of the first layer to follow it. Amber lines: positive weights; blue: negative.")}</p>
              <NetDiagram net={net} inputs={problem === "wave" ? ["x"] : ["x₁", "x₂"]} selected={chosen} onSelect={setNeuron} />
            </>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={NET_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("activation") && (
                <Choice question={tr("Quelle activation ?", "Which activation?")} value={knobs.activation} options={[["relu", "ReLU"], ["none", tr("aucune", "none")]]} onChange={(activation) => set({ activation })} />
              )}
              {challenge.offers.includes("equal") && (
                <Choice question={tr("Quels poids de départ ?", "Which starting weights?")} value={knobs.equal} options={[[false, tr("au hasard", "random")], [true, tr("tous égaux", "all equal")]]} onChange={(equal) => set({ equal })} />
              )}
              {challenge.offers.includes("raw") && (
                <Choice question={tr("Quelle échelle pour les entrées ?", "Which scale for the inputs?")} value={knobs.raw} options={[[false, tr("à leur échelle", "on their own scale")], [true, "× 100"]]} onChange={(raw) => set({ raw })} />
              )}
              {challenge.offers.includes("eta") && <EtaSlider value={knobs.eta} onChange={(eta) => set({ eta })} />}
              {challenge.offers.includes("epochs") && (
                <Slider question={tr("Combien d’époques ?", "How many epochs?")} value={knobs.epochs} min={50} max={1500} step={50} ends={["50", tr("1 500", "1,500")]} onChange={(epochs) => set({ epochs })} />
              )}
              {challenge.offers.includes("decay") && <DecaySlider value={knobs.decay} onChange={(decay) => set({ decay })} />}
              {challenge.offers.includes("range") && (
                <Slider question={tr("Jusqu’où vont les observations ?", "How far do the observations go?")} value={knobs.range} output={`± ${knobs.range}`} min={3} max={6} ends={["± 3", "± 6"]} onChange={(range) => set({ range })} />
              )}
              {challenge.offers.includes("pick") && (
                <Choice question={tr("Quel réseau garder ?", "Which network to keep?")} value={knobs.pick} options={[["best", tr("la meilleure graine", "the best seed")], ["mean", tr("la moyenne des dix", "the mean of the ten")]]} onChange={(pick) => set({ pick })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "Un neurone fait une somme pondérée puis la passe dans une fonction ; avec ReLU, chaque neurone ajoute un pli.",
            "Sans activation, les couches s’emboîtent en un seul modèle linéaire : l’activation est ce qui permet les courbes.",
            "Standardisez les entrées et partez de poids au hasard, sinon l’entraînement échoue sans prévenir.",
            "La perte a plusieurs vallées : une autre graine donne un autre réseau. Moyennez au lieu de choisir, et arrêtez-vous avant que la validation remonte.",
          ], [
            "A neuron takes a weighted sum and passes it through a function; with ReLU, each neuron adds a bend.",
            "Without an activation, the layers collapse into a single linear model: the activation is what allows curves.",
            "Standardize the inputs and start from random weights, or training fails without warning.",
            "The loss has several valleys: another seed gives another network. Average instead of choosing, and stop before the validation loss climbs back.",
          ])}
          source={<>{tr("Source : Introduction to Machine Learning, séance 5. Données simulées, réseaux entraînés en JavaScript dans votre navigateur.", "Source: Introduction to Machine Learning, session 5. Simulated data, networks trained in JavaScript in your browser.")}{" "}
            <Link to="/descente-de-gradient">{tr("Revoir la descente de gradient", "Review gradient descent")}</Link></>}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Un neurone fait une somme pondérée de ses entrées, comme une régression, puis la passe dans une fonction. Avec ReLU, il ne transmet rien en dessous de zéro : chaque neurone ajoute un pli, et le réseau construit une courbe avec des morceaux droits.",
              "A neuron takes a weighted sum of its inputs, like a regression, then passes it through a function. With ReLU, it passes nothing on below zero: each neuron adds a bend, and the network builds a curve out of straight pieces.")}</p>
            <p>{tr("L'entraînement est une descente de gradient. La rétropropagation fait remonter l'erreur de la sortie vers les entrées et corrige chaque poids en proportion de l'erreur qui l'atteint et de l'entrée qu'il a reçue.",
              "Training is a gradient descent. Backpropagation sends the error back from the output toward the inputs and corrects each weight in proportion to the error that reaches it and the input it received.")}</p>
            <p>{tr("La perte a plusieurs vallées : une autre graine donne un autre réseau. Comparez les réglages sur plusieurs graines, moyennez les réseaux, et sur un tableau bruité de taille moyenne, confrontez-le toujours à une forêt et à une régression pénalisée.",
              "The loss has several valleys: another seed gives another network. Compare settings across several seeds, average the networks, and on a noisy table of medium size, always test it against a forest and a penalized regression.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>z = b + {problem === "wave" ? "w x" : <>w<sub>1</sub>u<sub>1</sub> + w<sub>2</sub>u<sub>2</sub></>}</>} name={tr(`neurone ${chosen + 1} de la première couche`, `neuron ${chosen + 1} of the first layer`)}
                value={problem === "wave" ? `${num(first.b[chosen], 2)} + (${num(weights[0], 2)}) x` : `${num(first.b[chosen], 2)} + (${num(weights[0], 2)}) u₁ + (${num(weights[1], 2)}) u₂`} color={CORAL} />
              <span>,</span>
              <Term expr={<>h = max(0, z)</>} name={problem === "wave" ? tr("il plie en x = −b / w", "it bends at x = −b / w") : tr("ce qu'il transmet", "what it passes on")}
                value={problem === "wave" ? num(-first.b[chosen] / weights[0], 2) : tr("0 si z < 0", "0 if z < 0")} color={AMBER} />
            </div>
            <p className="muted small-text">
              {problem === "wave"
                ? tr("Pour changer le neurone de la formule, cliquez-en un autre sur le dessin du réseau, dans le moment « Manipuler ».", "To change the neuron in the formula, click another one on the drawing of the network, in the “Play” moment.")
                : tr("u₁ et u₂ sont x₁ et x₂ tels qu'ils entrent dans le réseau, centrés réduits. La sortie passe dans une sigmoïde pour donner une probabilité.", "u₁ and u₂ are x₁ and x₂ as they enter the network, standardized. The output goes through a sigmoid to give a probability.")}
            </p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr("L'exemple du cours : deux entrées x = (1 ; 2), deux neurones ReLU, une sortie, et la cible y = 2.", "The course example: two inputs x = (1, 2), two ReLU neurons, one output, and the target y = 2.")}</p>
            <div className="panel hand">
              <table aria-label={tr("Passage avant du cours", "The course’s forward pass")}>
                <thead><tr><th scope="col">{tr("Étape", "Step")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("résultat", "result")}</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("Neurone 1", "Neuron 1")}</th><td>{tr("z = 1 + 0,5 × 1 − 1 × 2", "z = 1 + 0.5 × 1 − 1 × 2")}</td><td>z = {num(hand.pass.z[0][0], 1)}, h = {num(hand.pass.h[1][0], 0)}</td></tr>
                  <tr><th scope="row">{tr("Neurone 2", "Neuron 2")}</th><td>{tr("z = −1 + 1 × 1 + 0,5 × 2", "z = −1 + 1 × 1 + 0.5 × 2")}</td><td>z = {num(hand.pass.z[0][1], 0)}, h = {num(hand.pass.h[1][1], 0)}</td></tr>
                  <tr><th scope="row">{tr("Sortie", "Output")}</th><td>{tr("ŷ = 0,5 + 1 × 0 + 2 × 1", "ŷ = 0.5 + 1 × 0 + 2 × 1")}</td><td>ŷ = {num(hand.pass.output, 1)}</td></tr>
                  <tr><th scope="row">{tr("Perte", "Loss")}</th><td>½ (ŷ − y)²</td><td>{num(lossOf(hand.pass.output, COURSE_SAMPLE.y, "regression"))}</td></tr>
                </tbody>
              </table>
            </div>
            <p>{tr("Puis le retour en arrière : la pente de la perte pour chaque poids, et un pas de descente. Le neurone 1 est éteint, il ne reçoit rien.", "Then the way back: the slope of the loss for each weight, and one descent step. Neuron 1 is switched off, it receives nothing.")}</p>
            <Slider question={tr("Pas du calcul à la main", "Step of the hand calculation")} value={handEta} output={num(handEta, 2)} min={0.01} max={0.2} step={0.01} onChange={setHandEta} />
            <div className="panel hand">
              <table aria-label={tr("Rétropropagation et un pas de descente", "Backpropagation and one descent step")}>
                <thead><tr><th scope="col">{tr("Poids", "Weight")}</th><th scope="col">{tr("avant", "before")}</th><th scope="col">{tr("pente", "slope")}</th><th scope="col">{tr("après un pas", "after one step")}</th></tr></thead>
                <tbody>
                  {corrections.map(([name, read]) => <tr key={name}><th scope="row">{name}</th><td>{num(read(COURSE_NET), 2)}</td><td>{num(read(hand.slope), 2)}</td><td>{num(read(stepped), 3)}</td></tr>)}
                  <tr><th scope="row">{tr("Nouvelle perte", "New loss")}</th><td colSpan={3}>ŷ = {num(after)}, {tr("perte", "loss")} {num(lossOf(after, COURSE_SAMPLE.y, "regression"))}{lossOf(after, COURSE_SAMPLE.y, "regression") > 0.125 ? tr(" : le pas est trop grand, la perte monte", ": the step is too big, the loss goes up") : ""}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </CourseSheet>
      )} />
  );
}
