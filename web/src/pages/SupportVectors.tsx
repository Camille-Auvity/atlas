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
import { fr } from "../lib/format";
import { kernelReading, marginReading, softReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "margin", name: "La marge" }, { id: "soft", name: "La souplesse (C)" }, { id: "kernel", name: "L’astuce du noyau" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  margin: "Entre deux classes, la machine cherche la bande vide la plus large. Placez un client de plus : la droite bouge-t-elle ?",
  soft: "Ici les deux groupes se mêlent : aucune bande ne peut rester vide. Réglez le prix d’une intrusion, C.",
  kernel: "Les défauts forment un disque, qu’aucune droite ne peut isoler. Un noyau mesure autrement la ressemblance entre deux clients.",
};
const NEIGHBOURS = 15;

const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
const NEIGHBOURS_ERROR = errorsByK(BORROWERS.train, BORROWERS.test, [NEIGHBOURS])[0];
const BELLS_ERROR = gaussianError(fitGaussian(BORROWERS.train), BORROWERS.test);
const indices = (support: { index: number }[]) => support.map((s) => s.index);

type KernelKind = Kernel["kind"];

function askPrice(values: number[], value: number, onChange: (next: number) => void): JSX.Element {
  return (
    <Slider question="Quel prix faire payer une intrusion (C) ?" value={values.indexOf(value)} output={round(value)} min={0} max={values.length - 1}
      ends={["presque rien", "très cher"]} onChange={(i) => onChange(values[i])} />
  );
}

function askReach(value: number, onChange: (next: number) => void): JSX.Element {
  return (
    <Slider question="Jusqu’où porte la ressemblance (γ) ?" value={GAMMAS.indexOf(value)} output={round(value)} min={0} max={GAMMAS.length - 1}
      ends={["loin", "tout près"]} onChange={(i) => onChange(GAMMAS[i])} />
  );
}

function Key({ also }: { also?: JSX.Element }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: CORAL }} /><b>défaut, et côté « défaut » de la frontière</b></span>
      <span><i style={{ background: SKY }} /><b>sans défaut</b></span>
      <span><i style={{ background: TEXT }} /><b>cerclé : un vecteur de support</b></span>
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
        client={challenge.id === "mislabel" ? run.rows.length - 1 : null} label="Les clients et la frontière de la machine à réparer" />
      <Key also={challenge.id === "gamma" ? undefined : (
        <>
          <span><i style={{ background: TEXT }} /><b>tirets : les bords de la marge</b></span>
          {challenge.id === "mislabel" && <span><i style={{ background: CORAL }} /><b>le losange : le client mal étiqueté</b></span>}
        </>
      )} />
    </>
  );
}

