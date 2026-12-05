import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { PrChart, ScoreChart } from "../components/lab/prCharts";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, MUTED, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { PORTFOLIO, PRECISION_CHALLENGES, precisionRun, type PrecisionChallenge, type PrecisionKnobs } from "../lib/challenges/precision";
import { COURSE_MATRIX } from "../lib/demos/confusion";
import { bestF1, evaluation, f1, f1FromCells, prCurve, precisionFromRates } from "../lib/demos/precision";
import { countsAt, POPULATION, rates, type Cells } from "../lib/demos/roc";
import { fr } from "../lib/format";
import { f1Reading, flaggedReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "cells", name: "Les quatre cases" }, { id: "curve", name: "Précision contre rappel" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  cells: "Déplacez le seuil : à sa droite, les clients sont refusés. Regardez la précision, le rappel et le F1 bouger.",
  curve: "Rendez les défauts plus rares sans toucher au modèle, et regardez ce que devient la précision.",
};
const SHARES = [0.5, POPULATION.rate, 0.05, 0.01];
const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
const count = (v: number) => fr(v, 0);
const PALE = 0.35;

/** The legend of the score chart, which also counts the four cells of the confusion matrix. */
const ScoreLegend = ({ cells }: { cells: Cells }): JSX.Element => (
  <div className="legend" role="group" aria-label="Les quatre cases au seuil choisi">
    {([
      [CORAL, 1, `${count(cells.tp)} défauts détectés (vrais positifs)`],
      [CORAL, PALE, `${count(cells.fn)} défauts manqués (faux négatifs)`],
      [SKY, 1, `${count(cells.fp)} bons clients refusés à tort (faux positifs)`],
      [SKY, PALE, `${count(cells.tn)} bons clients acceptés (vrais négatifs)`],
    ] as const).map(([color, opacity, label]) => <span key={color + opacity}><i style={{ background: color, opacity }} /><b>{label}</b></span>)}
    <span><i style={{ background: TEXT }} /><b>le seuil : à droite, le client est refusé</b></span>
  </div>
);

/** The chart of a challenge: its test set and the threshold applied to it. */
function Challenged({ challenge, knobs }: { challenge: PrecisionChallenge; knobs: PrecisionKnobs }): JSX.Element {
  const run = precisionRun(challenge.id, knobs);
  return (
    <>
      <ScoreChart sample={run.sample} threshold={run.threshold} />
      <ScoreLegend cells={countsAt(run.sample, run.threshold)} />
    </>
  );
}

