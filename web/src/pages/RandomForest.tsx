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
import { fr } from "../lib/format";
import { forestReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const { seed: SEED, n: N, size: B, growth: GROWTH_SEED } = FOREST;
const SIZES = Array.from({ length: B }, (_, i) => i + 1);
const PARTS = [
  { id: "trees", name: "Arbre après arbre" },
  { id: "error", name: "L'erreur selon le nombre" },
  { id: "importance", name: "Les colonnes de hasard" },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  trees: "Appuyez sur Lecture : chaque arbre est appris sur son tirage, et la carte de droite montre leur moyenne.",
  error: "Cliquez pour choisir le nombre d’arbres. Comparez la forêt, en corail, au bagging en pointillés.",
  importance: "On ajoute aux données deux colonnes de pur hasard : une bonne mesure d’importance doit les ignorer.",
};

const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
const points = (v: number) => `${v >= 0.0005 ? "+" : ""}${fr(Math.abs(v) < 0.0005 ? 0 : v * 100, 1)} pt`;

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
        <Curves xs={SIZES} xName="nombre d'arbres" label="Erreur selon le nombre d'arbres" format={(v) => percent(v, 0)}
          lines={[
            { name: "test", color: CORAL, values: run.history.map((h) => h.test) },
            { name: "oob", color: AMBER, values: run.history.map((h) => h.oob), dashed: knobs.score !== "oob" },
            { name: "training", color: MINT, values: run.history.map((h) => h.training), dashed: knobs.score !== "training" },
          ]} />
        <div className="legend">
          <span><i style={{ background: CORAL }} /><b>sur du neuf</b></span>
          <span><i style={{ background: AMBER }} /><b>hors du sac</b></span>
          <span><i style={{ background: MINT }} /><b>entraînement</b></span>
        </div>
      </>
    );
  }
  if (challenge.id === "importance") {
    const w = forestWeights();
    return knobs.importance === "impurity"
      ? <Weights title="Par impureté, mesurée sur l'entraînement" values={w.impurity} shown={(v) => percent(v, 0)} scale={(v) => v} />
      : <Weights title="Par permutation, mesurée sur du neuf" values={w.permutation} shown={points} scale={(v) => Math.max(0, v) / Math.max(...w.permutation, 0.01)} />;
  }
  return (
    <>
      <FeaturePlane label={`Moyenne de ${knobs.size} arbres`} rows={run.rows} background={<HeatCells values={average} />}>
        <ellipse cx={fx(0.56)} cy={fy(0.46)} rx={fx(0.87) - fx(0.56)} ry={fy(0.15) - fy(0.46)} fill="none" stroke={MINT} strokeWidth={4} strokeDasharray="12 10" />
      </FeaturePlane>
      <div className="legend">
        <span><i style={{ background: AMBER }} /><b>défaut (losanges)</b></span>
        <span><i style={{ background: SKY }} /><b>remboursé (ronds)</b></span>
        <span><i style={{ background: MINT }} /><b>vraie frontière (pointillés)</b></span>
      </div>
    </>
  );
}

