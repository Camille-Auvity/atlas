import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { Legend } from "../components/lab/lossCharts";
import { PairBars } from "../components/lab/PairBars";
import { ResultCard } from "../components/lab/ResultCard";
import { ColumnStrip, SeenRatios } from "../components/lab/scaleCharts";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, MUTED, SKY } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { ARRIVING, EXTREME, RISE, SCALING_CHALLENGES, type ScalingChallenge, type ScalingKnobs } from "../lib/challenges/scaling";
import {
  BASELINE, batch, column, DEPTH, EXTREMES, K, LAMBDA, methods, nearestError, SIZES, TEST, TRAIN, TYPICAL, UNITS,
  type Method, type Source, type Unit, type Writing,
} from "../lib/demos/scaling";
import { fr } from "../lib/format";
import { arrivalReading, columnReading, unitReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "write", name: "Réécrire les colonnes" }, { id: "who", name: "Qui y est sensible" }, { id: "new", name: "De nouveaux clients" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  write: "Le revenu et le taux d’endettement de clients simulés. Réécrivez les deux colonnes de la même façon, ajoutez un client hors norme, et regardez où vont les revenus.",
  who: "Quatre méthodes apprennent à prévoir un défaut à partir du revenu et du taux d’endettement. Changez l’unité du revenu, puis standardisez.",
  new: "Un modèle a appris sur des colonnes standardisées. De nouveaux clients arrivent, plus endettés : avec quels nombres les écrire ?",
};

const BOTH_COLUMNS = "Comment écrire les deux colonnes ?";
const FAR = "Quel revenu déclare un client hors norme ?";
const UNIT = "En quelle unité écrire le revenu ?";
const STANDARD = "Standardiser les colonnes d’abord ?";
const RISE_Q = "De combien de points les nouveaux clients sont-ils plus endettés ?";
const SIZE = "Combien de nouveaux clients arrivent ensemble ?";
const WHOSE = "Avec quels nombres les écrire ?";

const WRITINGS: [Writing, string][] = [["raw", "telles quelles"], ["zscore", "centrées-réduites"], ["minmax", "ramenées entre 0 et 1"], ["clipped", "rognées, puis centrées-réduites"]];
const UNIT_OPTIONS: [Unit, string][] = [[1, "euros"], [1000, "milliers"], [1_000_000, "millions"]];
const YES_NO: [boolean, string][] = [[false, "non"], [true, "oui"]];
const SOURCE_OPTIONS: [Source, string][] = [["train", "ceux de l’entraînement"], ["own", "les leurs"], ["both", "les deux réunis"]];

const METHODS: [Method, string][] = [["knn", `${K} plus proches voisins`], ["ridge", `Régression ridge (λ = ${LAMBDA})`], ["ols", "Droite sans pénalité"], ["tree", "Arbre de décision"]];

const OPENING = { writing: "zscore" as Writing, extreme: 0, unit: 1 as Unit, standard: false, rise: 10, size: SIZES.length - 1, source: "train" as Source };

const percent = (v: number) => `${fr(v * 100, 1)} %`;
const grouped = (v: number) => v.toLocaleString("fr-FR");
const euros = (v: number) => `${grouped(Math.round(v))} €`;
/** A value of the income column, as the writing leaves it. */
const shown = (v: number, writing: Writing) => (writing === "raw" ? euros(v) : fr(v, 3));

/** What is done to the columns before the model reads them, told for the income. */
function recipe(writing: Writing, extreme: number): string {
  const { column: c } = column(writing, extreme);
  if (writing === "raw") return "Les deux colonnes telles quelles. Le graphique montre les revenus, en euros.";
  const rule = `(revenu − ${grouped(Math.round(c.shift))}) / ${grouped(Math.round(c.scale))}`;
  const income = writing === "clipped" ? `Revenu d’abord rogné entre ${euros(c.floor)} et ${euros(c.ceiling)}, puis ${rule}.` : `Chaque revenu devient ${rule}.`;
  return `${income} Le taux d’endettement est réécrit de la même façon.`;
}

