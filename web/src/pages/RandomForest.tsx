import { Fragment, useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { Curves } from "../components/lab/Curves";
import { FeaturePlane } from "../components/lab/FeaturePlane";
import { ResultCard } from "../components/lab/ResultCard";
import { CELLS, fx, fy, nearestRow, unitX, unitY } from "../components/lab/featureView";
import { HeatCells } from "../components/lab/HeatCells";
import { PlayBar } from "../components/lab/PlayBar";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { VoteGrid } from "../components/lab/VoteGrid";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { COLUMN_NAMES, FOREST, FOREST_CHALLENGES, forestRun, forestWeights, type ForestChallenge, type ForestKnobs } from "../lib/challenges/trees";
import {
  errorRate, errorsByForestSize, forestProbability, growForest, importance, outOfBag, probabilityOf, sampleRows, treeCorrelation, withNoiseColumns,
  type Row,
} from "../lib/demos/cart";
import { num, percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { forestReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const { seed: SEED, n: N, size: B, growth: GROWTH_SEED } = FOREST;
const SIZES = Array.from({ length: B }, (_, i) => i + 1);
const PARTS = [
  { id: "trees", name: tr("Arbre après arbre", "Tree after tree") },
  { id: "error", name: tr("L'erreur selon le nombre", "The error by number of trees") },
  { id: "importance", name: tr("Les colonnes de hasard", "The random columns") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  trees: tr("Appuyez sur Lecture : chaque arbre est appris sur son tirage, et la carte de droite montre leur moyenne.",
    "Press Play: each tree is learned on its own draw, and the map on the right shows their average."),
  error: tr("Cliquez pour choisir le nombre d’arbres. Comparez la forêt, en corail, au bagging en pointillés.",
    "Click to choose the number of trees. Compare the forest, in coral, with the bagging, dashed."),
  importance: tr("On ajoute aux données deux colonnes de pur hasard : une bonne mesure d’importance doit les ignorer.",
    "We add two columns of pure chance to the data: a good importance measure should ignore them."),
};

const percent = (v: number, digits = 1) => percentOf(v, digits);
const points = (v: number) => `${v >= 0.0005 ? "+" : ""}${num(Math.abs(v) < 0.0005 ? 0 : v * 100, 1)} ${tr("pt", "pp")}`;

const forestOf = (rows: Row[], tries: number, minLeaf: number) => growForest(rows, B, { tries, minLeaf, seed: GROWTH_SEED });
const weigh = (rows: Row[], test: Row[], minLeaf: number) =>
  importance(growForest(withNoiseColumns(rows, 41), B, { tries: 2, minLeaf, seed: GROWTH_SEED }), withNoiseColumns(test, 42));

/** The importance of the four columns, two of them pure noise. */
function Weights({ title, values, shown, scale }: { title: string; values: number[]; shown: (v: number) => string; scale: (v: number) => number }): JSX.Element {
  return (
    <>
      <h3>{title}</h3>
      <div className="weights">
        {COLUMN_NAMES.map((name, j) => (
          <Fragment key={name}>
            <span>{name}</span><span className="bar"><i style={{ width: `${scale(values[j]) * 100}%`, background: j < 2 ? SKY : CORAL }} /></span><output>{shown(values[j])}</output>
          </Fragment>
        ))}
      </div>
    </>
  );
}

/** The chart of a challenge: the average of the forest's trees, the errors by size, or the importance of the columns. */
function Challenged({ challenge, knobs }: { challenge: ForestChallenge; knobs: ForestKnobs }): JSX.Element {
  const run = forestRun(challenge.id === "bagging" ? knobs.tries : 1);
  const maps = useMemo(() => run.forest.trees.map((tree) => CELLS.map((c) => probabilityOf(tree, c))), [run]);
  const average = useMemo(() => CELLS.map((_, c) => maps.slice(0, knobs.size).reduce((s, m) => s + m[c], 0) / knobs.size), [maps, knobs.size]);
  if (challenge.id === "train") {
    return (
      <>
        <Curves xs={SIZES} xName={tr("nombre d'arbres", "number of trees")} label={tr("Erreur selon le nombre d'arbres", "Error by number of trees")} format={(v) => percent(v, 0)}
          lines={[
            { name: "test", color: CORAL, values: run.history.map((h) => h.test) },
            { name: "oob", color: AMBER, values: run.history.map((h) => h.oob), dashed: knobs.score !== "oob" },
            { name: "training", color: MINT, values: run.history.map((h) => h.training), dashed: knobs.score !== "training" },
          ]} />
        <div className="legend">
          <span><i style={{ background: CORAL }} /><b>{tr("sur du neuf", "on new data")}</b></span>
          <span><i style={{ background: AMBER }} /><b>{tr("hors du sac", "out of bag")}</b></span>
          <span><i style={{ background: MINT }} /><b>{tr("entraînement", "training")}</b></span>
        </div>
      </>
    );
  }
  if (challenge.id === "importance") {
    const w = forestWeights();
    return knobs.importance === "impurity"
      ? <Weights title={tr("Par impureté, mesurée sur l'entraînement", "By impurity, measured on the training set")} values={w.impurity} shown={(v) => percent(v, 0)} scale={(v) => v} />
      : <Weights title={tr("Par permutation, mesurée sur du neuf", "By permutation, measured on new data")} values={w.permutation} shown={points} scale={(v) => Math.max(0, v) / Math.max(...w.permutation, 0.01)} />;
  }
  return (
    <>
      <FeaturePlane label={tr(`Moyenne de ${knobs.size} arbres`, `Average of ${knobs.size} ${knobs.size === 1 ? "tree" : "trees"}`)} rows={run.rows} background={<HeatCells values={average} />}>
        <ellipse cx={fx(0.56)} cy={fy(0.46)} rx={fx(0.87) - fx(0.56)} ry={fy(0.15) - fy(0.46)} fill="none" stroke={MINT} strokeWidth={4} strokeDasharray="12 10" />
      </FeaturePlane>
      <div className="legend">
        <span><i style={{ background: AMBER }} /><b>{tr("défaut (losanges)", "default (diamonds)")}</b></span>
        <span><i style={{ background: SKY }} /><b>{tr("remboursé (ronds)", "repaid (circles)")}</b></span>
        <span><i style={{ background: MINT }} /><b>{tr("vraie frontière (pointillés)", "true boundary (dashed)")}</b></span>
      </div>
    </>
  );
}

export default function RandomForest(): JSX.Element {
  useDocumentTitle(tr("Atlas — Forêt aléatoire", "Atlas — Random forest"));

  const [data, setData] = useState(() => ({ seed: SEED, rows: sampleRows("disk", SEED, N) }));
  const [tries, setTries] = useState(1);
  const [minLeaf, setMinLeaf] = useState(1);
  const [part, setPart] = useState<Part>("trees");
  const [selected, setSelected] = useState(0);
  const [paint, setPaint] = useState<0 | 1>(1);
  const [broken, setBroken] = useState(() => untouched(FOREST_CHALLENGES));
  const drag = useRef<number | null>(null);
  const { rows } = data;

  const test = useMemo(() => sampleRows("disk", 900 + data.seed, 400), [data.seed]);
  const forest = useMemo(() => forestOf(rows, tries, minLeaf), [rows, tries, minLeaf]);
  const history = useMemo(() => errorsByForestSize(forest, rows, test), [forest, rows, test]);
  const maps = useMemo(() => forest.trees.map((tree) => CELLS.map((c) => probabilityOf(tree, c))), [forest]);
  const correlation = useMemo(() => treeCorrelation(forest, test), [forest, test]);
  const alone = useMemo(() => forest.trees.reduce((s, t) => s + errorRate(test, (x) => probabilityOf(t, x)), 0) / B, [forest, test]);
  const rival = useMemo(
    () => (part === "error" ? errorsByForestSize(forestOf(rows, 3 - tries, minLeaf), rows, test) : null),
    [part, rows, tries, minLeaf, test],
  );
  const weights = useMemo(() => (part === "importance" ? weigh(rows, test, minLeaf) : null), [part, rows, test, minLeaf]);

  const stepper = useStepper(1, B, 140);
  const size = stepper.step;
  const average = useMemo(() => CELLS.map((_, c) => maps.slice(0, size).reduce((s, m) => s + m[c], 0) / size), [maps, size]);
  const now = history[size - 1];
  const chosen = Math.min(selected, rows.length - 1);
  const unseen = outOfBag(forest, rows, size, chosen);
  const voted = forestProbability(forest, size, rows[chosen].x);

  const reset = () => {
    stepper.stop();
    setData({ seed: SEED, rows: sampleRows("disk", SEED, N) });
    setTries(1);
    setMinLeaf(1);
    setSelected(0);
    stepper.go(1);
  };
  const open = (next: Part) => {
    stepper.stop();
    setPart(next);
  };

  const at = (event: PointerEvent<SVGSVGElement> | MouseEvent<SVGSVGElement>) => svgPoint(event.currentTarget, event);
  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      stepper.stop();
      const index = nearestRow(rows, ...at(event));
      if (index < 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = index;
      setSelected(index);
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const index = drag.current;
      if (index === null) return;
      const [px, py] = at(event);
      const x = [unitX(px), unitY(py)];
      setData((d) => ({ ...d, rows: d.rows.map((r, i) => (i === index ? { ...r, x } : r)) }));
    },
    onPointerUp: () => {
      drag.current = null;
    },
    onDoubleClick: (event: MouseEvent<SVGSVGElement>) => {
      stepper.stop();
      const [px, py] = at(event);
      const index = nearestRow(rows, px, py);
      setData((d) => {
        if (index >= 0) return d.rows.length > 20 ? { ...d, rows: d.rows.filter((_, i) => i !== index) } : d;
        return { ...d, rows: [...d.rows, { x: [unitX(px), unitY(py)], y: paint }] };
      });
    },
  };

  const first = forest.trees.slice(0, 5).map((tree, b) => ({ b, times: forest.drawn[b][chosen], p: probabilityOf(tree, rows[chosen].x) }));
  const floor = correlation + (1 - correlation) / size;

  const sizeSlider = (
    <Slider question={tr("Combien d’arbres (B) ?", "How many trees (B)?")} value={size} min={1} max={B} ends={["1", String(B)]} onChange={(v) => stepper.go(v)} />
  );
  const triesChoice = (
    <Choice question={tr("Combien de variables à chaque coupe ?", "How many features at each cut?")} value={tries} options={[[1, tr("1, au sort (forêt)", "1, drawn at random (forest)")], [2, tr("les 2 (bagging)", "both (bagging)")]]} onChange={(v) => { stepper.stop(); setTries(v); }} />
  );

  return (
    <ThreeMoments to="/foret-aleatoire" title={tr("Forêt aléatoire", "Random forest")}
      lead={tr("Un arbre seul change d'avis au moindre échantillon. Entraînez-en cent sur des tirages différents et faites la moyenne : les escaliers s'effacent.", "A single tree changes its mind with the slightest sample. Train a hundred on different draws and average them: the staircases fade away.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
          result={
            <ResultCard headline={[tr("Erreur sur du neuf", "Error on new data"), percent(now.test)]} reading={forestReading(size, now.test, alone)}
              figures={[
                [tr("Hors du sac", "Out of bag"), percent(now.oob)],
                [tr("Erreur entraînement", "Training error"), percent(now.training), "train"],
                [tr("Un arbre seul, en moyenne", "A single tree, on average"), percent(alone)],
                [tr("Corrélation entre arbres ρ", "Correlation between trees ρ"), num(correlation, 2)],
                [tr("Variance restante, sur σ²", "Remaining variance, out of σ²"), num(floor, 2)],
              ]} />
          }
          controls={
            <>
              {part !== "importance" && sizeSlider}
              {part === "error" && triesChoice}
              <details className="more">
                <summary>{tr("Un autre réglage", "Another setting")}</summary>
                {part !== "error" && part !== "importance" && triesChoice}
                <Slider question={tr("Combien d’observations par feuille, au moins ?", "At least how many observations per leaf?")} value={minLeaf} min={1} max={30} ends={[tr("arbres profonds", "deep trees"), tr("courts", "short")]} onChange={(v) => { stepper.stop(); setMinLeaf(v); }} />
                {part === "trees" && <Choice question={tr("Qu’ajoute un double-clic ?", "What does a double-click add?")} value={paint} options={[[1, tr("un défaut", "a default")], [0, tr("un remboursé", "a repaid")]]} onChange={setPaint} />}
                <div className="row control-block">
                  <button type="button" className="btn small" onClick={() => { stepper.stop(); setData({ seed: data.seed + 1, rows: sampleRows("disk", data.seed + 1, N) }); }}>{tr("Nouveau tirage", "New draw")}</button>
                </div>
              </details>
            </>
          }>
          {part === "trees" && (
            <>
              <p className="hint">{tr("Cliquez un point pour le suivre, glissez-le pour le déplacer.", "Click a point to follow it, drag it to move it.")}</p>
              <div className="duo">
                <figure>
                  <figcaption>{tr(`Arbre n° ${size}, sur son tirage`, `Tree no. ${size}, on its draw`)}</figcaption>
                  <FeaturePlane bare label={tr(`Arbre numéro ${size}`, `Tree number ${size}`)} rows={rows} drawn={forest.drawn[size - 1]} selected={chosen} handlers={handlers}
                    background={<HeatCells values={maps[size - 1]} />} />
                </figure>
                <figure>
                  <figcaption>{tr(`La moyenne de ${size} arbre${size > 1 ? "s" : ""}`, `The average of ${size} ${size > 1 ? "trees" : "tree"}`)}</figcaption>
                  <FeaturePlane bare label={tr("Moyenne des arbres", "Average of the trees")} rows={rows} selected={chosen} handlers={handlers} background={<HeatCells values={average} />}>
                    <ellipse cx={fx(0.56)} cy={fy(0.46)} rx={fx(0.87) - fx(0.56)} ry={fy(0.15) - fy(0.46)} fill="none" stroke={MINT} strokeWidth={4} strokeDasharray="12 10" />
                  </FeaturePlane>
                </figure>
              </div>
              <div className="legend">
                <span><i style={{ background: AMBER }} /><b>{tr("défaut (losanges)", "default (diamonds)")}</b></span>
                <span><i style={{ background: SKY }} /><b>{tr("remboursé (ronds)", "repaid (circles)")}</b></span>
                <span><i style={{ background: MINT }} /><b>{tr("vraie frontière (pointillés)", "true boundary (dashed)")}</b></span>
                <span><b>{tr("à gauche, gros point : tiré plusieurs fois ; creux : jamais vu", "on the left, big dot: drawn several times; hollow: never seen")}</b></span>
              </div>
            </>
          )}
          {part === "error" && rival && (
            <>
              <p className="hint">{tr("Cliquez pour choisir le nombre d'arbres.", "Click to choose the number of trees.")}</p>
              <Curves xs={SIZES} selected={size} xName={tr("nombre d'arbres", "number of trees")} label={tr("Erreur selon le nombre d'arbres", "Error by number of trees")} format={(v) => percent(v, 0)} onSelect={(b) => { stepper.stop(); stepper.go(b); }}
                lines={[
                  { name: "forest", color: CORAL, values: history.map((h) => h.test) },
                  { name: "rival", color: SKY, values: rival.map((h) => h.test), dashed: true },
                  { name: "oob", color: AMBER, values: history.map((h) => h.oob) },
                  { name: "training", color: MINT, values: history.map((h) => h.training) },
                ]} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>{tr(`sur du neuf, ${tries === 1 ? "forêt aléatoire" : "bagging"}`, `on new data, ${tries === 1 ? "random forest" : "bagging"}`)}</b></span>
                <span><i style={{ background: SKY }} /><b>{tr(`sur du neuf, ${tries === 1 ? "bagging" : "forêt aléatoire"} (pointillés)`, `on new data, ${tries === 1 ? "bagging" : "random forest"} (dashed)`)}</b></span>
                <span><i style={{ background: AMBER }} /><b>{tr("hors du sac", "out of bag")}</b></span>
                <span><i style={{ background: MINT }} /><b>{tr("entraînement", "training")}</b></span>
              </div>
            </>
          )}
          {part === "importance" && weights && (
            <>
              <Weights title={tr("Par impureté, mesurée sur l'entraînement", "By impurity, measured on the training set")} values={weights.impurity} shown={(v) => percent(v, 0)} scale={(v) => v} />
              <Weights title={tr("Par permutation, mesurée sur du neuf", "By permutation, measured on new data")} values={weights.permutation} shown={points} scale={(v) => Math.max(0, v) / Math.max(...weights.permutation, 0.01)} />
              <p className="muted small-text control-block">{tr("Permutation : on mélange une colonne et on mesure de combien l'erreur monte. Les barres en corail sont des colonnes qui ne contiennent aucune information.", "Permutation: we shuffle a column and measure how much the error rises. The coral bars are columns that contain no information.")}</p>
            </>
          )}

          {part !== "importance" && (
            <PlayBar playing={stepper.running} onToggle={stepper.toggle}
              onBack={() => stepper.go(size - 1)} onForward={() => stepper.go(size + 1)} onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
              label={tr(`arbre ${size} / ${B}`, `tree ${size} / ${B}`)} />
          )}

          {part === "trees" && (
            <>
              <h3>{tr(`Le vote pour le point entouré : ${percent(voted, 0)} de défaut`, `The vote for the circled point: ${percent(voted, 0)} default`)}</h3>
              <p className="muted small-text">{tr("Un carré par arbre, creux s'il n'a jamais vu ce point. Cliquez un carré pour afficher son arbre.", "One square per tree, hollow if it never saw this point. Click a square to show its tree.")}</p>
              <VoteGrid size={size} onSelect={(b) => { stepper.stop(); stepper.go(b); }}
                votes={forest.trees.map((tree, b) => ({ p: probabilityOf(tree, rows[chosen].x), unseen: forest.drawn[b][chosen] === 0 }))} />
            </>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={FOREST_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, change) => (
            <>
              {challenge.offers.includes("size") && (
                <Slider question={tr("Combien d’arbres (B) ?", "How many trees (B)?")} value={knobs.size} min={1} max={B} ends={["1", String(B)]} onChange={(v) => change({ size: v })} />
              )}
              {challenge.offers.includes("score") && (
                <Choice question={tr("Noter sur quoi ?", "Score on what?")} value={knobs.score} options={[["training", tr("l’entraînement", "the training set")], ["oob", tr("hors du sac", "out of bag")]]} onChange={(score) => change({ score })} />
              )}
              {challenge.offers.includes("tries") && (
                <Choice question={tr("Combien de variables à chaque coupe ?", "How many features at each cut?")} value={knobs.tries} options={[[1, tr("1, au sort (forêt)", "1, drawn at random (forest)")], [2, tr("les 2 (bagging)", "both (bagging)")]]} onChange={(v) => change({ tries: v })} />
              )}
              {challenge.offers.includes("importance") && (
                <Choice question={tr("Mesurer l’importance comment ?", "How to measure importance?")} value={knobs.importance} options={[["impurity", tr("par impureté", "by impurity")], ["permutation", tr("par permutation", "by permutation")]]} onChange={(importance) => change({ importance })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            tr("Chaque arbre est appris sur un tirage avec remise ; la forêt répond par la moyenne des arbres.", "Each tree is learned on a draw with replacement; the forest answers with the average of the trees."),
            tr("La moyenne ne réduit la variance que si les arbres diffèrent : tirer les variables au sort les décorrèle.", "Averaging only reduces variance if the trees differ: drawing features at random decorrelates them."),
            tr("Les points qu’un arbre n’a jamais vus donnent une erreur de validation gratuite, hors du sac.", "The points a tree has never seen give a free validation error, out of bag."),
            tr("L’importance par impureté est trompeuse ; celle par permutation, sur du neuf, ignore les colonnes de hasard.", "Importance by impurity is misleading; by permutation, on new data, it ignores the random columns."),
          ]}
          source={tr(<>Source : Introduction to Machine Learning, séance 4. Clients simulés, arbres entraînés en JavaScript dans votre navigateur.{" "}
            <Link to="/arbre-de-decision">Revenir à l'arbre seul</Link> · <Link to="/bagging">Le bagging seul</Link></>,
            <>Source: Introduction to Machine Learning, session 4. Simulated clients, trees trained in JavaScript in your browser.{" "}
            <Link to="/arbre-de-decision">Back to the single tree</Link> · <Link to="/bagging">Bagging on its own</Link></>)}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Chaque arbre est entraîné sur un tirage avec remise des mêmes données : certains points y figurent plusieurs fois, environ 37 % n'y sont pas. La forêt répond par la moyenne des arbres.", "Each tree is trained on a draw with replacement of the same data: some points appear several times, about 37% are missing. The forest answers with the average of the trees.")}</p>
            <p>{tr("La moyenne ne réduit la variance que si les arbres diffèrent. En ne proposant à chaque coupe qu'une partie des variables tirée au sort, la forêt aléatoire les rend moins semblables que le simple bagging, comme des actifs peu corrélés dans un portefeuille.", "Averaging only reduces variance if the trees differ. By offering each cut only a randomly drawn part of the features, the random forest makes them less alike than plain bagging, like weakly correlated assets in a portfolio.")}</p>
            <p>{tr("Les points qu'un arbre n'a jamais vus donnent une erreur de validation gratuite, dite hors du sac. Tout cela suppose des observations indépendantes : sur des rendements mensuels, on rééchantillonne des blocs.", "The points a tree has never seen give a free validation error, called out of bag. All this assumes independent observations: on monthly returns, we resample blocks.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>Var = ρσ² + (1 − ρ)σ² / B</>} name={tr(`avec ρ = ${num(correlation, 2)} et B = ${size}`, `with ρ = ${num(correlation, 2)} and B = ${size}`)} value={`${num(floor, 2)} σ²`} color={CORAL} />
              <span>,</span>
              <Term expr={<>{tr("plancher quand B grandit : ρσ²", "floor as B grows: ρσ²")}</>} name={tr("ce que plus d'arbres n'enlèvent pas", "what more trees do not remove")} value={`${num(correlation, 2)} σ²`} color={TEXT} />
            </div>
            <p className="muted small-text">{tr("La formule suppose des arbres de même variance σ² et de même corrélation ρ ; ρ est mesurée entre les prédictions des 30 premiers arbres sur 400 cas neufs.", "The formula assumes trees with the same variance σ² and the same correlation ρ; ρ is measured between the predictions of the first 30 trees on 400 new cases.")}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr(`Le point entouré, x₁ = ${num(rows[chosen].x[0], 2)} et x₂ = ${num(rows[chosen].x[1], 2)}, ${rows[chosen].y === 1 ? "en défaut" : "remboursé"}. Ce que disent les 5 premiers arbres :`, `The circled point, x₁ = ${num(rows[chosen].x[0], 2)} and x₂ = ${num(rows[chosen].x[1], 2)}, ${rows[chosen].y === 1 ? "in default" : "repaid"}. What the first 5 trees say:`)}</p>
            <div className="panel hand">
              <table aria-label={tr("Vote des arbres pour le point choisi", "The trees’ vote for the chosen point")}>
                <thead><tr><th scope="col">{tr("Arbre", "Tree")}</th><th scope="col">{tr("fois tiré", "times drawn")}</th><th scope="col">{tr("probabilité de défaut", "default probability")}</th></tr></thead>
                <tbody>
                  {first.map((t) => <tr key={t.b}><th scope="row">{t.b + 1}</th><td>{t.times === 0 ? tr("0, hors du sac", "0, out of bag") : t.times}</td><td>{percent(t.p, 0)}</td></tr>)}
                  <tr><th scope="row">{tr(`Moyenne de ${size}`, `Average of ${size}`)}</th><td /><td>{percent(voted)}</td></tr>
                  <tr><th scope="row">{tr("Hors du sac", "Out of bag")}</th><td colSpan={2}>{unseen.trees === 0
                    ? (size === 1 ? tr("le seul arbre l'a vu", "the only tree saw it") : tr(`les ${size} arbres l'ont tous vu`, `all ${size} trees saw it`))
                    : tr(`${unseen.trees} arbre${unseen.trees > 1 ? "s" : ""} sur ${size} ${unseen.trees > 1 ? "ne l'ont" : "ne l'a"} jamais vu : ${percent(unseen.p)}`, `${unseen.trees} of ${size} ${unseen.trees > 1 ? "trees" : "tree"} never saw it: ${percent(unseen.p)}`)}</td></tr>
                </tbody>
              </table>
            </div>
            <p className="muted small-text">{tr("Probabilité qu'un point manque à un tirage : ", "Probability that a point is missing from a draw: ")}(1 − 1/{rows.length})<sup>{rows.length}</sup> = {num((1 - 1 / rows.length) ** rows.length)}.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
