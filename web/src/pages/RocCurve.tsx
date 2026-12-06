import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { ResultCard } from "../components/lab/ResultCard";
import { CostChart, RocChart } from "../components/lab/rocCharts";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, MUTED, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { COSTS, rocRun, ROC_CHALLENGES, TEST_SIZES, type RocChallenge, type RocKnobs } from "../lib/challenges/roc";
import { auc, cheapest, clients, costThreshold, countsAt, POPULATION, rankAuc, rocCurve, scored, SEPARATION, totalCost } from "../lib/demos/roc";
import { num, percentOf } from "../lib/format";
import { rankingReading, thresholdCostReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LOCALE, tr } from "../lib/i18n";

const PARTS = [{ id: "roc", name: tr("La courbe ROC", "The ROC curve") }, { id: "cost", name: tr("Le seuil et le coût", "Threshold and cost") }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  roc: tr("Éloignez ou rapprochez les bons et les mauvais payeurs, puis déplacez le seuil : le point glisse le long de la courbe.",
    "Pull the good and the bad payers apart or push them together, then move the threshold: the dot slides along the curve."),
  cost: tr("Un défaut manqué coûte plus cher qu’un bon client refusé. Déplacez le seuil et regardez le coût total.",
    "A missed default costs more than a good client turned away. Move the threshold and watch the total cost."),
};
const THRESHOLDS = [0.8, 0.5, 0.3, 1 / 6, 0.1];

const percent = (v: number, digits = 1) => percentOf(v, digits);
const grouped = (v: number) => num(v, 0);

const RocLegend = ({ others = false, dot = true }: { others?: boolean; dot?: boolean }): JSX.Element => (
  <div className="legend">
    <span><i style={{ background: CORAL }} /><b>{tr("courbe ROC : l’aire sous la courbe est l’AUC", "ROC curve: the area under the curve is the AUC")}</b></span>
    <span><i style={{ background: MUTED }} /><b>{tr(`au hasard (pointillés), AUC ${num(0.5, 1)}`, `random guessing (dashed), AUC ${num(0.5, 1)}`)}</b></span>
    {others && <span><i style={{ background: AMBER }} /><b>{tr("la même courbe sur d’autres échantillons de test", "the same curve on other test samples")}</b></span>}
    {dot && <span><i style={{ background: TEXT }} /><b>{tr("le seuil choisi", "the chosen threshold")}</b></span>}
  </div>
);

/** The chart of a challenge: the curve it judges, and the dot or the other samples that it adds. */
function Challenged({ challenge, knobs }: { challenge: RocChallenge; knobs: RocKnobs }): JSX.Element {
  const run = rocRun(challenge.id, knobs);
  return (
    <>
      <RocChart main={run.main} others={run.others} dot={run.dot} />
      <RocLegend others={run.others.length > 0} dot={run.dot !== null} />
    </>
  );
}