/** What the new clients are counted against, when the model reads them. */
function counted(n: number, source: Source): string {
  if (source === "train") return "Taux d’endettement, en écarts-types autour de la moyenne de l’entraînement (trait pointillé).";
  const who = n === 1 ? "le nouveau est compté" : "les nouveaux sont comptés";
  const against = source === "own" ? (n === 1 ? "autour de sa propre moyenne" : "autour de leur propre moyenne, en écarts-types à eux") : "autour d’une moyenne prise sur l’entraînement et eux réunis";
  return `En bas, ${who} ${against} ; le modèle lit ces nombres comme des mesures de l’entraînement. Trait pointillé : zéro.`;
}

const WRITTEN_AS: Record<Writing, string> = { raw: "en euros", zscore: "centrés-réduits", minmax: "ramenés entre 0 et 1", clipped: "rognés puis centrés-réduits" };

function Incomes({ writing, extreme }: { writing: Writing; extreme: number }): JSX.Element {
  const written = column(writing, extreme);
  return (
    <>
      <p className="hint">{recipe(writing, extreme)}</p>
      <ColumnStrip written={written} name={(v) => (writing === "raw" ? euros(v) : fr(v, 2))}
        label={`Les revenus des ${written.values.length} clients, ${WRITTEN_AS[writing]}, du plus bas au plus haut`} />
      <Legend entries={[[SKY, "clients"], [MINT, "les 9 sur 10 du milieu"], [AMBER, `un revenu de ${euros(TYPICAL)}`], ...(extreme ? [[CORAL, "le client hors norme"] as [string, string]] : [])]} />
    </>
  );
}

function Arrivals({ rise, n, source }: { rise: number; n: number; source: Source }): JSX.Element {
  return (
    <>
      <p className="hint">{counted(n, source)}</p>
      <SeenRatios batch={batch(rise, n, source)} label="Le taux d’endettement des clients de l’entraînement, puis des nouveaux, tels que le modèle les lit" />
      <Legend entries={[[MUTED, "entraînement"], [AMBER, "nouveaux clients"]]} />
    </>
  );
}

function Weights({ unit, standard }: { unit: Unit; standard: boolean }): JSX.Element {
  const found = methods(unit, standard);
  return (
    <>
      <p className="hint">Ce qu’ajoute au risque de défaut un changement de chaque colonne, selon la droite. Barres : la taille de l’effet.</p>
      <PairBars label="Les poids avec et sans pénalité" names={["avec pénalité", "sans"]} most={0.25}
        rows={[["10 000 € de revenu en plus", found.ridge[0], found.ols[0]], ["10 points d’endettement en plus", found.ridge[1], found.ols[1]]]}
        format={(v) => `${v < 0 ? "−" : "+"}${fr(Math.abs(v) * 100, 1)} pt`} />
    </>
  );
}

function Challenged({ challenge, knobs }: { challenge: ScalingChallenge; knobs: ScalingKnobs }): JSX.Element {
  if (challenge.id === "far") return <Incomes writing={knobs.writing} extreme={EXTREME} />;
  if (challenge.id === "unit") return <Weights unit={knobs.unit} standard={knobs.standard} />;
  return <Arrivals rise={RISE} n={ARRIVING} source={knobs.source} />;
}

