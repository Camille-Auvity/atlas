import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { VoteChart } from "../components/lab/boostCharts";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { BOOST_CHALLENGES, CURVE, DISKS, FLIPPED, RETOUCH_TREES, ROUNDS } from "../lib/challenges/boosting";
import { adaBoost, adaErrors, boost, diskPoints, errorsByRound, NOISE, vote } from "../lib/demos/boosting";
import { num, tiny } from "../lib/format";
import { tr } from "../lib/i18n";
import { adaReading, boostReading, retouchReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { BoostingLesson } from "./boosting/Lesson";
import { BoostingMemo } from "./boosting/Memo";
import {
  ASK, count, DEFAULTS, DEPTH_Q, ETA_ENDS, ETA_Q, GAMMA_ENDS, GAMMA_Q, KEEP_STUMPS_Q, KEEP_TREES_Q, LABELS_Q, LAMBDA_ENDS, LAMBDA_Q, MOST_STUMPS, MOST_TREES, PARTS, percent,
  retouch, STUMP_STOPS, TREE_STOPS, type Part,
} from "./boosting/settings";
import { Challenged, Residuals, Retouched, VoteLegend } from "./boosting/views";
import { dmath } from "../lib/dmath";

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

  // AdaBoost on a disk.
  const rows = useMemo(() => diskPoints(2, DISKS.n, flip), [flip]);
  const ada = useMemo(() => adaBoost(rows, MOST_STUMPS), [rows]);
  const votes = useMemo(() => adaErrors(ada, rows, diskPoints(9, DISKS.test, flip)), [ada, rows, flip]);
  const used = Math.min(STUMP_STOPS[stumps.step - 1], ada.stumps.length);
  const lastStump = used > 0 ? ada.stumps[used - 1] : null;

  // XGBoost's two settings.
  const shaped = retouch(lambda, gamma);
  const plain = retouch(0, 0);

  const result = part === "trees" ? (
    <ResultCard headline={[tr("Erreur sur de nouveaux points", "Error on new points"), num(errors[added].test, 3)]}
      reading={boostReading({ count: added, best, error: errors[added].test, lowest: errors[best].test })}
      figures={[
        [tr("Sur l’entraînement", "On training"), tiny(errors[added].train)],
        [tr("Meilleur nombre d’arbres", "Best number of trees"), String(best)],
        [tr("Le bruit seul", "The noise alone"), num(dmath.pow(NOISE, 2), 3)],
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
    <FicheLayers to="/boosting" title="Boosting" minutes={16}
      lead={tr("Des arbres minuscules, ajoutés un à un, chacun chargé de corriger les précédents. C’est le principe d’AdaBoost, du gradient boosting et de XGBoost.",
        "Tiny trees, added one by one, each in charge of correcting the previous ones. This is the principle behind AdaBoost, gradient boosting and XGBoost.")}
      goals={[
        tr("comprendre le boosting : un arbre minuscule de plus, chargé de corriger les restes des précédents ;", "understand boosting: one more tiny tree, in charge of correcting the residuals of the previous ones;"),
        tr("régler la part gardée de chaque arbre (η), et voir pourquoi trop d’arbres surapprennent ;", "set the share kept of each tree (η), and see why too many trees overfit;"),
        tr("distinguer AdaBoost, qui pèse les points, et XGBoost, qui retouche les feuilles et refuse les coupes inutiles.", "tell AdaBoost, which weighs the points, from XGBoost, which adjusts the leaves and refuses useless splits."),
      ]}
      needs={[{ to: "/arbre-de-decision", name: tr("Arbre de décision", "Decision tree") }, { to: "/foret-aleatoire", name: tr("Forêt aléatoire", "Random forest") }]}
      lesson={(go) => <BoostingLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result}
          controls={part === "trees" ? (
            <>
              <Slider question={ETA_Q} value={eta} output={num(eta, 2)} min={0.05} max={1} step={0.05} ends={ETA_ENDS} onChange={(next) => { setEta(next); trees.stop(); }} />
              <Choice question={DEPTH_Q} value={depth} options={[[1, "1"], [2, "2"], [3, "3"]]} onChange={(next) => { setDepth(next); trees.stop(); }} />
            </>
          ) : part === "ada" ? (
            <Choice question={LABELS_Q} value={flip} options={[[0, tr("toutes justes", "all right")], [FLIPPED, tr("une sur cinq fausse", "one in five wrong")]]} onChange={(next) => { setFlip(next); stumps.stop(); }} />
          ) : (
            <>
              <Slider question={LAMBDA_Q} value={lambda} output={num(lambda, 1)} min={0} max={10} step={0.5} ends={LAMBDA_ENDS} onChange={setLambda} />
              <Slider question={GAMMA_Q} value={gamma} output={num(gamma, 2)} min={0} max={2} step={0.05} ends={GAMMA_ENDS} onChange={setGamma} />
            </>
          )}>
          {part === "trees" ? (
            <>
              <Residuals model={model} added={added} eta={eta} />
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
              <Retouched model={shaped.model} />
              <p className="muted small-text">{tr(`${RETOUCH_TREES} arbres d’au plus 3 questions d’affilée, η = ${num(0.3, 1)}. Une coupe est gardée si son gain dépasse γ, ou si elle en ouvre une qui le dépasse.`,
                `${RETOUCH_TREES} trees of at most 3 questions in a row, η = ${num(0.3, 1)}. A split is kept if its gain exceeds γ, or if it opens one that does.`)}</p>
            </>
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={BOOST_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("trees") && (
                <Slider question={KEEP_TREES_Q} value={knobs.trees} output={String(knobs.trees)} min={1} max={ROUNDS.max}
                  ends={[tr("un seul", "just one"), tr("des centaines", "hundreds")]} onChange={(next) => set({ trees: next })} />
              )}
              {challenge.offers.includes("gamma") && (
                <Slider question={GAMMA_Q} value={knobs.gamma} output={num(knobs.gamma, 2)} min={0} max={2} step={0.05} ends={GAMMA_ENDS} onChange={(next) => set({ gamma: next })} />
              )}
              {challenge.offers.includes("lambda") && (
                <Slider question={LAMBDA_Q} value={knobs.lambda} output={num(knobs.lambda, 1)} min={0} max={10} step={0.5} ends={LAMBDA_ENDS} onChange={(next) => set({ lambda: next })} />
              )}
              {challenge.offers.includes("rounds") && (
                <Slider question={KEEP_STUMPS_Q} value={knobs.rounds} output={String(knobs.rounds)} min={ROUNDS.min} max={ROUNDS.max}
                  ends={[tr("une seule", "just one"), tr("des centaines", "hundreds")]} onChange={(next) => set({ rounds: next })} />
              )}
            </>
          )} />
      )}
      memo={() => <BoostingMemo />} />
  );
}