export default function SupportVectors(): JSX.Element {
  useDocumentTitle("Atlas — Machine à vecteurs de support");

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
        <ResultCard wide headline={["Largeur de la marge", fr(margin.width, 3)]} reading={marginReading(margin)}
          figures={[
            ["Sans votre client", fr(margin.without, 3)],
            ["Vecteurs de support", String(margin.model.support.length)],
            ["Score de votre client", fr(score, 2)],
          ]} />
      );
    }
    if (part === "soft") {
      const run = softRun(price);
      const n = OVERLAP.train.length;
      return (
        <ResultCard wide headline={["Vecteurs de support", `${run.model.support.length} sur ${n}`]} reading={softReading({ supports: run.model.support.length, n })}
          figures={[
            ["Largeur de la marge", fr(run.width, 3)],
            ["Dans la marge ou du mauvais côté", String(run.intruders)],
            ["Erreur sur l’entraînement", percent(run.train)],
            ["Erreur sur de nouveaux clients", percent(run.test)],
          ]} />
      );
    }
    const run = kernelRun(kernel);
    return (
      <ResultCard wide headline={["Nouveaux clients mal classés", percent(run.test)]} reading={kernelReading({ kind, train: run.train, test: run.test })}
        figures={[
          ["Sur l’entraînement", percent(run.train)],
          ["Vecteurs de support", `${run.model.support.length} sur ${BORROWERS.train.length}`],
          [`Les ${NEIGHBOURS} plus proches voisins`, percent(NEIGHBOURS_ERROR)],
          ["Bayes naïf", percent(BELLS_ERROR)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "margin") {
      return (
        <>
          <SvmChart rows={margin.rows} field={(p) => decision(margin.model, p)} ghost={(p) => decision(margin.base, p)}
            support={indices(margin.model.support)} margins client={margin.rows.length - 1} onSelect={setClient}
            label="Les clients, la frontière, sa marge et votre client" />
          <Key also={<><span><i style={{ background: TEXT }} /><b>le losange : votre client</b></span><span><i style={{ background: AMBER }} /><b>la frontière sans lui</b></span></>} />
          <p className="muted small-text">{margin.rows.length - 1} anciens clients simulés, et le vôtre : cliquez sur le plan pour le déplacer. Trait plein : la frontière, où le score vaut 0. Tirets : les bords de la marge, où il vaut −1 et 1.</p>
        </>
      );
    }
    if (part === "soft") {
      const run = softRun(price);
      return (
        <>
          <SvmChart rows={OVERLAP.train} field={(p) => decision(run.model, p)} support={indices(run.model.support)} margins
            label="Des clients qui se mêlent, la frontière et sa marge" />
          <Key />
          <p className="muted small-text">{OVERLAP.train.length} anciens clients simulés ; l’erreur sur les nouveaux est mesurée sur {OVERLAP.test.length} autres. Ici elle bouge peu : les deux groupes se chevauchent, et C change surtout sur quels clients la frontière s’appuie.</p>
        </>
      );
    }
    const run = kernelRun(kernel);
    return (
      <>
        <SvmChart rows={BORROWERS.train} field={run.field} support={indices(run.model.support)} margins={false}
          label="Les clients en disque et la frontière que trace le noyau" />
        <Key />
        <p className="muted small-text">Les clients des plus proches voisins et de Bayes naïf. Chaque colonne est standardisée avant de comparer les clients, et le prix d’une intrusion est fixé à C = {round(KERNEL_C)}.</p>
      </>
    );
  };

  return (
    <ThreeMoments to="/svm" title="Machine à vecteurs de support"
      lead="Entre deux classes, tracer la frontière qui laisse la bande vide la plus large. Seuls les clients qui la bordent la décident ; un noyau permet de la courber."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "margin" ? (
            <>
              <Choice question="Votre client a-t-il fait défaut ?" value={fault} options={[[1, "Oui"], [0, "Non"]]} onChange={setFault} />
              <Slider question="Première caractéristique de votre client (x₁)" value={client[0]} output={fr(client[0], 2)} min={0} max={1} step={0.01}
                onChange={(next) => setClient([next, client[1]])} />
              <Slider question="Seconde caractéristique (x₂)" value={client[1]} output={fr(client[1], 2)} min={0} max={1} step={0.01}
                onChange={(next) => setClient([client[0], next])} />
            </>
          ) : part === "soft" ? askPrice(C_VALUES, price, setPrice) : (
            <>
              <Choice question="Comment comparer deux clients ?" value={kind} options={[["linear", "Droite"], ["poly", "Polynôme"], ["rbf", "Gaussien"]]} onChange={setKind} />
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
                <Slider question="Combien de fois plus cher un défaut qui s’introduit ?" value={knobs.weight} output={`× ${knobs.weight}`}
                  min={WEIGHTS.min} max={WEIGHTS.max} ends={["comme les autres", `${WEIGHTS.max} fois`]} onChange={(next) => set({ weight: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "La machine à vecteurs de support garde, entre deux classes, la frontière dont la marge est la plus large.",
            "Seuls les vecteurs de support, les clients sur la marge ou au-delà, la déterminent. Les autres pourraient disparaître.",
            "C fixe le prix d’une intrusion : bas, une marge large et tolérante ; haut, une marge étroite qui se plie aux exceptions.",
            "Un noyau courbe la frontière sans écrire de colonnes en plus. C et γ se choisissent par validation croisée, sur des colonnes standardisées.",
          ]}
          source={<>Au-delà des diapositives : Introduction to Machine Learning cite la machine à vecteurs de support (séance 1 : compromis entre flexibilité et interprétation, mise à l’échelle) sans lui consacrer de séance. Clients simulés, optimisation (SMO) en JavaScript dans votre navigateur.{" "}
            <Link to="/k-plus-proches-voisins">Voir aussi les k plus proches voisins</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Beaucoup de droites séparent deux groupes. La machine préfère celle qui passe au plus loin des deux : autour d’elle, une bande vide, la marge. Plus elle est large, moins un client nouveau risque de basculer pour un détail.</p>
            <p>Quand les groupes se mêlent, des clients entrent dans la marge ou passent du mauvais côté. Chacun paie, et C dit combien.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>min ½‖w‖² + C Σ max(0, 1 − yᵢ f(xᵢ))</>} name="le prix d’une intrusion, réglé dans « La souplesse »" value={`C = ${round(price)}`} color={AMBER} />
              <span>,</span>
              <Term expr={<>marge = 2 / ‖w‖</>} name="la largeur obtenue dans « La marge »" value={fr(margin.width, 3)} color={MINT} />
              <span>,</span>
              <Term expr={<>f(x) = Σ αᵢ yᵢ K(xᵢ, x) + b</>} name="le score, où seuls les vecteurs de support ont un α non nul" value={fr(score, 2)} color={CORAL} />
            </div>
            <p>yᵢ vaut 1 pour un défaut et −1 sinon. Le noyau K remplace le produit scalaire : (1 + x·z)² pour le polynôme, exp(−γ‖x − z‖²) pour le gaussien. C’est l’astuce du noyau : comparer les clients comme s’ils avaient bien plus de colonnes, sans jamais les écrire.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Pour une droite, le score est un poids par colonne, plus une constante. Le client est celui placé dans « La marge ».</p>
            <div className="panel hand">
              <table className="fit" aria-label="Le score à la main">
                <thead><tr><th scope="col">terme</th><th scope="col">poids</th><th scope="col">valeur</th><th scope="col">produit</th></tr></thead>
                <tbody>
                  {w.map((weight, j) => <tr key={j}><th scope="row">{j === 0 ? "x₁" : "x₂"}</th><td>{fr(weight, 3)}</td><td>{fr(client[j], 2)}</td><td>{fr(weight * client[j], 3)}</td></tr>)}
                  <tr><th scope="row">constante</th><td /><td /><td>{fr(margin.model.b, 3)}</td></tr>
                  <tr><th scope="row">score</th><td /><td /><td>{fr(score, 3)}</td></tr>
                </tbody>
              </table>
            </div>
            <p>Score positif : côté « défaut ». Ici il vaut {fr(score, 2)}, et la marge mesure 2 / ‖w‖ = {fr(margin.width, 3)}.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Le score n’est pas une probabilité : pour en obtenir une, il faut ajuster une seconde courbe par-dessus, sur des données mises de côté. Quand une classe est rare, faites payer plus cher ses intrusions, sinon la machine peut ne jamais la prédire.</p>
            <p>Les distances comptent : standardisez les colonnes. Et le calcul grossit au moins comme le carré du nombre de clients, ce qui devient lourd sur de très grands fichiers.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
