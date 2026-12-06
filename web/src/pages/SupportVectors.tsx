import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { ResultCard } from "../components/lab/ResultCard";
import { SvmChart } from "../components/lab/svmCharts";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { BORROWERS } from "../lib/challenges/knn";
import {
  C_VALUES, GAMMAS, KERNEL_C, kernelRun, marginRun, OVERLAP, PRICES, round, softRun, SVM_CHALLENGES, svmRun, WEIGHTS,
  type SvmChallenge, type SvmKnobs,
} from "../lib/challenges/svm";
import { fitGaussian, gaussianError } from "../lib/demos/bayes";
import { errorsByK } from "../lib/demos/knn";
import { decision, type Kernel } from "../lib/demos/svm";
import { num, percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { kernelReading, marginReading, softReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "margin", name: tr("La marge", "The margin") }, { id: "soft", name: tr("La souplesse (C)", "Softness (C)") }, { id: "kernel", name: tr("L’astuce du noyau", "The kernel trick") }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  margin: tr("Entre deux classes, la machine cherche la bande vide la plus large. Placez un client de plus : la droite bouge-t-elle ?", "Between two classes, the machine looks for the widest empty strip. Place one more client: does the line move?"),
  soft: tr("Ici les deux groupes se mêlent : aucune bande ne peut rester vide. Réglez le prix d’une intrusion, C.", "Here the two groups mix: no strip can stay empty. Set the price of an intrusion, C."),
  kernel: tr("Les défauts forment un disque, qu’aucune droite ne peut isoler. Un noyau mesure autrement la ressemblance entre deux clients.", "The defaults form a disk that no straight line can isolate. A kernel measures the similarity between two clients differently."),
};
const NEIGHBOURS = 15;

const percent = percentOf;
const NEIGHBOURS_ERROR = errorsByK(BORROWERS.train, BORROWERS.test, [NEIGHBOURS])[0];
const BELLS_ERROR = gaussianError(fitGaussian(BORROWERS.train), BORROWERS.test);
const indices = (support: { index: number }[]) => support.map((s) => s.index);

type KernelKind = Kernel["kind"];

function askPrice(values: number[], value: number, onChange: (next: number) => void): JSX.Element {
  return (
    <Slider question={tr("Quel prix faire payer une intrusion (C) ?", "What price to charge for an intrusion (C)?")} value={values.indexOf(value)} output={round(value)} min={0} max={values.length - 1}
      ends={tr(["presque rien", "très cher"], ["almost nothing", "very expensive"])} onChange={(i) => onChange(values[i])} />
  );
}

function askReach(value: number, onChange: (next: number) => void): JSX.Element {
  return (
    <Slider question={tr("Jusqu’où porte la ressemblance (γ) ?", "How far does similarity reach (γ)?")} value={GAMMAS.indexOf(value)} output={round(value)} min={0} max={GAMMAS.length - 1}
      ends={tr(["loin", "tout près"], ["far", "very close"])} onChange={(i) => onChange(GAMMAS[i])} />
  );
}

function Key({ also }: { also?: JSX.Element }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: CORAL }} /><b>{tr("défaut, et côté « défaut » de la frontière", "default, and the “default” side of the boundary")}</b></span>
      <span><i style={{ background: SKY }} /><b>{tr("sans défaut", "no default")}</b></span>
      <span><i style={{ background: TEXT }} /><b>{tr("cerclé : un vecteur de support", "circled: a support vector")}</b></span>
      {also}
    </div>
  );
}

/** The chart of a broken machine. */
function Challenged({ challenge, knobs }: { challenge: SvmChallenge; knobs: SvmKnobs }): JSX.Element {
  const run = svmRun(challenge.id, knobs);
  return (
    <>
      <SvmChart rows={run.rows} field={run.field} support={indices(run.model.support)} margins={challenge.id !== "gamma"}
        client={challenge.id === "mislabel" ? run.rows.length - 1 : null} label={tr("Les clients et la frontière de la machine à réparer", "The clients and the boundary of the machine to fix")} />
      <Key also={challenge.id === "gamma" ? undefined : (
        <>
          <span><i style={{ background: TEXT }} /><b>{tr("tirets : les bords de la marge", "dashes: the edges of the margin")}</b></span>
          {challenge.id === "mislabel" && <span><i style={{ background: CORAL }} /><b>{tr("le losange : le client mal étiqueté", "the diamond: the mislabeled client")}</b></span>}
        </>
      )} />
    </>
  );
}

