import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { averaged, DISC_CHALLENGES, FEW, SKEW } from "../lib/challenges/discriminant";
import { centroidField, errorOf, fit, fresh, sample, type Kind, type Priors, type World } from "../lib/demos/discriminant";
import { tr } from "../lib/i18n";
import { discriminantReading, pointsReading, priorsReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { DiscriminantLesson } from "./discriminant/Lesson";
import { DiscriminantMemo } from "./discriminant/Memo";
import {
  ASK, BALANCE_OPTIONS, BALANCE_Q, countsOf, EVEN_SIZES, KIND_OPTIONS, KIND_Q, PARTS, percent, POINTS_Q, PRIORS_OPTIONS, PRIORS_Q, sizeOptions, SKEWED_SIZES, WORLD_OPTIONS, WORLD_Q,
  type Balance, type Part,
} from "./discriminant/settings";
import { Challenged, Mapped } from "./discriminant/views";

const SEED = 3;

export default function Discriminant(): JSX.Element {
  useDocumentTitle(tr("Atlas — Analyse discriminante", "Atlas — Discriminant analysis"));

  const [part, setPart] = useState<Part>("clouds");
  const [draw, setDraw] = useState(0);
  const [world, setWorld] = useState<World>("different");
  const [kind, setKind] = useState<Kind>("lda");
  const [nearest, setNearest] = useState(false);
  const [kind2, setKind2] = useState<Kind>("qda");
  const [balance, setBalance] = useState<Balance>("even");
  const [n, setN] = useState(6);
  const [priors, setPriors] = useState<Priors>("equal");
  const [broken, setBroken] = useState(() => untouched(DISC_CHALLENGES));

  // Part one: two clouds of 60 points, and the model fitted on them.
  const rows1 = useMemo(() => sample(world, SEED + draw, 60, 60), [world, draw]);
  const test1 = useMemo(() => fresh(world, 1), [world]);
  const model1 = useMemo(() => fit(rows1, kind), [rows1, kind]);
  const other1 = useMemo(() => fit(rows1, kind === "lda" ? "qda" : "lda"), [rows1, kind]);
  const error1 = errorOf(test1, model1.field);
  const otherError1 = errorOf(test1, other1.field);
  const nearestError = errorOf(test1, centroidField(model1.means));
  const train1 = errorOf(rows1, model1.field);

  // Part two: few points, or a rare class, on clouds of the same shape.
  const skewed = balance === "skewed";
  const [first, second] = countsOf(n, balance);
  const counts = [first, second];
  const rows2 = useMemo(() => sample(FEW.world, SEED + draw, first, second), [first, second, draw]);
  const test2 = useMemo(() => fresh(FEW.world, 1, skewed ? SKEW.mix : 0.5), [skewed]);
  const model2 = useMemo(() => fit(rows2, kind2, skewed ? priors : "estimated"), [rows2, kind2, skewed, priors]);
  const error2 = errorOf(test2, model2.field);
  const recall2 = 1 - errorOf(test2.filter((r) => r.y === 1), model2.field);
  const averages = { lda: averaged(FEW.world, "lda", n, FEW.reps), qda: averaged(FEW.world, "qda", n, FEW.reps) };
  const sizes = skewed ? SKEWED_SIZES : EVEN_SIZES;
  const setBalanceAndSize = (next: Balance) => {
    setBalance(next);
    const list = next === "skewed" ? SKEWED_SIZES : EVEN_SIZES;
    if (!list.includes(n)) setN(list.reduce((a, b) => (Math.abs(b - 60) < Math.abs(a - 60) ? b : a)));
  };
  const reset = () => {
    setDraw(0);
    setWorld("different");
    setKind("lda");
    setNearest(false);
    setKind2("qda");
    setBalance("even");
    setN(6);
    setPriors("equal");
  };

  const more = (
    <details className="more">
      <summary>{tr("Un autre réglage", "More settings")}</summary>
      <div className="control-block row">
        {part === "clouds" && <button type="button" className="btn small" aria-pressed={nearest} onClick={() => setNearest((v) => !v)}>{nearest ? tr("Cacher le centre le plus proche", "Hide the nearest centre") : tr("Montrer le centre le plus proche", "Show the nearest centre")}</button>}
        <button type="button" className="btn small" onClick={() => setDraw((d) => d + 1)}>{tr("Nouveau tirage", "New draw")}</button>
        <button type="button" className="btn small" onClick={reset}>{tr("Réinitialiser", "Reset")}</button>
      </div>
    </details>
  );

  return (
    <FicheLayers to="/analyse-discriminante" title={tr("Analyse discriminante (LDA et QDA)", "Discriminant analysis (LDA and QDA)")} minutes={15}
      lead={tr("Chaque classe est un nuage gaussien, résumé par un centre et une forme. Un point va à la classe où il est le plus probable : LDA partage la forme et trace une droite, QDA donne sa forme à chaque classe et trace une courbe.",
        "Each class is a Gaussian cloud, summed up by a centre and a shape. A point goes to the class where it is most probable: LDA shares the shape and draws a line, QDA gives each class its own shape and draws a curve.")}
      goals={[
        tr("voir une classe comme un centre et une forme, et la distance comme une distance en unités du nuage ;", "see a class as a centre and a shape, and the distance as a distance in units of the cloud;"),
        tr("comprendre pourquoi LDA trace une droite et QDA une courbe, et quand la courbe vaut ses paramètres ;", "understand why LDA draws a line and QDA a curve, and when the curve is worth its parameters;"),
        tr("voir ce que les probabilités a priori font à la frontière quand une classe est rare.", "see what the prior probabilities do to the boundary when a class is rare."),
      ]}
      needs={[{ to: "/bayes-naif", name: tr("Bayes naïf", "Naive Bayes") }, { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") }]}
      lesson={(go) => <DiscriminantLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={part === "clouds" ? (
            <ResultCard headline={[tr("Erreur sur des points neufs", "Error on fresh points"), percent(error1)]}
              reading={discriminantReading({ kind, world, n: 60, error: error1, other: otherError1 })}
              figures={[
                [kind === "lda" ? "QDA" : "LDA", percent(otherError1)],
                [tr("Centre le plus proche", "Nearest centre"), percent(nearestError)],
                [tr("Erreur sur les points d’entraînement", "Error on the training points"), percent(train1)],
                [tr("Points par classe", "Points per class"), "60"],
              ]} />
          ) : skewed ? (
            <ResultCard headline={[tr("Erreur sur des points neufs", "Error on fresh points"), percent(error2)]}
              reading={priorsReading({ priors, error: error2, always: SKEW.mix, recall: recall2 })}
              figures={[
                [tr("Petite classe reconnue", "Small class recognized"), percent(recall2)],
                [tr("Toujours « grande classe »", "Always “large class”"), percent(SKEW.mix)],
                [tr("Points d’entraînement", "Training points"), `${counts[0]} + ${counts[1]}`],
                [tr("Probabilités a priori", "Prior probabilities"), priors === "equal" ? tr("égales", "equal") : tr("estimées", "estimated")],
              ]} />
          ) : (
            <ResultCard headline={[tr(`Erreur moyenne sur ${FEW.reps} tirages`, `Mean error over ${FEW.reps} draws`), percent(averages[kind2])]}
              reading={pointsReading({ n, lda: averages.lda, qda: averages.qda })}
              figures={[
                ["LDA", percent(averages.lda)],
                ["QDA", percent(averages.qda)],
                [tr("Erreur de ce tirage", "Error of this draw"), percent(error2)],
                [tr("Points par classe", "Points per class"), String(n)],
              ]} />
          )}
          controls={part === "clouds" ? (
            <>
              <Choice question={WORLD_Q} value={world} options={WORLD_OPTIONS} onChange={setWorld} />
              <Choice question={KIND_Q} value={kind} options={KIND_OPTIONS} onChange={setKind} />
              {more}
            </>
          ) : (
            <>
              <Choice question={KIND_Q} value={kind2} options={KIND_OPTIONS} onChange={setKind2} />
              <Choice question={BALANCE_Q} value={balance} options={BALANCE_OPTIONS} onChange={setBalanceAndSize} />
              <Choice question={POINTS_Q} value={n} options={sizeOptions(sizes)} onChange={setN} />
              {skewed && <Choice question={PRIORS_Q} value={priors} options={PRIORS_OPTIONS} onChange={setPriors} />}
              {more}
            </>
          )}>
          {part === "clouds" ? <Mapped rows={rows1} model={model1} nearest={nearest} /> : <Mapped rows={rows2} model={model2} clouds />}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={DISC_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("kind") && <Choice question={KIND_Q} value={knobs.kind} options={KIND_OPTIONS} onChange={(next) => set({ kind: next })} />}
              {challenge.offers.includes("n") && <Choice question={POINTS_Q} value={knobs.n} options={sizeOptions(FEW.sizes)} onChange={(next) => set({ n: next })} />}
              {challenge.offers.includes("priors") && <Choice question={PRIORS_Q} value={knobs.priors} options={PRIORS_OPTIONS} onChange={(next) => set({ priors: next })} />}
            </>
          )} />
      )}
      memo={() => <DiscriminantMemo />} />
  );
}
