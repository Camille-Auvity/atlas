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
import { fr } from "../lib/format";
import { rankingReading, thresholdCostReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "roc", name: "La courbe ROC" }, { id: "cost", name: "Le seuil et le coût" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  roc: "Éloignez ou rapprochez les bons et les mauvais payeurs, puis déplacez le seuil : le point glisse le long de la courbe.",
  cost: "Un défaut manqué coûte plus cher qu’un bon client refusé. Déplacez le seuil et regardez le coût total.",
};
const THRESHOLDS = [0.8, 0.5, 0.3, 1 / 6, 0.1];

const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
const grouped = (v: number) => fr(v, 0);

const RocLegend = ({ others = false, dot = true }: { others?: boolean; dot?: boolean }): JSX.Element => (
  <div className="legend">
    <span><i style={{ background: CORAL }} /><b>courbe ROC : l’aire sous la courbe est l’AUC</b></span>
    <span><i style={{ background: MUTED }} /><b>au hasard (pointillés), AUC 0,5</b></span>
    {others && <span><i style={{ background: AMBER }} /><b>la même courbe sur d’autres échantillons de test</b></span>}
    {dot && <span><i style={{ background: TEXT }} /><b>le seuil choisi</b></span>}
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
  useDocumentTitle("Atlas — Courbe ROC et AUC");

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
    <Slider question="À partir de quelle probabilité refuser le client ?" value={threshold} output={fr(threshold, 2)} min={0.02} max={0.98} step={0.01}
      ends={["refuser souvent", "rarement"]} onChange={setThreshold} />
  );

  return (
    <ThreeMoments to="/courbe-roc" title="Courbe ROC et AUC"
      lead="Un modèle de crédit classe des clients du plus risqué au moins risqué. Tracez la courbe ROC, lisez l’AUC, puis choisissez le seuil d’après ce que coûte chaque erreur."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]}
          result={part === "roc" ? (
            <ResultCard headline={["AUC", fr(area, 3)]} reading={rankingReading(area)}
              figures={[
                ["Défauts détectés (rappel)", percent(at.recall)],
                ["Bons clients refusés", percent(at.falsePositiveRate)],
                ["Exactitude", percent(at.accuracy)],
                ["Sans jamais refuser", percent(at.baseline)],
              ]} />
          ) : (
            <ResultCard headline={["Coût total", grouped(cost)]} reading={thresholdCostReading({ threshold, rule, cost, cheapest: cheap.cost })}
              figures={[
                ["Seuil selon les coûts", fr(rule, 2)],
                ["Coût minimal sur ces clients", grouped(cheap.cost)],
                ["Coût sans jamais refuser", grouped(ratio * defaults)],
                ["Défauts détectés (rappel)", percent(at.recall)],
                ["Bons clients refusés", percent(at.falsePositiveRate)],
              ]} />
          )}
          controls={part === "roc" ? (
            <>
              <Slider question="À quel point les défauts se distinguent-ils des bons clients ?" value={separation} output={fr(separation, 2)} min={SEPARATION.min} max={SEPARATION.max} step={0.05}
                ends={["à peine", "nettement"]} onChange={setSeparation} />
              {thresholdSlider}
              <div className="control-block row">
                <button type="button" className="btn small" onClick={reset}>Remettre les réglages</button>
              </div>
            </>
          ) : (
            <>
              <Slider question="Un défaut manqué coûte combien de bons clients refusés ?" value={ratio} output={`${fr(ratio, 1)} pour 1`} min={1} max={10} step={0.5}
                ends={["autant", "dix fois plus"]} onChange={setRatio} />
              {thresholdSlider}
            </>
          )}>
          {part === "roc" ? (
            <>
              <RocChart main={curve} dot={{ fpr: at.falsePositiveRate, tpr: at.recall }} />
              <RocLegend />
              <p className="muted small-text">{POPULATION.n.toLocaleString("fr-FR")} clients simulés, dont {percent(POPULATION.rate, 0)} font défaut. Chaque point de la courbe est un seuil.</p>
            </>
          ) : (
            <>
              <p className="hint">Cliquez pour choisir le seuil.</p>
              <CostChart clients={sample} missed={ratio} refused={COSTS.refused} threshold={threshold} rule={rule} onSelect={setThreshold} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>coût total à chaque seuil</b></span>
                <span><i style={{ background: MINT }} /><b>seuil des coûts, cFP / (cFP + cFN)</b></span>
                <span><i style={{ background: TEXT }} /><b>votre seuil</b></span>
                <span><i style={{ background: MUTED }} /><b>ne jamais refuser : tous les défauts sont manqués</b></span>
              </div>
              <h3>Les décisions au seuil {fr(threshold, 2)}</h3>
              <div className="panel hand">
                <table aria-label="Matrice de confusion">
                  <thead><tr><td /><th scope="col">client refusé</th><th scope="col">client accepté</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">défaut</th><td>{grouped(at.tp)} détectés</td><td>{grouped(at.fn)} manqués</td></tr>
                    <tr><th scope="row">pas de défaut</th><td>{grouped(at.fp)} refusés à tort</td><td>{grouped(at.tn)} acceptés à raison</td></tr>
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
                <Slider question="À partir de quelle probabilité refuser le client ?" value={knobs.threshold} output={fr(knobs.threshold, 2)} min={0.02} max={0.98} step={0.01}
                  ends={["refuser souvent", "rarement"]} onChange={(next) => set({ threshold: next })} />
              )}
              {challenge.offers.includes("leak") && (
                <Choice question="Quelles informations le modèle reçoit-il ?" value={knobs.leak}
                  options={[[true, "avec le retard de paiement observé après coup"], [false, "seulement ce qui est connu à l’octroi"]]} onChange={(leak) => set({ leak })} />
              )}
              {challenge.offers.includes("testSize") && (
                <Slider question="Combien de clients dans chaque échantillon de test ?" value={knobs.testSize} output={String(knobs.testSize)} min={TEST_SIZES.min} max={TEST_SIZES.max} step={TEST_SIZES.step}
                  ends={["peu", "beaucoup"]} onChange={(testSize) => set({ testSize })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "La matrice de confusion compte les défauts détectés ou manqués et les bons clients refusés ou acceptés : l’exactitude seule cache les défauts manqués.",
            "Le seuil se déduit des coûts : refuser le client si p̂ > cFP / (cFP + cFN).",
            "La courbe ROC trace le rappel contre le taux de faux positifs, pour tous les seuils. L’AUC est l’aire sous cette courbe.",
            "L’AUC juge le classement, quel que soit le seuil, et ne dit rien des coûts. Un AUC proche de 1 est suspect, et sur un petit test il change d’un échantillon à l’autre.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 5, partie G. Clients simulés (un score de risque décalé pour les défauts, transformé en probabilité par une régression logistique), ce ne sont pas les données de crédit du cours. Calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/regression-logistique">Voir aussi la régression logistique</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Un modèle donne à chaque client une probabilité de défaut. Pour décider, il faut un seuil : au-dessus, on refuse le client. À chaque seuil, les clients tombent dans quatre cases : défauts détectés ou manqués, bons clients refusés à tort ou acceptés à raison.</p>
            <p>Baisser le seuil détecte plus de défauts, mais refuse plus de bons clients. La courbe ROC montre ce compromis pour tous les seuils d’un coup : en bas à gauche on ne refuse personne, en haut à droite on refuse tout le monde.</p>
            <p>L’AUC est l’aire sous la courbe. Elle se lit comme une probabilité : celle qu’un client qui fait défaut reçoive un score plus élevé qu’un bon client tiré au hasard. 0,5 : pas mieux que le hasard. 1 : classement parfait. Elle juge le classement, pas les coûts : le seuil, lui, se choisit avec les coûts.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>rappel = VP / (VP + FN)</>} name="défauts détectés" value={percent(at.recall)} color={CORAL} />
              <span>,</span>
              <Term expr={<>faux positifs = FP / (FP + VN)</>} name="bons clients refusés" value={percent(at.falsePositiveRate)} color={AMBER} />
              <span>,</span>
              <Term expr={<>seuil = cFP / (cFP + cFN)</>} name={`pour cFN = ${fr(ratio, 1)} cFP`} value={fr(rule, 3)} color={MINT} />
            </div>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Au seuil {fr(threshold, 2)}, avec un défaut manqué qui coûte {fr(ratio, 1)} fois un bon client refusé :</p>
            <div className="panel hand">
              <table aria-label="Calcul à partir de la matrice de confusion">
                <thead><tr><th scope="col">Quantité</th><th scope="col">calcul</th><th scope="col">valeur</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Rappel</th><td>{grouped(at.tp)} / ({grouped(at.tp)} + {grouped(at.fn)})</td><td>{percent(at.recall)}</td></tr>
                  <tr><th scope="row">Taux de faux positifs</th><td>{grouped(at.fp)} / ({grouped(at.fp)} + {grouped(at.tn)})</td><td>{percent(at.falsePositiveRate)}</td></tr>
                  <tr><th scope="row">Exactitude</th><td>({grouped(at.tp)} + {grouped(at.tn)}) / {grouped(sample.length)}</td><td>{percent(at.accuracy)}</td></tr>
                  <tr><th scope="row">Coût total</th><td>{fr(ratio, 1)} × {grouped(at.fn)} + 1 × {grouped(at.fp)}</td><td>{grouped(cost)}</td></tr>
                </tbody>
              </table>
            </div>
            <p>Chaque ligne de ce tableau est un point de la courbe ROC : en déplaçant le seuil de 1 vers 0, on part de (0 ; 0) et on arrive à (1 ; 1).</p>
            <div className="panel hand">
              <table aria-label="Points de la courbe ROC">
                <thead><tr><th scope="col">Seuil</th><th scope="col">faux positifs (abscisse)</th><th scope="col">rappel (ordonnée)</th></tr></thead>
                <tbody>
                  {THRESHOLDS.map((t) => {
                    const c = countsAt(sample, t);
                    return <tr key={t}><th scope="row">{fr(t, 2)}</th><td>{percent(c.falsePositiveRate)}</td><td>{percent(c.recall)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            <p>Deux calculs de l’AUC, qui donnent le même nombre :</p>
            <div className="panel hand">
              <table aria-label="Deux calculs de l’AUC">
                <tbody>
                  <tr><th scope="row">Aire sous la courbe, par trapèzes</th><td>{fr(area, 4)}</td></tr>
                  <tr><th scope="row">Paires (défaut, bon client) bien classées, une égalité comptant pour la moitié</th><td>{fr(pairs, 4)}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Un AUC de 1,000 vient presque toujours d’une fuite : une variable connue seulement après coup, ou des données d’entraînement mélangées au test. Et un AUC calculé sur un seul petit échantillon de test peut varier de plusieurs centièmes : on le rapporte avec sa dispersion, sur l’échantillon de test seulement.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
