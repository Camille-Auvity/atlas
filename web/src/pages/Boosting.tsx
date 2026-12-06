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
import { num, percentOf, tiny } from "../lib/format";
import { tr } from "../lib/i18n";
import { adaReading, boostReading, retouchReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "trees", name: tr("Corriger les restes", "Fix the residuals") },
  { id: "ada", name: tr("Peser les erreurs", "Weigh the errors") },
  { id: "xgb", name: tr("La retouche de XGBoost", "XGBoost’s touch-up") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  trees: tr("Chaque nouvel arbre apprend ce que les précédents ont manqué. Revenez au début, puis ajoutez les arbres un à un.",
    "Each new tree learns what the previous ones missed. Go back to the start, then add the trees one by one."),
  ada: tr("AdaBoost additionne des souches, des arbres à une seule question. Après chacune, les points ratés pèsent plus lourd.",
    "AdaBoost adds up stumps, trees with a single question. After each one, the missed points weigh more."),
  xgb: tr("Cent arbres profonds sur les mêmes points. XGBoost peut rétrécir leurs feuilles (λ) et refuser les coupes qui rapportent peu (γ).",
    "A hundred deep trees on the same points. XGBoost can shrink their leaves (λ) and refuse the splits that gain little (γ)."),
};
/** The numbers of trees and of stumps the playbacks stop at. */
const TREE_STOPS = [0, 1, 2, 3, 4, 5, 8, 12, 20, 30, 50, 100];
const STUMP_STOPS = [0, 1, 2, 3, 5, 8, 12, 20, 40, 80];
const MOST_TREES = TREE_STOPS[TREE_STOPS.length - 1];
const MOST_STUMPS = STUMP_STOPS[STUMP_STOPS.length - 1];
const DEFAULTS = { eta: 0.3, depth: 1 };

const percent = (v: number, digits = 1) => percentOf(v, digits);
const count = (n: number, word: string, english: string) => tr(`${n} ${word}${n > 1 ? "s" : ""}`, `${n} ${english}${n === 1 ? "" : "s"}`);
const retouch = (lambda: number, gamma: number) => boostRun("cuts", { trees: 0, rounds: 0, lambda, gamma }) as CurveRun;

function CurveLegend({ residuals = false }: { residuals?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: SKY }} /><b>{residuals ? tr("les points, puis ce qui leur reste", "the points, then what is left of them") : tr("les points d’entraînement", "the training points")}</b></span>
      <span><i style={{ background: CORAL }} /><b>{tr("la somme des arbres", "the sum of the trees")}</b></span>
      <span><i style={{ background: MINT }} /><b>{tr("la vraie relation (pointillés)", "the true relationship (dashed)")}</b></span>
      {residuals && <span><i style={{ background: AMBER }} /><b>{tr("le prochain arbre, rétréci par η", "the next tree, shrunk by η")}</b></span>}
    </div>
  );
}

