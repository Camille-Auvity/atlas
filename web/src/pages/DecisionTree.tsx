import { useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { Curves } from "../components/lab/Curves";
import { FeaturePlane } from "../components/lab/FeaturePlane";
import { ResultCard } from "../components/lab/ResultCard";
import { fx, fy, NAMES, nearestRow, tint, unitX, unitY } from "../components/lab/featureView";
import { PlayBar } from "../components/lab/PlayBar";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { TreeDiagram } from "../components/lab/TreeDiagram";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { diagonalRule, firstQuestions, TREE_CHALLENGES, treeRun, type TreeChallenge, type TreeKnobs } from "../lib/challenges/trees";
import {
  bestCut, crossValidatedError, cutAt, depthOf, errorRate, gini, grow, leafCount, probabilityOf, prune, regions,
  sampleRows, splitSegments, truncate, type Row, type Tree,
} from "../lib/demos/cart";
import { oneStandardError } from "../lib/demos/foundations";
import { num, percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { cutReading, treeReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const SEED = 1;
const N = 160;
const END = Number.MAX_SAFE_INTEGER;
const DEPTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const CUTS = Array.from({ length: 99 }, (_, i) => (i + 1) / 100);
const START = { depth: 3, minLeaf: 3, alpha: 0 };
/** The eight clients worked by hand in the course: late, high use, default. */
const CLIENTS: Row[] = [[0, 0, 0], [0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 0], [1, 1, 1], [1, 0, 1], [1, 1, 0]]
  .map(([late, use, y]) => ({ x: [late, use], y: y as 0 | 1 }));

const percent = (v: number, digits = 1) => percentOf(v, digits);
const error = (tree: Tree, rows: Row[]) => errorRate(rows, (x) => probabilityOf(tree, x));

const PARTS = [
  { id: "grow", name: tr("L'arbre pousse", "The tree grows") },
  { id: "cut", name: tr("Couper à la main", "Cutting by hand") },
  { id: "depth", name: tr("Choisir la profondeur", "Choosing the depth") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  grow: tr("Appuyez sur Lecture : l’arbre pose ses questions une à une, et chacune découpe le plan en rectangles.",
    "Press Play: the tree asks its questions one by one, and each one cuts the plane into rectangles."),
  cut: tr("Glissez la coupe sur le plan. Le meilleur seuil est celui qui laisse le moins de mélange de chaque côté.",
    "Drag the cut across the plane. The best threshold is the one that leaves the least mixing on each side."),
  depth: tr("Une erreur par profondeur. Cherchez la plus petite profondeur dont l’erreur reste proche du meilleur.",
    "One error per depth. Look for the smallest depth whose error stays close to the best."),
};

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

  const boxes = (t: Tree) => regions(t).map((r, i) => (
    <rect key={i} x={fx(r.x0)} y={fy(r.y1)} width={fx(r.x1) - fx(r.x0)} height={fy(r.y0) - fy(r.y1)} {...tint(r.p)} stroke={TEXT} strokeOpacity={0.3} />
  ));
  const sides = [
    { x0: 0, x1: cut.feature === 0 ? cut.threshold : 1, y0: 0, y1: cut.feature === 1 ? cut.threshold : 1, part: here.left },
    { x0: cut.feature === 0 ? cut.threshold : 0, x1: 1, y0: cut.feature === 1 ? cut.threshold : 0, y1: 1, part: here.right },
  ];


  /** The chart of a challenge: the plane cut by the tree, the first questions of many resamples, or a border drawn by a model. */
  const challenged = (challenge: TreeChallenge, knobs: TreeKnobs) => {
    const run = treeRun(challenge.id, knobs);
    if (challenge.id === "sample") {
      const questions = firstQuestions(knobs.n);
      return (
        <>
          <p className="hint">{tr("Chaque trait est la première question d’un arbre appris sur un rééchantillonnage des mêmes clients.", "Each line is the first question of a tree learned on a resample of the same clients.")}</p>
          <FeaturePlane label={tr("Première question de 20 arbres", "First question of 20 trees")} rows={run.rows.slice(0, knobs.n)} background={null}>
            {questions.map((q, i) => (q.feature === 0
              ? <line key={i} x1={fx(q.threshold)} x2={fx(q.threshold)} y1={fy(0)} y2={fy(1)} stroke={CORAL} strokeWidth={2} opacity={0.45} />
              : <line key={i} y1={fy(q.threshold)} y2={fy(q.threshold)} x1={fx(0)} x2={fx(1)} stroke={CORAL} strokeWidth={2} opacity={0.45} />))}
          </FeaturePlane>
        </>
      );
    }
    const rule = knobs.logistic ? diagonalRule() : null;
    const cells = Array.from({ length: 20 * 20 }, (_, i) => [(i % 20) / 20, Math.floor(i / 20) / 20] as const);
    return (
      <>
        <FeaturePlane label={rule ? tr("Frontière de la régression logistique", "Boundary of the logistic regression") : tr("Découpage du plan par l'arbre", "The plane cut by the tree")} rows={run.rows}
          background={rule
            ? cells.map(([a, b], i) => <rect key={i} x={fx(a)} y={fy(b + 0.05)} width={fx(a + 0.05) - fx(a)} height={fy(b) - fy(b + 0.05)} {...tint(rule([a + 0.025, b + 0.025]))} />)
            : boxes(run.tree)} />
        <div className="legend">
          <span><i style={{ background: AMBER }} /><b>{tr("défaut (losanges)", "default (diamonds)")}</b></span>
          <span><i style={{ background: SKY }} /><b>{tr("remboursé (ronds)", "repaid (circles)")}</b></span>
        </div>
      </>
    );
  };

  const depthSlider = (
    <Slider question={tr("Jusqu’à combien de questions d’affilée ?", "Up to how many questions in a row?")} value={depth} min={1} max={15} ends={[tr("1 question", "1 question"), tr("jusqu'au bout", "all the way")]} onChange={(v) => set({ depth: v })} />
  );
  const leafSlider = (
    <Slider question={tr("Combien d’observations par feuille, au moins ?", "At least how many observations per leaf?")} value={minLeaf} min={1} max={30} ends={["1", "30"]} onChange={(v) => set({ minLeaf: v })} />
  );
  const treeDiagram = (
    <>
      <h3>{tr("Les questions de l'arbre", "The tree’s questions")}</h3>
      <p className="muted small-text">{tr("Chaque feuille donne la part de défauts parmi ses observations.", "Each leaf gives the share of defaults among its observations.")}</p>
      <TreeDiagram tree={shown} />
    </>
  );

  return (
    <ThreeMoments to="/arbre-de-decision" title={tr("Arbre de décision", "Decision tree")}
      lead={tr("Une suite de questions oui ou non découpe le plan en rectangles. Coupez vous-même, puis regardez l'algorithme choisir chaque question.", "A series of yes-or-no questions cuts the plane into rectangles. Cut it yourself, then watch the algorithm choose each question.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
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
                    <Choice question={tr("Qu’ajoute un double-clic ?", "What does a double-click add?")} value={paint} options={[[1, tr("un défaut", "a default")], [0, tr("un remboursé", "a repaid")]]} onChange={setPaint} />
                    <div className="row control-block">
                      <button type="button" className="btn small" onClick={() => { stepper.stop(); setData({ seed: data.seed + 1, rows: sampleRows("blocks", data.seed + 1, N) }); stepper.end(); }}>{tr("Nouveau tirage", "New draw")}</button>
                    </div>
                  </details>
                </>
              )}
              {part === "cut" && (
                <>
                  <Choice question={tr("Quelle variable couper ?", "Which feature to cut?")} value={cut.feature} options={NAMES.map((name, j) => [j, name] as [number, string])} onChange={(feature) => setCut((c) => ({ ...c, feature }))} />
                  <div className="row control-block">
                    <button type="button" className="btn small" onClick={() => { const b = bests[winner]; if (b) setCut({ feature: winner, threshold: b.threshold }); }}>{tr("La meilleure coupe", "The best cut")}</button>
                  </div>
                </>
              )}
              {part === "depth" && (
                <>
                  {depthSlider}
                  <Slider question={tr("Combien élaguer (α) ?", "How much to prune (α)?")} value={alpha} output={num(alpha, 4)} min={0} max={0.04} step={0.0005} ends={[tr("aucun", "none"), tr("sévère", "severe")]} onChange={(v) => set({ alpha: v })} />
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
              <FeaturePlane label={tr("Découpage du plan par l'arbre", "The plane cut by the tree")} rows={rows} background={boxes(shown)} handlers={growHandlers}>
                {latest && (latest.feature === 0
                  ? <line x1={fx(latest.threshold)} x2={fx(latest.threshold)} y1={fy(latest.y0)} y2={fy(latest.y1)} stroke={CORAL} strokeWidth={4} />
                  : <line y1={fy(latest.threshold)} y2={fy(latest.threshold)} x1={fx(latest.x0)} x2={fx(latest.x1)} stroke={CORAL} strokeWidth={4} />)}
              </FeaturePlane>
              <div className="legend">
                <span><i style={{ background: AMBER }} /><b>{tr("défaut (losanges)", "default (diamonds)")}</b></span>
                <span><i style={{ background: SKY }} /><b>{tr("remboursé (ronds)", "repaid (circles)")}</b></span>
                <span><i style={{ background: CORAL }} /><b>{tr("dernière coupe", "last cut")}</b></span>
              </div>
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
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>{tr("validation croisée, ± une erreur type", "cross-validation, ± one standard error")}</b></span>
                <span><i style={{ background: MINT }} /><b>{tr("entraînement", "training")}</b></span>
                <span><i style={{ background: AMBER }} /><b>{tr("test, pour juger seulement (pointillés)", "test, for judging only (dashed)")}</b></span>
              </div>
              {treeDiagram}
            </>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={TREE_CHALLENGES} state={broken} onState={setBroken}
          stage={challenged}
          controls={(challenge, knobs, change) => (
            <>
              {challenge.offers.includes("logistic") && (
                <Choice question={tr("Quel modèle ?", "Which model?")} value={knobs.logistic} options={[[false, tr("un arbre", "a tree")], [true, tr("une régression logistique", "a logistic regression")]]} onChange={(logistic) => change({ logistic })} />
              )}
              {challenge.offers.includes("n") && (
                <Slider question={tr("Combien de clients ?", "How many clients?")} value={knobs.n} min={160} max={640} step={40} ends={["160", "640"]} onChange={(n) => change({ n })} />
              )}
              {challenge.offers.includes("depth") && (
                <Slider question={tr("Jusqu’à combien de questions d’affilée ?", "Up to how many questions in a row?")} value={knobs.depth} min={1} max={15} ends={[tr("1 question", "1 question"), tr("jusqu'au bout", "all the way")]} onChange={(depth) => change({ depth })} />
              )}
              {challenge.offers.includes("minLeaf") && (
                <Slider question={tr("Combien d’observations par feuille, au moins ?", "At least how many observations per leaf?")} value={knobs.minLeaf} min={1} max={30} ends={["1", "30"]} onChange={(minLeaf) => change({ minLeaf })} />
              )}
              {challenge.offers.includes("alpha") && (
                <Slider question={tr("Combien élaguer (α) ?", "How much to prune (α)?")} value={knobs.alpha} output={num(knobs.alpha, 4)} min={0} max={0.04} step={0.0005} ends={[tr("aucun", "none"), tr("sévère", "severe")]} onChange={(alpha) => change({ alpha })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            tr("À chaque nœud, CART garde la question qui mélange le moins les deux issues, puis recommence dans chaque moitié.", "At each node, CART keeps the question that mixes the two outcomes the least, then starts over in each half."),
            tr("Les seuils et les interactions viennent gratuitement, mais les frontières obliques deviennent des escaliers.", "Thresholds and interactions come for free, but slanted boundaries turn into staircases."),
            tr("Un arbre profond apprend l’échantillon par cœur : on l’élague, α étant choisi par validation croisée.", "A deep tree memorizes the sample: we prune it, with α chosen by cross-validation."),
            tr("Un arbre change beaucoup d’un échantillon à l’autre : n’interprétez pas trop un arbre isolé.", "A tree changes a lot from one sample to the next: don’t read too much into a single tree."),
          ]}
          source={tr(<>Source : Introduction to Machine Learning, séance 4. Clients simulés, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/arbres">Voir aussi la première fiche sur les arbres</Link></>,
            <>Source: Introduction to Machine Learning, session 4. Simulated clients, computed in JavaScript in your browser.{" "}
            <Link to="/arbres">See also the first entry on trees</Link></>)}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("À chaque nœud, l'algorithme (CART) essaie toutes les variables et tous les seuils, garde la question qui mélange le moins les deux issues, puis recommence dans chaque moitié. Il ne revient jamais sur un choix : il trouve un bon arbre, pas forcément le meilleur.", "At each node, the algorithm (CART) tries every feature and every threshold, keeps the question that mixes the two outcomes the least, then starts over in each half. It never goes back on a choice: it finds a good tree, not necessarily the best one.")}</p>
            <p>{tr("Les seuils et les interactions viennent gratuitement, sans standardiser les variables. En contrepartie, les frontières obliques deviennent des escaliers, rien n'est extrapolé et l'arbre change beaucoup d'un échantillon à l'autre.", "Thresholds and interactions come for free, without standardizing the features. In exchange, slanted boundaries turn into staircases, nothing is extrapolated and the tree changes a lot from one sample to the next.")}</p>
            <p>{tr("Un arbre profond apprend l'échantillon par cœur. On l'élague en faisant payer α par feuille, α étant choisi par validation croisée, jamais sur le test.", "A deep tree memorizes the sample. We prune it by charging α per leaf, with α chosen by cross-validation, never on the test set.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>G = 2p(1 − p)</>} name={tr("impureté de départ", "starting impurity")} value={num(root)} color={TEXT} />
              <span>,</span>
              <Term expr={<>(n<sub>1</sub>/n) G<sub>1</sub> + (n<sub>2</sub>/n) G<sub>2</sub></>} name={tr(`après ${NAMES[cut.feature]} ≤ ${num(cut.threshold, 2)}`, `after ${NAMES[cut.feature]} ≤ ${num(cut.threshold, 2)}`)} value={num(here.score)} color={CORAL} />
            </div>
            <p className="muted small-text">{tr(`La coupe de l'onglet « Couper à la main » alimente ce calcul. La meilleure coupe possible est ${NAMES[winner]} ≤ ${num(bests[winner]?.threshold ?? Number.NaN, 2)}, à ${num(bests[winner]?.score ?? Number.NaN)}.`, `The cut from the “Cutting by hand” tab feeds this calculation. The best possible cut is ${NAMES[winner]} ≤ ${num(bests[winner]?.threshold ?? Number.NaN, 2)}, at ${num(bests[winner]?.score ?? Number.NaN)}.`)}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr(`La coupe ${NAMES[cut.feature]} ≤ ${num(cut.threshold, 2)} sur les ${rows.length} observations.`, `The cut ${NAMES[cut.feature]} ≤ ${num(cut.threshold, 2)} on the ${rows.length} observations.`)}</p>
            <div className="panel hand">
              <table aria-label={tr("Impureté de la coupe", "Impurity of the cut")}>
                <thead><tr><th scope="col">{tr("Côté", "Side")}</th><th scope="col">n</th><th scope="col">{tr("défauts", "defaults")}</th><th scope="col">G = 2p(1 − p)</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("oui", "yes")}</th><td>{here.left.n}</td><td>{here.left.ones}</td><td>{num(here.left.gini)}</td></tr>
                  <tr><th scope="row">{tr("non", "no")}</th><td>{here.right.n}</td><td>{here.right.ones}</td><td>{num(here.right.gini)}</td></tr>
                  <tr><th scope="row">{tr("Pondéré", "Weighted")}</th><td colSpan={3}>{here.left.n}/{rows.length} × {num(here.left.gini)} + {here.right.n}/{rows.length} × {num(here.right.gini)} = {num(here.score)}</td></tr>
                </tbody>
              </table>
            </div>
            <p>{tr("L'exemple du cours, 8 clients dont 3 défauts : on compare « en retard de deux mois » et « plafond très utilisé ».", "The course example, 8 clients of whom 3 defaulted: we compare “two months late” and “credit limit heavily used”.")}</p>
            <div className="panel hand">
              <table aria-label={tr("L'exemple des 8 clients", "The example of the 8 clients")}>
                <thead><tr><th scope="col">{tr("Question", "Question")}</th><th scope="col">{tr("G si non", "G if no")}</th><th scope="col">{tr("G si oui", "G if yes")}</th><th scope="col">{tr("pondéré", "weighted")}</th></tr></thead>
                <tbody>
                  {[tr("En retard", "Late"), tr("Plafond très utilisé", "Credit limit heavily used")].map((question, j) => {
                    const split = cutAt(CLIENTS, j, 0.5);
                    return <tr key={question}><th scope="row">{question}</th><td>{num(split.left.gini)}</td><td>{num(split.right.gini)}</td><td>{num(split.score)}</td></tr>;
                  })}
                  <tr><th scope="row">{tr("Décision", "Decision")}</th><td colSpan={3}>{tr(`départ à ${num(gini(3, 8))} : on coupe sur le retard, qui réduit le plus l'impureté`, `start at ${num(gini(3, 8))}: we cut on lateness, which reduces the impurity the most`)}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </CourseSheet>
      )} />
  );
}
