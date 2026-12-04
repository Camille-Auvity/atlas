import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { FitChart, ResidualChart, VoteChart } from "../components/lab/boostCharts";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { BOOST_CHALLENGES, boostRun, CURVE, DISKS, FLIPPED, RETOUCH_TREES, ROUNDS, type BoostChallenge, type BoostKnobs, type CurveRun, type VoteRun } from "../lib/challenges/boosting";
import { adaBoost, adaErrors, boost, diskPoints, errorsByRound, fitTree, NOISE, predictAt, splitGain, stumpSays, treeValue, vote } from "../lib/demos/boosting";
import { fr, tiny } from "../lib/format";
import { adaReading, boostReading, retouchReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "trees", name: "Corriger les restes" }, { id: "ada", name: "Peser les erreurs" }, { id: "xgb", name: "La retouche de XGBoost" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  trees: "Chaque nouvel arbre apprend ce que les précédents ont manqué. Revenez au début, puis ajoutez les arbres un à un.",
  ada: "AdaBoost additionne des souches, des arbres à une seule question. Après chacune, les points ratés pèsent plus lourd.",
  xgb: "Cent arbres profonds sur les mêmes points. XGBoost peut rétrécir leurs feuilles (λ) et refuser les coupes qui rapportent peu (γ).",
};
/** The numbers of trees and of stumps the playbacks stop at. */
const TREE_STOPS = [0, 1, 2, 3, 4, 5, 8, 12, 20, 30, 50, 100];
const STUMP_STOPS = [0, 1, 2, 3, 5, 8, 12, 20, 40, 80];
const MOST_TREES = TREE_STOPS[TREE_STOPS.length - 1];
const MOST_STUMPS = STUMP_STOPS[STUMP_STOPS.length - 1];
const DEFAULTS = { eta: 0.3, depth: 1 };

const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
const count = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const retouch = (lambda: number, gamma: number) => boostRun("cuts", { trees: 0, rounds: 0, lambda, gamma }) as CurveRun;

function CurveLegend({ residuals = false }: { residuals?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: SKY }} /><b>{residuals ? "les points, puis ce qui leur reste" : "les points d’entraînement"}</b></span>
      <span><i style={{ background: CORAL }} /><b>la somme des arbres</b></span>
      <span><i style={{ background: MINT }} /><b>la vraie relation (pointillés)</b></span>
      {residuals && <span><i style={{ background: AMBER }} /><b>le prochain arbre, rétréci par η</b></span>}
    </div>
  );
}

function VoteLegend({ stump = true }: { stump?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: CORAL }} /><b>classe « dedans »</b></span>
      <span><i style={{ background: SKY }} /><b>classe « dehors »</b></span>
      <span><i style={{ background: MINT }} /><b>la vraie frontière (pointillés)</b></span>
      {stump && <span><i style={{ background: AMBER }} /><b>la dernière souche ajoutée</b></span>}
      <span><i style={{ background: TEXT }} /><b>un point plus gros pèse plus</b></span>
    </div>
  );
}

/** The chart of a challenge: the curve of its trees, or the vote of its stumps. */
function Challenged({ challenge, knobs }: { challenge: BoostChallenge; knobs: BoostKnobs }): JSX.Element {
  const run = boostRun(challenge.id, knobs);
  if (run.kind === "curve") {
    return (
      <>
        <FitChart points={CURVE.train} predict={(x) => predictAt(run.model, x, run.count)} />
        <CurveLegend />
      </>
    );
  }
  const voting: VoteRun = run;
  return (
    <>
      <VoteChart rows={voting.rows} weights={voting.model.weights[voting.count]} says={(x) => vote(voting.model, x, voting.count)} stump={null} />
      <VoteLegend stump={false} />
    </>
  );
}