export default function RocCurve(): JSX.Element {
  useDocumentTitle(tr("Atlas — Courbe ROC et AUC", "Atlas — ROC curve and AUC"));

  const [part, setPart] = useState<Part>("roc");
  const [separation, setSeparation] = useState(SEPARATION.start);
  const [threshold, setThreshold] = useState(0.5);
  const [ratio, setRatio] = useState(COSTS.missed);
  const [broken, setBroken] = useState(() => untouched(ROC_CHALLENGES));

  const sample = useMemo(() => scored(clients(POPULATION.seed, POPULATION.n, separation, POPULATION.rate)), [separation]);
  const curve = useMemo(() => rocCurve(sample), [sample]);
  const area = useMemo(() => auc(curve), [curve]);
  const pairs = useMemo(() => rankAuc(sample), [sample]);
  const cheap = useMemo(() => cheapest(sample, ratio, COSTS.refused), [sample, ratio]);
  const at = countsAt(sample, threshold);
  const rule = costThreshold(ratio, COSTS.refused);
  const cost = totalCost(at, ratio, COSTS.refused);
  const defaults = at.tp + at.fn;

  const reset = () => {
    setSeparation(SEPARATION.start);
    setThreshold(0.5);
    setRatio(COSTS.missed);
  };

  const thresholdSlider = (
    <Slider question={tr("À partir de quelle probabilité refuser le client ?", "From what probability to turn the client away?")} value={threshold} output={num(threshold, 2)} min={0.02} max={0.98} step={0.01}
      ends={[tr("refuser souvent", "often"), tr("rarement", "rarely")]} onChange={setThreshold} />
  );

  return (
    <ThreeMoments to="/courbe-roc" title={tr("Courbe ROC et AUC", "ROC curve and AUC")}
      lead={tr("Un modèle de crédit classe des clients du plus risqué au moins risqué. Tracez la courbe ROC, lisez l’AUC, puis choisissez le seuil d’après ce que coûte chaque erreur.",
        "A credit model ranks clients from the riskiest to the least risky. Draw the ROC curve, read the AUC, then choose the threshold from what each error costs.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]}
          result={part === "roc" ? (
            <ResultCard headline={["AUC", num(area, 3)]} reading={rankingReading(area)}
              figures={[
                [tr("Défauts détectés (rappel)", "Defaults caught (recall)"), percent(at.recall)],
                [tr("Bons clients refusés", "Good clients turned away"), percent(at.falsePositiveRate)],
                [tr("Exactitude", "Accuracy"), percent(at.accuracy)],
                [tr("Sans jamais refuser", "Never turning anyone away"), percent(at.baseline)],
              ]} />
          ) : (
            <ResultCard headline={[tr("Coût total", "Total cost"), grouped(cost)]} reading={thresholdCostReading({ threshold, rule, cost, cheapest: cheap.cost })}
              figures={[
                [tr("Seuil selon les coûts", "Threshold from the costs"), num(rule, 2)],
                [tr("Coût minimal sur ces clients", "Minimum cost on these clients"), grouped(cheap.cost)],
                [tr("Coût sans jamais refuser", "Cost of never turning anyone away"), grouped(ratio * defaults)],
                [tr("Défauts détectés (rappel)", "Defaults caught (recall)"), percent(at.recall)],
                [tr("Bons clients refusés", "Good clients turned away"), percent(at.falsePositiveRate)],
              ]} />
          )}
          controls={part === "roc" ? (
            <>
              <Slider question={tr("À quel point les défauts se distinguent-ils des bons clients ?", "How far apart are the defaults and the good clients?")} value={separation} output={num(separation, 2)} min={SEPARATION.min} max={SEPARATION.max} step={0.05}
                ends={[tr("à peine", "barely"), tr("nettement", "clearly")]} onChange={setSeparation} />
              {thresholdSlider}
              <div className="control-block row">
                <button type="button" className="btn small" onClick={reset}>{tr("Remettre les réglages", "Reset the settings")}</button>
              </div>
            </>
          ) : (
            <>
              <Slider question={tr("Un défaut manqué coûte combien de bons clients refusés ?", "A missed default costs how many good clients turned away?")} value={ratio} output={tr(`${num(ratio, 1)} pour 1`, `${num(ratio, 1)} to 1`)} min={1} max={10} step={0.5}
                ends={[tr("autant", "as many"), tr("dix fois plus", "ten times more")]} onChange={setRatio} />
              {thresholdSlider}
            </>
          )}>
          {part === "roc" ? (
            <>
              <RocChart main={curve} dot={{ fpr: at.falsePositiveRate, tpr: at.recall }} />
              <RocLegend />
              <p className="muted small-text">{tr(`${POPULATION.n.toLocaleString(LOCALE)} clients simulés, dont ${percent(POPULATION.rate, 0)} font défaut. Chaque point de la courbe est un seuil.`,
                `${POPULATION.n.toLocaleString(LOCALE)} simulated clients, of whom ${percent(POPULATION.rate, 0)} default. Each point on the curve is a threshold.`)}</p>
            </>
          ) : (
            <>
              <p className="hint">{tr("Cliquez pour choisir le seuil.", "Click to choose the threshold.")}</p>
              <CostChart clients={sample} missed={ratio} refused={COSTS.refused} threshold={threshold} rule={rule} onSelect={setThreshold} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>{tr("coût total à chaque seuil", "total cost at each threshold")}</b></span>
                <span><i style={{ background: MINT }} /><b>{tr("seuil des coûts, cFP / (cFP + cFN)", "cost threshold, cFP / (cFP + cFN)")}</b></span>
                <span><i style={{ background: TEXT }} /><b>{tr("votre seuil", "your threshold")}</b></span>
                <span><i style={{ background: MUTED }} /><b>{tr("ne jamais refuser : tous les défauts sont manqués", "never turn anyone away: every default is missed")}</b></span>
              </div>
              <h3>{tr(`Les décisions au seuil ${num(threshold, 2)}`, `Decisions at threshold ${num(threshold, 2)}`)}</h3>
              <div className="panel hand">
                <table aria-label={tr("Matrice de confusion", "Confusion matrix")}>
                  <thead><tr><td /><th scope="col">{tr("client refusé", "client turned away")}</th><th scope="col">{tr("client accepté", "client accepted")}</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">{tr("défaut", "default")}</th><td>{grouped(at.tp)} {tr("détectés", "caught")}</td><td>{grouped(at.fn)} {tr("manqués", "missed")}</td></tr>
                    <tr><th scope="row">{tr("pas de défaut", "no default")}</th><td>{grouped(at.fp)} {tr("refusés à tort", "wrongly turned away")}</td><td>{grouped(at.tn)} {tr("acceptés à raison", "rightly accepted")}</td></tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={ROC_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("threshold") && (
                <Slider question={tr("À partir de quelle probabilité refuser le client ?", "From what probability to turn the client away?")} value={knobs.threshold} output={num(knobs.threshold, 2)} min={0.02} max={0.98} step={0.01}
                  ends={[tr("refuser souvent", "often"), tr("rarement", "rarely")]} onChange={(next) => set({ threshold: next })} />
              )}
              {challenge.offers.includes("leak") && (
                <Choice question={tr("Quelles informations le modèle reçoit-il ?", "What information does the model get?")} value={knobs.leak}
                  options={[[true, tr("avec le retard de paiement observé après coup", "with the payment delay observed afterwards")], [false, tr("seulement ce qui est connu à l’octroi", "only what is known at approval")]]} onChange={(leak) => set({ leak })} />
              )}
              {challenge.offers.includes("testSize") && (
                <Slider question={tr("Combien de clients dans chaque échantillon de test ?", "How many clients in each test sample?")} value={knobs.testSize} output={String(knobs.testSize)} min={TEST_SIZES.min} max={TEST_SIZES.max} step={TEST_SIZES.step}
                  ends={[tr("peu", "few"), tr("beaucoup", "many")]} onChange={(testSize) => set({ testSize })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "La matrice de confusion compte les défauts détectés ou manqués et les bons clients refusés ou acceptés : l’exactitude seule cache les défauts manqués.",
            "Le seuil se déduit des coûts : refuser le client si p̂ > cFP / (cFP + cFN).",
            "La courbe ROC trace le rappel contre le taux de faux positifs, pour tous les seuils. L’AUC est l’aire sous cette courbe.",
            "L’AUC juge le classement, quel que soit le seuil, et ne dit rien des coûts. Un AUC proche de 1 est suspect, et sur un petit test il change d’un échantillon à l’autre.",
          ], [
            "The confusion matrix counts the defaults caught or missed and the good clients turned away or accepted: accuracy alone hides the missed defaults.",
            "The threshold follows from the costs: turn the client away if p̂ > cFP / (cFP + cFN).",
            "The ROC curve plots recall against the false positive rate, for every threshold. The AUC is the area under this curve.",
            "The AUC judges the ranking, whatever the threshold, and says nothing about costs. An AUC close to 1 is suspect, and on a small test it changes from one sample to the next.",
          ])}
          source={tr(<>Source : Introduction to Machine Learning, séance 5, partie G. Clients simulés (un score de risque décalé pour les défauts, transformé en probabilité par une régression logistique), ce ne sont pas les données de crédit du cours. Calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/regression-logistique">Voir aussi la régression logistique</Link></>,
          <>Source: Introduction to Machine Learning, session 5, part G. Simulated clients (a risk score shifted for the defaults, turned into a probability by a logistic regression), not the course’s credit data. Computed in JavaScript in your browser.{" "}
            <Link to="/regression-logistique">See also logistic regression</Link></>)}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Un modèle donne à chaque client une probabilité de défaut. Pour décider, il faut un seuil : au-dessus, on refuse le client. À chaque seuil, les clients tombent dans quatre cases : défauts détectés ou manqués, bons clients refusés à tort ou acceptés à raison.",
              "A model gives each client a probability of default. To decide, you need a threshold: above it, the client is turned away. At each threshold, clients fall into four boxes: defaults caught or missed, good clients wrongly turned away or rightly accepted.")}</p>
            <p>{tr("Baisser le seuil détecte plus de défauts, mais refuse plus de bons clients. La courbe ROC montre ce compromis pour tous les seuils d’un coup : en bas à gauche on ne refuse personne, en haut à droite on refuse tout le monde.",
              "Lowering the threshold catches more defaults, but turns away more good clients. The ROC curve shows this trade-off for all thresholds at once: at the bottom left nobody is turned away, at the top right everybody is.")}</p>
            <p>{tr(`L’AUC est l’aire sous la courbe. Elle se lit comme une probabilité : celle qu’un client qui fait défaut reçoive un score plus élevé qu’un bon client tiré au hasard. ${num(0.5, 1)} : pas mieux que le hasard. 1 : classement parfait. Elle juge le classement, pas les coûts : le seuil, lui, se choisit avec les coûts.`,
              `The AUC is the area under the curve. It reads as a probability: that of a client who defaults getting a higher score than a good client drawn at random. ${num(0.5, 1)}: no better than chance. 1: a perfect ranking. It judges the ranking, not the costs: the threshold is chosen with the costs.`)}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={tr(<>rappel = VP / (VP + FN)</>, <>recall = TP / (TP + FN)</>)} name={tr("défauts détectés", "defaults caught")} value={percent(at.recall)} color={CORAL} />
              <span>,</span>
              <Term expr={tr(<>faux positifs = FP / (FP + VN)</>, <>false positives = FP / (FP + TN)</>)} name={tr("bons clients refusés", "good clients turned away")} value={percent(at.falsePositiveRate)} color={AMBER} />
              <span>,</span>
              <Term expr={tr(<>seuil = cFP / (cFP + cFN)</>, <>threshold = cFP / (cFP + cFN)</>)} name={tr(`pour cFN = ${num(ratio, 1)} cFP`, `for cFN = ${num(ratio, 1)} cFP`)} value={num(rule, 3)} color={MINT} />
            </div>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
            <p>{tr(<>Au seuil {num(threshold, 2)}, avec un défaut manqué qui coûte {num(ratio, 1)} fois un bon client refusé :</>, <>At threshold {num(threshold, 2)}, with a missed default costing {num(ratio, 1)} times a good client turned away:</>)}</p>
            <div className="panel hand">
              <table aria-label={tr("Calcul à partir de la matrice de confusion", "Calculation from the confusion matrix")}>
                <thead><tr><th scope="col">{tr("Quantité", "Quantity")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("valeur", "value")}</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("Rappel", "Recall")}</th><td>{grouped(at.tp)} / ({grouped(at.tp)} + {grouped(at.fn)})</td><td>{percent(at.recall)}</td></tr>
                  <tr><th scope="row">{tr("Taux de faux positifs", "False positive rate")}</th><td>{grouped(at.fp)} / ({grouped(at.fp)} + {grouped(at.tn)})</td><td>{percent(at.falsePositiveRate)}</td></tr>
                  <tr><th scope="row">{tr("Exactitude", "Accuracy")}</th><td>({grouped(at.tp)} + {grouped(at.tn)}) / {grouped(sample.length)}</td><td>{percent(at.accuracy)}</td></tr>
                  <tr><th scope="row">{tr("Coût total", "Total cost")}</th><td>{num(ratio, 1)} × {grouped(at.fn)} + 1 × {grouped(at.fp)}</td><td>{grouped(cost)}</td></tr>
                </tbody>
              </table>
            </div>
            <p>{tr("Chaque ligne de ce tableau est un point de la courbe ROC : en déplaçant le seuil de 1 vers 0, on part de (0 ; 0) et on arrive à (1 ; 1).", "Each row of this table is a point on the ROC curve: moving the threshold from 1 down to 0, we start at (0, 0) and end at (1, 1).")}</p>
            <div className="panel hand">
              <table aria-label={tr("Points de la courbe ROC", "Points of the ROC curve")}>
                <thead><tr><th scope="col">{tr("Seuil", "Threshold")}</th><th scope="col">{tr("faux positifs (abscisse)", "false positives (x)")}</th><th scope="col">{tr("rappel (ordonnée)", "recall (y)")}</th></tr></thead>
                <tbody>
                  {THRESHOLDS.map((t) => {
                    const c = countsAt(sample, t);
                    return <tr key={t}><th scope="row">{num(t, 2)}</th><td>{percent(c.falsePositiveRate)}</td><td>{percent(c.recall)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            <p>{tr("Deux calculs de l’AUC, qui donnent le même nombre :", "Two ways to compute the AUC, which give the same number:")}</p>
            <div className="panel hand">
              <table aria-label={tr("Deux calculs de l’AUC", "Two ways to compute the AUC")}>
                <tbody>
                  <tr><th scope="row">{tr("Aire sous la courbe, par trapèzes", "Area under the curve, by trapezoids")}</th><td>{num(area, 4)}</td></tr>
                  <tr><th scope="row">{tr("Paires (défaut, bon client) bien classées, une égalité comptant pour la moitié", "Pairs (default, good client) ranked correctly, a tie counting for half")}</th><td>{num(pairs, 4)}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("Un AUC de 1,000 vient presque toujours d’une fuite : une variable connue seulement après coup, ou des données d’entraînement mélangées au test. Et un AUC calculé sur un seul petit échantillon de test peut varier de plusieurs centièmes : on le rapporte avec sa dispersion, sur l’échantillon de test seulement.", "An AUC of 1.000 almost always comes from a leak: a feature known only afterwards, or training data mixed into the test. And an AUC computed on a single small test sample can vary by several hundredths: report it with its spread, on the test sample only.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