function VoteLegend({ stump = true }: { stump?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: CORAL }} /><b>{tr("classe « dedans »", "class “inside”")}</b></span>
      <span><i style={{ background: SKY }} /><b>{tr("classe « dehors »", "class “outside”")}</b></span>
      <span><i style={{ background: MINT }} /><b>{tr("la vraie frontière (pointillés)", "the true boundary (dashed)")}</b></span>
      {stump && <span><i style={{ background: AMBER }} /><b>{tr("la dernière souche ajoutée", "the last stump added")}</b></span>}
      <span><i style={{ background: TEXT }} /><b>{tr("un point plus gros pèse plus", "a bigger point weighs more")}</b></span>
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
    <ResultCard headline={[tr("Erreur sur de nouveaux points", "Error on new points"), num(errors[added].test, 3)]}
      reading={boostReading({ count: added, best, error: errors[added].test, lowest: errors[best].test })}
      figures={[
        [tr("Sur l’entraînement", "On training"), tiny(errors[added].train)],
        [tr("Meilleur nombre d’arbres", "Best number of trees"), String(best)],
        [tr("Le bruit seul", "The noise alone"), num(NOISE ** 2, 3)],
      ]} />
  ) : part === "ada" ? (
    <ResultCard wide headline={[tr("Nouveaux points mal classés", "New points misclassified"), percent(votes[used].test)]} reading={adaReading({ count: used, train: votes[used].train })}
      figures={[
        [tr("Sur l’entraînement", "On training"), percent(votes[used].train)],
        [tr("Souches", "Stumps"), String(used)],
        [tr("Erreur pondérée de la dernière", "Weighted error of the last one"), lastStump ? percent(lastStump.error) : "–"],
        [tr("Sa voix (α)", "Its say (α)"), lastStump ? num(lastStump.alpha, 2) : "–"],
      ]} />
  ) : (
    <ResultCard wide headline={[tr("Erreur sur de nouveaux points", "Error on new points"), num(shaped.test, 3)]}
      reading={retouchReading({ lambda, gamma, error: shaped.test, untouched: plain.test })}
      figures={[
        [tr("Sur l’entraînement", "On training"), tiny(shaped.train)],
        [tr("Feuilles gardées", "Leaves kept"), String(shaped.leaves)],
        [tr("Erreur sans retouche", "Error without the touch-up"), num(plain.test, 3)],
        [tr("Feuilles sans retouche", "Leaves without the touch-up"), String(plain.leaves)],
      ]} />
  );

  return (
    <ThreeMoments to="/boosting" title="Boosting"
      lead={tr("Des arbres minuscules, ajoutés un à un, chacun chargé de corriger les précédents. C’est le principe d’AdaBoost, du gradient boosting et de XGBoost.",
        "Tiny trees, added one by one, each in charge of correcting the previous ones. This is the principle behind AdaBoost, gradient boosting and XGBoost.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result}
          controls={part === "trees" ? (
            <>
              <Slider question={tr("Quelle part de chaque arbre garder (η) ?", "How much of each tree to keep (η)?")} value={eta} output={num(eta, 2)} min={0.05} max={1} step={0.05}
                ends={[tr("un petit pas", "a small step"), tr("tout", "all of it")]} onChange={(next) => { setEta(next); trees.stop(); }} />
              <Choice question={tr("Combien de questions d’affilée par arbre ?", "How many questions in a row per tree?")} value={depth} options={[[1, "1"], [2, "2"], [3, "3"]]} onChange={(next) => { setDepth(next); trees.stop(); }} />
            </>
          ) : part === "ada" ? (
            <Choice question={tr("Les étiquettes sont-elles justes ?", "Are the labels right?")} value={flip} options={[[0, tr("toutes justes", "all right")], [FLIPPED, tr("une sur cinq fausse", "one in five wrong")]]} onChange={(next) => { setFlip(next); stumps.stop(); }} />
          ) : (
            <>
              <Slider question={tr("Combien rétrécir les feuilles (λ) ?", "How much to shrink the leaves (λ)?")} value={lambda} output={num(lambda, 1)} min={0} max={10} step={0.5}
                ends={[tr("pas du tout", "not at all"), tr("beaucoup", "a lot")]} onChange={setLambda} />
              <Slider question={tr("Quel gain exiger d’une coupe (γ) ?", "What gain to demand of a split (γ)?")} value={gamma} output={num(gamma, 2)} min={0} max={2} step={0.05}
                ends={[tr("aucun", "none"), tr("élevé", "high")]} onChange={setGamma} />
            </>
          )}>
          {part === "trees" ? (
            <>
              <FitChart points={CURVE.train} predict={(x) => predictAt(model, x, added)} />
              <p className="muted small-text">{tr("En dessous : ce qui reste à expliquer en chaque point, et le prochain arbre.", "Below: what is left to explain at each point, and the next tree.")}</p>
              <ResidualChart points={left} next={(x) => eta * treeValue(following, x)} />
              <CurveLegend residuals />
              <PlayBar playing={trees.running} onToggle={trees.toggle} onBack={() => trees.go(trees.step - 1)}
                onForward={() => trees.go(trees.step + 1)} onReset={() => trees.go(1)} speed={trees.speed} onSpeed={trees.setSpeed}
                label={tr(`${count(added, "arbre", "tree")} sur ${MOST_TREES}`, `${count(added, "arbre", "tree")} of ${MOST_TREES}`)} />
              <p className="muted small-text">{tr(`${CURVE.train.length} points simulés. L’erreur est la moyenne des écarts au carré ; sur de nouveaux points, elle est mesurée sur ${CURVE.test.length} autres.`,
                `${CURVE.train.length} simulated points. The error is the mean of the squared gaps; on new points, it is measured on ${CURVE.test.length} others.`)}</p>
            </>
          ) : part === "ada" ? (
            <>
              <VoteChart rows={rows} weights={ada.weights[used]} says={(x) => vote(ada, x, used)} stump={lastStump} />
              <VoteLegend />
              <PlayBar playing={stumps.running} onToggle={stumps.toggle} onBack={() => stumps.go(stumps.step - 1)}
                onForward={() => stumps.go(stumps.step + 1)} onReset={() => stumps.go(1)} speed={stumps.speed} onSpeed={stumps.setSpeed}
                label={tr(`${count(used, "souche", "stump")} sur ${MOST_STUMPS}`, `${count(used, "souche", "stump")} of ${MOST_STUMPS}`)} />
              <p className="muted small-text">{tr(`${DISKS.n} points d’entraînement, ${DISKS.test} points nouveaux. Quand des étiquettes sont fausses, elles le sont aussi parmi les nouveaux points.`,
                `${DISKS.n} training points, ${DISKS.test} new points. When labels are wrong, they are wrong among the new points too.`)}</p>
            </>
          ) : (
            <>
              <FitChart points={CURVE.train} predict={(x) => predictAt(shaped.model, x)} />
              <CurveLegend />
              <p className="muted small-text">{tr(`${RETOUCH_TREES} arbres d’au plus 3 questions d’affilée, η = ${num(0.3, 1)}. Une coupe est gardée si son gain dépasse γ, ou si elle en ouvre une qui le dépasse.`,
                `${RETOUCH_TREES} trees of at most 3 questions in a row, η = ${num(0.3, 1)}. A split is kept if its gain exceeds γ, or if it opens one that does.`)}</p>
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
                <Slider question={tr("Combien d’arbres garder ?", "How many trees to keep?")} value={knobs.trees} output={String(knobs.trees)} min={1} max={ROUNDS.max}
                  ends={[tr("un seul", "just one"), tr("des centaines", "hundreds")]} onChange={(next) => set({ trees: next })} />
              )}
              {challenge.offers.includes("gamma") && (
                <Slider question={tr("Quel gain exiger d’une coupe (γ) ?", "What gain to demand of a split (γ)?")} value={knobs.gamma} output={num(knobs.gamma, 2)} min={0} max={2} step={0.05}
                  ends={[tr("aucun", "none"), tr("élevé", "high")]} onChange={(next) => set({ gamma: next })} />
              )}
              {challenge.offers.includes("lambda") && (
                <Slider question={tr("Combien rétrécir les feuilles (λ) ?", "How much to shrink the leaves (λ)?")} value={knobs.lambda} output={num(knobs.lambda, 1)} min={0} max={10} step={0.5}
                  ends={[tr("pas du tout", "not at all"), tr("beaucoup", "a lot")]} onChange={(next) => set({ lambda: next })} />
              )}
              {challenge.offers.includes("rounds") && (
                <Slider question={tr("Combien de souches garder ?", "How many stumps to keep?")} value={knobs.rounds} output={String(knobs.rounds)} min={ROUNDS.min} max={ROUNDS.max}
                  ends={[tr("une seule", "just one"), tr("des centaines", "hundreds")]} onChange={(next) => set({ rounds: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "Le boosting additionne de petits arbres, l’un après l’autre : chaque nouvel arbre apprend ce qui manque encore. Il réduit le biais, quand la forêt réduit la variance.",
            "η rétrécit chaque arbre : plus il est petit, plus il faut d’arbres. Trop d’arbres finissent par surapprendre, leur nombre se choisit par validation.",
            "AdaBoost augmente le poids des points ratés ; une souche d’erreur pondérée e vote avec la force α = ½ ln((1 − e) / e).",
            "XGBoost rétrécit les feuilles avec λ et refuse les coupes dont le gain ne dépasse pas γ.",
          ], [
            "Boosting adds up small trees, one after another: each new tree learns what is still missing. It reduces bias, where a forest reduces variance.",
            "η shrinks each tree: the smaller it is, the more trees you need. Too many trees end up overfitting, so their number is chosen by validation.",
            "AdaBoost raises the weight of the missed points; a stump with weighted error e votes with strength α = ½ ln((1 − e) / e).",
            "XGBoost shrinks the leaves with λ and refuses the splits whose gain does not exceed γ.",
          ])}
          source={tr(<>Au-delà des diapositives : la séance 4 d’Introduction to Machine Learning s’arrête à la forêt aléatoire. Références : Freund et Schapire (1997) pour AdaBoost, Friedman (2001) pour le gradient boosting, Chen et Guestrin (2016) pour XGBoost. Points simulés, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/foret-aleatoire">Voir aussi la forêt aléatoire</Link></>,
          <>Beyond the slides: session 4 of Introduction to Machine Learning stops at the random forest. References: Freund and Schapire (1997) for AdaBoost, Friedman (2001) for gradient boosting, Chen and Guestrin (2016) for XGBoost. Simulated points, computed in JavaScript in your browser.{" "}
            <Link to="/foret-aleatoire">See also the random forest</Link></>)}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Un premier modèle, très simple, se trompe. On regarde ce qu’il a manqué, et on entraîne un second petit modèle sur ces seules erreurs. On ajoute sa correction, on regarde ce qui manque encore, et ainsi de suite.",
              "A first, very simple model gets things wrong. We look at what it missed, and train a second small model on those errors alone. We add its correction, look at what is still missing, and so on.")}</p>
            <p>{tr("La forêt aléatoire fait pousser de grands arbres chacun de son côté, puis moyenne leurs réponses. Le boosting fait pousser de petits arbres à la suite, chacun dépendant des précédents.",
              "A random forest grows large trees each on its own, then averages their answers. Boosting grows small trees in a row, each depending on the previous ones.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>F(x) ← F(x) + η f(x)</>} name={tr("la part gardée de chaque arbre", "the share kept of each tree")} value={num(eta, 2)} color={CORAL} />
              <span>,</span>
              <Term expr={<>feuille = Σ restes / (n + λ)</>} name={tr("le rétrécissement des feuilles", "the shrinkage of the leaves")} value={`λ = ${num(lambda, 1)}`} color={AMBER} />
              <span>,</span>
              <Term expr={<>α = ½ ln((1 − e) / e)</>} name={tr("la voix de la première souche", "the say of the first stump")} value={num(first.alpha, 3)} color={SKY} />
            </div>
            <p>{tr("Avec la perte quadratique, le gain d’une coupe vaut ½ [S_g² / (n_g + λ) + S_d² / (n_d + λ) − S² / (n + λ)], où S est la somme des restes, à gauche, à droite et au total. XGBoost la garde si ce gain dépasse γ.",
              "With the squared loss, the gain of a split is ½ [S_l² / (n_l + λ) + S_r² / (n_r + λ) − S² / (n + λ)], where S is the sum of the residuals, on the left, on the right and in total. XGBoost keeps the split if this gain exceeds γ.")}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
            <p>{tr(<>Avant tout arbre, la prédiction est la moyenne : {num(hand.mean, 3)}. Le premier arbre, à une question, coupe les restes en x = {num(hand.threshold, 3)} :</>,
              <>Before any tree, the prediction is the mean: {num(hand.mean, 3)}. The first tree, with one question, splits the residuals at x = {num(hand.threshold, 3)}:</>)}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Le premier arbre à la main", "The first tree by hand")}>
                <thead><tr><td /><th scope="col">{tr("à gauche", "left")}</th><th scope="col">{tr("à droite", "right")}</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("points", "points")}</th>{hand.sides.map((s, i) => <td key={i}>{s.length}</td>)}</tr>
                  <tr><th scope="row">{tr("somme des restes", "sum of the residuals")}</th>{hand.sides.map((s, i) => <td key={i}>{num(s.reduce((a, b) => a + b, 0), 3)}</td>)}</tr>
                  <tr><th scope="row">{tr("valeur de la feuille", "leaf value")}</th>{[0, 1].map((i) => <td key={i}>{num(treeValue(hand.tree, hand.threshold + (i === 0 ? -1e-6 : 1e-6)), 4)}</td>)}</tr>
                </tbody>
              </table>
            </div>
            <p>{tr(<>Le gain de cette coupe vaut {num(hand.gain, 2)}. Avec λ = {num(lambda, 1)}, chaque feuille est la somme des restes divisée par le nombre de points plus λ.</>,
              <>The gain of this split is {num(hand.gain, 2)}. With λ = {num(lambda, 1)}, each leaf is the sum of the residuals divided by the number of points plus λ.</>)}</p>
            <p>{tr(<>Côté AdaBoost, les {rows.length} points commencent avec le même poids, {num(1 / rows.length, 5)} :</>,
              <>On the AdaBoost side, the {rows.length} points start with the same weight, {num(1 / rows.length, 5)}:</>)}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("La première souche d’AdaBoost", "AdaBoost’s first stump")}>
                <tbody>
                  <tr><th scope="row">{tr("Erreur pondérée e", "Weighted error e")}</th><td>{percent(first.error)}</td></tr>
                  <tr><th scope="row">{tr("Voix α = ½ ln((1 − e) / e)", "Say α = ½ ln((1 − e) / e)")}</th><td>{num(first.alpha, 3)}</td></tr>
                  <tr><th scope="row">{tr("Nouveau poids d’un point raté", "New weight of a missed point")}</th><td>{num(ada.weights[1][missed], 5)}</td></tr>
                  <tr><th scope="row">{tr("Nouveau poids d’un point réussi", "New weight of a correct point")}</th><td>{num(ada.weights[1][hit], 5)}</td></tr>
                </tbody>
              </table>
            </div>
            <p>{tr("Les poids des points ratés sont multipliés par exp(α), les autres par exp(−α), puis tous sont ramenés à une somme de 1 : les points ratés pèsent alors la moitié du total.", "The weights of the missed points are multiplied by exp(α), the others by exp(−α), then all are scaled back to a sum of 1: the missed points then weigh half of the total.")}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("Ajouter des arbres à une forêt ne la fait pas surapprendre ; en ajouter à un boosting, si. Des étiquettes fausses attirent AdaBoost, qui leur donne de plus en plus de poids. Et comme tout modèle fait d’arbres, un boosting ne prolonge aucune tendance au-delà des données vues.", "Adding trees to a forest does not make it overfit; adding them to a boosting model does. Wrong labels attract AdaBoost, which gives them more and more weight. And like any model made of trees, boosting extends no trend beyond the data it has seen.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
