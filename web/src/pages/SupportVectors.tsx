import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { BORROWERS } from "../lib/challenges/knn";
import { C_VALUES, KERNEL_C, kernelRun, marginRun, OVERLAP, PRICES, round, softRun, SVM_CHALLENGES, WEIGHTS } from "../lib/challenges/svm";
import { decision, type Kernel } from "../lib/demos/svm";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { kernelReading, marginReading, softReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { SvmLesson } from "./svm/Lesson";
import { SvmMemo } from "./svm/Memo";
import {
  ASK, BELLS_ERROR, COMPARE_Q, FAULT_Q, FIRST_CLIENT, FIRST_GAMMA, NEIGHBOURS, NEIGHBOURS_ERROR, PARTS, percent, WEIGHT_Q, X1_Q, X2_Q, type Part,
} from "./svm/settings";
import { Challenged, Disk, Margin, Price, Reach, Soft } from "./svm/views";

export default function SupportVectors(): JSX.Element {
  useDocumentTitle(tr("Atlas — Machine à vecteurs de support", "Atlas — Support vector machine"));

  const [part, setPart] = useState<Part>("margin");
  const [client, setClient] = useState<[number, number]>(FIRST_CLIENT);
  const [fault, setFault] = useState<0 | 1>(1);
  const [price, setPrice] = useState(1);
  const [kind, setKind] = useState<Kernel["kind"]>("linear");
  const [gamma, setGamma] = useState(FIRST_GAMMA);
  const [broken, setBroken] = useState(() => untouched(SVM_CHALLENGES));

  const margin = marginRun(client, fault);
  const score = decision(margin.model, client);
  const kernel: Kernel = kind === "rbf" ? { kind, gamma } : { kind };

  const result = () => {
    if (part === "margin") {
      return (
        <ResultCard wide headline={[tr("Largeur de la marge", "Margin width"), num(margin.width, 3)]} reading={marginReading(margin)}
          figures={[
            [tr("Sans votre client", "Without your client"), num(margin.without, 3)],
            [tr("Vecteurs de support", "Support vectors"), String(margin.model.support.length)],
            [tr("Score de votre client", "Your client’s score"), num(score, 2)],
          ]} />
      );
    }
    if (part === "soft") {
      const run = softRun(price);
      const n = OVERLAP.train.length;
      return (
        <ResultCard wide headline={[tr("Vecteurs de support", "Support vectors"), tr(`${run.model.support.length} sur ${n}`, `${run.model.support.length} of ${n}`)]} reading={softReading({ supports: run.model.support.length, n })}
          figures={[
            [tr("Largeur de la marge", "Margin width"), num(run.width, 3)],
            [tr("Dans la marge ou du mauvais côté", "In the margin or on the wrong side"), String(run.intruders)],
            [tr("Erreur sur l’entraînement", "Error on the training set"), percent(run.train)],
            [tr("Erreur sur de nouveaux clients", "Error on new clients"), percent(run.test)],
          ]} />
      );
    }
    const run = kernelRun(kernel);
    return (
      <ResultCard wide headline={[tr("Nouveaux clients mal classés", "New clients misclassified"), percent(run.test)]} reading={kernelReading({ kind, train: run.train, test: run.test })}
        figures={[
          [tr("Sur l’entraînement", "On the training set"), percent(run.train)],
          [tr("Vecteurs de support", "Support vectors"), tr(`${run.model.support.length} sur ${BORROWERS.train.length}`, `${run.model.support.length} of ${BORROWERS.train.length}`)],
          [tr(`Les ${NEIGHBOURS} plus proches voisins`, `The ${NEIGHBOURS} nearest neighbors`), percent(NEIGHBOURS_ERROR)],
          [tr("Bayes naïf", "Naive Bayes"), percent(BELLS_ERROR)],
        ]} />
    );
  };

  return (
    <FicheLayers to="/svm" title={tr("Machine à vecteurs de support", "Support vector machine")} minutes={18}
      lead={tr("Entre deux classes, tracer la frontière qui laisse la bande vide la plus large. Seuls les clients qui la bordent la décident ; un noyau permet de la courber.", "Between two classes, draw the boundary that leaves the widest empty strip. Only the clients along its edge decide it; a kernel lets it bend.")}
      goals={[
        tr("comprendre la marge, et pourquoi seuls les vecteurs de support décident ;", "understand the margin, and why only the support vectors decide;"),
        tr("régler le prix d’une intrusion (C) quand les groupes se mêlent ;", "set the price of an intrusion (C) when the groups mix;"),
        tr("courber la frontière avec un noyau, sans la laisser suivre chaque client, et peser une classe rare.", "bend the boundary with a kernel, without letting it follow each client, and weigh a rare class."),
      ]}
      needs={[{ to: "/k-plus-proches-voisins", name: tr("k plus proches voisins", "k-nearest neighbors") }, { to: "/mise-a-l-echelle", name: tr("Mise à l’échelle des variables", "Feature scaling") }]}
      lesson={(go) => <SvmLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()}
          controls={part === "margin" ? (
            <>
              <Choice question={FAULT_Q} value={fault} options={[[1, tr("Oui", "Yes")], [0, tr("Non", "No")]]} onChange={setFault} />
              <Slider question={X1_Q} value={client[0]} output={num(client[0], 2)} min={0} max={1} step={0.01} onChange={(next) => setClient([next, client[1]])} />
              <Slider question={X2_Q} value={client[1]} output={num(client[1], 2)} min={0} max={1} step={0.01} onChange={(next) => setClient([client[0], next])} />
            </>
          ) : part === "soft" ? <Price values={C_VALUES} value={price} onChange={setPrice} /> : (
            <>
              <Choice question={COMPARE_Q} value={kind} options={[["linear", tr("Droite", "Line")], ["poly", tr("Polynôme", "Polynomial")], ["rbf", tr("Gaussien", "Gaussian")]]} onChange={setKind} />
              {kind === "rbf" && <Reach value={gamma} onChange={setGamma} />}
            </>
          )}>
          {part === "margin" ? <Margin client={client} fault={fault} onSelect={setClient} /> : part === "soft" ? <Soft price={price} /> : (
            <>
              <Disk kernel={kernel} />
              <p className="muted small-text">{tr(`Les clients des plus proches voisins et de Bayes naïf. Chaque colonne est standardisée avant de comparer les clients, et le prix d’une intrusion est fixé à C = ${round(KERNEL_C)}.`, `The clients of nearest neighbors and naive Bayes. Each column is standardized before the clients are compared, and the price of an intrusion is fixed at C = ${round(KERNEL_C)}.`)}</p>
            </>
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={SVM_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("C") && <Price values={PRICES} value={knobs.C} onChange={(next) => set({ C: next })} />}
              {challenge.offers.includes("gamma") && <Reach value={knobs.gamma} onChange={(next) => set({ gamma: next })} />}
              {challenge.offers.includes("weight") && (
                <Slider question={WEIGHT_Q} value={knobs.weight} output={`× ${knobs.weight}`} min={WEIGHTS.min} max={WEIGHTS.max} ends={[tr("comme les autres", "like the others"), tr(`${WEIGHTS.max} fois`, `${WEIGHTS.max} times`)]} onChange={(next) => set({ weight: next })} />
              )}
            </>
          )} />
      )}
      memo={() => <SvmMemo />} />
  );
}
