import { useMemo, useRef, useState, type JSX, type PointerEvent } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { Curves } from "../../components/lab/Curves";
import { FeaturePlane } from "../../components/lab/FeaturePlane";
import { fx, fy, NAMES, tint, unitX, unitY } from "../../components/lab/featureView";
import { AMBER, CORAL, MINT } from "../../components/lab/view";
import { diagonalRule, firstQuestions, treeRun, type TreeKnobs } from "../../lib/challenges/trees";
import { bestCut, crossValidatedError, cutAt, errorRate, gini, grow, leafCount, prune, splitSegments, truncate, type Row } from "../../lib/demos/cart";
import { oneStandardError } from "../../lib/demos/foundations";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { cutReading, treeReading } from "../../lib/readings";
import { svgPoint } from "../../lib/svg";
import { Deeper } from "./Deeper";
import {
  clientsOf, CUTS_ENDS, CUTS_Q, DEPTH_ENDS, DEPTH_Q, DEPTHS, error, freshOf, MODEL_Q, N, percent, SEED, SIZE_ENDS, SIZE_Q, START, THRESHOLD_ENDS, THRESHOLD_Q, VARIABLE_Q,
} from "./settings";
import { Boxes, DepthLegend, Diagonal, PlaneLegend, Resampled } from "./views";

const MIN_LEAF = START.minLeaf;
const OPENING_CUT = { feature: 0, threshold: 0.3 };
const DEEP = 10;
const BIG = 640;
const PRUNE = 0.03;
const STAIRS = 8;
const scaledBy = (rows: Row[], factor: number): Row[] => rows.map((r) => ({ ...r, x: [r.x[0], r.x[1] * factor] }));
const spreadOf = (n: number) => {
  const at = firstQuestions(n).map((q) => q.threshold);
  return { low: Math.min(...at), high: Math.max(...at), spread: Math.max(...at) - Math.min(...at) };
};

