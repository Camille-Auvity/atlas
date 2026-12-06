import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { CellImages, DigitMatrix, FourCells, GroupBars, PrintedMatrix, SmallMatrix, type Direction } from "../components/lab/confusionTables";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { confusionChallenges, HEAVY, THRESHOLD_A, TIMES, type ConfusionChallenge, type ConfusionKnobs } from "../lib/challenges/confusion";
import {
  accuracy, COURSE_AUDIT, COURSE_MATRIX, COURSE_THRESHOLDS, GROUPS, groups, macroRecall, mostConfused, oneVsRest, precisionOf, recallOf,
  rowShare, columnShare, smallSample, weighted, type DigitReading, type Place, type View,
} from "../lib/demos/confusion";
import { countsAt, rates, type Counts } from "../lib/demos/roc";
import { retryReading, useDigitReading } from "../lib/digitReadingStore";
import { num, percentOf } from "../lib/format";
import { cellReading, directionReading, groupReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LOCALE, tr } from "../lib/i18n";

const PARTS = [
  { id: "four", name: tr("Les quatre cases", "The four cells") }, { id: "ten", name: tr("Dix chiffres", "Ten digits") }, { id: "groups", name: tr("Deux groupes", "Two groups") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  four: tr("Déplacez le seuil, puis changez le sens de lecture : le même tableau répond à trois questions différentes.",
    "Move the threshold, then change the reading direction: the same table answers three different questions."),
  ten: tr("Un modèle simple lit 1 000 chiffres jamais vus : il compare chaque image à l’image moyenne de chaque chiffre. Cliquez une case pour voir ce qu’elle contient.",
    "A simple model reads 1,000 digits it has never seen: it compares each image with the average image of each digit. Click a cell to see what it holds."),
  groups: tr("Deux groupes de clients, dont l’un fait deux fois plus souvent défaut, sont jugés au même seuil. Réglez-le et comparez les deux matrices.",
    "Two groups of clients, one of which defaults twice as often, are judged at the same threshold. Set it and compare the two matrices."),
};

const WAY = tr("Dans quel sens lire le tableau ?", "Which way should the table be read?");
const REFUSE = tr("À partir de quelle probabilité refuser le client ?", "From what probability should the client be refused?");
const SHOWN = tr("Que montre chaque case ?", "What does each cell show?");
const COLOURED = tr("Que montre la couleur des cases ?", "What does the color of the cells show?");
const WRITTEN = tr("Quel chiffre était écrit ?", "Which digit was written?");
const ANSWERED = tr("Quelle réponse du modèle regarder ?", "Which answer of the model to look at?");
const BOTH = tr("À partir de quel risque estimé refuser un client, quel que soit son groupe ?", "From what estimated risk should a client be refused, whatever the group?");
const KNOWS = tr("Que sait le modèle du groupe ?", "What does the model know about the group?");
const LAYOUT = tr("Que valent les quatre nombres, dans l’ordre d’affichage ?", "What do the four numbers stand for, in the order printed?");
const FREQUENT = tr(`Combien de fois plus de ${HEAVY} que des autres chiffres ?`, `How many times more ${HEAVY}s than the other digits?`);
const FOR_B = tr("À partir de quel risque refuser un client du groupe B ?", "From what risk should a client of group B be refused?");
const OFTEN: [string, string] = [tr("refuser souvent", "refuse often"), tr("rarement", "rarely")];
const NONE = tr("aucun refus", "no refusals");

const DIRECTIONS: [Direction, string][] = [
  ["row", tr("par ligne : ce qui s’est passé", "by row: what happened")], ["column", tr("par colonne : la décision", "by column: the decision")],
  ["total", tr("sur tous les clients", "over all clients")],
];
const VIEWS: [View, string][] = [
  ["count", tr("le nombre d’images", "the number of images")], ["row", tr("la part de la ligne", "the share of the row")], ["column", tr("la part de la colonne", "the share of the column")],
];

const percent = (v: number) => percentOf(v, 1);
const share = (v: number | null) => (v === null ? tr("non définie", "undefined") : percent(v));
const grouped = (v: number) => v.toLocaleString(LOCALE);
const two = (v: number) => num(v, 2);
const defaults = (c: Counts) => (c.tp + c.fn) / (c.tp + c.fn + c.fp + c.tn);
const refusedShare = (c: Counts) => (c.tp + c.fp) / (c.tp + c.fn + c.fp + c.tn);

const AUDIT_MODELS: Record<string, string> = { "avec le sexe": tr("avec le sexe", "with sex"), "sans le sexe": tr("sans le sexe", "without sex") };

const OPENING = { threshold: 0.3, direction: "row" as Direction, view: "count" as View, place: { truth: 8, answered: 3 } as Place, common: 0.22, knows: true };

const SquaresLegend = (): JSX.Element => (
  <div className="legend">
    <span><i className="solid" style={{ background: CORAL }} /><b>{tr("un client qui a fait défaut", "a client who defaulted")}</b></span>
    <span><i className="hollow" /><b>{tr("un bon client (carré évidé)", "a good client (hollow square)")}</b></span>
  </div>
);

function Waiting({ failed }: { failed: boolean }): JSX.Element {
  if (!failed) return <p className="muted">{tr("Les chiffres se chargent…", "The digits are loading…")}</p>;
  return (
    <div>
      <p>{tr("Les chiffres n’ont pas pu être chargés.", "The digits could not be loaded.")}</p>
      <button type="button" className="btn primary" onClick={retryReading}>{tr("Réessayer", "Try again")}</button>
    </div>
  );
}

/** The two groups, each with its matrix, then their error rates side by side. */
function TwoGroups({ a, b, captions }: { a: Counts; b: Counts; captions: [string, string] }): JSX.Element {
  return (
    <>
      <div className="duo">
        {([["A", a], ["B", b]] as const).map(([name, counts], i) => (
          <figure key={name}>
            <figcaption>{captions[i]}</figcaption>
            <SmallMatrix counts={counts} label={tr(`Matrice du groupe ${name}`, `Group ${name} matrix`)} />
          </figure>
        ))}
      </div>
      <GroupBars rows={[
        [tr("Bons clients refusés", "Good clients refused"), a.falsePositiveRate, b.falsePositiveRate],
        [tr("Défauts acceptés", "Defaults accepted"), 1 - a.recall, 1 - b.recall],
        [tr("Clients refusés", "Clients refused"), refusedShare(a), refusedShare(b)],
      ]} />
    </>
  );
}

function Challenged({ challenge, knobs, digits, failed }: { challenge: ConfusionChallenge; knobs: ConfusionKnobs; digits: DigitReading | null; failed: boolean }): JSX.Element {
  if (challenge.id === "order") {
    return (
      <>
        <PrintedMatrix layout={knobs.layout} />
        <p className="muted small-text">{tr("Les quatre nombres restent à leur place : seul le nom que vous leur donnez change.", "The four numbers stay in place: only the name you give them changes.")}</p>
      </>
    );
  }
  if (challenge.id === "darkest") {
    if (!digits) return <Waiting failed={failed} />;
    return (
      <>
        <DigitMatrix matrix={weighted(digits.matrix, HEAVY, knobs.times)} view={knobs.view} outline label={tr(`La matrice du test où les ${HEAVY} sont plus nombreux`, `The matrix of the test where the ${HEAVY}s are more numerous`)} />
        <p className="muted small-text">
          {tr("La case cerclée d’ambre est l’erreur la plus foncée.", "The cell ringed in amber is the darkest error.")}{" "}
          {knobs.times === 1 ? tr("Le test compte ici autant d’images de chaque chiffre.", "The test here holds as many images of each digit.")
            : tr(`Chaque image de ${HEAVY} du test compte ${knobs.times} fois, comme dans un test où les ${HEAVY} seraient plus nombreux et se liraient de même.`,
              `Each image of a ${HEAVY} in the test counts ${knobs.times} times, as in a test where the ${HEAVY}s were more numerous and read the same way.`)}
        </p>
      </>
    );
  }
  const a = countsAt(groups(true).a, THRESHOLD_A);
  const b = countsAt(groups(true).b, knobs.thresholdB);
  return <TwoGroups a={a} b={b} captions={[tr(`Groupe A, refusé au-dessus de ${two(THRESHOLD_A)}`, `Group A, refused above ${two(THRESHOLD_A)}`), tr(`Groupe B, refusé au-dessus de ${two(knobs.thresholdB)}`, `Group B, refused above ${two(knobs.thresholdB)}`)]} />;
}

/** The ten digits, each against the nine others. */
function OneByOne({ digits }: { digits: DigitReading }): JSX.Element {
  const m = digits.matrix;
  const heavy = weighted(m, HEAVY, TIMES.max);
  return (
    <>
      <div className="panel hand">
        <table aria-label={tr("Chaque chiffre contre les neuf autres", "Each digit against the nine others")}>
          <thead>
            <tr>
              <th scope="col">{tr("Chiffre", "Digit")}</th><th scope="col">{tr("vrais positifs", "true positives")}</th><th scope="col">{tr("faux négatifs", "false negatives")}</th>
              <th scope="col">{tr("faux positifs", "false positives")}</th><th scope="col">{tr("rappel", "recall")}</th><th scope="col">{tr("précision", "precision")}</th>
            </tr>
          </thead>
          <tbody>
            {m.map((_, k) => {
              const c = oneVsRest(m, k);
              return <tr key={k}><th scope="row">{k}</th><td>{c.tp}</td><td>{c.fn}</td><td>{c.fp}</td><td>{share(recallOf(m, k))}</td><td>{share(precisionOf(m, k))}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
      <p>
        {tr(`L’exactitude est de ${percent(accuracy(m))}, comme la moyenne des dix rappels, parce qu’il y a autant d’images de chaque chiffre. Avec ${TIMES.max} fois plus de ${HEAVY}, elle passe à ${percent(accuracy(heavy))} sans que le modèle ait changé ; la moyenne des rappels reste à ${percent(macroRecall(heavy))}.`,
          `Accuracy is ${percent(accuracy(m))}, the same as the average of the ten recalls, because there are as many images of each digit. With ${TIMES.max} times more ${HEAVY}s, it moves to ${percent(accuracy(heavy))} without the model having changed; the average of the recalls stays at ${percent(macroRecall(heavy))}.`)}
      </p>
    </>
  );
}

export default function ConfusionMatrix(): JSX.Element {
  useDocumentTitle(tr("Atlas — Matrice de confusion", "Atlas — Confusion matrix"));

  const { digits, failed } = useDigitReading();
  const [part, setPart] = useState<Part>("four");
  const [threshold, setThreshold] = useState(OPENING.threshold);
  const [direction, setDirection] = useState<Direction>(OPENING.direction);
  const [view, setView] = useState<View>(OPENING.view);
  const [place, setPlace] = useState<Place>(OPENING.place);
  const [common, setCommon] = useState(OPENING.common);
  const [knows, setKnows] = useState(OPENING.knows);
  const challenges = useMemo(() => confusionChallenges(digits, failed), [digits, failed]);
  const [broken, setBroken] = useState(() => untouched(confusionChallenges(null)));

  const sample = useMemo(() => smallSample(), []);
  const at = countsAt(sample, threshold);
  const refused = at.tp + at.fp;
  const accepted = at.fn + at.tn;
  const precision = refused ? percent(at.precision) : tr("non définie", "undefined");
  const pair = groups(knows);
  const a = countsAt(pair.a, common);
  const b = countsAt(pair.b, common);

  const result = () => {
    if (part === "four") {
      const headline: [string, string] = direction === "row" ? [tr("Défauts détectés (rappel)", "Defaults caught (recall)"), percent(at.recall)]
        : direction === "column" ? [tr("Refus justifiés (précision)", "Justified refusals (precision)"), precision]
          : [tr("Bonnes réponses (exactitude)", "Correct answers (accuracy)"), percent(at.accuracy)];
      return (
        <ResultCard wide headline={headline} reading={directionReading(direction, at)}
          figures={direction === "row" ? [[tr("Défauts manqués", "Defaults missed"), percent(1 - at.recall)], [tr("Bons clients refusés", "Good clients refused"), percent(at.falsePositiveRate)]]
            : direction === "column" ? [[tr("Refus injustifiés", "Unjustified refusals"), refused ? percent(1 - at.precision) : NONE], [tr("Défauts parmi les acceptés", "Defaults among those accepted"), accepted ? percent(at.fn / accepted) : tr("aucun accepté", "none accepted")]]
              : [[tr("Sans jamais refuser", "Never refusing"), percent(at.baseline)], [tr("Erreurs", "Errors"), String(at.fp + at.fn)]]} />
      );
    }
    if (part === "ten") {
      if (!digits) return <ResultCard wide headline={[tr("Images bien lues", "Images read correctly"), "—"]}
        reading={failed ? tr("Les chiffres n’ont pas pu être chargés.", "The digits could not be loaded.") : tr("Les chiffres se chargent.", "The digits are loading.")} figures={[]} />;
      const m = digits.matrix;
      const { truth, answered } = place;
      const often = mostConfused(m);
      return (
        <ResultCard wide headline={[tr("Images bien lues", "Images read correctly"), percent(accuracy(m))]}
          reading={cellReading({ truth, answered, count: m[truth][answered], row: rowShare(m, truth, answered) ?? 0, column: columnShare(m, truth, answered) ?? 0 })}
          figures={[
            [tr(`Rappel du ${truth}`, `Recall of the ${truth}`), share(recallOf(m, truth))],
            [tr(`Précision du ${answered}`, `Precision of the ${answered}`), share(precisionOf(m, answered))],
            [tr("Moyenne des rappels", "Average of the recalls"), percent(macroRecall(m))],
            [tr("Erreur la plus fréquente", "Most frequent error"), tr(`${often.truth} pris pour ${often.answered} (${often.count})`, `${often.truth} taken for ${often.answered} (${often.count})`)],
          ]} />
      );
    }
    return (
      <ResultCard wide headline={[tr("Écart sur les bons clients refusés, en points", "Gap in good clients refused, in points"), num(Math.abs(a.falsePositiveRate - b.falsePositiveRate) * 100, 1)]}
        reading={groupReading({ falsePositive: a.falsePositiveRate, falseNegative: 1 - a.recall }, { falsePositive: b.falsePositiveRate, falseNegative: 1 - b.recall })}
        figures={[
          [tr("Clients refusés en A", "Clients refused in A"), percent(refusedShare(a))],
          [tr("Clients refusés en B", "Clients refused in B"), percent(refusedShare(b))],
          [tr("Refus justifiés en A", "Justified refusals in A"), a.tp + a.fp ? percent(a.precision) : NONE],
          [tr("Refus justifiés en B", "Justified refusals in B"), b.tp + b.fp ? percent(b.precision) : NONE],
        ]} />
    );
  };

  const chart = () => {
    if (part === "four") {
      return (
        <>
          <p className="hint">{tr(`${sample.length} clients simulés, un carré chacun.`, `${sample.length} simulated clients, one square each.`)}</p>
          <FourCells counts={at} direction={direction} />
          <SquaresLegend />
        </>
      );
    }
    if (part === "ten") {
      if (!digits) return <Waiting failed={failed} />;
      return (
        <>
          <DigitMatrix matrix={digits.matrix} view={view} selected={place} onSelect={setPlace} label={tr("La matrice des dix chiffres", "The ten-digit matrix")} />
          <CellImages examples={digits.cell(place.truth, place.answered)} means={digits.means} place={place} />
        </>
      );
    }
    return (
      <>
        <p className="hint">{tr(`${grouped(GROUPS.n)} clients simulés par groupe.`, `${grouped(GROUPS.n)} simulated clients per group.`)}</p>
        <TwoGroups a={a} b={b} captions={[tr(`Groupe A : ${percent(defaults(a))} de défauts`, `Group A: ${percent(defaults(a))} defaults`), tr(`Groupe B : ${percent(defaults(b))} de défauts`, `Group B: ${percent(defaults(b))} defaults`)]} />
        <p className="muted small-text">
          {tr("Sous chaque nombre, sa part de la ligne.", "Under each number, its share of the row.")}{" "}
          {knows ? tr("Ici, chaque groupe a son propre modèle.", "Here, each group has its own model.")
            : tr("Dans le groupe A, tous les clients ont aussi un score un peu plus haut : le score porte une trace du groupe, comme les variables relais dont parle le cours.",
              "In group A, all clients also get a slightly higher score: the score carries a trace of the group, like the proxy variables the course mentions.")}
        </p>
      </>
    );
  };

  const controls = () => {
    if (part === "four") {
      return (
        <>
          <Slider question={REFUSE} value={threshold} output={two(threshold)} min={0.02} max={0.98} step={0.01} ends={OFTEN} onChange={setThreshold} />
          <Choice question={WAY} value={direction} options={DIRECTIONS} onChange={setDirection} />
        </>
      );
    }
    if (part === "ten") {
      return (
        <>
          <Choice question={SHOWN} value={view} options={VIEWS} onChange={setView} />
          <Slider question={WRITTEN} value={place.truth} min={0} max={9} onChange={(truth) => setPlace({ ...place, truth })} />
          <Slider question={ANSWERED} value={place.answered} min={0} max={9} onChange={(answered) => setPlace({ ...place, answered })} />
        </>
      );
    }
    return (
      <>
        <Slider question={BOTH} value={common} output={two(common)} min={0.02} max={0.6} step={0.01} ends={OFTEN} onChange={setCommon} />
        <Choice question={KNOWS} value={knows} options={[[true, tr("il le connaît", "it knows it")], [false, tr("il ne le voit pas", "it does not see it")]]} onChange={setKnows} />
      </>
    );
  };

  const course = rates(COURSE_MATRIX);
  const { tp, fn, fp, tn } = COURSE_MATRIX;
  const all = tp + fn + fp + tn;

  return (
    <ThreeMoments to="/matrice-de-confusion" title={tr("Matrice de confusion", "Confusion matrix")}
      lead={tr("Un modèle répond, la réalité tranche. La matrice de confusion range chaque cas selon les deux. Lisez-la en ligne, en colonne, à dix classes, puis d’un groupe à l’autre.",
        "A model answers, reality decides. The confusion matrix sorts each case by both. Read it by row, by column, with ten classes, then from one group to another.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={challenges} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} digits={digits} failed={failed} />}
          controls={(challenge, knobs, set) => {
            if (challenge.id === "order") {
              return <Choice question={LAYOUT} value={knobs.layout}
                options={[["slide", tr("VP, FN, FP, VN", "TP, FN, FP, TN")], ["columns", tr("VP, FP, FN, VN", "TP, FP, FN, TN")], ["sklearn", tr("VN, FP, FN, VP", "TN, FP, FN, TP")], ["mirror", tr("VN, FN, FP, VP", "TN, FN, FP, TP")]]} onChange={(layout) => set({ layout })} />;
            }
            if (challenge.id === "darkest") {
              return (
                <>
                  <Choice question={COLOURED} value={knobs.view} options={VIEWS} onChange={(next) => set({ view: next })} />
                  <Slider question={FREQUENT} value={knobs.times} output={tr(`${knobs.times} fois`, `${knobs.times} times`)} min={TIMES.min} max={TIMES.max} ends={[tr("autant", "as many"), tr("dix fois plus", "ten times more")]} onChange={(times) => set({ times })} />
                </>
              );
            }
            return <Slider question={FOR_B} value={knobs.thresholdB} output={two(knobs.thresholdB)} min={0.02} max={0.6} step={0.01} ends={OFTEN} onChange={(thresholdB) => set({ thresholdB })} />;
          }} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "La matrice de confusion croise ce qui s’est passé, en ligne, et ce que le modèle a répondu, en colonne. Les bonnes réponses sont sur la diagonale.",
            "Lue en ligne, elle donne le rappel ; en colonne, la précision. Dites toujours dans quel sens vous la lisez.",
            "L’ordre des lignes et des colonnes change d’un outil à l’autre : vérifiez un total que vous connaissez avant d’interpréter une case.",
            "L’exactitude ne dit ni quelle classe est mal lue, ni qui supporte les erreurs : comparez les lignes, puis les groupes.",
          ], [
            "The confusion matrix crosses what happened, in rows, with what the model answered, in columns. The right answers are on the diagonal.",
            "Read by row, it gives recall; by column, precision. Always say which way you are reading it.",
            "The order of rows and columns changes from one tool to another: check a total you know before interpreting a cell.",
            "Accuracy says neither which class is misread nor who bears the errors: compare the rows, then the groups.",
          ])}
          source={tr(
            <>Source : Introduction to Machine Learning, séance 5, partie G, pour la matrice de confusion et ses taux ; séance 2 pour le choix du seuil et l’audit par groupe. La matrice à dix classes, le modèle à l’image moyenne, l’ordre des cases de scikit-learn, les clients simulés et les trois défis vont au-delà des diapositives. Chiffres manuscrits : MNIST (LeCun et Cortes, licence CC BY-SA 3.0). Calculs en JavaScript dans votre navigateur. Voir aussi{" "}
              <Link to="/precision-rappel">précision, rappel et F1</Link> · <Link to="/courbe-roc">la courbe ROC</Link> · <Link to="/chiffre-dessine">reconnaître un chiffre</Link></>,
            <>Source: Introduction to Machine Learning, session 5, part G, for the confusion matrix and its rates; session 2 for the choice of the threshold and the audit by group. The ten-class matrix, the average-image model, scikit-learn’s cell order, the simulated clients and the three challenges go beyond the slides. Handwritten digits: MNIST (LeCun and Cortes, CC BY-SA 3.0 license). Computed in JavaScript in your browser. See also{" "}
              <Link to="/precision-rappel">precision, recall and F1</Link> · <Link to="/courbe-roc">the ROC curve</Link> · <Link to="/chiffre-dessine">recognizing a digit</Link></>)}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Chaque cas a deux étiquettes : ce qui s’est vraiment passé, et ce que le modèle a répondu. La matrice de confusion compte les cas pour chaque paire. Avec deux classes, elle a quatre cases : vrais positifs, faux négatifs, faux positifs, vrais négatifs.",
              "Each case has two labels: what really happened, and what the model answered. The confusion matrix counts the cases for each pair. With two classes, it has four cells: true positives, false negatives, false positives, true negatives.")}</p>
            <p>{tr("Un total de bonnes réponses cache comment le modèle se trompe. La matrice le montre : quelles erreurs, en quel nombre, et au détriment de quelle classe.",
              "A total of right answers hides how the model goes wrong. The matrix shows it: which errors, how many, and at the expense of which class.")}</p>
            <p>{tr("Elle se lit dans deux sens. En ligne, on part de ce qui s’est passé : parmi les défauts, combien sont détectés ? En colonne, on part de la réponse : parmi les refus, combien sont justifiés ? Les deux questions n’ont pas la même réponse.",
              "It reads in two directions. By row, you start from what happened: among the defaults, how many are caught? By column, you start from the answer: among the refusals, how many are justified? The two questions do not have the same answer.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <p>{tr(`Sur les ${sample.length} clients de la première partie, au seuil ${two(threshold)} :`, `On the ${sample.length} clients of the first part, at threshold ${two(threshold)}:`)}</p>
            <div className="formula panel">
              <Term expr={tr(<>rappel = VP / (VP + FN)</>, <>recall = TP / (TP + FN)</>)} name={tr("en ligne", "by row")} value={percent(at.recall)} color={CORAL} />
              <span>,</span>
              <Term expr={tr(<>précision = VP / (VP + FP)</>, <>precision = TP / (TP + FP)</>)} name={tr("en colonne", "by column")} value={precision} color={AMBER} />
              <span>,</span>
              <Term expr={tr(<>exactitude = (VP + VN) / n</>, <>accuracy = (TP + TN) / n</>)} name={tr("sur tout le tableau", "over the whole table")} value={percent(at.accuracy)} color={MINT} />
            </div>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
            <p>{tr(`Séance 5 : un réseau refuse les clients dont la probabilité de défaut dépasse 0,5. Sur les ${grouped(all)} clients de test :`,
              `Session 5: a network refuses the clients whose probability of default exceeds 0.5. On the ${grouped(all)} test clients:`)}</p>
            <div className="panel hand">
              <table aria-label={tr("La matrice du cours", "The course matrix")} className="fit">
                <thead><tr><td /><th scope="col">{tr("prédit : défaut", "predicted: default")}</th><th scope="col">{tr("prédit : pas de défaut", "predicted: no default")}</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("défaut", "default")}</th><td>{grouped(tp)}</td><td>{grouped(fn)}</td></tr>
                  <tr><th scope="row">{tr("pas de défaut", "no default")}</th><td>{grouped(fp)}</td><td>{grouped(tn)}</td></tr>
                </tbody>
              </table>
            </div>
            <div className="panel hand">
              <table aria-label={tr("Ce que la matrice du cours permet de calculer", "What the course matrix lets you compute")}>
                <thead><tr><th scope="col">{tr("Quantité", "Quantity")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("valeur", "value")}</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("Exactitude", "Accuracy")}</th><td>({grouped(tp)} + {grouped(tn)}) / {grouped(all)}</td><td>{percent(course.accuracy)}</td></tr>
                  <tr><th scope="row">{tr("Rappel", "Recall")}</th><td>{grouped(tp)} / ({grouped(tp)} + {grouped(fn)})</td><td>{percent(course.recall)}</td></tr>
                  <tr><th scope="row">{tr("Précision", "Precision")}</th><td>{grouped(tp)} / ({grouped(tp)} + {grouped(fp)})</td><td>{percent(course.precision)}</td></tr>
                  <tr><th scope="row">{tr("Taux de faux positifs", "False positive rate")}</th><td>{grouped(fp)} / ({grouped(fp)} + {grouped(tn)})</td><td>{percent(course.falsePositiveRate)}</td></tr>
                </tbody>
              </table>
            </div>
            <p>{tr(`Répondre « pas de défaut » à tout le monde donnerait ${percent(course.baseline)} d’exactitude. Le réseau fait un peu mieux, mais laisse passer deux défauts sur trois.`,
              `Answering “no default” for everyone would give ${percent(course.baseline)} accuracy. The network does a little better, but lets two defaults out of three through.`)}</p>
            <p>{tr("Le seuil change la matrice. Séance 2, une régression logistique sur 10 000 clients de test, où ne jamais refuser donne 78,2 % :",
              "The threshold changes the matrix. Session 2, a logistic regression on 10,000 test clients, where never refusing gives 78.2%:")}</p>
            <div className="panel hand">
              <table aria-label={tr("Deux seuils sur les mêmes 10 000 clients", "Two thresholds on the same 10,000 clients")}>
                <thead>
                  <tr>
                    <th scope="col">{tr("Seuil", "Threshold")}</th><th scope="col">{tr("défauts détectés", "defaults caught")}</th>
                    <th scope="col">{tr("bons clients refusés", "good clients refused")}</th><th scope="col">{tr("exactitude", "accuracy")}</th>
                  </tr>
                </thead>
                <tbody>
                  {COURSE_THRESHOLDS.map((r) => <tr key={r.threshold}><th scope="row">{two(r.threshold)}</th><td>{grouped(r.caught)}</td><td>{grouped(r.refused)}</td><td>{percent(r.accuracy / 100)}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>{tr(<>Au seuil 0,22, l’exactitude baisse sous celle du modèle qui ne refuse jamais, et pourtant bien plus de défauts sont détectés. Le <Link to="/courbe-roc">seuil se choisit d’après le coût de chaque erreur</Link>.</>,
              <>At threshold 0.22, accuracy drops below that of the model that never refuses, and yet far more defaults are caught. The <Link to="/courbe-roc">threshold is chosen from the cost of each error</Link>.</>)}</p>
          </section>
          <section>
            <h2>{tr("Plus de deux classes", "More than two classes")}</h2>
            <p>{tr("Avec dix chiffres, la matrice a cent cases. Pour retrouver les quatre cases d’un chiffre, on le met seul contre les neuf autres : ses vrais positifs sont sur la diagonale, ses faux négatifs sur le reste de sa ligne, ses faux positifs sur le reste de sa colonne.",
              "With ten digits, the matrix has a hundred cells. To recover the four cells of one digit, you set it alone against the nine others: its true positives are on the diagonal, its false negatives on the rest of its row, its false positives on the rest of its column.")}</p>
            {digits ? <OneByOne digits={digits} /> : <Waiting failed={failed} />}
          </section>
          <section>
            <h2>{tr("D’un groupe à l’autre", "From one group to another")}</h2>
            <p>{tr("La séance 2 compare les erreurs de son modèle de crédit entre hommes et femmes, au seuil 0,22. Refuser un bon client est une erreur que paie le client ; accepter un défaut, une erreur que paie la banque.",
              "Session 2 compares the errors of its credit model between men and women, at threshold 0.22. Refusing a good client is an error the client pays for; accepting a default, an error the bank pays for.")}</p>
            <div className="panel hand">
              <table aria-label={tr("L’audit du cours, groupe par groupe", "The course audit, group by group")}>
                <thead>
                  <tr>
                    <th scope="col">{tr("Modèle", "Model")}</th><th scope="col">{tr("refus à tort, hommes", "wrongly refused, men")}</th><th scope="col">{tr("femmes", "women")}</th>
                    <th scope="col">{tr("défauts acceptés, hommes", "defaults accepted, men")}</th><th scope="col">{tr("femmes", "women")}</th>
                  </tr>
                </thead>
                <tbody>
                  {COURSE_AUDIT.map((r) => (
                    <tr key={r.model}><th scope="row">{AUDIT_MODELS[r.model] ?? r.model}</th><td>{percent(r.falsePositive.men / 100)}</td><td>{percent(r.falsePositive.women / 100)}</td>
                      <td>{percent(r.falseNegative.men / 100)}</td><td>{percent(r.falseNegative.women / 100)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>{tr("Retirer le sexe réduit les écarts sans les annuler, et les prédictions bougent à peine (corrélation 0,998) : d’autres variables en tiennent lieu. Quand les parts de défaut diffèrent d’un groupe à l’autre (24,2 % et 20,8 % ici), des taux de refus égaux et des taux d’erreur égaux ne peuvent en général pas être obtenus à la fois : il faut choisir un critère. Le règlement européen sur l’IA classe la notation de crédit parmi les usages à haut risque.",
              "Removing sex narrows the gaps without closing them, and the predictions barely move (correlation 0.998): other features stand in for it. When the default shares differ from one group to the other (24.2% and 20.8% here), equal refusal rates and equal error rates generally cannot both be obtained: you have to choose a criterion. The European AI Act classes credit scoring among high-risk uses.")}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("L’ordre des cases. La diapositive du cours met les défauts en haut à gauche ; scikit-learn met la réalité en lignes, la réponse en colonnes, et range les classes dans l’ordre 0 puis 1 : sa première case compte les vrais négatifs.",
              "The order of the cells. The course slide puts the defaults at the top left; scikit-learn puts the truth in rows, the answer in columns, and orders the classes 0 then 1: its first cell counts the true negatives.")}</p>
            <p>{tr("La couleur des cases. Colorée par nombre de cas, la matrice attire l’œil sur les classes les plus fréquentes. Colorée en part de sa ligne, elle montre le risque qu’un cas d’une classe soit mal lu.",
              "The color of the cells. Colored by number of cases, the matrix draws the eye to the most frequent classes. Colored by share of its row, it shows the risk that a case of a class is misread.")}</p>
            <p>{tr("Un seul seuil, ou une seule moyenne, peut laisser à un groupe l’essentiel d’une erreur : la matrice se regarde aussi groupe par groupe.",
              "A single threshold, or a single average, can leave one group with most of an error: the matrix is also read group by group.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
