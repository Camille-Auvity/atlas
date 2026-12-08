import { useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { Curves } from "../components/lab/Curves";
import { FeaturePlane } from "../components/lab/FeaturePlane";
import { ResultCard } from "../components/lab/ResultCard";
import { fx, fy, NAMES, nearestRow, tint, unitX, unitY } from "../components/lab/featureView";
import { PlayBar } from "../components/lab/PlayBar";
import { TreeDiagram } from "../components/lab/TreeDiagram";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { TREE_CHALLENGES } from "../lib/challenges/trees";
import { bestCut, crossValidatedError, cutAt, depthOf, gini, grow, leafCount, prune, sampleRows, splitSegments, truncate, type Row } from "../lib/demos/cart";
import { oneStandardError } from "../lib/demos/foundations";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { cutReading, treeReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { TreeLesson } from "./tree/Lesson";
import { TreeMemo } from "./tree/Memo";
import {
  ALPHA_ENDS, ALPHA_Q, ASK, CUTS, DEPTH_ENDS, DEPTH_Q, DEPTHS, error, LEAF_ENDS, LEAF_Q, MODEL_Q, N, PAINT_Q, PARTS, percent, SEED, SIZE_ENDS, SIZE_Q, START, VARIABLE_Q, type Part,
} from "./tree/settings";
import { Boxes, Challenged, DepthLegend, PlaneLegend } from "./tree/views";

const END = Number.MAX_SAFE_INTEGER;

export default function DecisionTree(): JSX.Element {
  useDocumentTitle(tr("Atlas — Arbre de décision", "Atlas — Decision tree"));

  const [data, setData] = useState(() => ({ seed: SEED, rows: sampleRows("blocks", SEED, N) }));
  const [settings, setSettings] = useState(START);
  const [part, setPart] = useState<Part>("grow");
  const [cut, setCut] = useState({ feature: 0, threshold: 0.3 });
  const [paint, setPaint] = useState<0 | 1>(1);
  const [broken, setBroken] = useState(() => untouched(TREE_CHALLENGES));
  const drag = useRef<number | null>(null);
  const { rows } = data;
  const { depth, minLeaf, alpha } = settings;

  const tree = useMemo(() => prune(grow(rows, { maxDepth: depth, minLeaf }), alpha), [rows, depth, minLeaf, alpha]);
  const segments = useMemo(() => splitSegments(tree), [tree]);
  const test = useMemo(() => sampleRows("blocks", 900 + data.seed, 600), [data.seed]);
  const stepper = useStepper(END, segments.length + 1, 500);
  const count = stepper.step - 1;
  const shown = useMemo(() => truncate(tree, count), [tree, count]);
  const training = error(shown, rows);
  const testing = error(shown, test);
  const latest = count > 0 ? segments[count - 1] : null;

  const byDepth = useMemo(
    () =>
      DEPTHS.map((d) => {
        const build = (train: Row[]) => grow(train, { maxDepth: d, minLeaf });
        const full = build(rows);
        return { degree: d, ...crossValidatedError(rows, 5, build), training: error(full, rows), test: error(full, test) };
      }),
    [rows, test, minLeaf],
  );
  const choice = oneStandardError(byDepth);

  const root = gini(rows.filter((r) => r.y === 1).length, rows.length);
  const here = cutAt(rows, cut.feature, cut.threshold);
  const bests = [bestCut(rows, 0, minLeaf), bestCut(rows, 1, minLeaf)];
  const winner = (bests[1]?.score ?? Infinity) < (bests[0]?.score ?? Infinity) ? 1 : 0;

  const set = (change: Partial<typeof START>) => {
    stepper.stop();
    setSettings((s) => ({ ...s, ...change }));
    stepper.end();
  };
  const reset = () => {
    stepper.stop();
    setData({ seed: SEED, rows: sampleRows("blocks", SEED, N) });
    stepper.end();
    setSettings(START);
    setCut({ feature: 0, threshold: 0.3 });
  };
  const open = (next: Part) => {
    stepper.stop();
    setPart(next);
  };

  const moveCut = (event: PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    setCut((c) => ({ ...c, threshold: Math.round((c.feature === 0 ? unitX(px) : unitY(py)) * 1000) / 1000 }));
  };
  const growHandlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      stepper.stop();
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
      setData((d) => ({ ...d, rows: d.rows.map((r, i) => (i === index ? { ...r, x } : r)) }));
    },
    onPointerUp: () => {
      drag.current = null;
    },
    onDoubleClick: (event: MouseEvent<SVGSVGElement>) => {
      stepper.stop();
      const [px, py] = svgPoint(event.currentTarget, event);
      const index = nearestRow(rows, px, py);
      stepper.end();
      setData((d) => {
        if (index >= 0) return d.rows.length > 10 ? { ...d, rows: d.rows.filter((_, i) => i !== index) } : d;
        return { ...d, rows: [...d.rows, { x: [unitX(px), unitY(py)], y: paint }] };
      });
    },
  };
  const cutHandlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      stepper.stop();
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = 0;
      moveCut(event);
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      if (drag.current !== null) moveCut(event);
    },
    onPointerUp: () => {
      drag.current = null;
    },
  };

  const sides = [
    { x0: 0, x1: cut.feature === 0 ? cut.threshold : 1, y0: 0, y1: cut.feature === 1 ? cut.threshold : 1, part: here.left },
    { x0: cut.feature === 0 ? cut.threshold : 0, x1: 1, y0: cut.feature === 1 ? cut.threshold : 0, y1: 1, part: here.right },
  ];

  const depthSlider = <Slider question={DEPTH_Q} value={depth} min={1} max={15} ends={DEPTH_ENDS} onChange={(v) => set({ depth: v })} />;
  const leafSlider = <Slider question={LEAF_Q} value={minLeaf} min={1} max={30} ends={LEAF_ENDS} onChange={(v) => set({ minLeaf: v })} />;
  const treeDiagram = (
    <>
      <h3>{tr("Les questions de l'arbre", "The tree’s questions")}</h3>
      <p className="muted small-text">{tr("Chaque feuille donne la part de défauts parmi ses observations.", "Each leaf gives the share of defaults among its observations.")}</p>
      <TreeDiagram tree={shown} />
    </>
  );

  return (
    <FicheLayers to="/arbre-de-decision" title={tr("Arbre de décision", "Decision tree")} minutes={16}
      lead={tr("Une suite de questions oui ou non découpe le plan en rectangles. Coupez vous-même, puis regardez l'algorithme choisir chaque question.", "A series of yes-or-no questions cuts the plane into rectangles. Cut it yourself, then watch the algorithm choose each question.")}
      goals={[
        tr("comprendre comment l’arbre choisit chaque question, en mesurant le mélange de chaque côté ;", "understand how the tree chooses each question, by measuring the mixing on each side;"),
        tr("voir pourquoi un arbre trop profond apprend le bruit, et choisir la profondeur par validation croisée ;", "see why a tree that is too deep learns the noise, and choose the depth by cross-validation;"),
        tr("connaître ses limites : un arbre instable, et des frontières obliques en escalier.", "know its limits: an unstable tree, and slanted boundaries as staircases."),
      ]}
      needs={[{ to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") }, { to: "/validation-croisee", name: tr("Validation croisée", "Cross-validation") }]}
      lesson={(go) => <TreeLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={part === "cut" ? (
            <ResultCard headline={[tr("Gain", "Gain"), num(root - here.score)]} reading={cutReading(root - here.score, root - (bests[winner]?.score ?? root))}
              figures={[
                [tr("Gini avant la coupe", "Gini before the cut"), num(root)],
                [tr("Gini après", "Gini after"), num(here.score)],
                [tr("Meilleur Gini possible", "Best possible Gini"), num(bests[winner]?.score ?? Number.NaN)],
              ]} />
          ) : (
            <ResultCard headline={[tr("Erreur test", "Test error"), percent(testing)]} reading={treeReading(training, testing, leafCount(shown))}
              figures={[
                [tr("Erreur entraînement", "Training error"), percent(training), "train"],
                [tr("Feuilles", "Leaves"), leafCount(shown)],
                [tr("Profondeur", "Depth"), depthOf(shown)],
              ]} />
          )}
          controls={
            <>
              {part === "grow" && (
                <>
                  {depthSlider}
                  <details className="more">
                    <summary>{tr("Un autre réglage", "Another setting")}</summary>
                    {leafSlider}
                    <Choice question={PAINT_Q} value={paint} options={[[1, tr("un défaut", "a default")], [0, tr("un remboursé", "a repaid")]]} onChange={setPaint} />
                    <div className="row control-block">
                      <button type="button" className="btn small" onClick={() => { stepper.stop(); setData({ seed: data.seed + 1, rows: sampleRows("blocks", data.seed + 1, N) }); stepper.end(); }}>{tr("Nouveau tirage", "New draw")}</button>
                    </div>
                  </details>
                </>
              )}
              {part === "cut" && (
                <>
                  <Choice question={VARIABLE_Q} value={cut.feature} options={NAMES.map((name, j) => [j, name] as [number, string])} onChange={(feature) => setCut((c) => ({ ...c, feature }))} />
                  <div className="row control-block">
                    <button type="button" className="btn small" onClick={() => { const b = bests[winner]; if (b) setCut({ feature: winner, threshold: b.threshold }); }}>{tr("La meilleure coupe", "The best cut")}</button>
                  </div>
                </>
              )}
              {part === "depth" && (
                <>
                  {depthSlider}
                  <Slider question={ALPHA_Q} value={alpha} output={num(alpha, 4)} min={0} max={0.04} step={0.0005} ends={ALPHA_ENDS} onChange={(v) => set({ alpha: v })} />
                  <details className="more">
                    <summary>{tr("Un autre réglage", "Another setting")}</summary>
                    {leafSlider}
                  </details>
                </>
              )}
            </>
          }>
          {part === "grow" && (
            <>
              <p className="hint">{tr("Glissez un client. Double-clic pour en ajouter ou en retirer.", "Drag a client. Double-click to add or remove one.")}</p>
              <FeaturePlane label={tr("Découpage du plan par l'arbre", "The plane cut by the tree")} rows={rows} background={<Boxes tree={shown} />} handlers={growHandlers}>
                {latest && (latest.feature === 0
                  ? <line x1={fx(latest.threshold)} x2={fx(latest.threshold)} y1={fy(latest.y0)} y2={fy(latest.y1)} stroke={CORAL} strokeWidth={4} />
                  : <line y1={fy(latest.threshold)} y2={fy(latest.threshold)} x1={fx(latest.x0)} x2={fx(latest.x1)} stroke={CORAL} strokeWidth={4} />)}
              </FeaturePlane>
              <PlaneLegend last />
              <PlayBar playing={stepper.running} onToggle={stepper.toggle}
                onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
                onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={tr(`coupe ${count} / ${segments.length}`, `cut ${count} / ${segments.length}`)} />
              {treeDiagram}
            </>
          )}
          {part === "cut" && (
            <>
              <p className="hint">{tr("Glissez sur le plan pour déplacer la coupe.", "Drag across the plane to move the cut.")}</p>
              <FeaturePlane label={tr("Une seule coupe, placée à la main", "A single cut, placed by hand")} rows={rows} handlers={cutHandlers}
                background={sides.map((s, i) => (
                  <rect key={i} x={fx(s.x0)} y={fy(s.y1)} width={fx(s.x1) - fx(s.x0)} height={fy(s.y0) - fy(s.y1)} {...tint(s.part.n ? s.part.ones / s.part.n : 0.5)} />
                ))}>
                {cut.feature === 0
                  ? <line x1={fx(cut.threshold)} x2={fx(cut.threshold)} y1={fy(0)} y2={fy(1)} stroke={CORAL} strokeWidth={4} />
                  : <line y1={fy(cut.threshold)} y2={fy(cut.threshold)} x1={fx(0)} x2={fx(1)} stroke={CORAL} strokeWidth={4} />}
              </FeaturePlane>
              <h3>{tr(`L'impureté après la coupe, selon le seuil sur ${NAMES[cut.feature]}`, `The impurity after the cut, by threshold on ${NAMES[cut.feature]}`)}</h3>
              <Curves xs={CUTS} selected={cut.threshold} xName={tr(`seuil sur ${NAMES[cut.feature]}`, `threshold on ${NAMES[cut.feature]}`)} label={tr("Gini pondéré selon le seuil", "Weighted Gini by threshold")} zero={false}
                format={(v) => num(v, 2)} onSelect={(t) => setCut((c) => ({ ...c, threshold: t }))}
                marks={bests[cut.feature] ? [{ x: bests[cut.feature]!.threshold, text: tr(`minimum ${num(bests[cut.feature]!.score)}`, `minimum ${num(bests[cut.feature]!.score)}`) }] : []}
                lines={[{ name: "gini", color: CORAL, values: CUTS.map((t) => cutAt(rows, cut.feature, t).score) }]} />
            </>
          )}
          {part === "depth" && (
            <>
              <p className="hint">{tr("Cliquez pour choisir la profondeur.", "Click to choose the depth.")}</p>
              <Curves xs={DEPTHS} selected={Math.min(depth, 10)} xName={tr("profondeur maximale", "maximum depth")} label={tr("Erreur selon la profondeur", "Error by depth")} format={(v) => percent(v, 0)}
                onSelect={(d) => set({ depth: d, alpha: 0 })}
                marks={choice.best === choice.simplest
                  ? [{ x: choice.best, text: tr("minimum et règle 1 e.t.", "minimum and 1-SE rule") }]
                  : [{ x: choice.best, text: tr("minimum", "minimum") }, { x: choice.simplest, text: tr("règle d'une erreur type", "one-standard-error rule") }]}
                lines={[
                  { name: "cv", color: CORAL, values: byDepth.map((r) => r.mean), whiskers: byDepth.map((r) => r.se), dots: true },
                  { name: "train", color: MINT, values: byDepth.map((r) => r.training), dots: true },
                  { name: "test", color: AMBER, values: byDepth.map((r) => r.test), dashed: true },
                ]} />
              <DepthLegend />
              {treeDiagram}
            </>
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={TREE_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, change) => (
            <>
              {challenge.offers.includes("logistic") && (
                <Choice question={MODEL_Q} value={knobs.logistic} options={[[false, tr("un arbre", "a tree")], [true, tr("une régression logistique", "a logistic regression")]]} onChange={(logistic) => change({ logistic })} />
              )}
              {challenge.offers.includes("n") && (
                <Slider question={SIZE_Q} value={knobs.n} min={160} max={640} step={40} ends={SIZE_ENDS} onChange={(n) => change({ n })} />
              )}
              {challenge.offers.includes("depth") && (
                <Slider question={DEPTH_Q} value={knobs.depth} min={1} max={15} ends={DEPTH_ENDS} onChange={(depth) => change({ depth })} />
              )}
              {challenge.offers.includes("minLeaf") && (
                <Slider question={LEAF_Q} value={knobs.minLeaf} min={1} max={30} ends={LEAF_ENDS} onChange={(minLeaf) => change({ minLeaf })} />
              )}
              {challenge.offers.includes("alpha") && (
                <Slider question={ALPHA_Q} value={knobs.alpha} output={num(knobs.alpha, 4)} min={0} max={0.04} step={0.0005} ends={ALPHA_ENDS} onChange={(alpha) => change({ alpha })} />
              )}
            </>
          )} />
      )}
      memo={() => <TreeMemo />} />
  );
}
