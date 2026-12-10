import { useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { Curves } from "../components/lab/Curves";
import { FeaturePlane } from "../components/lab/FeaturePlane";
import { ResultCard } from "../components/lab/ResultCard";
import { CELLS, fx, fy, nearestRow, unitX, unitY } from "../components/lab/featureView";
import { HeatCells } from "../components/lab/HeatCells";
import { NetDiagram, SeedStrips, WavePlot } from "../components/lab/netCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  fitDisk, fitWave, lowest, mistakes, NET_CHALLENGES, percent, probability, SEEDS, START, tenNetworks, TEST, waveData, waveHeld, WAVE,
  type Problem, type Settings,
} from "../lib/challenges/net";
import { sampleRows } from "../lib/demos/cart";
import { distinctNeurons, parameterCount, type Task } from "../lib/demos/net";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { networkReading, seedsReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { NeuralNetLesson } from "./neuralnet/Lesson";
import { NeuralNetMemo } from "./neuralnet/Memo";
import { ASK, boundary, END, LIVE, PARTS, type Part } from "./neuralnet/settings";
import { ActivationChoice, Challenged, DecaySlider, EpochsSlider, EqualChoice, EtaSlider, PickChoice, RangeSlider, RawChoice } from "./neuralnet/views";

export default function NeuralNet(): JSX.Element {
  useDocumentTitle(tr("Atlas — Réseau de neurones", "Atlas — Neural network"));

  const [part, setPart] = useState<Part>("wave");
  const [all, setAll] = useState(START);
  const [wave, setWave] = useState(() => waveData(WAVE));
  const [rows, setRows] = useState(() => sampleRows("disk", 2, 150));
  const [neuron, setNeuron] = useState(0);
  const [paint, setPaint] = useState<0 | 1>(1);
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
  const redraw = () => {
    interrupt();
    if (problem === "wave") setWave((w) => waveData({ n: w.n, noise: w.noise, seed: w.seed + 1 }));
    else setRows(sampleRows("disk", ++draw.current, 150));
    stepper.end();
  };

  return (
    <FicheLayers to="/reseau-de-neurones" title={tr("Réseau de neurones", "Neural network")} minutes={22}
      lead={tr("Des sommes pondérées, une fonction qui plie, et des couches qui s'empilent. Entraînez le réseau et regardez les droites devenir des courbes.", "Weighted sums, a function that bends, and layers that stack up. Train the network and watch straight lines turn into curves.")}
      goals={[
        tr("voir qu’avec ReLU chaque neurone ajoute un pli, et qu’un réseau trace des courbes faites de morceaux droits ;", "see that with ReLU each neuron adds a bend, and that a network draws curves made of straight pieces;"),
        tr("reconnaître les quatre pannes classiques : activation oubliée, poids de départ égaux, entrées non standardisées, entraînement trop long ;", "recognize the four classic failures: forgotten activation, equal starting weights, unstandardized inputs, training for too long;"),
        tr("comprendre qu’une graine n’est pas un réglage, et qu’il vaut mieux moyenner plusieurs réseaux que garder le gagnant de la validation.", "understand that a seed is not a setting, and that averaging several networks beats keeping the validation winner."),
      ]}
      needs={[]}
      lesson={(go) => <NeuralNetLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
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
                <span><i className="dashed" style={{ background: AMBER }} /><b>{tr("sur la validation (pointillés)", "on validation (dashed)")}</b></span>
                <span><i className="dotted" style={{ background: MINT }} /><b>{tr("moyenne des dix réseaux, sur du neuf", "mean of the ten networks, on new data")}</b></span>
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
                <span><i className="dashed" style={{ background: AMBER }} /><b>{tr("validation", "validation")}</b></span>
                <span><b>{task === "regression" ? tr("perte ½(ŷ − y)²", "loss ½(ŷ − y)²") : tr("perte logarithmique", "log loss")}{tr(", coupée à 1", ", capped at 1")}</b></span>
              </div>
              <h3>{tr("Le réseau", "The network")}</h3>
              <p className="muted small-text">{tr("Cliquez un neurone de la première couche pour le suivre. Traits ambre : poids positifs ; bleus : négatifs.", "Click a neuron of the first layer to follow it. Amber lines: positive weights; blue: negative.")}</p>
              <NetDiagram net={net} inputs={problem === "wave" ? ["x"] : ["x₁", "x₂"]} selected={chosen} onSelect={setNeuron} />
            </>
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={NET_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("activation") && <ActivationChoice value={knobs.activation} onChange={(activation) => set({ activation })} />}
              {challenge.offers.includes("equal") && <EqualChoice value={knobs.equal} onChange={(equal) => set({ equal })} />}
              {challenge.offers.includes("raw") && <RawChoice value={knobs.raw} onChange={(raw) => set({ raw })} />}
              {challenge.offers.includes("eta") && <EtaSlider value={knobs.eta} onChange={(eta) => set({ eta })} />}
              {challenge.offers.includes("epochs") && <EpochsSlider value={knobs.epochs} onChange={(epochs) => set({ epochs })} />}
              {challenge.offers.includes("decay") && <DecaySlider value={knobs.decay} onChange={(decay) => set({ decay })} />}
              {challenge.offers.includes("range") && <RangeSlider value={knobs.range} onChange={(range) => set({ range })} />}
              {challenge.offers.includes("pick") && <PickChoice value={knobs.pick} onChange={(pick) => set({ pick })} />}
            </>
          )} />
      )}
      memo={() => <NeuralNetMemo />} />
  );
}