export default function Scaling(): JSX.Element {
  useDocumentTitle("Atlas — Mise à l’échelle des variables");

  const [part, setPart] = useState<Part>("write");
  const [writing, setWriting] = useState<Writing>(OPENING.writing);
  const [extreme, setExtreme] = useState(OPENING.extreme);
  const [unit, setUnit] = useState<Unit>(OPENING.unit);
  const [standard, setStandard] = useState(OPENING.standard);
  const [rise, setRise] = useState(OPENING.rise);
  const [size, setSize] = useState(OPENING.size);
  const [source, setSource] = useState<Source>(OPENING.source);
  const [broken, setBroken] = useState(() => untouched(SCALING_CHALLENGES));

  const far = EXTREMES[extreme];
  const n = SIZES[size];

  const result = () => {
    if (part === "write") {
      const written = column(writing, far);
      return (
        <ResultCard wide headline={["Place des 9 clients sur 10 du milieu sur l’axe", percent(written.share)]}
          reading={columnReading({ writing, share: written.share, far: far > 0 })}
          figures={[
            [`Un revenu de ${euros(TYPICAL)} s’écrit`, shown(written.typical, writing)],
            ["Le plus haut revenu s’écrit", shown(written.high, writing)],
            [`Erreur des ${K} plus proches voisins`, percent(nearestError(writing, far))],
          ]} />
      );
    }
    if (part === "who") {
      const found = methods(unit, standard);
      return (
        <ResultCard wide headline={["Erreur des plus proches voisins", percent(found.errors.knn)]}
          reading={unitReading({ unit, standard, errors: found.errors, reference: methods(unit, true).errors })}
          figures={[
            ["Erreur de la régression ridge", percent(found.errors.ridge)],
            ["Erreur de la droite sans pénalité", percent(found.errors.ols)],
            ["Erreur de l’arbre", percent(found.errors.tree)],
            ["Sans jamais prévoir de défaut", percent(BASELINE)],
          ]} />
      );
    }
    const found = batch(rise / 100, n, source);
    return (
      <ResultCard wide headline={[n === 1 ? "Risque annoncé pour ce client" : "Défauts annoncés pour le lot", percent(found.announced)]}
        reading={arrivalReading({ source, n, rise: rise / 100, announced: found.announced, real: found.real })}
        figures={[
          [n === 1 ? "Son risque réel (simulé)" : "Risque réel moyen (simulé)", percent(found.real)],
          n === 1 ? ["A-t-il fait défaut ?", found.observed ? "oui" : "non"] : ["Défauts observés dans le lot", percent(found.observed)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "write") return <Incomes writing={writing} extreme={far} />;
    if (part === "who") {
      const found = methods(unit, standard);
      const reference = methods(unit, true);
      return (
        <>
          <p className="hint">Part des {grouped(TEST.length)} clients de test mal prévus. Plus la barre est courte, mieux c’est.</p>
          <PairBars label="Les erreurs des quatre méthodes, ici et sur colonnes standardisées" names={["ici", "standardisé"]} most={0.35}
            rows={METHODS.map(([method, name]) => [name, found.errors[method], reference.errors[method]])} format={percent} />
        </>
      );
    }
    return <Arrivals rise={rise / 100} n={n} source={source} />;
  };

  const controls = () => {
    if (part === "write") {
      return (
        <>
          <Choice question={BOTH_COLUMNS} value={writing} options={WRITINGS} onChange={setWriting} />
          <Slider question={FAR} value={extreme} output={far ? euros(far) : "aucun"} min={0} max={EXTREMES.length - 1} ends={["aucun", "dix millions"]} onChange={setExtreme} />
        </>
      );
    }
    if (part === "who") {
      return (
        <>
          <Choice question={UNIT} value={unit} options={UNIT_OPTIONS} onChange={setUnit} />
          <Choice question={STANDARD} value={standard} options={YES_NO} onChange={setStandard} />
        </>
      );
    }
    return (
      <>
        <Slider question={RISE_Q} value={rise} output={`+${rise} point${rise >= 2 ? "s" : ""}`} min={0} max={20} step={2} ends={["comme avant", "bien plus"]} onChange={setRise} />
        <Slider question={SIZE} value={size} output={String(n)} min={0} max={SIZES.length - 1} ends={["un seul", String(SIZES[SIZES.length - 1])]} onChange={setSize} />
        <Choice question={WHOSE} value={source} options={SOURCE_OPTIONS} onChange={setSource} />
      </>
    );
  };

  const live = column("zscore", far);

  return (
    <ThreeMoments to="/mise-a-l-echelle" title="Mise à l’échelle des variables"
      lead="Un revenu en euros et un taux d’endettement entre 0 et 1 ne se comparent pas tels quels. Réécrivez les colonnes, voyez quelles méthodes y tiennent, et avec quels nombres écrire les nouveaux cas."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={SCALING_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            if (challenge.id === "far") return <Choice question={BOTH_COLUMNS} value={knobs.writing} options={WRITINGS} onChange={(next) => set({ writing: next })} />;
            if (challenge.id === "unit") {
              return (
                <>
                  <Choice question={UNIT} value={knobs.unit} options={UNIT_OPTIONS} onChange={(next) => set({ unit: next })} />
                  <Choice question={STANDARD} value={knobs.standard} options={YES_NO} onChange={(next) => set({ standard: next })} />
                </>
              );
            }
            return <Choice question={WHOSE} value={knobs.source} options={SOURCE_OPTIONS} onChange={(next) => set({ source: next })} />;
          }} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Mettre à l’échelle, c’est écrire une colonne dans une autre mesure : la standardisation retire la moyenne et divise par l’écart-type.",
            "Nécessaire quand la méthode compte des distances ou pèse la taille des coefficients : voisins, SVM, k-means, ACP, ridge, lasso, réseaux. Sans effet sur les prédictions des moindres carrés et des arbres.",
            "La moyenne, l’écart-type et les repères de rognage font partie du modèle : estimés sur l’entraînement, appliqués tels quels ensuite.",
            "Centrer-réduire ne change pas la forme d’une colonne : un client hors norme le reste. Il se traite à part.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 1 (étapes 3a et 3b, fuite d’information), séance 3 pour ridge et lasso sur colonnes standardisées, séance 5 pour le réseau sur données brutes, séance 6 pour l’ACP et k-means. La mise entre 0 et 1, les clients simulés, la comparaison des quatre méthodes, les nouveaux clients et les trois défis vont au-delà des diapositives. Calculs en JavaScript dans votre navigateur. Voir aussi{" "}
            <Link to="/k-plus-proches-voisins">les plus proches voisins</Link> · <Link to="/ridge">la régression ridge</Link> · <Link to="/acp">l’ACP</Link> · <Link to="/reseau-de-neurones">le réseau de neurones</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Un modèle ne lit que des nombres, pas des unités. Un revenu en euros se compte en dizaines de milliers, un taux d’endettement tient entre 0 et 1 : pour une méthode qui mesure des distances, le premier écrase le second.</p>
            <p>Mettre à l’échelle écrit chaque colonne dans une mesure commune, le plus souvent en écarts-types autour de la moyenne. Un 0 est alors un client moyen, un 2 un client deux écarts-types au-dessus.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <p>Pour un revenu de {euros(TYPICAL)}, avec les clients de la première partie{far ? " et leur client hors norme" : ""} :</p>
            <div className="formula panel">
              <Term expr={<>x</>} name="le revenu" value={euros(TYPICAL)} color={AMBER} />
              <span>,</span>
              <Term expr={<>μ</>} name="la moyenne d’entraînement" value={euros(live.column.shift)} color={SKY} />
              <span>,</span>
              <Term expr={<>σ</>} name="l’écart-type d’entraînement" value={euros(live.column.scale)} color={CORAL} />
              <span>,</span>
              <Term expr={<>(x − μ) / σ</>} name="le revenu standardisé" value={fr(live.typical, 3)} color={MINT} />
            </div>
          </section>
          <section>
            <h2>Plusieurs écritures</h2>
            <p>Le même revenu, selon la façon d’écrire la colonne des {TRAIN.length} clients d’entraînement. Rogner remplace d’abord tout revenu en deçà du repère des 1 % ou au-delà de celui des 99 % par ce repère.</p>
            <div className="panel hand">
              <table aria-label={`Le revenu de ${euros(TYPICAL)} selon l’écriture`}>
                <thead><tr><th scope="col">Écriture</th><th scope="col">sans client hors norme</th><th scope="col">avec un client à {euros(EXTREME)}</th></tr></thead>
                <tbody>
                  {([["zscore", "centrée-réduite"], ["minmax", "entre 0 et 1"], ["clipped", "rognée, puis centrée-réduite"]] as const).map(([w, name]) => (
                    <tr key={w}><th scope="row">{name}</th><td>{fr(column(w, 0).typical, 3)}</td><td>{fr(column(w, EXTREME).typical, 3)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>Qui y est sensible</h2>
            <div className="panel hand">
              <table aria-label="Qui est sensible à l’échelle">
                <thead><tr><th scope="col">Méthode</th><th scope="col">ce qu’elle regarde</th><th scope="col">mettre à l’échelle ?</th></tr></thead>
                <tbody>
                  {([
                    ["k plus proches voisins", "des distances", true], ["Machine à vecteurs de support", "des distances", true], ["k-means", "des distances aux centres", true],
                    ["Analyse en composantes principales", "des variances", true], ["Ridge et lasso", "la taille des coefficients", true], ["Réseau de neurones", "la forme de la vallée à descendre", true],
                    ["Moindres carrés (prédictions)", "des coefficients libres, qui compensent l’unité", false], ["Arbres et forêts", "l’ordre des valeurs", false],
                  ] as const).map(([method, what, needed]) => <tr key={method}><th scope="row">{method}</th><td>{what}</td><td>{needed ? "oui" : "non"}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>Sur les clients simulés, {K} voisins, une ridge de pénalité {LAMBDA}, la même droite sans pénalité et un arbre de profondeur {DEPTH} :</p>
            <div className="panel hand">
              <table aria-label="L’erreur de quatre méthodes selon l’unité">
                <thead><tr><th scope="col">Revenu</th><th scope="col">voisins</th><th scope="col">ridge</th><th scope="col">sans pénalité</th><th scope="col">arbre</th></tr></thead>
                <tbody>
                  {[...UNITS.map((u, i) => [`en ${["euros", "milliers", "millions"][i]}`, methods(u, false)] as const), ["standardisé", methods(1, true)] as const].map(([name, found]) => (
                    <tr key={name}><th scope="row">{name}</th>{METHODS.map(([method]) => <td key={method}>{percent(found.errors[method])}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>Séance 5 : un réseau entraîné sur les données brutes de crédit atteint 77,2 % de bonnes réponses, sous les 77,9 % qu’on obtient sans jamais prévoir de défaut, avec une AUC de 0,59 et 2,5 % des défauts détectés. Le même réseau sur données standardisées atteint une AUC de 0,755.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>La fuite d’information. Calculer la moyenne et l’écart-type sur toutes les lignes avant de couper en entraînement et test fait entrer le test dans le modèle. Enchaînez la mise à l’échelle et le modèle, pour qu’elle soit réapprise sur l’entraînement seul.</p>
            <p>Les nouveaux cas. Ils s’écrivent avec les nombres de l’entraînement, même arrivés seuls : jamais avec les leurs.</p>
            <p>Le client hors norme. Une erreur de saisie se corrige. Une vraie valeur extrême se garde ; on peut la rogner, avec des repères calculés sur l’entraînement, au prix de la queue de la distribution, puisque au-delà du repère toutes les valeurs se lisent pareil. La séance 1 y voit un compromis entre biais et variance.</p>
            <p>Entre 0 et 1, seulement à l’entraînement. Un nouveau revenu plus haut que tous les anciens s’écrit au-delà de 1.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