export default function SupportVectors(): JSX.Element {
  useDocumentTitle(tr("Atlas — Machine à vecteurs de support", "Atlas — Support vector machine"));

  const [part, setPart] = useState<Part>("margin");
  const [client, setClient] = useState<[number, number]>([0.8, 0.75]);
  const [fault, setFault] = useState<0 | 1>(1);
  const [price, setPrice] = useState(1);
  const [kind, setKind] = useState<KernelKind>("linear");
  const [gamma, setGamma] = useState(0.3);
  const [broken, setBroken] = useState(() => untouched(SVM_CHALLENGES));

  const margin = useMemo(() => marginRun(client, fault), [client, fault]);
  const w = margin.model.w!;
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

  const chart = () => {
    if (part === "margin") {
      return (
        <>
          <SvmChart rows={margin.rows} field={(p) => decision(margin.model, p)} ghost={(p) => decision(margin.base, p)}
            support={indices(margin.model.support)} margins client={margin.rows.length - 1} onSelect={setClient}
            label={tr("Les clients, la frontière, sa marge et votre client", "The clients, the boundary, its margin and your client")} />
          <Key also={<><span><i style={{ background: TEXT }} /><b>{tr("le losange : votre client", "the diamond: your client")}</b></span><span><i style={{ background: AMBER }} /><b>{tr("la frontière sans lui", "the boundary without it")}</b></span></>} />
          <p className="muted small-text">{tr(`${margin.rows.length - 1} anciens clients simulés, et le vôtre : cliquez sur le plan pour le déplacer. Trait plein : la frontière, où le score vaut 0. Tirets : les bords de la marge, où il vaut −1 et 1.`, `${margin.rows.length - 1} simulated past clients, and yours: click on the plane to move it. Solid line: the boundary, where the score is 0. Dashes: the edges of the margin, where it is −1 and 1.`)}</p>
        </>
      );
    }
    if (part === "soft") {
      const run = softRun(price);
      return (
        <>
          <SvmChart rows={OVERLAP.train} field={(p) => decision(run.model, p)} support={indices(run.model.support)} margins
            label={tr("Des clients qui se mêlent, la frontière et sa marge", "Clients that mix, the boundary and its margin")} />
          <Key />
          <p className="muted small-text">{tr(`${OVERLAP.train.length} anciens clients simulés ; l’erreur sur les nouveaux est mesurée sur ${OVERLAP.test.length} autres. Ici elle bouge peu : les deux groupes se chevauchent, et C change surtout sur quels clients la frontière s’appuie.`, `${OVERLAP.train.length} simulated past clients; the error on new ones is measured on ${OVERLAP.test.length} others. Here it hardly moves: the two groups overlap, and C mostly changes which clients the boundary rests on.`)}</p>
        </>
      );
    }
    const run = kernelRun(kernel);
    return (
      <>
        <SvmChart rows={BORROWERS.train} field={run.field} support={indices(run.model.support)} margins={false}
          label={tr("Les clients en disque et la frontière que trace le noyau", "The clients in a disk and the boundary the kernel draws")} />
        <Key />
        <p className="muted small-text">{tr(`Les clients des plus proches voisins et de Bayes naïf. Chaque colonne est standardisée avant de comparer les clients, et le prix d’une intrusion est fixé à C = ${round(KERNEL_C)}.`, `The clients of nearest neighbors and naive Bayes. Each column is standardized before the clients are compared, and the price of an intrusion is fixed at C = ${round(KERNEL_C)}.`)}</p>
      </>
    );
  };

  return (
    <ThreeMoments to="/svm" title={tr("Machine à vecteurs de support", "Support vector machine")}
      lead={tr("Entre deux classes, tracer la frontière qui laisse la bande vide la plus large. Seuls les clients qui la bordent la décident ; un noyau permet de la courber.", "Between two classes, draw the boundary that leaves the widest empty strip. Only the clients along its edge decide it; a kernel lets it bend.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "margin" ? (
            <>
              <Choice question={tr("Votre client a-t-il fait défaut ?", "Did your client default?")} value={fault} options={[[1, tr("Oui", "Yes")], [0, tr("Non", "No")]]} onChange={setFault} />
              <Slider question={tr("Première caractéristique de votre client (x₁)", "First feature of your client (x₁)")} value={client[0]} output={num(client[0], 2)} min={0} max={1} step={0.01}
                onChange={(next) => setClient([next, client[1]])} />
              <Slider question={tr("Seconde caractéristique (x₂)", "Second feature (x₂)")} value={client[1]} output={num(client[1], 2)} min={0} max={1} step={0.01}
                onChange={(next) => setClient([client[0], next])} />
            </>
          ) : part === "soft" ? askPrice(C_VALUES, price, setPrice) : (
            <>
              <Choice question={tr("Comment comparer deux clients ?", "How to compare two clients?")} value={kind} options={[["linear", tr("Droite", "Line")], ["poly", tr("Polynôme", "Polynomial")], ["rbf", tr("Gaussien", "Gaussian")]]} onChange={setKind} />
              {kind === "rbf" && askReach(gamma, setGamma)}
            </>
          )}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={SVM_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("C") && askPrice(PRICES, knobs.C, (next) => set({ C: next }))}
              {challenge.offers.includes("gamma") && askReach(knobs.gamma, (next) => set({ gamma: next }))}
              {challenge.offers.includes("weight") && (
                <Slider question={tr("Combien de fois plus cher un défaut qui s’introduit ?", "How many times more expensive is a default that gets in?")} value={knobs.weight} output={`× ${knobs.weight}`}
                  min={WEIGHTS.min} max={WEIGHTS.max} ends={[tr("comme les autres", "like the others"), tr(`${WEIGHTS.max} fois`, `${WEIGHTS.max} times`)]} onChange={(next) => set({ weight: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "La machine à vecteurs de support garde, entre deux classes, la frontière dont la marge est la plus large.",
            "Seuls les vecteurs de support, les clients sur la marge ou au-delà, la déterminent. Les autres pourraient disparaître.",
            "C fixe le prix d’une intrusion : bas, une marge large et tolérante ; haut, une marge étroite qui se plie aux exceptions.",
            "Un noyau courbe la frontière sans écrire de colonnes en plus. C et γ se choisissent par validation croisée, sur des colonnes standardisées.",
          ], [
            "The support vector machine keeps, between two classes, the boundary whose margin is the widest.",
            "Only the support vectors, the clients on the margin or beyond it, determine it. The others could disappear.",
            "C sets the price of an intrusion: low, a wide and tolerant margin; high, a narrow margin that bends to the exceptions.",
            "A kernel bends the boundary without writing extra columns. C and γ are chosen by cross-validation, on standardized columns.",
          ])}
          source={<>{tr("Au-delà des diapositives : Introduction to Machine Learning cite la machine à vecteurs de support (séance 1 : compromis entre flexibilité et interprétation, mise à l’échelle) sans lui consacrer de séance. Clients simulés, optimisation (SMO) en JavaScript dans votre navigateur.", "Beyond the slides: Introduction to Machine Learning mentions the support vector machine (session 1: trade-off between flexibility and interpretability, feature scaling) without giving it a session. Simulated clients, optimization (SMO) in JavaScript in your browser.")}{" "}
            <Link to="/k-plus-proches-voisins">{tr("Voir aussi les k plus proches voisins", "See also k-nearest neighbors")}</Link></>}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Beaucoup de droites séparent deux groupes. La machine préfère celle qui passe au plus loin des deux : autour d’elle, une bande vide, la marge. Plus elle est large, moins un client nouveau risque de basculer pour un détail.", "Many lines separate two groups. The machine prefers the one that passes farthest from both: around it, an empty strip, the margin. The wider it is, the less a new client risks flipping over a detail.")}</p>
            <p>{tr("Quand les groupes se mêlent, des clients entrent dans la marge ou passent du mauvais côté. Chacun paie, et C dit combien.", "When the groups mix, some clients enter the margin or end up on the wrong side. Each one pays, and C says how much.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>min ½‖w‖² + C Σ max(0, 1 − yᵢ f(xᵢ))</>} name={tr("le prix d’une intrusion, réglé dans « La souplesse »", "the price of an intrusion, set in “Softness”")} value={`C = ${round(price)}`} color={AMBER} />
              <span>,</span>
              <Term expr={<>{tr("marge = 2 / ‖w‖", "margin = 2 / ‖w‖")}</>} name={tr("la largeur obtenue dans « La marge »", "the width obtained in “The margin”")} value={num(margin.width, 3)} color={MINT} />
              <span>,</span>
              <Term expr={<>f(x) = Σ αᵢ yᵢ K(xᵢ, x) + b</>} name={tr("le score, où seuls les vecteurs de support ont un α non nul", "the score, where only the support vectors have a nonzero α")} value={num(score, 2)} color={CORAL} />
            </div>
            <p>{tr("yᵢ vaut 1 pour un défaut et −1 sinon. Le noyau K remplace le produit scalaire : (1 + x·z)² pour le polynôme, exp(−γ‖x − z‖²) pour le gaussien. C’est l’astuce du noyau : comparer les clients comme s’ils avaient bien plus de colonnes, sans jamais les écrire.", "yᵢ is 1 for a default and −1 otherwise. The kernel K replaces the dot product: (1 + x·z)² for the polynomial, exp(−γ‖x − z‖²) for the Gaussian. That is the kernel trick: comparing clients as if they had many more columns, without ever writing them out.")}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
            <p>{tr("Pour une droite, le score est un poids par colonne, plus une constante. Le client est celui placé dans « La marge ».", "For a line, the score is one weight per column, plus a constant. The client is the one placed in “The margin”.")}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Le score à la main", "The score by hand")}>
                <thead><tr><th scope="col">{tr("terme", "term")}</th><th scope="col">{tr("poids", "weight")}</th><th scope="col">{tr("valeur", "value")}</th><th scope="col">{tr("produit", "product")}</th></tr></thead>
                <tbody>
                  {w.map((weight, j) => <tr key={j}><th scope="row">{j === 0 ? "x₁" : "x₂"}</th><td>{num(weight, 3)}</td><td>{num(client[j], 2)}</td><td>{num(weight * client[j], 3)}</td></tr>)}
                  <tr><th scope="row">{tr("constante", "constant")}</th><td /><td /><td>{num(margin.model.b, 3)}</td></tr>
                  <tr><th scope="row">{tr("score", "score")}</th><td /><td /><td>{num(score, 3)}</td></tr>
                </tbody>
              </table>
            </div>
            <p>{tr(<>Score positif : côté « défaut ». Ici il vaut {num(score, 2)}, et la marge mesure 2 / ‖w‖ = {num(margin.width, 3)}.</>, <>Positive score: “default” side. Here it is {num(score, 2)}, and the margin measures 2 / ‖w‖ = {num(margin.width, 3)}.</>)}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("Le score n’est pas une probabilité : pour en obtenir une, il faut ajuster une seconde courbe par-dessus, sur des données mises de côté. Quand une classe est rare, faites payer plus cher ses intrusions, sinon la machine peut ne jamais la prédire.", "The score is not a probability: to get one, you have to fit a second curve on top, on data set aside. When a class is rare, make its intrusions cost more, otherwise the machine may never predict it.")}</p>
            <p>{tr("Les distances comptent : standardisez les colonnes. Et le calcul grossit au moins comme le carré du nombre de clients, ce qui devient lourd sur de très grands fichiers.", "Distances matter: standardize the columns. And the computation grows at least as the square of the number of clients, which gets heavy on very large files.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
