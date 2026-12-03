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
import { fr } from "../lib/format";
import { networkReading, seedsReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "wave", name: "Les plis ReLU" },
  { id: "disk", name: "Une frontière courbe" },
  { id: "seeds", name: "Dix graines" },
] as const;
type Part = (typeof PARTS)[number]["id"];

const END = Number.MAX_SAFE_INTEGER;
/** Above this (epochs × rows × parameters), one training is too slow to redo on every pointer move. */
const LIVE = 4e6;
const ASK: Record<Part, string> = {
  wave: "Appuyez sur Lecture : chaque neurone ajoute un pli, et la courbe corail se construit pli après pli. Glissez un point pour voir le réseau suivre.",
  disk: "Un réseau sépare ce qu’aucune droite ne sépare. Glissez un client, ou double-cliquez pour en ajouter ou en retirer.",
  seeds: "Mêmes données, mêmes réglages : seule la graine change. Cliquez une graine pour la voir en détail.",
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
    <Slider question="Quelle taille de pas (η, Adam) ?" value={Math.log10(value)} output={fr(value)} min={-3} max={0} step={0.01} ends={["0,001", "1"]}
      onChange={(v) => onChange(Math.round(10 ** v * 1000) / 1000)} />
  );
}
const DecaySlider = ({ value, onChange }: { value: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question="Quelle pénalité sur les poids (α) ?" value={value} output={fr(value)} min={0} max={0.03} step={0.001} ends={["aucune", "forte"]} onChange={onChange} />
);

/** The chart of a challenge: the fit on the sine, the loss when the length is the point, or the ten networks. */
function Challenged({ challenge, knobs }: { challenge: NetChallenge; knobs: NetKnobs }): JSX.Element {
  if (challenge.id === "best") {
    const { ten, settings } = seedsRun(knobs);
    const chosen = knobs.pick === "best" ? lowest(ten.valid) + 1 : settings.seed;
    return (
      <>
        <h3>Erreur sur du neuf, graine par graine</h3>
        <Curves xs={SEEDS} selected={chosen} xName="graine" label="Erreur selon la graine" zero={false} format={(v) => percent(v, 0)}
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
        <span><i style={{ background: CORAL }} /><b>réseau</b></span>
        <span><i style={{ background: MINT }} /><b>vraie courbe sin x (pointillés)</b></span>
        <span><i style={{ background: SKY }} /><b>observations</b></span>
      </div>
      {challenge.id === "long" && (
        <>
          <h3>La perte au fil de l’entraînement</h3>
          <Curves xs={run.train.map((_, i) => i)} xName="époque" label="Perte selon l’époque" format={(v) => fr(v, 2)}
            marks={[{ x: lowest(run.valid), text: `validation au plus bas : époque ${lowest(run.valid)}` }]}
            lines={[
              { name: "train", color: SKY, values: run.train.map((v) => Math.min(v, 1)) },
              { name: "valid", color: AMBER, values: run.valid.map((v) => Math.min(v, 1)) },
            ]} />
          <div className="legend">
            <span><i style={{ background: SKY }} /><b>entraînement</b></span>
            <span><i style={{ background: AMBER }} /><b>validation</b></span>
            <span><b>{settings.epochs} époques, perte ½(ŷ − y)² coupée à 1</b></span>
          </div>
        </>
      )}
    </>
  );
}

export default function NeuralNet(): JSX.Element {
  useDocumentTitle("Atlas — Réseau de neurones");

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
    ["biais de sortie c", (n) => n[1].b[0]],
    ["poids de sortie v₁", (n) => n[1].w[0][0]],
    ["poids de sortie v₂", (n) => n[1].w[0][1]],
    ["neurone 1 : biais", (n) => n[0].b[0]],
    ["neurone 2 : biais", (n) => n[0].b[1]],
    ["neurone 2 : poids de x₁", (n) => n[0].w[1][0]],
    ["neurone 2 : poids de x₂", (n) => n[0].w[1][1]],
  ];

  const redraw = () => {
    interrupt();
    if (problem === "wave") setWave((w) => waveData({ n: w.n, noise: w.noise, seed: w.seed + 1 }));
    else setRows(sampleRows("disk", ++draw.current, 150));
    stepper.end();
  };

  return (
    <ThreeMoments to="/reseau-de-neurones" title="Réseau de neurones"
      lead="Des sommes pondérées, une fonction qui plie, et des couches qui s'empilent. Entraînez le réseau et regardez les droites devenir des courbes."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
          controls={
            <>
              <Slider question="Combien de neurones par couche ?" value={s.hidden} min={1} max={32} ends={["1", "32"]} onChange={(v) => change({ hidden: v })} />
              {part !== "seeds" && (
                <Choice question="Combien de couches cachées ?" value={s.layers} options={[[1, "1"], [2, "2"]]} onChange={(layers) => change({ layers })} />
              )}
              <details className="more">
                <summary>Les autres réglages</summary>
                {part === "seeds" && (
                  <Choice question="Combien de couches cachées ?" value={s.layers} options={[[1, "1"], [2, "2"]]} onChange={(layers) => change({ layers })} />
                )}
                <EtaSlider value={s.eta} onChange={(eta) => change({ eta })} />
                <DecaySlider value={s.decay} onChange={(decay) => change({ decay })} />
                {part === "disk" && <Choice question="Qu’ajoute un double-clic ?" value={paint} options={[[1, "un défaut"], [0, "un remboursé"]]} onChange={setPaint} />}
                <div className="row control-block">
                  {part !== "seeds" && <button type="button" className="btn small" onClick={() => change({ seed: s.seed + 1 })}>Nouvelle graine</button>}
                  <button type="button" className="btn small" onClick={redraw}>Nouveau tirage</button>
                </div>
              </details>
            </>
          }
          result={
            part !== "seeds" ? (
              <ResultCard headline={["Perte validation", fr(run.valid[epoch])]} reading={networkReading(epoch, run.train, run.valid)}
                figures={[
                  ["Perte entraînement", fr(run.train[epoch]), "train"],
                  fresh !== null && ["Erreur sur du neuf", percent(fresh)],
                  ["Neurones différents, couche 1", `${distinctNeurons(net)} / ${first.b.length}`],
                  ["Paramètres", parameterCount(net)],
                  ["Graine", s.seed],
                ]} />
            ) : ten && (
              <ResultCard headline={["Moyenne des dix réseaux", percent(ten.together)]} reading={seedsReading(ten.test, ten.together)}
                figures={[
                  ["Un réseau, de", percent(Math.min(...ten.test))],
                  ["à", percent(Math.max(...ten.test))],
                  ["En moyenne", percent(ten.test.reduce((t, v) => t + v, 0) / ten.test.length), "test"],
                ]} />
            )
          }>
          {part === "wave" && (
            <>
              <p className="hint">Glissez un point. Double-clic pour en ajouter ou en retirer.</p>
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
                <span><i style={{ background: CORAL }} /><b>réseau</b></span>
                <span><i style={{ background: MINT }} /><b>vraie courbe sin x (pointillés)</b></span>
                <span><i style={{ background: SKY }} /><b>observations</b></span>
                {s.layers === 1 && <span><i style={{ background: AMBER }} /><b>apport du neurone choisi, son pli en bas</b></span>}
              </div>
            </>
          )}
          {part === "disk" && map && (
            <>
              <p className="hint">Glissez un client. Double-clic pour en ajouter ou en retirer.</p>
              <FeaturePlane label="Probabilité de défaut donnée par le réseau" rows={pending ? rows.map((r, i) => (i === pending.index ? { ...r, x: pending.x } : r)) : rows} background={<HeatCells values={map} />} handlers={planeHandlers}>
                {first.b.map((_, j) => {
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
                <span><i style={{ background: TEXT }} /><b>droites : là où un neurone de la première couche s'allume</b></span>
              </div>
            </>
          )}
          {part === "seeds" && ten && (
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
              <button type="button" className="btn control-block" onClick={reset}>Réinitialiser</button>
            </>
          )}

          {part !== "seeds" && (
            <>
              <PlayBar playing={stepper.running} onToggle={stepper.toggle}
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
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={NET_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("activation") && (
                <Choice question="Quelle activation ?" value={knobs.activation} options={[["relu", "ReLU"], ["none", "aucune"]]} onChange={(activation) => set({ activation })} />
              )}
              {challenge.offers.includes("equal") && (
                <Choice question="Quels poids de départ ?" value={knobs.equal} options={[[false, "au hasard"], [true, "tous égaux"]]} onChange={(equal) => set({ equal })} />
              )}
              {challenge.offers.includes("raw") && (
                <Choice question="Quelle échelle pour les entrées ?" value={knobs.raw} options={[[false, "à leur échelle"], [true, "× 100"]]} onChange={(raw) => set({ raw })} />
              )}
              {challenge.offers.includes("eta") && <EtaSlider value={knobs.eta} onChange={(eta) => set({ eta })} />}
              {challenge.offers.includes("epochs") && (
                <Slider question="Combien d’époques ?" value={knobs.epochs} min={50} max={1500} step={50} ends={["50", "1 500"]} onChange={(epochs) => set({ epochs })} />
              )}
              {challenge.offers.includes("decay") && <DecaySlider value={knobs.decay} onChange={(decay) => set({ decay })} />}
              {challenge.offers.includes("range") && (
                <Slider question="Jusqu’où vont les observations ?" value={knobs.range} output={`± ${knobs.range}`} min={3} max={6} ends={["± 3", "± 6"]} onChange={(range) => set({ range })} />
              )}
              {challenge.offers.includes("pick") && (
                <Choice question="Quel réseau garder ?" value={knobs.pick} options={[["best", "la meilleure graine"], ["mean", "la moyenne des dix"]]} onChange={(pick) => set({ pick })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Un neurone fait une somme pondérée puis la passe dans une fonction ; avec ReLU, chaque neurone ajoute un pli.",
            "Sans activation, les couches s’emboîtent en un seul modèle linéaire : l’activation est ce qui permet les courbes.",
            "Standardisez les entrées et partez de poids au hasard, sinon l’entraînement échoue sans prévenir.",
            "La perte a plusieurs vallées : une autre graine donne un autre réseau. Moyennez au lieu de choisir, et arrêtez-vous avant que la validation remonte.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 5. Données simulées, réseaux entraînés en JavaScript dans votre navigateur.{" "}
            <Link to="/descente-de-gradient">Revoir la descente de gradient</Link></>}>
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
              <Term expr={<>h = max(0, z)</>} name={problem === "wave" ? "il plie en x = −b / w" : "ce qu'il transmet"}
                value={problem === "wave" ? fr(-first.b[chosen] / weights[0], 2) : "0 si z < 0"} color={AMBER} />
            </div>
            <p className="muted small-text">
              {problem === "wave"
                ? "Pour changer le neurone de la formule, cliquez-en un autre sur le dessin du réseau, dans le moment « Manipuler »."
                : "u₁ et u₂ sont x₁ et x₂ tels qu'ils entrent dans le réseau, centrés réduits. La sortie passe dans une sigmoïde pour donner une probabilité."}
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
            <Slider question="Pas du calcul à la main" value={handEta} output={fr(handEta, 2)} min={0.01} max={0.2} step={0.01} onChange={setHandEta} />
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
        </CourseSheet>
      )} />
  );
}
