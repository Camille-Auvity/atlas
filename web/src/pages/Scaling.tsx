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
import { money, num, percentOf } from "../lib/format";
import { arrivalReading, columnReading, unitReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LOCALE, tr } from "../lib/i18n";

const PARTS = [
  { id: "write", name: tr("Réécrire les colonnes", "Rewrite the columns") },
  { id: "who", name: tr("Qui y est sensible", "Who is sensitive to it") },
  { id: "new", name: tr("De nouveaux clients", "New clients") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  write: tr(
    "Le revenu et le taux d’endettement de clients simulés. Réécrivez les deux colonnes de la même façon, ajoutez un client hors norme, et regardez où vont les revenus.",
    "The income and debt ratio of simulated clients. Rewrite both columns the same way, add an outlier client, and see where the incomes go.",
  ),
  who: tr(
    "Quatre méthodes apprennent à prévoir un défaut à partir du revenu et du taux d’endettement. Changez l’unité du revenu, puis standardisez.",
    "Four methods learn to predict a default from income and debt ratio. Change the unit of income, then standardize.",
  ),
  new: tr(
    "Un modèle a appris sur des colonnes standardisées. De nouveaux clients arrivent, plus endettés : avec quels nombres les écrire ?",
    "A model has learned on standardized columns. New clients arrive, more indebted: which numbers should you write them with?",
  ),
};

const BOTH_COLUMNS = tr("Comment écrire les deux colonnes ?", "How to write the two columns?");
const FAR = tr("Quel revenu déclare un client hors norme ?", "What income does an outlier client report?");
const UNIT = tr("En quelle unité écrire le revenu ?", "In which unit to write income?");
const STANDARD = tr("Standardiser les colonnes d’abord ?", "Standardize the columns first?");
const RISE_Q = tr("De combien de points les nouveaux clients sont-ils plus endettés ?", "By how many points are the new clients more indebted?");
const SIZE = tr("Combien de nouveaux clients arrivent ensemble ?", "How many new clients arrive together?");
const WHOSE = tr("Avec quels nombres les écrire ?", "Which numbers to write them with?");

const WRITINGS: [Writing, string][] = [
  ["raw", tr("telles quelles", "as they are")], ["zscore", tr("centrées-réduites", "standardized")],
  ["minmax", tr("ramenées entre 0 et 1", "scaled between 0 and 1")], ["clipped", tr("rognées, puis centrées-réduites", "clipped, then standardized")],
];
const UNIT_OPTIONS: [Unit, string][] = [[1, "euros"], [1000, tr("milliers", "thousands")], [1_000_000, tr("millions", "millions")]];
const YES_NO: [boolean, string][] = [[false, tr("non", "no")], [true, tr("oui", "yes")]];
const SOURCE_OPTIONS: [Source, string][] = [
  ["train", tr("ceux de l’entraînement", "those of the training set")], ["own", tr("les leurs", "their own")], ["both", tr("les deux réunis", "both combined")],
];

const METHODS: [Method, string][] = [
  ["knn", tr(`${K} plus proches voisins`, `${K} nearest neighbors`)], ["ridge", tr(`Régression ridge (λ = ${LAMBDA})`, `Ridge regression (λ = ${LAMBDA})`)],
  ["ols", tr("Droite sans pénalité", "Line without a penalty")], ["tree", tr("Arbre de décision", "Decision tree")],
];

const OPENING = { writing: "zscore" as Writing, extreme: 0, unit: 1 as Unit, standard: false, rise: 10, size: SIZES.length - 1, source: "train" as Source };

const percent = (v: number) => percentOf(v, 1);
const grouped = (v: number) => v.toLocaleString(LOCALE);
const euros = (v: number) => money(grouped(Math.round(v)));
/** A value of the income column, as the writing leaves it. */
const shown = (v: number, writing: Writing) => (writing === "raw" ? euros(v) : num(v, 3));

/** What is done to the columns before the model reads them, told for the income. */
function recipe(writing: Writing, extreme: number): string {
  const { column: c } = column(writing, extreme);
  if (writing === "raw") return tr("Les deux colonnes telles quelles. Le graphique montre les revenus, en euros.", "Both columns as they are. The chart shows the incomes, in euros.");
  const rule = `(${tr("revenu", "income")} − ${grouped(Math.round(c.shift))}) / ${grouped(Math.round(c.scale))}`;
  const income = writing === "clipped"
    ? tr(`Revenu d’abord rogné entre ${euros(c.floor)} et ${euros(c.ceiling)}, puis ${rule}.`, `Income first clipped between ${euros(c.floor)} and ${euros(c.ceiling)}, then ${rule}.`)
    : tr(`Chaque revenu devient ${rule}.`, `Each income becomes ${rule}.`);
  return tr(`${income} Le taux d’endettement est réécrit de la même façon.`, `${income} The debt ratio is rewritten the same way.`);
}

/** What the new clients are counted against, when the model reads them. */
function counted(n: number, source: Source): string {
  if (source === "train") return tr("Taux d’endettement, en écarts-types autour de la moyenne de l’entraînement (trait pointillé).", "Debt ratio, in standard deviations around the training mean (dashed line).");
  const who = n === 1 ? tr("le nouveau est compté", "the new client is counted") : tr("les nouveaux sont comptés", "the new clients are counted");
  const against = source === "own"
    ? (n === 1 ? tr("autour de sa propre moyenne", "around their own mean") : tr("autour de leur propre moyenne, en écarts-types à eux", "around their own mean, in their own standard deviations"))
    : tr("autour d’une moyenne prise sur l’entraînement et eux réunis", "around a mean taken over the training set and them combined");
  return tr(`En bas, ${who} ${against} ; le modèle lit ces nombres comme des mesures de l’entraînement. Trait pointillé : zéro.`, `Below, ${who} ${against}; the model reads these numbers as training measurements. Dashed line: zero.`);
}

const WRITTEN_AS: Record<Writing, string> = {
  raw: tr("en euros", "in euros"), zscore: tr("centrés-réduits", "standardized"), minmax: tr("ramenés entre 0 et 1", "scaled between 0 and 1"), clipped: tr("rognés puis centrés-réduits", "clipped then standardized"),
};

function Incomes({ writing, extreme }: { writing: Writing; extreme: number }): JSX.Element {
  const written = column(writing, extreme);
  return (
    <>
      <p className="hint">{recipe(writing, extreme)}</p>
      <ColumnStrip written={written} name={(v) => (writing === "raw" ? euros(v) : num(v, 2))}
        label={tr(`Les revenus des ${written.values.length} clients, ${WRITTEN_AS[writing]}, du plus bas au plus haut`, `The incomes of the ${written.values.length} clients, ${WRITTEN_AS[writing]}, from lowest to highest`)} />
      <Legend entries={[
        [SKY, "clients"], [MINT, tr("les 9 sur 10 du milieu", "the middle 9 in 10")], [AMBER, tr(`un revenu de ${euros(TYPICAL)}`, `an income of ${euros(TYPICAL)}`)],
        ...(extreme ? [[CORAL, tr("le client hors norme", "the outlier client")] as [string, string]] : []),
      ]} />
    </>
  );
}

function Arrivals({ rise, n, source }: { rise: number; n: number; source: Source }): JSX.Element {
  return (
    <>
      <p className="hint">{counted(n, source)}</p>
      <SeenRatios batch={batch(rise, n, source)} label={tr("Le taux d’endettement des clients de l’entraînement, puis des nouveaux, tels que le modèle les lit", "The debt ratio of the training clients, then of the new ones, as the model reads them")} />
      <Legend entries={[[MUTED, tr("entraînement", "training")], [AMBER, tr("nouveaux clients", "new clients")]]} />
    </>
  );
}

function Weights({ unit, standard }: { unit: Unit; standard: boolean }): JSX.Element {
  const found = methods(unit, standard);
  return (
    <>
      <p className="hint">{tr("Ce qu’ajoute au risque de défaut un changement de chaque colonne, selon la droite. Barres : la taille de l’effet.", "What a change in each column adds to the risk of default, according to the line. Bars: the size of the effect.")}</p>
      <PairBars label={tr("Les poids avec et sans pénalité", "The weights with and without the penalty")} names={[tr("avec pénalité", "with penalty"), tr("sans", "without")]} most={0.25}
        rows={[[tr("10 000 € de revenu en plus", "€10,000 more income"), found.ridge[0], found.ols[0]], [tr("10 points d’endettement en plus", "10 more points of debt ratio"), found.ridge[1], found.ols[1]]]}
        format={(v) => `${v < 0 ? "−" : "+"}${num(Math.abs(v) * 100, 1)} pt`} />
    </>
  );
}

function Challenged({ challenge, knobs }: { challenge: ScalingChallenge; knobs: ScalingKnobs }): JSX.Element {
  if (challenge.id === "far") return <Incomes writing={knobs.writing} extreme={EXTREME} />;
  if (challenge.id === "unit") return <Weights unit={knobs.unit} standard={knobs.standard} />;
  return <Arrivals rise={RISE} n={ARRIVING} source={knobs.source} />;
}

export default function Scaling(): JSX.Element {
  useDocumentTitle(tr("Atlas — Mise à l’échelle des variables", "Atlas — Feature scaling"));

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
        <ResultCard wide headline={[tr("Place des 9 clients sur 10 du milieu sur l’axe", "Room taken on the axis by the middle 9 clients in 10"), percent(written.share)]}
          reading={columnReading({ writing, share: written.share, far: far > 0 })}
          figures={[
            [tr(`Un revenu de ${euros(TYPICAL)} s’écrit`, `An income of ${euros(TYPICAL)} is written`), shown(written.typical, writing)],
            [tr("Le plus haut revenu s’écrit", "The highest income is written"), shown(written.high, writing)],
            [tr(`Erreur des ${K} plus proches voisins`, `Error of the ${K} nearest neighbors`), percent(nearestError(writing, far))],
          ]} />
      );
    }
    if (part === "who") {
      const found = methods(unit, standard);
      return (
        <ResultCard wide headline={[tr("Erreur des plus proches voisins", "Error of the nearest neighbors"), percent(found.errors.knn)]}
          reading={unitReading({ unit, standard, errors: found.errors, reference: methods(unit, true).errors })}
          figures={[
            [tr("Erreur de la régression ridge", "Error of ridge regression"), percent(found.errors.ridge)],
            [tr("Erreur de la droite sans pénalité", "Error of the line without a penalty"), percent(found.errors.ols)],
            [tr("Erreur de l’arbre", "Error of the tree"), percent(found.errors.tree)],
            [tr("Sans jamais prévoir de défaut", "Never predicting a default"), percent(BASELINE)],
          ]} />
      );
    }
    const found = batch(rise / 100, n, source);
    return (
      <ResultCard wide headline={[n === 1 ? tr("Risque annoncé pour ce client", "Risk announced for this client") : tr("Défauts annoncés pour le lot", "Defaults announced for the batch"), percent(found.announced)]}
        reading={arrivalReading({ source, n, rise: rise / 100, announced: found.announced, real: found.real })}
        figures={[
          [n === 1 ? tr("Son risque réel (simulé)", "Their real risk (simulated)") : tr("Risque réel moyen (simulé)", "Average real risk (simulated)"), percent(found.real)],
          n === 1 ? [tr("A-t-il fait défaut ?", "Did they default?"), found.observed ? tr("oui", "yes") : tr("non", "no")] : [tr("Défauts observés dans le lot", "Defaults observed in the batch"), percent(found.observed)],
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
          <p className="hint">{tr(<>Part des {grouped(TEST.length)} clients de test mal prévus. Plus la barre est courte, mieux c’est.</>, <>Share of the {grouped(TEST.length)} test clients predicted wrongly. The shorter the bar, the better.</>)}</p>
          <PairBars label={tr("Les erreurs des quatre méthodes, ici et sur colonnes standardisées", "The errors of the four methods, here and on standardized columns")} names={[tr("ici", "here"), tr("standardisé", "standardized")]} most={0.35}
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
          <Slider question={FAR} value={extreme} output={far ? euros(far) : tr("aucun", "none")} min={0} max={EXTREMES.length - 1} ends={[tr("aucun", "none"), tr("dix millions", "ten million")]} onChange={setExtreme} />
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
        <Slider question={RISE_Q} value={rise} output={`+${rise} point${rise >= 2 ? "s" : ""}`} min={0} max={20} step={2} ends={[tr("comme avant", "as before"), tr("bien plus", "much more")]} onChange={setRise} />
        <Slider question={SIZE} value={size} output={String(n)} min={0} max={SIZES.length - 1} ends={[tr("un seul", "just one"), String(SIZES[SIZES.length - 1])]} onChange={setSize} />
        <Choice question={WHOSE} value={source} options={SOURCE_OPTIONS} onChange={setSource} />
      </>
    );
  };

  const live = column("zscore", far);

  return (
    <ThreeMoments to="/mise-a-l-echelle" title={tr("Mise à l’échelle des variables", "Feature scaling")}
      lead={tr("Un revenu en euros et un taux d’endettement entre 0 et 1 ne se comparent pas tels quels. Réécrivez les colonnes, voyez quelles méthodes y tiennent, et avec quels nombres écrire les nouveaux cas.",
        "An income in euros and a debt ratio between 0 and 1 cannot be compared as they are. Rewrite the columns, see which methods hold up, and which numbers to write the new cases with.")}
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
          retain={tr([
            "Mettre à l’échelle, c’est écrire une colonne dans une autre mesure : la standardisation retire la moyenne et divise par l’écart-type.",
            "Nécessaire quand la méthode compte des distances ou pèse la taille des coefficients : voisins, SVM, k-means, ACP, ridge, lasso, réseaux. Sans effet sur les prédictions des moindres carrés et des arbres.",
            "La moyenne, l’écart-type et les repères de rognage font partie du modèle : estimés sur l’entraînement, appliqués tels quels ensuite.",
            "Centrer-réduire ne change pas la forme d’une colonne : un client hors norme le reste. Il se traite à part.",
          ], [
            "Scaling means writing a column in another measure: standardization subtracts the mean and divides by the standard deviation.",
            "Needed when the method counts distances or weighs the size of coefficients: neighbors, SVM, k-means, PCA, ridge, lasso, networks. No effect on the predictions of least squares and trees.",
            "The mean, the standard deviation and the clipping marks are part of the model: estimated on the training set, then applied as they are.",
            "Standardizing does not change the shape of a column: an outlier client stays one. Deal with it separately.",
          ])}
          source={tr(
            <>Source : Introduction to Machine Learning, séance 1 (étapes 3a et 3b, fuite d’information), séance 3 pour ridge et lasso sur colonnes standardisées, séance 5 pour le réseau sur données brutes, séance 6 pour l’ACP et k-means. La mise entre 0 et 1, les clients simulés, la comparaison des quatre méthodes, les nouveaux clients et les trois défis vont au-delà des diapositives. Calculs en JavaScript dans votre navigateur. Voir aussi{" "}
              <Link to="/k-plus-proches-voisins">les plus proches voisins</Link> · <Link to="/ridge">la régression ridge</Link> · <Link to="/acp">l’ACP</Link> · <Link to="/reseau-de-neurones">le réseau de neurones</Link></>,
            <>Source: Introduction to Machine Learning, session 1 (steps 3a and 3b, information leakage), session 3 for ridge and lasso on standardized columns, session 5 for the network on raw data, session 6 for PCA and k-means. Scaling between 0 and 1, the simulated clients, the comparison of the four methods, the new clients and the three challenges go beyond the slides. Computed in JavaScript in your browser. See also{" "}
              <Link to="/k-plus-proches-voisins">k-nearest neighbors</Link> · <Link to="/ridge">ridge regression</Link> · <Link to="/acp">PCA</Link> · <Link to="/reseau-de-neurones">the neural network</Link></>,
          )}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Un modèle ne lit que des nombres, pas des unités. Un revenu en euros se compte en dizaines de milliers, un taux d’endettement tient entre 0 et 1 : pour une méthode qui mesure des distances, le premier écrase le second.",
              "A model reads only numbers, not units. An income in euros runs to tens of thousands, a debt ratio fits between 0 and 1: for a method that measures distances, the first crushes the second.")}</p>
            <p>{tr("Mettre à l’échelle écrit chaque colonne dans une mesure commune, le plus souvent en écarts-types autour de la moyenne. Un 0 est alors un client moyen, un 2 un client deux écarts-types au-dessus.",
              "Scaling writes each column in a common measure, most often in standard deviations around the mean. A 0 is then an average client, a 2 a client two standard deviations above.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <p>{tr(<>Pour un revenu de {euros(TYPICAL)}, avec les clients de la première partie{far ? " et leur client hors norme" : ""} :</>, <>For an income of {euros(TYPICAL)}, with the clients of the first part{far ? " and their outlier client" : ""}:</>)}</p>
            <div className="formula panel">
              <Term expr={<>x</>} name={tr("le revenu", "the income")} value={euros(TYPICAL)} color={AMBER} />
              <span>,</span>
              <Term expr={<>μ</>} name={tr("la moyenne d’entraînement", "the training mean")} value={euros(live.column.shift)} color={SKY} />
              <span>,</span>
              <Term expr={<>σ</>} name={tr("l’écart-type d’entraînement", "the training standard deviation")} value={euros(live.column.scale)} color={CORAL} />
              <span>,</span>
              <Term expr={<>(x − μ) / σ</>} name={tr("le revenu standardisé", "the standardized income")} value={num(live.typical, 3)} color={MINT} />
            </div>
          </section>
          <section>
            <h2>{tr("Plusieurs écritures", "Several ways of writing")}</h2>
            <p>{tr(<>Le même revenu, selon la façon d’écrire la colonne des {TRAIN.length} clients d’entraînement. Rogner remplace d’abord tout revenu en deçà du repère des 1 % ou au-delà de celui des 99 % par ce repère.</>,
              <>The same income, depending on how the column of the {TRAIN.length} training clients is written. Clipping first replaces any income below the 1% mark or above the 99% mark with that mark.</>)}</p>
            <div className="panel hand">
              <table aria-label={tr(`Le revenu de ${euros(TYPICAL)} selon l’écriture`, `The income of ${euros(TYPICAL)} by writing`)}>
                <thead><tr><th scope="col">{tr("Écriture", "Writing")}</th><th scope="col">{tr("sans client hors norme", "without an outlier client")}</th><th scope="col">{tr(<>avec un client à {euros(EXTREME)}</>, <>with a client at {euros(EXTREME)}</>)}</th></tr></thead>
                <tbody>
                  {([["zscore", tr("centrée-réduite", "standardized")], ["minmax", tr("entre 0 et 1", "between 0 and 1")], ["clipped", tr("rognée, puis centrée-réduite", "clipped, then standardized")]] as const).map(([w, name]) => (
                    <tr key={w}><th scope="row">{name}</th><td>{num(column(w, 0).typical, 3)}</td><td>{num(column(w, EXTREME).typical, 3)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>{tr("Qui y est sensible", "Who is sensitive to it")}</h2>
            <div className="panel hand">
              <table aria-label={tr("Qui est sensible à l’échelle", "Who is sensitive to scale")}>
                <thead><tr><th scope="col">{tr("Méthode", "Method")}</th><th scope="col">{tr("ce qu’elle regarde", "what it looks at")}</th><th scope="col">{tr("mettre à l’échelle ?", "scale it?")}</th></tr></thead>
                <tbody>
                  {([
                    [tr("k plus proches voisins", "k-nearest neighbors"), tr("des distances", "distances"), true],
                    [tr("Machine à vecteurs de support", "Support vector machine"), tr("des distances", "distances"), true],
                    ["k-means", tr("des distances aux centres", "distances to the centers"), true],
                    [tr("Analyse en composantes principales", "Principal component analysis"), tr("des variances", "variances"), true],
                    [tr("Ridge et lasso", "Ridge and lasso"), tr("la taille des coefficients", "the size of the coefficients"), true],
                    [tr("Réseau de neurones", "Neural network"), tr("la forme de la vallée à descendre", "the shape of the valley to descend"), true],
                    [tr("Moindres carrés (prédictions)", "Least squares (predictions)"), tr("des coefficients libres, qui compensent l’unité", "free coefficients, which make up for the unit"), false],
                    [tr("Arbres et forêts", "Trees and forests"), tr("l’ordre des valeurs", "the order of the values"), false],
                  ] as const).map(([method, what, needed]) => <tr key={method}><th scope="row">{method}</th><td>{what}</td><td>{needed ? tr("oui", "yes") : tr("non", "no")}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>{tr(<>Sur les clients simulés, {K} voisins, une ridge de pénalité {LAMBDA}, la même droite sans pénalité et un arbre de profondeur {DEPTH} :</>, <>On the simulated clients, {K} neighbors, a ridge with penalty {LAMBDA}, the same line without a penalty and a tree of depth {DEPTH}:</>)}</p>
            <div className="panel hand">
              <table aria-label={tr("L’erreur de quatre méthodes selon l’unité", "The error of four methods by unit")}>
                <thead><tr><th scope="col">{tr("Revenu", "Income")}</th><th scope="col">{tr("voisins", "neighbors")}</th><th scope="col">ridge</th><th scope="col">{tr("sans pénalité", "no penalty")}</th><th scope="col">{tr("arbre", "tree")}</th></tr></thead>
                <tbody>
                  {[...UNITS.map((u, i) => [tr(`en ${["euros", "milliers", "millions"][i]}`, `in ${["euros", "thousands", "millions"][i]}`), methods(u, false)] as const), [tr("standardisé", "standardized"), methods(1, true)] as const].map(([name, found]) => (
                    <tr key={name}><th scope="row">{name}</th>{METHODS.map(([method]) => <td key={method}>{percent(found.errors[method])}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>{tr("Séance 5 : un réseau entraîné sur les données brutes de crédit atteint 77,2 % de bonnes réponses, sous les 77,9 % qu’on obtient sans jamais prévoir de défaut, avec une AUC de 0,59 et 2,5 % des défauts détectés. Le même réseau sur données standardisées atteint une AUC de 0,755.", "Session 5: a network trained on the raw credit data reaches 77.2% correct answers, below the 77.9% you get by never predicting a default, with an AUC of 0.59 and 2.5% of defaults detected. The same network on standardized data reaches an AUC of 0.755.")}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("La fuite d’information. Calculer la moyenne et l’écart-type sur toutes les lignes avant de couper en entraînement et test fait entrer le test dans le modèle. Enchaînez la mise à l’échelle et le modèle, pour qu’elle soit réapprise sur l’entraînement seul.",
              "Information leakage. Computing the mean and standard deviation on all rows before splitting into training and test lets the test set into the model. Chain the scaling and the model, so that it is relearned on the training set alone.")}</p>
            <p>{tr("Les nouveaux cas. Ils s’écrivent avec les nombres de l’entraînement, même arrivés seuls : jamais avec les leurs.",
              "New cases. They are written with the training numbers, even when they arrive alone: never with their own.")}</p>
            <p>{tr("Le client hors norme. Une erreur de saisie se corrige. Une vraie valeur extrême se garde ; on peut la rogner, avec des repères calculés sur l’entraînement, au prix de la queue de la distribution, puisque au-delà du repère toutes les valeurs se lisent pareil. La séance 1 y voit un compromis entre biais et variance.",
              "The outlier client. A typing error is corrected. A truly extreme value is kept; you can clip it, with marks computed on the training set, at the cost of the tail of the distribution, since beyond the mark all values read the same. Session 1 sees a trade-off between bias and variance in it.")}</p>
            <p>{tr("Entre 0 et 1, seulement à l’entraînement. Un nouveau revenu plus haut que tous les anciens s’écrit au-delà de 1.",
              "Between 0 and 1, on the training set only. A new income higher than all the old ones is written beyond 1.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