export default function RandomForest(): JSX.Element {
  useDocumentTitle("Atlas — Forêt aléatoire");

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
    <Slider question="Combien d’arbres (B) ?" value={size} min={1} max={B} ends={["1", String(B)]} onChange={(v) => stepper.go(v)} />
  );
  const triesChoice = (
    <Choice question="Combien de variables à chaque coupe ?" value={tries} options={[[1, "1, au sort (forêt)"], [2, "les 2 (bagging)"]]} onChange={(v) => { stepper.stop(); setTries(v); }} />
  );

  return (
    <ThreeMoments to="/foret-aleatoire" title="Forêt aléatoire"
      lead="Un arbre seul change d'avis au moindre échantillon. Entraînez-en cent sur des tirages différents et faites la moyenne : les escaliers s'effacent."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
          result={
            <ResultCard headline={["Erreur sur du neuf", percent(now.test)]} reading={forestReading(size, now.test, alone)}
              figures={[
                ["Hors du sac", percent(now.oob)],
                ["Erreur entraînement", percent(now.training), "train"],
                ["Un arbre seul, en moyenne", percent(alone)],
                ["Corrélation entre arbres ρ", fr(correlation, 2)],
                ["Variance restante, sur σ²", fr(floor, 2)],
              ]} />
          }
          controls={
            <>
              {part !== "importance" && sizeSlider}
              {part === "error" && triesChoice}
              <details className="more">
                <summary>Un autre réglage</summary>
                {part !== "error" && part !== "importance" && triesChoice}
                <Slider question="Combien d’observations par feuille, au moins ?" value={minLeaf} min={1} max={30} ends={["arbres profonds", "courts"]} onChange={(v) => { stepper.stop(); setMinLeaf(v); }} />
                {part === "trees" && <Choice question="Qu’ajoute un double-clic ?" value={paint} options={[[1, "un défaut"], [0, "un remboursé"]]} onChange={setPaint} />}
                <div className="row control-block">
                  <button type="button" className="btn small" onClick={() => { stepper.stop(); setData({ seed: data.seed + 1, rows: sampleRows("disk", data.seed + 1, N) }); }}>Nouveau tirage</button>
                </div>
              </details>
            </>
          }>
          {part === "trees" && (
            <>
              <p className="hint">Cliquez un point pour le suivre, glissez-le pour le déplacer.</p>
              <div className="duo">
                <figure>
                  <figcaption>Arbre n° {size}, sur son tirage</figcaption>
                  <FeaturePlane bare label={`Arbre numéro ${size}`} rows={rows} drawn={forest.drawn[size - 1]} selected={chosen} handlers={handlers}
                    background={<HeatCells values={maps[size - 1]} />} />
                </figure>
                <figure>
                  <figcaption>La moyenne de {size} arbre{size > 1 ? "s" : ""}</figcaption>
                  <FeaturePlane bare label="Moyenne des arbres" rows={rows} selected={chosen} handlers={handlers} background={<HeatCells values={average} />}>
                    <ellipse cx={fx(0.56)} cy={fy(0.46)} rx={fx(0.87) - fx(0.56)} ry={fy(0.15) - fy(0.46)} fill="none" stroke={MINT} strokeWidth={4} strokeDasharray="12 10" />
                  </FeaturePlane>
                </figure>
              </div>
              <div className="legend">
                <span><i style={{ background: AMBER }} /><b>défaut (losanges)</b></span>
                <span><i style={{ background: SKY }} /><b>remboursé (ronds)</b></span>
                <span><i style={{ background: MINT }} /><b>vraie frontière (pointillés)</b></span>
                <span><b>à gauche, gros point : tiré plusieurs fois ; creux : jamais vu</b></span>
              </div>
            </>
          )}
          {part === "error" && rival && (
            <>
              <p className="hint">Cliquez pour choisir le nombre d'arbres.</p>
              <Curves xs={SIZES} selected={size} xName="nombre d'arbres" label="Erreur selon le nombre d'arbres" format={(v) => percent(v, 0)} onSelect={(b) => { stepper.stop(); stepper.go(b); }}
                lines={[
                  { name: "forest", color: CORAL, values: history.map((h) => h.test) },
                  { name: "rival", color: SKY, values: rival.map((h) => h.test), dashed: true },
                  { name: "oob", color: AMBER, values: history.map((h) => h.oob) },
                  { name: "training", color: MINT, values: history.map((h) => h.training) },
                ]} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>sur du neuf, {tries === 1 ? "forêt aléatoire" : "bagging"}</b></span>
                <span><i style={{ background: SKY }} /><b>sur du neuf, {tries === 1 ? "bagging" : "forêt aléatoire"} (pointillés)</b></span>
                <span><i style={{ background: AMBER }} /><b>hors du sac</b></span>
                <span><i style={{ background: MINT }} /><b>entraînement</b></span>
              </div>
            </>
          )}
          {part === "importance" && weights && (
            <>
              <Weights title="Par impureté, mesurée sur l'entraînement" values={weights.impurity} shown={(v) => percent(v, 0)} scale={(v) => v} />
              <Weights title="Par permutation, mesurée sur du neuf" values={weights.permutation} shown={points} scale={(v) => Math.max(0, v) / Math.max(...weights.permutation, 0.01)} />
              <p className="muted small-text control-block">Permutation : on mélange une colonne et on mesure de combien l'erreur monte. Les barres en corail sont des colonnes qui ne contiennent aucune information.</p>
            </>
          )}

          {part !== "importance" && (
            <PlayBar playing={stepper.running} onToggle={stepper.toggle}
              onBack={() => stepper.go(size - 1)} onForward={() => stepper.go(size + 1)} onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
              label={`arbre ${size} / ${B}`} />
          )}

          {part === "trees" && (
            <>
              <h3>Le vote pour le point entouré : {percent(voted, 0)} de défaut</h3>
              <p className="muted small-text">Un carré par arbre, creux s'il n'a jamais vu ce point. Cliquez un carré pour afficher son arbre.</p>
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
                <Slider question="Combien d’arbres (B) ?" value={knobs.size} min={1} max={B} ends={["1", String(B)]} onChange={(v) => change({ size: v })} />
              )}
              {challenge.offers.includes("score") && (
                <Choice question="Noter sur quoi ?" value={knobs.score} options={[["training", "l’entraînement"], ["oob", "hors du sac"]]} onChange={(score) => change({ score })} />
              )}
              {challenge.offers.includes("tries") && (
                <Choice question="Combien de variables à chaque coupe ?" value={knobs.tries} options={[[1, "1, au sort (forêt)"], [2, "les 2 (bagging)"]]} onChange={(v) => change({ tries: v })} />
              )}
              {challenge.offers.includes("importance") && (
                <Choice question="Mesurer l’importance comment ?" value={knobs.importance} options={[["impurity", "par impureté"], ["permutation", "par permutation"]]} onChange={(importance) => change({ importance })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Chaque arbre est appris sur un tirage avec remise ; la forêt répond par la moyenne des arbres.",
            "La moyenne ne réduit la variance que si les arbres diffèrent : tirer les variables au sort les décorrèle.",
            "Les points qu’un arbre n’a jamais vus donnent une erreur de validation gratuite, hors du sac.",
            "L’importance par impureté est trompeuse ; celle par permutation, sur du neuf, ignore les colonnes de hasard.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 4. Clients simulés, arbres entraînés en JavaScript dans votre navigateur.{" "}
            <Link to="/arbre-de-decision">Revenir à l'arbre seul</Link> · <Link to="/bagging">Le bagging seul</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Chaque arbre est entraîné sur un tirage avec remise des mêmes données : certains points y figurent plusieurs fois, environ 37 % n'y sont pas. La forêt répond par la moyenne des arbres.</p>
            <p>La moyenne ne réduit la variance que si les arbres diffèrent. En ne proposant à chaque coupe qu'une partie des variables tirée au sort, la forêt aléatoire les rend moins semblables que le simple bagging, comme des actifs peu corrélés dans un portefeuille.</p>
            <p>Les points qu'un arbre n'a jamais vus donnent une erreur de validation gratuite, dite hors du sac. Tout cela suppose des observations indépendantes : sur des rendements mensuels, on rééchantillonne des blocs.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>Var = ρσ² + (1 − ρ)σ² / B</>} name={`avec ρ = ${fr(correlation, 2)} et B = ${size}`} value={`${fr(floor, 2)} σ²`} color={CORAL} />
              <span>,</span>
              <Term expr={<>plancher quand B grandit : ρσ²</>} name="ce que plus d'arbres n'enlèvent pas" value={`${fr(correlation, 2)} σ²`} color={TEXT} />
            </div>
            <p className="muted small-text">La formule suppose des arbres de même variance σ² et de même corrélation ρ ; ρ est mesurée entre les prédictions des 30 premiers arbres sur 400 cas neufs.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Le point entouré, x₁ = {fr(rows[chosen].x[0], 2)} et x₂ = {fr(rows[chosen].x[1], 2)}, {rows[chosen].y === 1 ? "en défaut" : "remboursé"}. Ce que disent les 5 premiers arbres :</p>
            <div className="panel hand">
              <table aria-label="Vote des arbres pour le point choisi">
                <thead><tr><th scope="col">Arbre</th><th scope="col">fois tiré</th><th scope="col">probabilité de défaut</th></tr></thead>
                <tbody>
                  {first.map((t) => <tr key={t.b}><th scope="row">{t.b + 1}</th><td>{t.times === 0 ? "0, hors du sac" : t.times}</td><td>{percent(t.p, 0)}</td></tr>)}
                  <tr><th scope="row">Moyenne de {size}</th><td /><td>{percent(voted)}</td></tr>
                  <tr><th scope="row">Hors du sac</th><td colSpan={2}>{unseen.trees === 0 ? (size === 1 ? "le seul arbre l'a vu" : `les ${size} arbres l'ont tous vu`) : `${unseen.trees} arbre${unseen.trees > 1 ? "s" : ""} sur ${size} ${unseen.trees > 1 ? "ne l'ont" : "ne l'a"} jamais vu : ${percent(unseen.p)}`}</td></tr>
                </tbody>
              </table>
            </div>
            <p className="muted small-text">Probabilité qu'un point manque à un tirage : (1 − 1/{rows.length})<sup>{rows.length}</sup> = {fr((1 - 1 / rows.length) ** rows.length)}.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