export default function PrecisionRecall(): JSX.Element {
  useDocumentTitle("Atlas — Précision, rappel et F1");

  const [part, setPart] = useState<Part>("cells");
  const [threshold, setThreshold] = useState(0.5);
  const [share, setShare] = useState(POPULATION.rate);
  const [broken, setBroken] = useState(() => untouched(PRECISION_CHALLENGES));

  const sample = useMemo(() => evaluation(share), [share]);
  const curve = useMemo(() => prCurve(sample), [sample]);
  const best = useMemo(() => bestF1(sample), [sample]);
  const at = countsAt(sample, threshold);
  const flagged = at.tp + at.fp;
  const score = f1(at.precision, at.recall);
  const mean = (at.precision + at.recall) / 2;
  const defaults = (at.tp + at.fn) / sample.length;
  const precision = flagged ? percent(at.precision) : "non définie";

  const reset = () => {
    setThreshold(0.5);
    setShare(POPULATION.rate);
  };

  const thresholdSlider = (
    <Slider question="À partir de quelle probabilité refuser le client ?" value={threshold} output={fr(threshold, 2)} min={0.02} max={0.98} step={0.01}
      ends={["refuser souvent", "rarement"]} onChange={setThreshold} />
  );

  return (
    <ThreeMoments to="/precision-rappel" title="Précision, rappel et F1"
      lead="Un modèle de crédit refuse des clients. Combien de ces refus sont justifiés, combien de défauts passent, et comment résumer les deux en un seul chiffre ?"
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]}
          result={part === "cells" ? (
            <ResultCard headline={["F1", fr(score, 3)]} reading={f1Reading({ precision: at.precision, recall: at.recall, flagged })}
              figures={[
                ["Précision", precision],
                ["Rappel", percent(at.recall)],
                ["Moyenne simple des deux", flagged ? percent(mean) : "non définie"],
                ["Exactitude", percent(at.accuracy)],
                ["Sans jamais refuser", percent(at.baseline)],
              ]} />
          ) : (
            <ResultCard headline={["Précision", precision]} reading={flaggedReading(at.precision, flagged)}
              figures={[
                ["Rappel", percent(at.recall)],
                ["Faux positifs", percent(at.falsePositiveRate)],
                ["Défauts dans ce test", percent(defaults)],
                ["F1", fr(score, 3)],
                ["Meilleur F1 possible", fr(best.f1, 3)],
              ]} />
          )}
          controls={part === "cells" ? (
            <>
              {thresholdSlider}
              <div className="control-block row">
                <button type="button" className="btn small" onClick={() => setThreshold(Math.floor(best.threshold * 100) / 100)}>Aller au meilleur F1</button>
                <button type="button" className="btn small" onClick={reset}>Remettre les réglages</button>
              </div>
            </>
          ) : (
            <>
              <Slider question="Quelle part des clients fait défaut ?" value={share} output={percent(share, 0)} min={0.01} max={0.5} step={0.01}
                ends={["très rare", "un sur deux"]} onChange={setShare} />
              {thresholdSlider}
            </>
          )}>
          {part === "cells" ? (
            <>
              <p className="hint">Cliquez pour choisir le seuil.</p>
              <ScoreChart sample={sample} threshold={threshold} onSelect={setThreshold} />
              <ScoreLegend cells={at} />
            </>
          ) : (
            <>
              <PrChart curve={curve} share={defaults} dot={flagged ? at : null} best={best} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>précision et rappel à chaque seuil</b></span>
                <span><i style={{ background: TEXT }} /><b>le seuil choisi</b></span>
                <span><i style={{ background: MINT }} /><b>le meilleur F1</b></span>
                <span><i style={{ background: MUTED }} /><b>refuser au hasard (pointillés) et courbes de F1 égal</b></span>
              </div>
              <p className="muted small-text">Le modèle ne change pas : seule la part des défauts dans le test change.</p>
            </>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={PRECISION_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("threshold") && (
                <Slider question="À partir de quelle probabilité refuser le client ?" value={knobs.threshold} output={fr(knobs.threshold, 2)} min={0.02} max={0.98} step={0.01}
                  ends={["refuser souvent", "rarement"]} onChange={(next) => set({ threshold: next })} />
              )}
              {challenge.offers.includes("balanced") && (
                <Choice question="Sur quel test mesurer la précision ?" value={knobs.balanced}
                  options={[[true, "rééquilibré : un défaut sur deux"], [false, `comme le portefeuille : ${percent(PORTFOLIO, 0)} de défauts`]]} onChange={(balanced) => set({ balanced })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Précision : parmi les clients refusés, la part qui fait vraiment défaut. Rappel : parmi les défauts, la part détectée.",
            "Baisser le seuil augmente le rappel, et fait en général baisser la précision.",
            "Le F1 est la moyenne harmonique des deux : il reste tiré vers la plus faible, et ignore les vrais négatifs.",
            "La précision dépend de la part des défauts, pas le rappel ni le taux de faux positifs : mesurez-la sur un test à la proportion réelle.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 5, partie G, pour la matrice de confusion, la précision et le rappel ; le F1 et l’effet de la rareté prolongent le cours. Clients simulés, ce ne sont pas les données de crédit du cours. Calculs en JavaScript dans votre navigateur.{" "}
            Voir aussi <Link to="/matrice-de-confusion">la matrice de confusion</Link> · <Link to="/courbe-roc">la courbe ROC et l’AUC</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Au-dessus du seuil, le client est refusé. Deux questions se posent alors. Quand le modèle refuse, a-t-il raison ? C’est la précision. Parmi tous les clients qui font défaut, combien en attrape-t-il ? C’est le rappel.</p>
            <p>L’exactitude, la part de bonnes réponses, ne répond à aucune des deux : quand les défauts sont rares, accepter tout le monde donne déjà un bon score.</p>
            <p>Le F1 résume précision et rappel en un chiffre. C’est leur moyenne harmonique : si l’une des deux est proche de zéro, le F1 l’est aussi, alors que la moyenne simple resterait à mi-hauteur.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>précision = VP / (VP + FP)</>} name="refus justifiés" value={precision} color={CORAL} />
              <span>,</span>
              <Term expr={<>rappel = VP / (VP + FN)</>} name="défauts détectés" value={percent(at.recall)} color={AMBER} />
              <span>,</span>
              <Term expr={<>F1 = 2 P R / (P + R)</>} name="moyenne harmonique" value={fr(score, 3)} color={MINT} />
            </div>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Au seuil {fr(threshold, 2)}, sur {count(sample.length)} clients dont {percent(defaults)} font défaut :</p>
            <div className="panel hand">
              <table aria-label="Matrice de confusion">
                <thead><tr><td /><th scope="col">client refusé</th><th scope="col">client accepté</th></tr></thead>
                <tbody>
                  <tr><th scope="row">défaut</th><td>{count(at.tp)} vrais positifs</td><td>{count(at.fn)} faux négatifs</td></tr>
                  <tr><th scope="row">pas de défaut</th><td>{count(at.fp)} faux positifs</td><td>{count(at.tn)} vrais négatifs</td></tr>
                </tbody>
              </table>
            </div>
            <div className="panel hand">
              <table aria-label="Calcul de la précision, du rappel et du F1">
                <thead><tr><th scope="col">Quantité</th><th scope="col">calcul</th><th scope="col">valeur</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Précision</th><td>{count(at.tp)} / ({count(at.tp)} + {count(at.fp)})</td><td>{precision}</td></tr>
                  <tr><th scope="row">Rappel</th><td>{count(at.tp)} / ({count(at.tp)} + {count(at.fn)})</td><td>{percent(at.recall)}</td></tr>
                  <tr><th scope="row">F1, depuis les deux taux</th><td>2 × P × R / (P + R)</td><td>{fr(score, 4)}</td></tr>
                  <tr><th scope="row">F1, depuis les cases</th><td>2 × {count(at.tp)} / (2 × {count(at.tp)} + {count(at.fp)} + {count(at.fn)})</td><td>{fr(f1FromCells(at), 4)}</td></tr>
                </tbody>
              </table>
            </div>
            <p>La règle de Bayes redonne la précision à partir du rappel R, du taux de faux positifs f et de la part π des défauts : π R / (π R + (1 − π) f). À seuil égal, voici ce que devient la précision quand π change.</p>
            <div className="panel hand">
              <table aria-label="Précision selon la part des défauts">
                <thead><tr><th scope="col">Part des défauts</th><th scope="col">rappel</th><th scope="col">faux positifs</th><th scope="col">précision</th></tr></thead>
                <tbody>
                  {SHARES.map((rate) => {
                    const c = countsAt(evaluation(rate), threshold);
                    const real = (c.tp + c.fn) / (c.tp + c.fn + c.fp + c.tn);
                    return (
                      <tr key={rate}><th scope="row">{percent(real)}</th><td>{percent(c.recall)}</td><td>{percent(c.falsePositiveRate)}</td>
                        <td>{c.tp + c.fp ? percent(precisionFromRates(c.recall, c.falsePositiveRate, real)) : "non définie"}</td></tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>L'exemple du cours</h2>
            <p>
              Sur les 9 000 clients de test du cours, au seuil 0,5 : {count(COURSE_MATRIX.tp)} défauts détectés, {count(COURSE_MATRIX.fn)} manqués, {count(COURSE_MATRIX.fp)} bons clients refusés.
              L’exactitude est de {percent(rates(COURSE_MATRIX).accuracy)}, la précision de {percent(rates(COURSE_MATRIX).precision)}, le rappel de {percent(rates(COURSE_MATRIX).recall)} et le F1 de {fr(f1FromCells(COURSE_MATRIX), 3)} : deux défauts sur trois passent.
            </p>
          </section>
        </CourseSheet>
      )} />
  );
}