export default function Boosting(): JSX.Element {
  useDocumentTitle("Atlas — Boosting");

  const [part, setPart] = useState<Part>("trees");
  const [eta, setEta] = useState(DEFAULTS.eta);
  const [depth, setDepth] = useState(DEFAULTS.depth);
  const [flip, setFlip] = useState(0);
  const [lambda, setLambda] = useState(0);
  const [gamma, setGamma] = useState(0);
  const [broken, setBroken] = useState(() => untouched(BOOST_CHALLENGES));
  const trees = useStepper(TREE_STOPS.length, TREE_STOPS.length, 700);
  const stumps = useStepper(STUMP_STOPS.length, STUMP_STOPS.length, 700);

  // Gradient boosting, one tree after another.
  // One tree more than the playback shows, so that there is always a next one to draw.
  const model = useMemo(() => boost(CURVE.train, { depth, eta, lambda: 0, gamma: 0, trees: MOST_TREES + 1 }), [depth, eta]);
  const errors = useMemo(() => errorsByRound(model, CURVE.train, CURVE.test).slice(0, MOST_TREES + 1), [model]);
  const best = useMemo(() => errors.reduce((at, e, i) => (e.test < errors[at].test ? i : at), 0), [errors]);
  const added = TREE_STOPS[trees.step - 1];
  const following = model.trees[added];
  const left = CURVE.train.map((p) => ({ x: p.x, r: p.y - predictAt(model, p.x, added) }));

  // AdaBoost on a disk.
  const rows = useMemo(() => diskPoints(2, DISKS.n, flip), [flip]);
  const ada = useMemo(() => adaBoost(rows, MOST_STUMPS), [rows]);
  const votes = useMemo(() => adaErrors(ada, rows, diskPoints(9, DISKS.test, flip)), [ada, rows, flip]);
  const used = Math.min(STUMP_STOPS[stumps.step - 1], ada.stumps.length);
  const lastStump = used > 0 ? ada.stumps[used - 1] : null;

  // XGBoost's two settings.
  const shaped = retouch(lambda, gamma);
  const plain = retouch(0, 0);

  // The first tree and the first stump, for the hand calculation.
  const hand = useMemo(() => {
    const mean = CURVE.train.reduce((t, p) => t + p.y, 0) / CURVE.train.length;
    const residuals = CURVE.train.map((p) => p.y - mean);
    const tree = fitTree(CURVE.train.map((p) => p.x), residuals, { depth: 1, lambda, gamma: 0 });
    const { threshold } = tree.split!;
    const sides = [true, false].map((low) => residuals.filter((_, i) => (CURVE.train[i].x <= threshold) === low));
    return { mean, tree, threshold, sides, gain: splitGain(sides[0], sides[1], lambda) };
  }, [lambda]);
  const first = ada.stumps[0];
  const missed = rows.findIndex((r) => stumpSays(first, r.x) !== (r.y === 1 ? 1 : -1));
  const hit = rows.findIndex((r) => stumpSays(first, r.x) === (r.y === 1 ? 1 : -1));

  const result = part === "trees" ? (
    <ResultCard headline={["Erreur sur de nouveaux points", fr(errors[added].test, 3)]}
      reading={boostReading({ count: added, best, error: errors[added].test, lowest: errors[best].test })}
      figures={[
        ["Sur l’entraînement", tiny(errors[added].train)],
        ["Meilleur nombre d’arbres", String(best)],
        ["Le bruit seul", fr(NOISE ** 2, 3)],
      ]} />
  ) : part === "ada" ? (
    <ResultCard wide headline={["Nouveaux points mal classés", percent(votes[used].test)]} reading={adaReading({ count: used, train: votes[used].train })}
      figures={[
        ["Sur l’entraînement", percent(votes[used].train)],
        ["Souches", String(used)],
        ["Erreur pondérée de la dernière", lastStump ? percent(lastStump.error) : "–"],
        ["Sa voix (α)", lastStump ? fr(lastStump.alpha, 2) : "–"],
      ]} />
  ) : (
    <ResultCard wide headline={["Erreur sur de nouveaux points", fr(shaped.test, 3)]}
      reading={retouchReading({ lambda, gamma, error: shaped.test, untouched: plain.test })}
      figures={[
        ["Sur l’entraînement", tiny(shaped.train)],
        ["Feuilles gardées", String(shaped.leaves)],
        ["Erreur sans retouche", fr(plain.test, 3)],
        ["Feuilles sans retouche", String(plain.leaves)],
      ]} />
  );

  return (
    <ThreeMoments to="/boosting" title="Boosting"
      lead="Des arbres minuscules, ajoutés un à un, chacun chargé de corriger les précédents. C’est le principe d’AdaBoost, du gradient boosting et de XGBoost."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result}
          controls={part === "trees" ? (
            <>
              <Slider question="Quelle part de chaque arbre garder (η) ?" value={eta} output={fr(eta, 2)} min={0.05} max={1} step={0.05}
                ends={["un petit pas", "tout"]} onChange={(next) => { setEta(next); trees.stop(); }} />
              <Choice question="Combien de questions d’affilée par arbre ?" value={depth} options={[[1, "1"], [2, "2"], [3, "3"]]} onChange={(next) => { setDepth(next); trees.stop(); }} />
            </>
          ) : part === "ada" ? (
            <Choice question="Les étiquettes sont-elles justes ?" value={flip} options={[[0, "toutes justes"], [FLIPPED, "une sur cinq fausse"]]} onChange={(next) => { setFlip(next); stumps.stop(); }} />
          ) : (
            <>
              <Slider question="Combien rétrécir les feuilles (λ) ?" value={lambda} output={fr(lambda, 1)} min={0} max={10} step={0.5}
                ends={["pas du tout", "beaucoup"]} onChange={setLambda} />
              <Slider question="Quel gain exiger d’une coupe (γ) ?" value={gamma} output={fr(gamma, 2)} min={0} max={2} step={0.05}
                ends={["aucun", "élevé"]} onChange={setGamma} />
            </>
          )}>
          {part === "trees" ? (
            <>
              <FitChart points={CURVE.train} predict={(x) => predictAt(model, x, added)} />
              <p className="muted small-text">En dessous : ce qui reste à expliquer en chaque point, et le prochain arbre.</p>
              <ResidualChart points={left} next={(x) => eta * treeValue(following, x)} />
              <CurveLegend residuals />
              <PlayBar playing={trees.running} onToggle={trees.toggle} onBack={() => trees.go(trees.step - 1)}
                onForward={() => trees.go(trees.step + 1)} onReset={() => trees.go(1)} speed={trees.speed} onSpeed={trees.setSpeed}
                label={`${count(added, "arbre")} sur ${MOST_TREES}`} />
              <p className="muted small-text">{CURVE.train.length} points simulés. L’erreur est la moyenne des écarts au carré ; sur de nouveaux points, elle est mesurée sur {CURVE.test.length} autres.</p>
            </>
          ) : part === "ada" ? (
            <>
              <VoteChart rows={rows} weights={ada.weights[used]} says={(x) => vote(ada, x, used)} stump={lastStump} />
              <VoteLegend />
              <PlayBar playing={stumps.running} onToggle={stumps.toggle} onBack={() => stumps.go(stumps.step - 1)}
                onForward={() => stumps.go(stumps.step + 1)} onReset={() => stumps.go(1)} speed={stumps.speed} onSpeed={stumps.setSpeed}
                label={`${count(used, "souche")} sur ${MOST_STUMPS}`} />
              <p className="muted small-text">{DISKS.n} points d’entraînement, {DISKS.test} points nouveaux. Quand des étiquettes sont fausses, elles le sont aussi parmi les nouveaux points.</p>
            </>
          ) : (
            <>
              <FitChart points={CURVE.train} predict={(x) => predictAt(shaped.model, x)} />
              <CurveLegend />
              <p className="muted small-text">{RETOUCH_TREES} arbres d’au plus 3 questions d’affilée, η = 0,3. Une coupe est gardée si son gain dépasse γ, ou si elle en ouvre une qui le dépasse.</p>
            </>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={BOOST_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("trees") && (
                <Slider question="Combien d’arbres garder ?" value={knobs.trees} output={String(knobs.trees)} min={1} max={ROUNDS.max}
                  ends={["un seul", "des centaines"]} onChange={(next) => set({ trees: next })} />
              )}
              {challenge.offers.includes("gamma") && (
                <Slider question="Quel gain exiger d’une coupe (γ) ?" value={knobs.gamma} output={fr(knobs.gamma, 2)} min={0} max={2} step={0.05}
                  ends={["aucun", "élevé"]} onChange={(next) => set({ gamma: next })} />
              )}
              {challenge.offers.includes("lambda") && (
                <Slider question="Combien rétrécir les feuilles (λ) ?" value={knobs.lambda} output={fr(knobs.lambda, 1)} min={0} max={10} step={0.5}
                  ends={["pas du tout", "beaucoup"]} onChange={(next) => set({ lambda: next })} />
              )}
              {challenge.offers.includes("rounds") && (
                <Slider question="Combien de souches garder ?" value={knobs.rounds} output={String(knobs.rounds)} min={ROUNDS.min} max={ROUNDS.max}
                  ends={["une seule", "des centaines"]} onChange={(next) => set({ rounds: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Le boosting additionne de petits arbres, l’un après l’autre : chaque nouvel arbre apprend ce qui manque encore. Il réduit le biais, quand la forêt réduit la variance.",
            "η rétrécit chaque arbre : plus il est petit, plus il faut d’arbres. Trop d’arbres finissent par surapprendre, leur nombre se choisit par validation.",
            "AdaBoost augmente le poids des points ratés ; une souche d’erreur pondérée e vote avec la force α = ½ ln((1 − e) / e).",
            "XGBoost rétrécit les feuilles avec λ et refuse les coupes dont le gain ne dépasse pas γ.",
          ]}
          source={<>Au-delà des diapositives : la séance 4 d’Introduction to Machine Learning s’arrête à la forêt aléatoire. Références : Freund et Schapire (1997) pour AdaBoost, Friedman (2001) pour le gradient boosting, Chen et Guestrin (2016) pour XGBoost. Points simulés, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/foret-aleatoire">Voir aussi la forêt aléatoire</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Un premier modèle, très simple, se trompe. On regarde ce qu’il a manqué, et on entraîne un second petit modèle sur ces seules erreurs. On ajoute sa correction, on regarde ce qui manque encore, et ainsi de suite.</p>
            <p>La forêt aléatoire fait pousser de grands arbres chacun de son côté, puis moyenne leurs réponses. Le boosting fait pousser de petits arbres à la suite, chacun dépendant des précédents.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>F(x) ← F(x) + η f(x)</>} name="la part gardée de chaque arbre" value={fr(eta, 2)} color={CORAL} />
              <span>,</span>
              <Term expr={<>feuille = Σ restes / (n + λ)</>} name="le rétrécissement des feuilles" value={`λ = ${fr(lambda, 1)}`} color={AMBER} />
              <span>,</span>
              <Term expr={<>α = ½ ln((1 − e) / e)</>} name="la voix de la première souche" value={fr(first.alpha, 3)} color={SKY} />
            </div>
            <p>Avec la perte quadratique, le gain d’une coupe vaut ½ [S_g² / (n_g + λ) + S_d² / (n_d + λ) − S² / (n + λ)], où S est la somme des restes, à gauche, à droite et au total. XGBoost la garde si ce gain dépasse γ.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Avant tout arbre, la prédiction est la moyenne : {fr(hand.mean, 3)}. Le premier arbre, à une question, coupe les restes en x = {fr(hand.threshold, 3)} :</p>
            <div className="panel hand">
              <table className="fit" aria-label="Le premier arbre à la main">
                <thead><tr><td /><th scope="col">à gauche</th><th scope="col">à droite</th></tr></thead>
                <tbody>
                  <tr><th scope="row">points</th>{hand.sides.map((s, i) => <td key={i}>{s.length}</td>)}</tr>
                  <tr><th scope="row">somme des restes</th>{hand.sides.map((s, i) => <td key={i}>{fr(s.reduce((a, b) => a + b, 0), 3)}</td>)}</tr>
                  <tr><th scope="row">valeur de la feuille</th>{[0, 1].map((i) => <td key={i}>{fr(treeValue(hand.tree, hand.threshold + (i === 0 ? -1e-6 : 1e-6)), 4)}</td>)}</tr>
                </tbody>
              </table>
            </div>
            <p>Le gain de cette coupe vaut {fr(hand.gain, 2)}. Avec λ = {fr(lambda, 1)}, chaque feuille est la somme des restes divisée par le nombre de points plus λ.</p>
            <p>Côté AdaBoost, les {rows.length} points commencent avec le même poids, {fr(1 / rows.length, 5)} :</p>
            <div className="panel hand">
              <table className="fit" aria-label="La première souche d’AdaBoost">
                <tbody>
                  <tr><th scope="row">Erreur pondérée e</th><td>{percent(first.error)}</td></tr>
                  <tr><th scope="row">Voix α = ½ ln((1 − e) / e)</th><td>{fr(first.alpha, 3)}</td></tr>
                  <tr><th scope="row">Nouveau poids d’un point raté</th><td>{fr(ada.weights[1][missed], 5)}</td></tr>
                  <tr><th scope="row">Nouveau poids d’un point réussi</th><td>{fr(ada.weights[1][hit], 5)}</td></tr>
                </tbody>
              </table>
            </div>
            <p>Les poids des points ratés sont multipliés par exp(α), les autres par exp(−α), puis tous sont ramenés à une somme de 1 : les points ratés pèsent alors la moitié du total.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Ajouter des arbres à une forêt ne la fait pas surapprendre ; en ajouter à un boosting, si. Des étiquettes fausses attirent AdaBoost, qui leur donne de plus en plus de poids. Et comme tout modèle fait d’arbres, un boosting ne prolonge aucune tendance au-delà des données vues.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
