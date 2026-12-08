import { useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { nearestRow, unitX, unitY } from "../components/lab/featureView";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { FOREST_CHALLENGES } from "../lib/challenges/trees";
import { errorRate, errorsByForestSize, forestProbability, probabilityOf, sampleRows, treeCorrelation } from "../lib/demos/cart";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { forestReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { ForestLesson } from "./forest/Lesson";
import { ForestMemo } from "./forest/Memo";
import {
  ASK, B, forestOf, LEAF_ENDS, LEAF_Q, MEASURE_Q, N, PAINT_Q, PARTS, percent, SCORE_Q, SEED, SIZE_ENDS, SIZE_Q, TRIES_OPTIONS, TRIES_Q, weigh, type Part,
} from "./forest/settings";
import { useMaps } from "./forest/maps";
import { Challenged, ErrorCurves, Importance, TreeAndAverage, Votes } from "./forest/views";

export default function RandomForest(): JSX.Element {
  useDocumentTitle(tr("Atlas — Forêt aléatoire", "Atlas — Random forest"));

  const [data, setData] = useState(() => ({ seed: SEED, rows: sampleRows("disk", SEED, N) }));
  const [tries, setTries] = useState<1 | 2>(1);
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
  const correlation = useMemo(() => treeCorrelation(forest, test), [forest, test]);
  const alone = useMemo(() => forest.trees.reduce((s, t) => s + errorRate(test, (x) => probabilityOf(t, x)), 0) / B, [forest, test]);
  const rival = useMemo(
    () => (part === "error" ? errorsByForestSize(forestOf(rows, 3 - tries, minLeaf), rows, test) : null),
    [part, rows, tries, minLeaf, test],
  );
  const weights = useMemo(() => (part === "importance" ? weigh(rows, test, minLeaf) : null), [part, rows, test, minLeaf]);

  const stepper = useStepper(1, B, 140);
  const size = stepper.step;
  const { maps, average } = useMaps(forest, size);
  const now = history[size - 1];
  const chosen = Math.min(selected, rows.length - 1);
  const voted = forestProbability(forest, size, rows[chosen].x);
  const floor = correlation + (1 - correlation) / size;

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

  const sizeSlider = <Slider question={SIZE_Q} value={size} min={1} max={B} ends={SIZE_ENDS} onChange={(v) => stepper.go(v)} />;
  const triesChoice = <Choice question={TRIES_Q} value={tries} options={TRIES_OPTIONS} onChange={(v) => { stepper.stop(); setTries(v); }} />;

  return (
    <FicheLayers to="/foret-aleatoire" title={tr("Forêt aléatoire", "Random forest")} minutes={16}
      lead={tr("Un arbre seul change d'avis au moindre échantillon. Entraînez-en cent sur des tirages différents et faites la moyenne : les escaliers s'effacent.", "A single tree changes its mind with the slightest sample. Train a hundred on different draws and average them: the staircases fade away.")}
      goals={[
        tr("voir ce que la moyenne de cent arbres, chacun appris sur son tirage, apporte à un arbre seul ;", "see what the average of a hundred trees, each learned on its own draw, brings to a single tree;"),
        tr("comprendre pourquoi des arbres moins semblables font une meilleure moyenne, et ce que tire au sort la forêt ;", "understand why trees that look less alike make a better average, and what the forest draws at random;"),
        tr("estimer l’erreur sans jeu de test, et lire l’importance des colonnes sans se laisser tromper par le hasard.", "estimate the error without a test set, and read the importance of columns without being fooled by chance."),
      ]}
      needs={[{ to: "/arbre-de-decision", name: tr("Arbre de décision", "Decision tree") }, { to: "/bagging", name: tr("Bagging", "Bagging") }]}
      lesson={(go) => <ForestLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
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
                <Slider question={LEAF_Q} value={minLeaf} min={1} max={30} ends={LEAF_ENDS} onChange={(v) => { stepper.stop(); setMinLeaf(v); }} />
                {part === "trees" && <Choice question={PAINT_Q} value={paint} options={[[1, tr("un défaut", "a default")], [0, tr("un remboursé", "a repaid")]]} onChange={setPaint} />}
                <div className="row control-block">
                  <button type="button" className="btn small" onClick={() => { stepper.stop(); setData({ seed: data.seed + 1, rows: sampleRows("disk", data.seed + 1, N) }); }}>{tr("Nouveau tirage", "New draw")}</button>
                </div>
              </details>
            </>
          }>
          {part === "trees" && (
            <>
              <p className="hint">{tr("Cliquez un point pour le suivre, glissez-le pour le déplacer.", "Click a point to follow it, drag it to move it.")}</p>
              <TreeAndAverage rows={rows} forest={forest} maps={maps} average={average} size={size} selected={chosen} handlers={handlers} />
            </>
          )}
          {part === "error" && rival && (
            <>
              <p className="hint">{tr("Cliquez pour choisir le nombre d'arbres.", "Click to choose the number of trees.")}</p>
              <ErrorCurves history={history} rival={rival} selected={size} tries={tries} onSelect={(b) => { stepper.stop(); stepper.go(b); }} />
            </>
          )}
          {part === "importance" && weights && (
            <>
              <Importance by="impurity" values={weights} />
              <Importance by="permutation" values={weights} />
              <p className="muted small-text control-block">{tr("Permutation : on mélange une colonne et on mesure de combien l'erreur monte. Les barres en corail sont des colonnes qui ne contiennent aucune information.", "Permutation: we shuffle a column and measure how much the error rises. The coral bars are columns that contain no information.")}</p>
            </>
          )}

          {part !== "importance" && (
            <PlayBar playing={stepper.running} onToggle={stepper.toggle}
              onBack={() => stepper.go(size - 1)} onForward={() => stepper.go(size + 1)} onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
              label={tr(`arbre ${size} / ${B}`, `tree ${size} / ${B}`)} />
          )}

          {part === "trees" && <Votes forest={forest} rows={rows} chosen={chosen} size={size} voted={voted} onSelect={(b) => { stepper.stop(); stepper.go(b); }} />}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={FOREST_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, change) => (
            <>
              {challenge.offers.includes("size") && <Slider question={SIZE_Q} value={knobs.size} min={1} max={B} ends={SIZE_ENDS} onChange={(v) => change({ size: v })} />}
              {challenge.offers.includes("score") && (
                <Choice question={SCORE_Q} value={knobs.score} options={[["training", tr("l’entraînement", "the training set")], ["oob", tr("hors du sac", "out of bag")]]} onChange={(score) => change({ score })} />
              )}
              {challenge.offers.includes("tries") && <Choice question={TRIES_Q} value={knobs.tries} options={TRIES_OPTIONS} onChange={(v) => change({ tries: v })} />}
              {challenge.offers.includes("importance") && (
                <Choice question={MEASURE_Q} value={knobs.importance} options={[["impurity", tr("par impureté", "by impurity")], ["permutation", tr("par permutation", "by permutation")]]} onChange={(importance) => change({ importance })} />
              )}
            </>
          )} />
      )}
      memo={() => <ForestMemo />} />
  );
}
