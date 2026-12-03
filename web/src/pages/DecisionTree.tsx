import { useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { Curves } from "../components/lab/Curves";
import { FeaturePlane } from "../components/lab/FeaturePlane";
import { ResultCard } from "../components/lab/ResultCard";
import { fx, fy, NAMES, nearestRow, tint, unitX, unitY } from "../components/lab/featureView";
import { LabHead } from "../components/lab/LabHead";
import { PlayBar } from "../components/lab/PlayBar";
import { Term } from "../components/lab/Term";
import { TreeDiagram } from "../components/lab/TreeDiagram";
import { useStepper } from "../components/lab/useStepper";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../components/lab/view";
import {
  bestCut, crossValidatedError, cutAt, depthOf, errorRate, gini, grow, leafCount, logisticRule, probabilityOf, prune, regions,
  sampleRows, splitSegments, truncate, type Row, type Tree, type World,
} from "../lib/demos/cart";
import { oneStandardError } from "../lib/demos/foundations";
import { fr } from "../lib/format";
import { cutReading, treeReading } from "../lib/readings";
import { createRng } from "../lib/rng";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const SEED = 1;
const N = 160;
const END = Number.MAX_SAFE_INTEGER;
const DEPTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const ALPHAS = [0, 0.0005, 0.001, 0.002, 0.003, 0.005, 0.007, 0.01, 0.015, 0.02, 0.03, 0.04];
const CUTS = Array.from({ length: 99 }, (_, i) => (i + 1) / 100);
const START = { depth: 3, minLeaf: 3, alpha: 0 };
/** The eight clients worked by hand in the course: late, high use, default. */
const CLIENTS: Row[] = [[0, 0, 0], [0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 0], [1, 1, 1], [1, 0, 1], [1, 1, 0]]
  .map(([late, use, y]) => ({ x: [late, use], y: y as 0 | 1 }));

const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
const error = (tree: Tree, rows: Row[]) => errorRate(rows, (x) => probabilityOf(tree, x));
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

export default function DecisionTree(): JSX.Element {
  useDocumentTitle("Atlas — Arbre de décision");

  const [data, setData] = useState(() => ({ world: "blocks" as World, seed: SEED, rows: sampleRows("blocks", SEED, N) }));
  const [settings, setSettings] = useState(START);
  const [tab, setTab] = useState<"grow" | "cut" | "depth">("grow");
  const [cut, setCut] = useState({ feature: 0, threshold: 0.3 });
  const [paint, setPaint] = useState<0 | 1>(1);
  const [verdict, setVerdict] = useState<string | null>(null);
  const drag = useRef<number | null>(null);
  const { rows } = data;
  const { depth, minLeaf, alpha } = settings;

  const tree = useMemo(() => prune(grow(rows, { maxDepth: depth, minLeaf }), alpha), [rows, depth, minLeaf, alpha]);
  const segments = useMemo(() => splitSegments(tree), [tree]);
  const test = useMemo(() => sampleRows(data.world, 900 + data.seed, 600), [data.world, data.seed]);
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

  const interrupt = () => {
    stepper.stop();
    setVerdict(null);
  };
  const set = (change: Partial<typeof START>) => {
    interrupt();
    setSettings((s) => ({ ...s, ...change }));
    stepper.end();
  };
  const load = (world: World, seed: number) => {
    const next = sampleRows(world, seed, N);
    setData({ world, seed, rows: next });
    stepper.end();
    return next;
  };
  const reset = () => {
    interrupt();
    load("blocks", SEED);
    setSettings(START);
    setTab("grow");
    setCut({ feature: 0, threshold: 0.3 });
  };

  const breakWith = (scenario: "deep" | "sample" | "diagonal" | "prune") => {
    stepper.stop();
    stepper.end();
    if (scenario === "deep") {
      const full = grow(rows, { maxDepth: 15, minLeaf: 1 });
      const small = grow(rows, { maxDepth: 3, minLeaf: 3 });
      setSettings({ depth: 15, minLeaf: 1, alpha: 0 });
      setTab("grow");
      setVerdict(
        `${leafCount(full)} feuilles pour ${rows.length} observations. Erreur d'entraînement : ${percent(error(full, rows))}. Sur du neuf : ${percent(error(full, test))}, contre ${percent(error(small, test))} pour un arbre de profondeur 3. L'arbre a appris le bruit par cœur.`,
      );
    } else if (scenario === "sample") {
      const rng = createRng(data.seed + 50);
      const roots = Array.from({ length: 20 }, () => grow(rows.map(() => rows[Math.floor(rng() * rows.length)]), { maxDepth: 2, minLeaf }));
      const first = roots.flatMap((t) => (t.split ? [t.split] : []));
      const summary = [0, 1].flatMap((j) => {
        const at = first.filter((s) => s.feature === j).map((s) => s.threshold);
        return at.length ? [`sur ${NAMES[j]} ${at.length} fois (seuil entre ${fr(Math.min(...at), 2)} et ${fr(Math.max(...at), 2)})`] : [];
      });
      const second = new Set(roots.map((t) => (t.split?.left.split ? `${t.split.left.split.feature}:${t.split.left.split.threshold.toFixed(2)}` : "feuille")));
      load(data.world, data.seed + 1);
      setTab("grow");
      setVerdict(
        `Sur 20 rééchantillonnages bootstrap des mêmes données, la première question porte ${summary.join(" et ")}. La question suivante à gauche, elle, prend ${second.size} formes différentes. Plus on descend, plus les questions dépendent de l'échantillon : n'interprétez pas trop un arbre isolé.`,
      );
    } else if (scenario === "diagonal") {
      const next = load("diagonal", 4);
      const fresh = sampleRows("diagonal", 904, 600);
      const stairs = grow(next, { maxDepth: 8, minLeaf: 3 });
      setSettings({ depth: 8, minLeaf: 3, alpha: 0 });
      setTab("grow");
      setVerdict(
        `La vraie frontière est la diagonale. L'arbre la suit en escalier avec ${leafCount(stairs)} feuilles et se trompe sur ${percent(error(stairs, fresh))} des cas neufs. Une régression logistique, avec 3 coefficients, se trompe sur ${percent(errorRate(fresh, logisticRule(next)))}.`,
      );
    } else {
      const build = (a: number) => (train: Row[]) => prune(grow(train, { maxDepth: 15, minLeaf: 1 }), a);
      const scores = ALPHAS.map((a) => crossValidatedError(rows, 5, build(a)));
      const best = scores.reduce((m, s, i) => (s.mean < scores[m].mean ? i : m), 0);
      const kept = scores.reduce((m, s, i) => (s.mean <= scores[best].mean + scores[best].se ? i : m), best);
      const full = build(0)(rows);
      const pruned = build(ALPHAS[kept])(rows);
      setSettings({ depth: 15, minLeaf: 1, alpha: ALPHAS[kept] });
      setTab("grow");
      setVerdict(
        `Validation croisée à 5 blocs, règle d'une erreur type : α = ${fr(ALPHAS[kept], 4)}. L'arbre passe de ${leafCount(full)} à ${plural(leafCount(pruned), "feuille")}, et son erreur sur du neuf de ${percent(error(full, test))} à ${percent(error(pruned, test))}.`,
      );
    }
  };

  const moveCut = (event: PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    setCut((c) => ({ ...c, threshold: Math.round((c.feature === 0 ? unitX(px) : unitY(py)) * 1000) / 1000 }));
  };
  const growHandlers = {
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
      setData((d) => ({ ...d, rows: d.rows.map((r, i) => (i === index ? { ...r, x } : r)) }));
    },
    onPointerUp: () => {
      drag.current = null;
    },
    onDoubleClick: (event: MouseEvent<SVGSVGElement>) => {
      interrupt();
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
      interrupt();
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

  return (
    <>
      <LabHead to="/arbre-de-decision" title="Arbre de décision"
        lead="Une suite de questions oui ou non découpe le plan en rectangles. Coupez vous-même, puis regardez l'algorithme choisir chaque question." />

      <div className="lab">
        <section className="stage panel" aria-label="Graphique">
          <div className="stage-top">
            <div className="seg" role="tablist" aria-label="Graphique affiché">
              <button type="button" role="tab" aria-selected={tab === "grow"} onClick={() => setTab("grow")}>L'arbre pousse</button>
              <button type="button" role="tab" aria-selected={tab === "cut"} onClick={() => { stepper.stop(); setTab("cut"); }}>Couper à la main</button>
              <button type="button" role="tab" aria-selected={tab === "depth"} onClick={() => setTab("depth")}>Choisir la profondeur</button>
            </div>
            <p className="hint">
              {tab === "grow" ? "Glissez un client. Double-clic pour en ajouter ou en retirer." : tab === "cut" ? "Glissez sur le plan pour déplacer la coupe." : "Cliquez pour choisir la profondeur."}
            </p>
          </div>

          {tab === "grow" && (
            <>
              <FeaturePlane label="Découpage du plan par l'arbre" rows={rows} background={boxes(shown)} handlers={growHandlers}>
                {latest && (latest.feature === 0
                  ? <line x1={fx(latest.threshold)} x2={fx(latest.threshold)} y1={fy(latest.y0)} y2={fy(latest.y1)} stroke={CORAL} strokeWidth={4} />
                  : <line y1={fy(latest.threshold)} y2={fy(latest.threshold)} x1={fx(latest.x0)} x2={fx(latest.x1)} stroke={CORAL} strokeWidth={4} />)}
              </FeaturePlane>
              <div className="legend">
                <span><i style={{ background: AMBER }} /><b>défaut (losanges)</b></span>
                <span><i style={{ background: SKY }} /><b>remboursé (ronds)</b></span>
                <span><i style={{ background: CORAL }} /><b>dernière coupe</b></span>
              </div>
            </>
          )}
          {tab === "cut" && (
            <>
              <FeaturePlane label="Une seule coupe, placée à la main" rows={rows} handlers={cutHandlers}
                background={sides.map((s, i) => (
                  <rect key={i} x={fx(s.x0)} y={fy(s.y1)} width={fx(s.x1) - fx(s.x0)} height={fy(s.y0) - fy(s.y1)} {...tint(s.part.n ? s.part.ones / s.part.n : 0.5)} />
                ))}>
                {cut.feature === 0
                  ? <line x1={fx(cut.threshold)} x2={fx(cut.threshold)} y1={fy(0)} y2={fy(1)} stroke={CORAL} strokeWidth={4} />
                  : <line y1={fy(cut.threshold)} y2={fy(cut.threshold)} x1={fx(0)} x2={fx(1)} stroke={CORAL} strokeWidth={4} />}
              </FeaturePlane>
              <div className="row control-block">
                <div className="seg" role="group" aria-label="Variable coupée">
                  {NAMES.map((name, j) => <button key={name} type="button" aria-pressed={cut.feature === j} onClick={() => setCut((c) => ({ ...c, feature: j }))}>Couper {name}</button>)}
                </div>
                <button type="button" className="btn small" onClick={() => { const b = bests[winner]; if (b) setCut({ feature: winner, threshold: b.threshold }); }}>La meilleure coupe</button>
              </div>
              <h3>L'impureté après la coupe, selon le seuil sur {NAMES[cut.feature]}</h3>
              <Curves xs={CUTS} selected={cut.threshold} xName={`seuil sur ${NAMES[cut.feature]}`} label="Gini pondéré selon le seuil" zero={false}
                format={(v) => fr(v, 2)} onSelect={(t) => setCut((c) => ({ ...c, threshold: t }))}
                marks={bests[cut.feature] ? [{ x: bests[cut.feature]!.threshold, text: `minimum ${fr(bests[cut.feature]!.score)}` }] : []}
                lines={[{ name: "gini", color: CORAL, values: CUTS.map((t) => cutAt(rows, cut.feature, t).score) }]} />
            </>
          )}
          {tab === "depth" && (
            <>
              <Curves xs={DEPTHS} selected={Math.min(depth, 10)} xName="profondeur maximale" label="Erreur selon la profondeur" format={(v) => percent(v, 0)}
                onSelect={(d) => set({ depth: d, alpha: 0 })}
                marks={choice.best === choice.simplest
                  ? [{ x: choice.best, text: "minimum et règle 1 e.t." }]
                  : [{ x: choice.best, text: "minimum" }, { x: choice.simplest, text: "règle d'une erreur type" }]}
                lines={[
                  { name: "cv", color: CORAL, values: byDepth.map((r) => r.mean), whiskers: byDepth.map((r) => r.se), dots: true },
                  { name: "train", color: MINT, values: byDepth.map((r) => r.training), dots: true },
                  { name: "test", color: AMBER, values: byDepth.map((r) => r.test), dashed: true },
                ]} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>validation croisée, ± une erreur type</b></span>
                <span><i style={{ background: MINT }} /><b>entraînement</b></span>
                <span><i style={{ background: AMBER }} /><b>test, pour juger seulement (pointillés)</b></span>
              </div>
            </>
          )}

          {tab === "grow" && (
            <PlayBar playing={stepper.running} onToggle={() => { setVerdict(null); stepper.toggle(); }}
              onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
              onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={`coupe ${count} / ${segments.length}`} />
          )}
          {tab !== "cut" && (
            <>
              <h3>Les questions de l'arbre</h3>
              <p className="muted small-text">Chaque feuille donne la part de défauts parmi ses observations.</p>
              <TreeDiagram tree={shown} />
            </>
          )}
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            <label className="slider">
              <span className="slider-label"><span>Jusqu’à combien de questions d’affilée ?</span><output>{depth}</output></span>
              <input type="range" min={1} max={15} step={1} value={depth} aria-label="Jusqu’à combien de questions d’affilée ?" onChange={(e) => set({ depth: Number(e.target.value) })} />
              <span className="ends"><span>1 question</span><span>jusqu'au bout</span></span>
            </label>
            <label className="slider">
              <span className="slider-label"><span>Combien d’observations par feuille, au moins ?</span><output>{minLeaf}</output></span>
              <input type="range" min={1} max={30} step={1} value={minLeaf} aria-label="Combien d’observations par feuille, au moins ?" onChange={(e) => set({ minLeaf: Number(e.target.value) })} />
              <span className="ends"><span>1</span><span>30</span></span>
            </label>
            <label className="slider">
              <span className="slider-label"><span>Combien élaguer (α) ?</span><output>{fr(alpha, 4)}</output></span>
              <input type="range" min={0} max={0.04} step={0.0005} value={alpha} aria-label="Combien élaguer (α) ?" onChange={(e) => set({ alpha: Number(e.target.value) })} />
              <span className="ends"><span>aucun</span><span>sévère</span></span>
            </label>
            <div className="control-block">
              <span className="slider-label">Qu’ajoute un double-clic ?</span>
              <div className="seg" role="group" aria-label="Qu’ajoute un double-clic ?">
                <button type="button" aria-pressed={paint === 1} onClick={() => setPaint(1)}>un défaut</button>
                <button type="button" aria-pressed={paint === 0} onClick={() => setPaint(0)}>un remboursé</button>
              </div>
            </div>

            <div className="row control-block">
              <button type="button" className="btn small" onClick={() => { interrupt(); load(data.world, data.seed + 1); }}>Nouveau tirage</button>
            </div>
          </div>

          {tab === "cut" ? (
            <ResultCard headline={["Gain", fr(root - here.score)]} reading={cutReading(root - here.score, root - (bests[winner]?.score ?? root))}
              figures={[
                ["Gini avant la coupe", fr(root)],
                ["Gini après", fr(here.score)],
                ["Meilleur Gini possible", fr(bests[winner]?.score ?? Number.NaN)],
              ]} />
          ) : (
            <ResultCard headline={["Erreur test", percent(testing)]} reading={treeReading(training, testing, leafCount(shown))}
              figures={[
                ["Erreur entraînement", percent(training), "train"],
                ["Feuilles", leafCount(shown)],
                ["Profondeur", depthOf(shown)],
              ]} />
          )}

          <div className="panel">
            <h3>Casse le modèle</h3>
            <div className="breaks">
              <button type="button" className="btn primary" onClick={() => breakWith("deep")}>Pousser jusqu'au bout</button>
              <button type="button" className="btn" onClick={() => breakWith("prune")}>Élaguer par validation croisée</button>
              <button type="button" className="btn" onClick={() => breakWith("sample")}>Changer d'échantillon</button>
              <button type="button" className="btn" onClick={() => breakWith("diagonal")}>Une frontière en diagonale</button>
            </div>
            {verdict && <p className="verdict" role="status">{verdict}</p>}
          </div>
        </aside>
      </div>

      <div className="explain">
        <section>
          <h2>L'idée en mots simples</h2>
          <p>À chaque nœud, l'algorithme (CART) essaie toutes les variables et tous les seuils, garde la question qui mélange le moins les deux issues, puis recommence dans chaque moitié. Il ne revient jamais sur un choix : il trouve un bon arbre, pas forcément le meilleur.</p>
          <p>Les seuils et les interactions viennent gratuitement, sans standardiser les variables. En contrepartie, les frontières obliques deviennent des escaliers, rien n'est extrapolé et l'arbre change beaucoup d'un échantillon à l'autre.</p>
          <p>Un arbre profond apprend l'échantillon par cœur. On l'élague en faisant payer α par feuille, α étant choisi par validation croisée, jamais sur le test.</p>
        </section>
        <section>
          <h2>La formule, en direct</h2>
          <div className="formula panel">
            <Term expr={<>G = 2p(1 − p)</>} name="impureté de départ" value={fr(root)} color={TEXT} />
            <span>,</span>
            <Term expr={<>(n<sub>1</sub>/n) G<sub>1</sub> + (n<sub>2</sub>/n) G<sub>2</sub></>} name={`après ${NAMES[cut.feature]} ≤ ${fr(cut.threshold, 2)}`} value={fr(here.score)} color={CORAL} />
          </div>
          <p className="muted small-text">La coupe de l'onglet « Couper à la main » alimente ce calcul. La meilleure coupe possible est {NAMES[winner]} ≤ {fr(bests[winner]?.threshold ?? Number.NaN, 2)}, à {fr(bests[winner]?.score ?? Number.NaN)}.</p>
        </section>
        <section>
          <h2>Refaire le calcul à la main</h2>
          <p>La coupe {NAMES[cut.feature]} ≤ {fr(cut.threshold, 2)} sur les {rows.length} observations.</p>
          <div className="panel hand">
            <table aria-label="Impureté de la coupe">
              <thead><tr><th scope="col">Côté</th><th scope="col">n</th><th scope="col">défauts</th><th scope="col">G = 2p(1 − p)</th></tr></thead>
              <tbody>
                <tr><th scope="row">oui</th><td>{here.left.n}</td><td>{here.left.ones}</td><td>{fr(here.left.gini)}</td></tr>
                <tr><th scope="row">non</th><td>{here.right.n}</td><td>{here.right.ones}</td><td>{fr(here.right.gini)}</td></tr>
                <tr><th scope="row">Pondéré</th><td colSpan={3}>{here.left.n}/{rows.length} × {fr(here.left.gini)} + {here.right.n}/{rows.length} × {fr(here.right.gini)} = {fr(here.score)}</td></tr>
              </tbody>
            </table>
          </div>
          <p>L'exemple du cours, 8 clients dont 3 défauts : on compare « en retard de deux mois » et « plafond très utilisé ».</p>
          <div className="panel hand">
            <table aria-label="L'exemple des 8 clients">
              <thead><tr><th scope="col">Question</th><th scope="col">G si non</th><th scope="col">G si oui</th><th scope="col">pondéré</th></tr></thead>
              <tbody>
                {["En retard", "Plafond très utilisé"].map((question, j) => {
                  const split = cutAt(CLIENTS, j, 0.5);
                  return <tr key={question}><th scope="row">{question}</th><td>{fr(split.left.gini)}</td><td>{fr(split.right.gini)}</td><td>{fr(split.score)}</td></tr>;
                })}
                <tr><th scope="row">Décision</th><td colSpan={3}>départ à {fr(gini(3, 8))} : on coupe sur le retard, qui réduit le plus l'impureté</td></tr>
              </tbody>
            </table>
          </div>
        </section>
        <p className="source">
          Source : Introduction to Machine Learning, séance 4. Clients simulés, calculs en JavaScript dans votre navigateur.{" "}
          <Link to="/arbres">Voir aussi la première fiche sur les arbres</Link>
        </p>
      </div>
    </>
  );
}