/** The lesson of the decision tree: a cut and its impurity, the questions one by one, the depth, its choice, the instability, the staircase. */
export function TreeLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [cut, setCut] = useState(OPENING_CUT);
  const [cuts, setCuts] = useState(1);
  const [depth, setDepth] = useState(START.depth);
  const [size, setSize] = useState(N);
  const [model, setModel] = useState({ depth: STAIRS, logistic: false });
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));
  const dragging = useRef(false);

  const rows = useMemo(() => clientsOf(SEED), []);
  const test = useMemo(() => freshOf(SEED), []);
  const grown = useMemo(() => grow(rows, { maxDepth: 15, minLeaf: MIN_LEAF }), [rows]);
  const segments = useMemo(() => splitSegments(grown), [grown]);
  const byDepth = useMemo(
    () => DEPTHS.map((d) => {
      const build = (train: Row[]) => grow(train, { maxDepth: d, minLeaf: MIN_LEAF });
      const full = build(rows);
      return { degree: d, ...crossValidatedError(rows, 5, build), training: error(full, rows), test: error(full, test) };
    }),
    [rows, test],
  );
  const stairs = useMemo(() => treeRun("diagonal", { depth: STAIRS, minLeaf: MIN_LEAF, alpha: 0, n: N, logistic: false }), []);
  const rule = useMemo(() => diagonalRule(), []);

  // Every answer below is read from the simulated clients, not written down.
  const root = gini(rows.filter((r) => r.y === 1).length, rows.length);
  const bests = [bestCut(rows, 0, MIN_LEAF), bestCut(rows, 1, MIN_LEAF)];
  const winner = (bests[1]?.score ?? Infinity) < (bests[0]?.score ?? Infinity) ? 1 : 0;
  const win = bests[winner]!;
  const lose = bests[1 - winner]!;
  const rightWinner = Math.abs(win.score - lose.score) < 0.005 ? 2 : winner;
  const here = cutAt(rows, cut.feature, cut.threshold);
  const sides = [
    { x0: 0, x1: cut.feature === 0 ? cut.threshold : 1, y0: 0, y1: cut.feature === 1 ? cut.threshold : 1, part: here.left },
    { x0: cut.feature === 0 ? cut.threshold : 0, x1: 1, y0: cut.feature === 1 ? cut.threshold : 0, y1: 1, part: here.right },
  ];

  const shown = truncate(grown, cuts);
  const latest = cuts > 0 ? segments[cuts - 1] : null;
  const first = error(truncate(grown, 0), rows);
  const afterThree = error(truncate(grown, 3), rows);
  const plateau = segments.reduce((last, _, i) => (error(truncate(grown, i + 1), rows) === afterThree ? i + 1 : last), 3);
  const rightThree = afterThree > 0.35 ? 0 : afterThree > 0.2 ? 1 : 2;

  const treeNow = useMemo(() => grow(rows, { maxDepth: depth, minLeaf: MIN_LEAF }), [rows, depth]);
  const three = grow(rows, { maxDepth: START.depth, minLeaf: MIN_LEAF });
  const deep = grow(rows, { maxDepth: DEEP, minLeaf: MIN_LEAF });
  const [threeTrain, threeTest] = [error(three, rows), error(three, test)];
  const [deepTrain, deepTest] = [error(deep, rows), error(deep, test)];
  const rightDeep = deepTest - threeTest > 0.02 ? 2 : deepTest - threeTest < -0.02 ? 0 : 1;
  const [nowTrain, nowTest] = [error(treeNow, rows), error(treeNow, test)];

  const choice = oneStandardError(byDepth);
  const bestRow = byDepth.find((r) => r.degree === choice.best)!;
  const lastRow = byDepth[byDepth.length - 1];
  const rightChoice = choice.best <= 1 ? 0 : choice.best <= 3 ? 1 : 2;
  const pickRow = byDepth.find((r) => r.degree === Math.min(depth, DEEP))!;

  const wide = spreadOf(N);
  const narrow = spreadOf(BIG);
  const rightSpread = wide.spread < 0.05 ? 0 : wide.spread < 0.2 ? 1 : 2;
  const reach = spreadOf(size);

  const knobs: TreeKnobs = { depth: model.depth, minLeaf: MIN_LEAF, alpha: 0, n: N, logistic: model.logistic };
  const modelRun = treeRun("diagonal", knobs);
  const treeShown = model.logistic ? errorRate(modelRun.test, rule) : error(modelRun.tree, modelRun.test);
  const treeError = error(stairs.tree, stairs.test);
  const logisticError = errorRate(stairs.test, rule);
  const rightStairs = logisticError < treeError / 2 ? 2 : logisticError > treeError ? 0 : 1;

  const full = grow(rows, { maxDepth: 15, minLeaf: 1 });
  const fullTest = error(full, test);
  const pruned = prune(full, PRUNE);
  const prunedTest = error(pruned, test);
  const rightPrune = leafCount(pruned) < leafCount(full) / 2 ? (prunedTest < fullTest ? 1 : 2) : 0;
  const scaledTree = grow(scaledBy(rows, 10), { maxDepth: START.depth, minLeaf: MIN_LEAF });
  const scaledTest = error(scaledTree, scaledBy(test, 10));
  const sameTree = scaledTest === threeTest && leafCount(scaledTree) === leafCount(three);

  const moveCut = (event: PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    setCut((c) => ({ ...c, threshold: Math.round((c.feature === 0 ? unitX(px) : unitY(py)) * 1000) / 1000 }));
  };
  const cutHandlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      dragging.current = true;
      moveCut(event);
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      if (dragging.current) moveCut(event);
    },
    onPointerUp: () => {
      dragging.current = false;
    },
  };

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("impureté avant la coupe", "impurity before the cut")} <b>{num(root)}</b></span>
          <span>{tr("après", "after")} <b>{num(here.score)}</b></span>
          <span>{tr("gain", "gain")} <b>{num(root - here.score)}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("coupes", "cuts")} <b>{cuts} / {segments.length}</b></span>
          <span>{tr("feuilles", "leaves")} <b>{leafCount(shown)}</b></span>
          <span>{tr("erreur d’entraînement", "training error")} <b>{percent(error(shown, rows))}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("feuilles", "leaves")} <b>{leafCount(treeNow)}</b></span>
          <span>{tr("erreur d’entraînement", "training error")} <b>{percent(nowTrain)}</b></span>
          <span>{tr("sur de nouveaux clients", "on new clients")} <b>{percent(nowTest)}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("profondeur", "depth")} <b>{Math.min(depth, DEEP)}</b></span>
          <span>{tr("validation croisée", "cross-validation")} <b>{percent(pickRow.mean)}</b></span>
          <span>{tr("entraînement", "training")} <b>{percent(pickRow.training)}</b></span>
        </div>
      );
    }
    if (active === 4) {
      return (
        <div className="lesson-readout">
          <span>{tr("seuil de la première question", "threshold of the first question")} <b>{num(reach.low, 2)} – {num(reach.high, 2)}</b></span>
          <span>{tr("étendue", "range")} <b>{num(reach.spread, 2)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("modèle", "model")} <b>{model.logistic ? tr("régression logistique", "logistic regression") : tr("arbre", "tree")}</b></span>
        <span>{tr("feuilles", "leaves")} <b>{model.logistic ? "–" : leafCount(modelRun.tree)}</b></span>
        <span>{tr("sur de nouveaux clients", "on new clients")} <b>{percent(treeShown)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && (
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
          <PlaneLegend />
        </>
      )}
      {active === 1 && (
        <>
          <FeaturePlane label={tr("Découpage du plan par l'arbre", "The plane cut by the tree")} rows={rows} background={<Boxes tree={shown} />}>
            {latest && (latest.feature === 0
              ? <line x1={fx(latest.threshold)} x2={fx(latest.threshold)} y1={fy(latest.y0)} y2={fy(latest.y1)} stroke={CORAL} strokeWidth={4} />
              : <line y1={fy(latest.threshold)} y2={fy(latest.threshold)} x1={fx(latest.x0)} x2={fx(latest.x1)} stroke={CORAL} strokeWidth={4} />)}
          </FeaturePlane>
          <PlaneLegend last />
        </>
      )}
      {active === 2 && (
        <>
          <FeaturePlane label={tr("Découpage du plan par l'arbre", "The plane cut by the tree")} rows={rows} background={<Boxes tree={treeNow} />} />
          <PlaneLegend />
        </>
      )}
      {active === 3 && (
        <>
          <Curves xs={DEPTHS} selected={Math.min(depth, DEEP)} xName={tr("profondeur maximale", "maximum depth")} label={tr("Erreur selon la profondeur", "Error by depth")} format={(v) => percent(v, 0)}
            onSelect={setDepth}
            marks={choice.best === choice.simplest
              ? [{ x: choice.best, text: tr("minimum et règle 1 e.t.", "minimum and 1-SE rule") }]
              : [{ x: choice.best, text: tr("minimum", "minimum") }, { x: choice.simplest, text: tr("règle d'une erreur type", "one-standard-error rule") }]}
            lines={[
              { name: "cv", color: CORAL, values: byDepth.map((r) => r.mean), whiskers: byDepth.map((r) => r.se), dots: true },
              { name: "train", color: MINT, values: byDepth.map((r) => r.training), dots: true },
              { name: "test", color: AMBER, values: byDepth.map((r) => r.test), dashed: true },
            ]} />
          <DepthLegend />
        </>
      )}
      {active === 4 && <Resampled n={size} />}
      {active >= 5 && <Diagonal knobs={knobs} />}
    </>
  );

  const depthSlider = <Slider question={DEPTH_Q} value={Math.min(depth, DEEP)} min={1} max={DEEP} ends={DEPTH_ENDS} onChange={setDepth} />;

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Une question qui sépare", "A question that separates")}
          keep={guessed.cut ? tr("à chaque nœud, l’arbre garde la question qui mélange le moins les deux issues, mesurée par l’impureté de Gini G = 2p(1 − p).", "at each node, the tree keeps the question that mixes the two outcomes the least, measured by the Gini impurity G = 2p(1 − p).") : undefined}>
          <p>{tr(`Un arbre de décision pose une question oui ou non sur une variable : « x₁ ≤ seuil ? ». Une bonne question laisse de chaque côté des clients qui se ressemblent : surtout des défauts d’un côté, surtout des remboursés de l’autre. Le mélange se mesure par l’impureté de Gini, G = 2p(1 − p), avec p la part de défauts : 0 pour un côté pur, 0,5 pour moitié-moitié.`,
            `A decision tree asks a yes-or-no question about a feature: “x₁ ≤ threshold?”. A good question leaves clients that look alike on each side: mostly defaults on one, mostly repaid on the other. The mixing is measured by the Gini impurity, G = 2p(1 − p), with p the share of defaults: 0 for a pure side, 0.5 for half and half.`)}</p>
          <Quiz question={tr(`Avant toute coupe, ${rows.length} clients dont ${rows.filter((r) => r.y === 1).length} font défaut : G = ${num(root)}. En coupant au meilleur seuil sur x₁ ou sur x₂, quelle variable fait le plus baisser l’impureté ?`,
            `Before any cut, ${rows.length} clients of whom ${rows.filter((r) => r.y === 1).length} default: G = ${num(root)}. Cutting at the best threshold on x₁ or on x₂, which feature lowers the impurity the most?`)}
            options={[tr("x₁", "x₁"), tr("x₂", "x₂"), tr("les deux autant", "both the same")]}
            right={rightWinner}
            onAnswer={() => { guess("cut"); setCut({ feature: winner, threshold: win.threshold }); }}
            why={tr(`${NAMES[winner]} ≤ ${num(win.threshold, 2)} ramène G de ${num(root)} à ${num(win.score)}, contre ${num(lose.score)} pour ${NAMES[1 - winner]} ≤ ${num(lose.threshold, 2)}. L’algorithme essaie tous les seuils des deux variables et garde le meilleur.`,
              `${NAMES[winner]} ≤ ${num(win.threshold, 2)} brings G from ${num(root)} down to ${num(win.score)}, against ${num(lose.score)} for ${NAMES[1 - winner]} ≤ ${num(lose.threshold, 2)}. The algorithm tries every threshold of both features and keeps the best.`)} />
          <Do>
            <Choice question={VARIABLE_Q} value={cut.feature} options={NAMES.map((name, j) => [j, name] as [number, string])} onChange={(feature) => setCut((c) => ({ ...c, feature }))} />
            <Slider question={THRESHOLD_Q} value={cut.threshold} output={num(cut.threshold, 2)} min={0} max={1} step={0.01} ends={THRESHOLD_ENDS} onChange={(threshold) => setCut((c) => ({ ...c, threshold }))} />
            <div className="row control-block">
              <button type="button" className="btn small" onClick={() => setCut({ feature: winner, threshold: win.threshold })}>{tr("La meilleure coupe", "The best cut")}</button>
            </div>
          </Do>
          <See>{tr(`Coupe ${NAMES[cut.feature]} ≤ ${num(cut.threshold, 2)} : impureté ${num(here.score)}, gain ${num(root - here.score)}. ${cutReading(root - here.score, root - win.score)}`,
            `Cut ${NAMES[cut.feature]} ≤ ${num(cut.threshold, 2)}: impurity ${num(here.score)}, gain ${num(root - here.score)}. ${cutReading(root - here.score, root - win.score)}`)}</See>
        </Step>

        <Step title={tr("L’arbre pose ses questions une à une", "The tree asks its questions one by one")}
          keep={guessed.grow ? tr("dans chaque rectangle, l’arbre recommence : chaque coupe découpe un peu plus le plan, et les premières font presque tout le travail.", "in each rectangle, the tree starts over: each cut slices the plane a little more, and the first ones do almost all the work.") : undefined}>
          <p>{tr("Une coupe ne suffit pas. Dans chacun des deux rectangles, l’algorithme recommence : il cherche la meilleure question, coupe, et ainsi de suite. À chaque coupe, un rectangle de plus. Chaque rectangle répond avec la majorité de ses clients.",
            "One cut is not enough. In each of the two rectangles, the algorithm starts over: it looks for the best question, cuts, and so on. Each cut adds a rectangle. Each rectangle answers with the majority of its clients.")}</p>
          <Quiz question={tr(`Sans aucune coupe, l’arbre répond la même chose à tout le monde et se trompe sur ${percent(first)} des clients d’entraînement. Après 3 coupes, l’erreur d’entraînement sera…`,
            `With no cut at all, the tree gives everyone the same answer and is wrong on ${percent(first)} of the training clients. After 3 cuts, the training error will be…`)}
            options={[tr("encore autour de 40 %", "still around 40%"), tr("autour de 30 %", "around 30%"), tr("sous 20 %", "under 20%")]}
            right={rightThree}
            onAnswer={() => { guess("grow"); setCuts(3); }}
            why={tr(`${percent(afterThree)}, avec ${leafCount(truncate(grown, 3))} feuilles. Elle reste à ${percent(afterThree)} de la coupe 3 à la coupe ${plateau} : les premières questions font presque tout le travail.`,
              `${percent(afterThree)}, with ${leafCount(truncate(grown, 3))} leaves. It stays at ${percent(afterThree)} from cut 3 to cut ${plateau}: the first questions do almost all the work.`)} />
          <Do><Slider question={CUTS_Q} value={cuts} min={0} max={segments.length} ends={CUTS_ENDS} onChange={setCuts} /></Do>
          <See>{tr(`${cuts} coupe${cuts > 1 ? "s" : ""}, ${leafCount(shown)} feuille${leafCount(shown) > 1 ? "s" : ""} : l’erreur d’entraînement est de ${percent(error(shown, rows))}.`,
            `${cuts} cut${cuts > 1 ? "s" : ""}, ${leafCount(shown)} ${leafCount(shown) > 1 ? "leaves" : "leaf"}: the training error is ${percent(error(shown, rows))}.`)}</See>
        </Step>

        <Step title={tr("Trop de questions : le bruit appris par cœur", "Too many questions: the noise learned by heart")}
          keep={guessed.deep ? tr("un arbre trop profond apprend le bruit de l’échantillon : l’erreur d’entraînement continue de baisser, celle sur de nouveaux clients finit par remonter.", "a tree that is too deep learns the noise of the sample: the training error keeps falling, the error on new clients ends up rising.") : undefined}>
          <p>{tr("Plus l’arbre pose de questions, mieux il colle aux clients qui lui ont servi à apprendre. Mais ce qui compte, c’est l’erreur sur des clients qu’il n’a jamais vus : ceux d’un échantillon neuf, ici 600.",
            "The more questions the tree asks, the better it fits the clients it learned from. But what counts is the error on clients it has never seen: those of a fresh sample, here 600.")}</p>
          <Quiz question={tr(`À profondeur ${START.depth}, l’arbre a ${leafCount(three)} feuilles : ${percent(threeTrain)} d’erreur d’entraînement et ${percent(threeTest)} sur de nouveaux clients. Avec ${DEEP} questions d’affilée, l’erreur d’entraînement descend à ${percent(deepTrain)}. Sur de nouveaux clients, l’erreur sera…`,
            `At depth ${START.depth}, the tree has ${leafCount(three)} leaves: ${percent(threeTrain)} training error and ${percent(threeTest)} on new clients. With ${DEEP} questions in a row, the training error falls to ${percent(deepTrain)}. On new clients, the error will be…`)}
            options={[tr("plus basse encore", "lower still"), tr("à peu près la même", "about the same"), tr("plus haute", "higher")]}
            right={rightDeep}
            onAnswer={() => { guess("deep"); setDepth(DEEP); }}
            why={tr(`${percent(deepTest)} contre ${percent(threeTest)} : ${leafCount(deep)} feuilles ont appris le bruit de ${rows.length} clients, et ce bruit ne se retrouve pas chez les nouveaux.`,
              `${percent(deepTest)} against ${percent(threeTest)}: ${leafCount(deep)} leaves learned the noise of ${rows.length} clients, and that noise is not found in new ones.`)} />
          <Do>{depthSlider}</Do>
          <See>{tr(`Profondeur ${Math.min(depth, DEEP)} : ${leafCount(treeNow)} feuilles, ${percent(nowTrain)} d’erreur d’entraînement, ${percent(nowTest)} sur de nouveaux clients. ${treeReading(nowTrain, nowTest, leafCount(treeNow))}`,
            `Depth ${Math.min(depth, DEEP)}: ${leafCount(treeNow)} leaves, ${percent(nowTrain)} training error, ${percent(nowTest)} on new clients. ${treeReading(nowTrain, nowTest, leafCount(treeNow))}`)}</See>
        </Step>

        <Step title={tr("Choisir la profondeur sans toucher au test", "Choosing the depth without touching the test set")}
          keep={guessed.choice ? tr("la profondeur se choisit par validation croisée sur l’échantillon d’entraînement : l’erreur d’entraînement baisse toujours, et le test est gardé pour juger.", "the depth is chosen by cross-validation on the training sample: the training error always falls, and the test set is kept for judging.") : undefined}>
          <p>{tr("L’erreur d’entraînement ne peut pas guider ce choix, elle baisse toujours. L’erreur de test non plus : elle est réservée pour juger. On utilise la validation croisée : l’arbre est réappris 5 fois, chaque fois sans un bloc de clients, qui sert à le noter.",
            "The training error cannot guide this choice: it always falls. Nor can the test error: it is kept for judging. We use cross-validation: the tree is learned again 5 times, each time without a block of clients, which is used to score it.")}</p>
          <Quiz question={tr("Parmi les profondeurs de 1 à 10, laquelle donne la plus basse erreur en validation croisée ?", "Among depths 1 to 10, which one gives the lowest cross-validation error?")}
            options={[tr("1 : une seule question", "1: a single question"), tr("2 ou 3", "2 or 3"), tr("4 ou plus, jusqu’au bout", "4 or more, all the way")]}
            right={rightChoice}
            onAnswer={() => { guess("choice"); setDepth(choice.best); }}
            why={tr(`Profondeur ${choice.best} : ${percent(bestRow.mean)} d’erreur (± ${percent(bestRow.se)}), contre ${percent(lastRow.mean)} à la profondeur ${lastRow.degree}. ${choice.best === choice.simplest ? "La règle d’une erreur type, la plus petite profondeur dont l’erreur reste proche du meilleur, retient la même." : `La règle d’une erreur type, la plus petite profondeur dont l’erreur reste proche du meilleur, retient ${choice.simplest}.`}`,
              `Depth ${choice.best}: ${percent(bestRow.mean)} error (± ${percent(bestRow.se)}), against ${percent(lastRow.mean)} at depth ${lastRow.degree}. ${choice.best === choice.simplest ? "The one-standard-error rule, the smallest depth whose error stays close to the best, keeps the same one." : `The one-standard-error rule, the smallest depth whose error stays close to the best, keeps ${choice.simplest}.`}`)} />
          <Do>{depthSlider}</Do>
          <See>{tr(`Profondeur ${pickRow.degree} : ${percent(pickRow.mean)} d’erreur en validation croisée (± ${percent(pickRow.se)}), ${percent(pickRow.training)} à l’entraînement.`,
            `Depth ${pickRow.degree}: ${percent(pickRow.mean)} cross-validation error (± ${percent(pickRow.se)}), ${percent(pickRow.training)} on training.`)}</See>
        </Step>

        <Step title={tr("Un arbre change avec l’échantillon", "A tree changes with the sample")}
          keep={guessed.sample ? tr("un arbre change beaucoup d’un échantillon à l’autre : n’interprétez pas trop un arbre isolé.", "a tree changes a lot from one sample to the next: do not read too much into a single tree.") : undefined}>
          <p>{tr(`On réapprend 20 arbres sur des rééchantillonnages des mêmes ${N} clients. Chaque trait du plan est la première question de l’un d’eux.`,
            `We learn 20 trees again on resamples of the same ${N} clients. Each line on the plane is the first question of one of them.`)}</p>
          <Quiz question={tr(`Les 20 arbres posent tous leur première question sur la même variable. Le seuil de cette question varie, d’un arbre à l’autre, sur une étendue de…`, `All 20 trees ask their first question on the same feature. The threshold of that question varies, from one tree to the next, over a range of…`)}
            options={[tr("moins de 0,05 : presque toujours au même endroit", "under 0.05: almost always in the same place"), tr("entre 0,05 et 0,2", "between 0.05 and 0.2"), tr("plus de 0,2", "more than 0.2")]}
            right={rightSpread}
            onAnswer={() => { guess("sample"); setSize(BIG); }}
            why={tr(`De ${num(wide.low, 2)} à ${num(wide.high, 2)} : une étendue de ${num(wide.spread, 2)}, alors que la variable ne change pas. Avec ${BIG} clients, elle tombe à ${num(narrow.spread, 2)}.`,
              `From ${num(wide.low, 2)} to ${num(wide.high, 2)}: a range of ${num(wide.spread, 2)}, though the feature does not change. With ${BIG} clients, it falls to ${num(narrow.spread, 2)}.`)} />
          <Do><Slider question={SIZE_Q} value={size} min={N} max={BIG} step={40} ends={SIZE_ENDS} onChange={setSize} /></Do>
          <See>{tr(`Avec ${size} clients, le seuil de la première question va de ${num(reach.low, 2)} à ${num(reach.high, 2)} : une étendue de ${num(reach.spread, 2)}.`,
            `With ${size} clients, the threshold of the first question runs from ${num(reach.low, 2)} to ${num(reach.high, 2)}: a range of ${num(reach.spread, 2)}.`)}</See>
        </Step>

        <Step title={tr("Une frontière oblique devient un escalier", "A slanted boundary becomes a staircase")}
          keep={guessed.stairs ? tr("un arbre ne coupe que parallèlement aux axes : une frontière oblique devient un escalier de rectangles, qu’un modèle à trois coefficients décrit mieux.", "a tree only cuts parallel to the axes: a slanted boundary becomes a staircase of rectangles, which a three-coefficient model describes better.") : undefined}>
          <p>{tr("Ici la vraie frontière entre défauts et remboursés est une diagonale. Un arbre ne sait couper que parallèlement aux axes : pour suivre la diagonale, il empile des rectangles.",
            "Here the true boundary between defaults and repaid is a diagonal. A tree can only cut parallel to the axes: to follow the diagonal, it stacks rectangles.")}</p>
          <Quiz question={tr(`Un arbre de ${STAIRS} niveaux, ${leafCount(stairs.tree)} feuilles, se trompe sur ${percent(treeError)} des clients neufs. Une régression logistique, avec trois coefficients, se trompera…`,
            `A tree of ${STAIRS} levels, ${leafCount(stairs.tree)} leaves, is wrong on ${percent(treeError)} of new clients. A logistic regression, with three coefficients, will be wrong…`)}
            options={[tr("plus souvent que l’arbre", "more often than the tree"), tr("à peu près autant", "about as often"), tr("moins de la moitié des erreurs de l’arbre", "less than half as often")]}
            right={rightStairs}
            onAnswer={() => { guess("stairs"); setModel((m) => ({ ...m, logistic: true })); }}
            why={tr(`${percent(logisticError)} contre ${percent(treeError)} : une droite décrit la diagonale en trois nombres, là où l’arbre approche chaque marche.`,
              `${percent(logisticError)} against ${percent(treeError)}: a line describes the diagonal in three numbers, where the tree approximates each step.`)} />
          <Do>
            <Choice question={MODEL_Q} value={model.logistic} options={[[false, tr("un arbre", "a tree")], [true, tr("une régression logistique", "a logistic regression")]]} onChange={(logistic) => setModel((m) => ({ ...m, logistic }))} />
            {!model.logistic && <Slider question={DEPTH_Q} value={model.depth} min={1} max={15} ends={DEPTH_ENDS} onChange={(d) => setModel((m) => ({ ...m, depth: d }))} />}
          </Do>
          <See>{model.logistic
            ? tr(`Régression logistique : ${percent(treeShown)} d’erreur sur de nouveaux clients, avec trois coefficients.`, `Logistic regression: ${percent(treeShown)} error on new clients, with three coefficients.`)
            : tr(`Arbre de profondeur ${model.depth} : ${leafCount(modelRun.tree)} feuilles, ${percent(treeShown)} d’erreur sur de nouveaux clients.`, `Tree of depth ${model.depth}: ${leafCount(modelRun.tree)} leaves, ${percent(treeShown)} error on new clients.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr(`Un arbre poussé jusqu’au bout (au moins une observation par feuille) a ${percent(error(full, rows), 0)} d’erreur d’entraînement. Faut-il s’en réjouir ?`,
            `A tree grown all the way (at least one observation per leaf) has ${percent(error(full, rows), 0)} training error. Is that a reason to celebrate?`),
          options: [tr("Oui : il ne se trompe plus", "Yes: it is no longer wrong"), tr("Non : il a appris l’échantillon par cœur", "No: it has learned the sample by heart")], right: 1,
          why: tr(`${leafCount(full)} feuilles pour ${rows.length} clients. Sur de nouveaux clients il se trompe sur ${percent(fullTest)}, contre ${percent(threeTest)} pour l’arbre de profondeur ${START.depth}.`,
            `${leafCount(full)} leaves for ${rows.length} clients. On new clients it is wrong on ${percent(fullTest)}, against ${percent(threeTest)} for the tree of depth ${START.depth}.`),
        },
        {
          question: tr("On change l’unité de x₂, qui est multipliée par 10. L’arbre de profondeur 3…", "The unit of x₂ is changed: it is multiplied by 10. The tree of depth 3…"),
          options: [tr("change, il faut standardiser d’abord", "changes, the features need to be standardized first"), tr("reste le même : ses seuils suivent le changement d’unité", "stays the same: its thresholds follow the change of unit")], right: sameTree ? 1 : 0,
          why: tr(`Erreur sur de nouveaux clients : ${percent(threeTest)} avant, ${percent(scaledTest)} après, avec ${leafCount(three)} feuilles dans les deux cas. Un arbre compare une variable à un seuil : l’échelle n’y change rien.`,
            `Error on new clients: ${percent(threeTest)} before, ${percent(scaledTest)} after, with ${leafCount(three)} leaves in both cases. A tree compares a feature to a threshold: the scale makes no difference.`),
        },
        {
          question: tr(`On élague l’arbre de ${leafCount(full)} feuilles en faisant payer α = ${num(PRUNE, 2)} par feuille. Il…`, `The tree of ${leafCount(full)} leaves is pruned by charging α = ${num(PRUNE, 2)} per leaf. It…`),
          options: [tr("garde presque toutes ses feuilles", "keeps almost all its leaves"), tr("n’en garde que quelques-unes, et se trompe moins sur du neuf", "keeps only a few, and is wrong less often on new data"), tr("n’en garde que quelques-unes, et se trompe plus sur du neuf", "keeps only a few, and is wrong more often on new data")], right: rightPrune,
          why: tr(`${leafCount(pruned)} feuilles, et ${percent(prunedTest)} d’erreur sur de nouveaux clients, contre ${percent(fullTest)} avant. Dans la pratique, α se choisit par validation croisée, pas sur le test.`,
            `${leafCount(pruned)} leaves, and ${percent(prunedTest)} error on new clients, against ${percent(fullTest)} before. In practice, α is chosen by cross-validation, not on the test set.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("À chaque nœud, CART garde la question qui mélange le moins les deux issues, puis recommence dans chaque moitié.", "At each node, CART keeps the question that mixes the two outcomes the least, then starts over in each half.")}</li>
          <li>{tr("Un arbre profond apprend l’échantillon par cœur : on l’élague, avec une profondeur ou un α choisis par validation croisée.", "A deep tree memorizes the sample: we prune it, with a depth or an α chosen by cross-validation.")}</li>
          <li>{tr("Les seuils et les interactions viennent gratuitement, sans standardiser, mais un arbre change beaucoup d’un échantillon à l’autre : n’interprétez pas trop un arbre isolé.", "Thresholds and interactions come for free, without standardizing, but a tree changes a lot from one sample to the next: don’t read too much into a single tree.")}</li>
          <li>{tr("Les frontières obliques deviennent des escaliers : une régression logistique les décrit mieux.", "Slanted boundaries turn into staircases: a logistic regression describes them better.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct et l’impureté refaite à la main", "The idea in plain words, the formula live and the impurity redone by hand")}</summary>
          <Deeper rows={rows} cut={cut} minLeaf={MIN_LEAF} />
        </details>
      </div>
    </>
  );
}
