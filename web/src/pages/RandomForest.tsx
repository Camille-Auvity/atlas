import { Fragment, useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { Curves } from "../components/lab/Curves";
import { FeaturePlane } from "../components/lab/FeaturePlane";
import { ResultCard } from "../components/lab/ResultCard";
import { CELLS, fx, fy, nearestRow, unitX, unitY } from "../components/lab/featureView";
import { HeatCells } from "../components/lab/HeatCells";
import { LabHead } from "../components/lab/LabHead";
import { PlayBar } from "../components/lab/PlayBar";
import { Term } from "../components/lab/Term";
import { useStepper } from "../components/lab/useStepper";
import { VoteGrid } from "../components/lab/VoteGrid";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../components/lab/view";
import {
  errorRate, errorsByForestSize, forestProbability, growForest, importance, outOfBag, probabilityOf, sampleRows, treeCorrelation, withNoiseColumns,
  type Row,
} from "../lib/demos/cart";
import { fr } from "../lib/format";
import { forestReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const SEED = 2;
const N = 150;
const B = 100;
const GROWTH_SEED = 9;
const SIZES = Array.from({ length: B }, (_, i) => i + 1);
const COLUMN_NAMES = ["x₁", "x₂", "hasard continu", "hasard oui / non"];

const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
const points = (v: number) => `${v >= 0.0005 ? "+" : ""}${fr(Math.abs(v) < 0.0005 ? 0 : v * 100, 1)} pt`;

const forestOf = (rows: Row[], tries: number, minLeaf: number) => growForest(rows, B, { tries, minLeaf, seed: GROWTH_SEED });
const weigh = (rows: Row[], test: Row[], minLeaf: number) =>
  importance(growForest(withNoiseColumns(rows, 41), B, { tries: 2, minLeaf, seed: GROWTH_SEED }), withNoiseColumns(test, 42));

export default function RandomForest(): JSX.Element {
  useDocumentTitle("Atlas — Forêt aléatoire");

  const [data, setData] = useState(() => ({ seed: SEED, rows: sampleRows("disk", SEED, N) }));
  const [tries, setTries] = useState(1);
  const [minLeaf, setMinLeaf] = useState(1);
  const [tab, setTab] = useState<"trees" | "error" | "importance">("trees");
  const [selected, setSelected] = useState(0);
  const [paint, setPaint] = useState<0 | 1>(1);
  const [verdict, setVerdict] = useState<string | null>(null);
  const drag = useRef<number | null>(null);
  const { rows } = data;

  const test = useMemo(() => sampleRows("disk", 900 + data.seed, 400), [data.seed]);
  const forest = useMemo(() => forestOf(rows, tries, minLeaf), [rows, tries, minLeaf]);
  const history = useMemo(() => errorsByForestSize(forest, rows, test), [forest, rows, test]);
  const maps = useMemo(() => forest.trees.map((tree) => CELLS.map((c) => probabilityOf(tree, c))), [forest]);
  const correlation = useMemo(() => treeCorrelation(forest, test), [forest, test]);
  const alone = useMemo(() => forest.trees.reduce((s, t) => s + errorRate(test, (x) => probabilityOf(t, x)), 0) / B, [forest, test]);
  const rival = useMemo(
    () => (tab === "error" ? errorsByForestSize(forestOf(rows, 3 - tries, minLeaf), rows, test) : null),
    [tab, rows, tries, minLeaf, test],
  );
  const weights = useMemo(() => (tab === "importance" ? weigh(rows, test, minLeaf) : null), [tab, rows, test, minLeaf]);

  const stepper = useStepper(1, B, 140);
  const size = stepper.step;
  const average = useMemo(() => CELLS.map((_, c) => maps.slice(0, size).reduce((s, m) => s + m[c], 0) / size), [maps, size]);
  const now = history[size - 1];
  const chosen = Math.min(selected, rows.length - 1);
  const unseen = outOfBag(forest, rows, size, chosen);
  const voted = forestProbability(forest, size, rows[chosen].x);

  const interrupt = () => {
    stepper.stop();
    setVerdict(null);
  };
  const reset = () => {
    interrupt();
    setData({ seed: SEED, rows: sampleRows("disk", SEED, N) });
    setTries(1);
    setMinLeaf(1);
    setSelected(0);
    setTab("trees");
    stepper.go(1);
  };

  const breakWith = (scenario: "one" | "many" | "train" | "bagging" | "importance") => {
    stepper.stop();
    const final = history[B - 1];
    if (scenario === "one") {
      setTab("trees");
      stepper.go(1);
      setVerdict(
        `Un arbre profond seul se trompe en moyenne sur ${percent(alone)} des cas neufs. La moyenne des ${B} arbres : ${percent(final.test)}. Chaque arbre a peu de biais mais beaucoup de variance.`,
      );
    } else if (scenario === "many") {
      setTab("error");
      stepper.end();
      setVerdict(
        `Erreur sur du neuf avec 10 arbres : ${percent(history[9].test)}, avec 50 : ${percent(history[49].test)}, avec ${B} : ${percent(final.test)}. Ajouter des arbres ne surapprend pas : l'erreur se stabilise.`,
      );
    } else if (scenario === "train") {
      setTab("error");
      stepper.end();
      setVerdict(
        `Sur ses points d'entraînement, la forêt se trompe sur ${percent(final.training)}. Hors du sac : ${percent(final.oob)}. Sur du neuf : ${percent(final.test)}. Chaque point a été appris par la plupart des arbres : l'erreur d'entraînement ne veut rien dire.`,
      );
    } else if (scenario === "bagging") {
      const forests = [1, 2].map((m) => forestOf(rows, m, minLeaf));
      const [one, two] = forests.map((f) => ({ rho: treeCorrelation(f, test), error: errorsByForestSize(f, rows, test)[B - 1].test }));
      setTries(2);
      setTab("trees");
      stepper.end();
      setVerdict(
        `Bagging (les 2 variables à chaque coupe) : corrélation entre arbres ${fr(two.rho, 2)}, erreur ${percent(two.error)}. Forêt aléatoire (1 variable tirée au sort) : corrélation ${fr(one.rho, 2)}, erreur ${percent(one.error)}.`,
      );
    } else {
      const result = weigh(rows, test, minLeaf);
      setTab("importance");
      setVerdict(
        `Par impureté, le hasard continu reçoit ${percent(result.impurity[2], 0)} de l'importance, contre ${percent(result.impurity[3], 0)} pour le hasard oui / non. Par permutation sur du neuf, les mélanger change l'erreur de ${points(result.permutation[2])} et ${points(result.permutation[3])} : ils ne servent à rien.`,
      );
    }
  };

  const at = (event: PointerEvent<SVGSVGElement> | MouseEvent<SVGSVGElement>) => svgPoint(event.currentTarget, event);
  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      interrupt();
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
      interrupt();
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

  return (
    <>
      <LabHead to="/foret-aleatoire" title="Forêt aléatoire"
        lead="Un arbre seul change d'avis au moindre échantillon. Entraînez-en cent sur des tirages différents et faites la moyenne : les escaliers s'effacent." />

      <div className="lab">
        <section className="stage panel" aria-label="Graphique">
          <div className="stage-top">
            <div className="seg" role="tablist" aria-label="Graphique affiché">
              <button type="button" role="tab" aria-selected={tab === "trees"} onClick={() => setTab("trees")}>Arbre après arbre</button>
              <button type="button" role="tab" aria-selected={tab === "error"} onClick={() => setTab("error")}>L'erreur selon le nombre</button>
              <button type="button" role="tab" aria-selected={tab === "importance"} onClick={() => setTab("importance")}>L'importance des variables</button>
            </div>
            <p className="hint">
              {tab === "trees" ? "Cliquez un point pour le suivre, glissez-le pour le déplacer." : tab === "error" ? "Cliquez pour choisir le nombre d'arbres." : "On ajoute aux données deux colonnes de pur hasard."}
            </p>
          </div>

          {tab === "trees" && (
            <>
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
          {tab === "error" && rival && (
            <>
              <Curves xs={SIZES} selected={size} xName="nombre d'arbres" label="Erreur selon le nombre d'arbres" format={(v) => percent(v, 0)} onSelect={(b) => { interrupt(); stepper.go(b); }}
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
          {tab === "importance" && weights && (
            <>
              <h3>Par impureté, mesurée sur l'entraînement</h3>
              <div className="weights">
                {COLUMN_NAMES.map((name, j) => (
                  <Fragment key={name}>
                    <span>{name}</span><span className="bar"><i style={{ width: `${weights.impurity[j] * 100}%`, background: j < 2 ? SKY : CORAL }} /></span><output>{percent(weights.impurity[j], 0)}</output>
                  </Fragment>
                ))}
              </div>
              <h3>Par permutation, mesurée sur du neuf</h3>
              <div className="weights">
                {COLUMN_NAMES.map((name, j) => (
                  <Fragment key={name}>
                    <span>{name}</span><span className="bar"><i style={{ width: `${(Math.max(0, weights.permutation[j]) / Math.max(...weights.permutation, 0.01)) * 100}%`, background: j < 2 ? SKY : CORAL }} /></span><output>{points(weights.permutation[j])}</output>
                  </Fragment>
                ))}
              </div>
              <p className="muted small-text control-block">Permutation : on mélange une colonne et on mesure de combien l'erreur monte. Les barres en corail sont des colonnes qui ne contiennent aucune information.</p>
            </>
          )}

          <PlayBar playing={stepper.running} onToggle={() => { setVerdict(null); if (tab === "importance") setTab("trees"); stepper.toggle(); }}
            onBack={() => stepper.go(size - 1)} onForward={() => stepper.go(size + 1)} onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
            label={`arbre ${size} / ${B}`} />

          {tab === "trees" && (
            <>
              <h3>Le vote pour le point entouré : {percent(voted, 0)} de défaut</h3>
              <p className="muted small-text">Un carré par arbre, creux s'il n'a jamais vu ce point. Cliquez un carré pour afficher son arbre.</p>
              <VoteGrid size={size} onSelect={(b) => { interrupt(); stepper.go(b); }}
                votes={forest.trees.map((tree, b) => ({ p: probabilityOf(tree, rows[chosen].x), unseen: forest.drawn[b][chosen] === 0 }))} />
            </>
          )}
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            <label className="slider">
              <span className="slider-label"><span>Combien d’arbres (B) ?</span><output>{size}</output></span>
              <input type="range" min={1} max={B} step={1} value={size} aria-label="Combien d’arbres (B) ?" onChange={(e) => { interrupt(); stepper.go(Number(e.target.value)); }} />
              <span className="ends"><span>1</span><span>{B}</span></span>
            </label>
            <label className="slider">
              <span className="slider-label"><span>Combien d’observations par feuille, au moins ?</span><output>{minLeaf}</output></span>
              <input type="range" min={1} max={30} step={1} value={minLeaf} aria-label="Combien d’observations par feuille, au moins ?" onChange={(e) => { interrupt(); setMinLeaf(Number(e.target.value)); }} />
              <span className="ends"><span>arbres profonds</span><span>courts</span></span>
            </label>
            <div className="control-block">
              <span className="slider-label">Combien de variables à chaque coupe ?</span>
              <div className="seg" role="group" aria-label="Combien de variables à chaque coupe ?">
                <button type="button" aria-pressed={tries === 1} onClick={() => { interrupt(); setTries(1); }}>1, au sort (forêt)</button>
                <button type="button" aria-pressed={tries === 2} onClick={() => { interrupt(); setTries(2); }}>les 2 (bagging)</button>
              </div>
            </div>
            <div className="control-block">
              <span className="slider-label">Qu’ajoute un double-clic ?</span>
              <div className="seg" role="group" aria-label="Qu’ajoute un double-clic ?">
                <button type="button" aria-pressed={paint === 1} onClick={() => setPaint(1)}>un défaut</button>
                <button type="button" aria-pressed={paint === 0} onClick={() => setPaint(0)}>un remboursé</button>
              </div>
            </div>

            <div className="row control-block">
              <button type="button" className="btn small" onClick={() => { interrupt(); setData({ seed: data.seed + 1, rows: sampleRows("disk", data.seed + 1, N) }); }}>Nouveau tirage</button>
            </div>
          </div>

          <ResultCard headline={["Erreur sur du neuf", percent(now.test)]} reading={forestReading(size, now.test, alone)}
            figures={[
              ["Hors du sac", percent(now.oob)],
              ["Erreur entraînement", percent(now.training), "train"],
              ["Un arbre seul, en moyenne", percent(alone)],
              ["Corrélation entre arbres ρ", fr(correlation, 2)],
              ["Variance restante, sur σ²", fr(floor, 2)],
            ]} />

          <div className="panel">
            <h3>Casse le modèle</h3>
            <div className="breaks">
              <button type="button" className="btn primary" onClick={() => breakWith("one")}>Revenir à un seul arbre</button>
              <button type="button" className="btn" onClick={() => breakWith("many")}>Trop d'arbres ?</button>
              <button type="button" className="btn" onClick={() => breakWith("train")}>Noter sur l'entraînement</button>
              <button type="button" className="btn" onClick={() => breakWith("bagging")}>Retirer le tirage des variables</button>
              <button type="button" className="btn" onClick={() => breakWith("importance")}>Croire l'importance par impureté</button>
            </div>
            {verdict && <p className="verdict" role="status">{verdict}</p>}
          </div>
        </aside>
      </div>

      <div className="explain">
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
        <p className="source">
          Source : Introduction to Machine Learning, séance 4. Clients simulés, arbres entraînés en JavaScript dans votre navigateur.{" "}
          <Link to="/arbre-de-decision">Revenir à l'arbre seul</Link>
        </p>
      </div>
    </>
  );
}
