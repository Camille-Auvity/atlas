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
import { fr } from "../lib/format";
import { cellReading, directionReading, groupReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "four", name: "Les quatre cases" }, { id: "ten", name: "Dix chiffres" }, { id: "groups", name: "Deux groupes" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  four: "Déplacez le seuil, puis changez le sens de lecture : le même tableau répond à trois questions différentes.",
  ten: "Un modèle simple lit 1 000 chiffres jamais vus : il compare chaque image à l’image moyenne de chaque chiffre. Cliquez une case pour voir ce qu’elle contient.",
  groups: "Deux groupes de clients, dont l’un fait deux fois plus souvent défaut, sont jugés au même seuil. Réglez-le et comparez les deux matrices.",
};

const WAY = "Dans quel sens lire le tableau ?";
const REFUSE = "À partir de quelle probabilité refuser le client ?";
const SHOWN = "Que montre chaque case ?";
const COLOURED = "Que montre la couleur des cases ?";
const WRITTEN = "Quel chiffre était écrit ?";
const ANSWERED = "Quelle réponse du modèle regarder ?";
const BOTH = "À partir de quel risque estimé refuser un client, quel que soit son groupe ?";
const KNOWS = "Que sait le modèle du groupe ?";
const LAYOUT = "Que valent les quatre nombres, dans l’ordre d’affichage ?";
const FREQUENT = `Combien de fois plus de ${HEAVY} que des autres chiffres ?`;
const FOR_B = "À partir de quel risque refuser un client du groupe B ?";

const DIRECTIONS: [Direction, string][] = [["row", "par ligne : ce qui s’est passé"], ["column", "par colonne : la décision"], ["total", "sur tous les clients"]];
const VIEWS: [View, string][] = [["count", "le nombre d’images"], ["row", "la part de la ligne"], ["column", "la part de la colonne"]];

const percent = (v: number) => `${fr(v * 100, 1)} %`;
const share = (v: number | null) => (v === null ? "non définie" : percent(v));
const grouped = (v: number) => v.toLocaleString("fr-FR");
const two = (v: number) => fr(v, 2);
const defaults = (c: Counts) => (c.tp + c.fn) / (c.tp + c.fn + c.fp + c.tn);
const refusedShare = (c: Counts) => (c.tp + c.fp) / (c.tp + c.fn + c.fp + c.tn);

const OPENING = { threshold: 0.3, direction: "row" as Direction, view: "count" as View, place: { truth: 8, answered: 3 } as Place, common: 0.22, knows: true };

const SquaresLegend = (): JSX.Element => (
  <div className="legend">
    <span><i className="solid" style={{ background: CORAL }} /><b>un client qui a fait défaut</b></span>
    <span><i className="hollow" /><b>un bon client (carré évidé)</b></span>
  </div>
);

function Waiting({ failed }: { failed: boolean }): JSX.Element {
  if (!failed) return <p className="muted">Les chiffres se chargent…</p>;
  return (
    <div>
      <p>Les chiffres n’ont pas pu être chargés.</p>
      <button type="button" className="btn primary" onClick={retryReading}>Réessayer</button>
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
            <SmallMatrix counts={counts} label={`Matrice du groupe ${name}`} />
          </figure>
        ))}
      </div>
      <GroupBars rows={[
        ["Bons clients refusés", a.falsePositiveRate, b.falsePositiveRate],
        ["Défauts acceptés", 1 - a.recall, 1 - b.recall],
        ["Clients refusés", refusedShare(a), refusedShare(b)],
      ]} />
    </>
  );
}

function Challenged({ challenge, knobs, digits, failed }: { challenge: ConfusionChallenge; knobs: ConfusionKnobs; digits: DigitReading | null; failed: boolean }): JSX.Element {
  if (challenge.id === "order") {
    return (
      <>
        <PrintedMatrix layout={knobs.layout} />
        <p className="muted small-text">Les quatre nombres restent à leur place : seul le nom que vous leur donnez change.</p>
      </>
    );
  }
  if (challenge.id === "darkest") {
    if (!digits) return <Waiting failed={failed} />;
    return (
      <>
        <DigitMatrix matrix={weighted(digits.matrix, HEAVY, knobs.times)} view={knobs.view} outline label={`La matrice du test où les ${HEAVY} sont plus nombreux`} />
        <p className="muted small-text">
          La case cerclée d’ambre est l’erreur la plus foncée.{" "}
          {knobs.times === 1 ? "Le test compte ici autant d’images de chaque chiffre."
            : `Chaque image de ${HEAVY} du test compte ${knobs.times} fois, comme dans un test où les ${HEAVY} seraient plus nombreux et se liraient de même.`}
        </p>
      </>
    );
  }
  const a = countsAt(groups(true).a, THRESHOLD_A);
  const b = countsAt(groups(true).b, knobs.thresholdB);
  return <TwoGroups a={a} b={b} captions={[`Groupe A, refusé au-dessus de ${two(THRESHOLD_A)}`, `Groupe B, refusé au-dessus de ${two(knobs.thresholdB)}`]} />;
}

/** The ten digits, each against the nine others. */
function OneByOne({ digits }: { digits: DigitReading }): JSX.Element {
  const m = digits.matrix;
  const heavy = weighted(m, HEAVY, TIMES.max);
  return (
    <>
      <div className="panel hand">
        <table aria-label="Chaque chiffre contre les neuf autres">
          <thead><tr><th scope="col">Chiffre</th><th scope="col">vrais positifs</th><th scope="col">faux négatifs</th><th scope="col">faux positifs</th><th scope="col">rappel</th><th scope="col">précision</th></tr></thead>
          <tbody>
            {m.map((_, k) => {
              const c = oneVsRest(m, k);
              return <tr key={k}><th scope="row">{k}</th><td>{c.tp}</td><td>{c.fn}</td><td>{c.fp}</td><td>{share(recallOf(m, k))}</td><td>{share(precisionOf(m, k))}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
      <p>
        L’exactitude est de {percent(accuracy(m))}, comme la moyenne des dix rappels, parce qu’il y a autant d’images de chaque chiffre. Avec {TIMES.max} fois plus de {HEAVY}, elle passe à {percent(accuracy(heavy))} sans que le modèle ait changé ; la moyenne des rappels reste à {percent(macroRecall(heavy))}.
      </p>
    </>
  );
}

export default function ConfusionMatrix(): JSX.Element {
  useDocumentTitle("Atlas — Matrice de confusion");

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
  const precision = refused ? percent(at.precision) : "non définie";
  const pair = groups(knows);
  const a = countsAt(pair.a, common);
  const b = countsAt(pair.b, common);

  const result = () => {
    if (part === "four") {
      const headline: [string, string] = direction === "row" ? ["Défauts détectés (rappel)", percent(at.recall)]
        : direction === "column" ? ["Refus justifiés (précision)", precision]
          : ["Bonnes réponses (exactitude)", percent(at.accuracy)];
      return (
        <ResultCard wide headline={headline} reading={directionReading(direction, at)}
          figures={direction === "row" ? [["Défauts manqués", percent(1 - at.recall)], ["Bons clients refusés", percent(at.falsePositiveRate)]]
            : direction === "column" ? [["Refus injustifiés", refused ? percent(1 - at.precision) : "aucun refus"], ["Défauts parmi les acceptés", accepted ? percent(at.fn / accepted) : "aucun accepté"]]
              : [["Sans jamais refuser", percent(at.baseline)], ["Erreurs", String(at.fp + at.fn)]]} />
      );
    }
    if (part === "ten") {
      if (!digits) return <ResultCard wide headline={["Images bien lues", "—"]} reading={failed ? "Les chiffres n’ont pas pu être chargés." : "Les chiffres se chargent."} figures={[]} />;
      const m = digits.matrix;
      const { truth, answered } = place;
      const often = mostConfused(m);
      return (
        <ResultCard wide headline={["Images bien lues", percent(accuracy(m))]}
          reading={cellReading({ truth, answered, count: m[truth][answered], row: rowShare(m, truth, answered) ?? 0, column: columnShare(m, truth, answered) ?? 0 })}
          figures={[
            [`Rappel du ${truth}`, share(recallOf(m, truth))],
            [`Précision du ${answered}`, share(precisionOf(m, answered))],
            ["Moyenne des rappels", percent(macroRecall(m))],
            ["Erreur la plus fréquente", `${often.truth} pris pour ${often.answered} (${often.count})`],
          ]} />
      );
    }
    return (
      <ResultCard wide headline={["Écart sur les bons clients refusés, en points", fr(Math.abs(a.falsePositiveRate - b.falsePositiveRate) * 100, 1)]}
        reading={groupReading({ falsePositive: a.falsePositiveRate, falseNegative: 1 - a.recall }, { falsePositive: b.falsePositiveRate, falseNegative: 1 - b.recall })}
        figures={[
          ["Clients refusés en A", percent(refusedShare(a))],
          ["Clients refusés en B", percent(refusedShare(b))],
          ["Refus justifiés en A", a.tp + a.fp ? percent(a.precision) : "aucun refus"],
          ["Refus justifiés en B", b.tp + b.fp ? percent(b.precision) : "aucun refus"],
        ]} />
    );
  };

  const chart = () => {
    if (part === "four") {
      return (
        <>
          <p className="hint">{sample.length} clients simulés, un carré chacun.</p>
          <FourCells counts={at} direction={direction} />
          <SquaresLegend />
        </>
      );
    }
    if (part === "ten") {
      if (!digits) return <Waiting failed={failed} />;
      return (
        <>
          <DigitMatrix matrix={digits.matrix} view={view} selected={place} onSelect={setPlace} label="La matrice des dix chiffres" />
          <CellImages examples={digits.cell(place.truth, place.answered)} means={digits.means} place={place} />
        </>
      );
    }
    return (
      <>
        <p className="hint">{grouped(GROUPS.n)} clients simulés par groupe.</p>
        <TwoGroups a={a} b={b} captions={[`Groupe A : ${percent(defaults(a))} de défauts`, `Groupe B : ${percent(defaults(b))} de défauts`]} />
        <p className="muted small-text">
          Sous chaque nombre, sa part de la ligne.{" "}
          {knows ? "Ici, chaque groupe a son propre modèle."
            : "Dans le groupe A, tous les clients ont aussi un score un peu plus haut : le score porte une trace du groupe, comme les variables relais dont parle le cours."}
        </p>
      </>
    );
  };

  const controls = () => {
    if (part === "four") {
      return (
        <>
          <Slider question={REFUSE} value={threshold} output={two(threshold)} min={0.02} max={0.98} step={0.01} ends={["refuser souvent", "rarement"]} onChange={setThreshold} />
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
        <Slider question={BOTH} value={common} output={two(common)} min={0.02} max={0.6} step={0.01} ends={["refuser souvent", "rarement"]} onChange={setCommon} />
        <Choice question={KNOWS} value={knows} options={[[true, "il le connaît"], [false, "il ne le voit pas"]]} onChange={setKnows} />
      </>
    );
  };

  const course = rates(COURSE_MATRIX);
  const { tp, fn, fp, tn } = COURSE_MATRIX;
  const all = tp + fn + fp + tn;

  return (
    <ThreeMoments to="/matrice-de-confusion" title="Matrice de confusion"
      lead="Un modèle répond, la réalité tranche. La matrice de confusion range chaque cas selon les deux. Lisez-la en ligne, en colonne, à dix classes, puis d’un groupe à l’autre."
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
                options={[["slide", "VP, FN, FP, VN"], ["columns", "VP, FP, FN, VN"], ["sklearn", "VN, FP, FN, VP"], ["mirror", "VN, FN, FP, VP"]]} onChange={(layout) => set({ layout })} />;
            }
            if (challenge.id === "darkest") {
              return (
                <>
                  <Choice question={COLOURED} value={knobs.view} options={VIEWS} onChange={(next) => set({ view: next })} />
                  <Slider question={FREQUENT} value={knobs.times} output={`${knobs.times} fois`} min={TIMES.min} max={TIMES.max} ends={["autant", "dix fois plus"]} onChange={(times) => set({ times })} />
                </>
              );
            }
            return <Slider question={FOR_B} value={knobs.thresholdB} output={two(knobs.thresholdB)} min={0.02} max={0.6} step={0.01} ends={["refuser souvent", "rarement"]} onChange={(thresholdB) => set({ thresholdB })} />;
          }} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "La matrice de confusion croise ce qui s’est passé, en ligne, et ce que le modèle a répondu, en colonne. Les bonnes réponses sont sur la diagonale.",
            "Lue en ligne, elle donne le rappel ; en colonne, la précision. Dites toujours dans quel sens vous la lisez.",
            "L’ordre des lignes et des colonnes change d’un outil à l’autre : vérifiez un total que vous connaissez avant d’interpréter une case.",
            "L’exactitude ne dit ni quelle classe est mal lue, ni qui supporte les erreurs : comparez les lignes, puis les groupes.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 5, partie G, pour la matrice de confusion et ses taux ; séance 2 pour le choix du seuil et l’audit par groupe. La matrice à dix classes, le modèle à l’image moyenne, l’ordre des cases de scikit-learn, les clients simulés et les trois défis vont au-delà des diapositives. Chiffres manuscrits : MNIST (LeCun et Cortes, licence CC BY-SA 3.0). Calculs en JavaScript dans votre navigateur. Voir aussi{" "}
            <Link to="/precision-rappel">précision, rappel et F1</Link> · <Link to="/courbe-roc">la courbe ROC</Link> · <Link to="/chiffre-dessine">reconnaître un chiffre</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Chaque cas a deux étiquettes : ce qui s’est vraiment passé, et ce que le modèle a répondu. La matrice de confusion compte les cas pour chaque paire. Avec deux classes, elle a quatre cases : vrais positifs, faux négatifs, faux positifs, vrais négatifs.</p>
            <p>Un total de bonnes réponses cache comment le modèle se trompe. La matrice le montre : quelles erreurs, en quel nombre, et au détriment de quelle classe.</p>
            <p>Elle se lit dans deux sens. En ligne, on part de ce qui s’est passé : parmi les défauts, combien sont détectés ? En colonne, on part de la réponse : parmi les refus, combien sont justifiés ? Les deux questions n’ont pas la même réponse.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <p>Sur les {sample.length} clients de la première partie, au seuil {two(threshold)} :</p>
            <div className="formula panel">
              <Term expr={<>rappel = VP / (VP + FN)</>} name="en ligne" value={percent(at.recall)} color={CORAL} />
              <span>,</span>
              <Term expr={<>précision = VP / (VP + FP)</>} name="en colonne" value={precision} color={AMBER} />
              <span>,</span>
              <Term expr={<>exactitude = (VP + VN) / n</>} name="sur tout le tableau" value={percent(at.accuracy)} color={MINT} />
            </div>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Séance 5 : un réseau refuse les clients dont la probabilité de défaut dépasse 0,5. Sur les {grouped(all)} clients de test :</p>
            <div className="panel hand">
              <table aria-label="La matrice du cours" className="fit">
                <thead><tr><td /><th scope="col">prédit : défaut</th><th scope="col">prédit : pas de défaut</th></tr></thead>
                <tbody>
                  <tr><th scope="row">défaut</th><td>{grouped(tp)}</td><td>{grouped(fn)}</td></tr>
                  <tr><th scope="row">pas de défaut</th><td>{grouped(fp)}</td><td>{grouped(tn)}</td></tr>
                </tbody>
              </table>
            </div>
            <div className="panel hand">
              <table aria-label="Ce que la matrice du cours permet de calculer">
                <thead><tr><th scope="col">Quantité</th><th scope="col">calcul</th><th scope="col">valeur</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Exactitude</th><td>({grouped(tp)} + {grouped(tn)}) / {grouped(all)}</td><td>{percent(course.accuracy)}</td></tr>
                  <tr><th scope="row">Rappel</th><td>{grouped(tp)} / ({grouped(tp)} + {grouped(fn)})</td><td>{percent(course.recall)}</td></tr>
                  <tr><th scope="row">Précision</th><td>{grouped(tp)} / ({grouped(tp)} + {grouped(fp)})</td><td>{percent(course.precision)}</td></tr>
                  <tr><th scope="row">Taux de faux positifs</th><td>{grouped(fp)} / ({grouped(fp)} + {grouped(tn)})</td><td>{percent(course.falsePositiveRate)}</td></tr>
                </tbody>
              </table>
            </div>
            <p>Répondre « pas de défaut » à tout le monde donnerait {percent(course.baseline)} d’exactitude. Le réseau fait un peu mieux, mais laisse passer deux défauts sur trois.</p>
            <p>Le seuil change la matrice. Séance 2, une régression logistique sur 10 000 clients de test, où ne jamais refuser donne 78,2 % :</p>
            <div className="panel hand">
              <table aria-label="Deux seuils sur les mêmes 10 000 clients">
                <thead><tr><th scope="col">Seuil</th><th scope="col">défauts détectés</th><th scope="col">bons clients refusés</th><th scope="col">exactitude</th></tr></thead>
                <tbody>
                  {COURSE_THRESHOLDS.map((r) => <tr key={r.threshold}><th scope="row">{two(r.threshold)}</th><td>{grouped(r.caught)}</td><td>{grouped(r.refused)}</td><td>{percent(r.accuracy / 100)}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>Au seuil 0,22, l’exactitude baisse sous celle du modèle qui ne refuse jamais, et pourtant bien plus de défauts sont détectés. Le <Link to="/courbe-roc">seuil se choisit d’après le coût de chaque erreur</Link>.</p>
          </section>
          <section>
            <h2>Plus de deux classes</h2>
            <p>Avec dix chiffres, la matrice a cent cases. Pour retrouver les quatre cases d’un chiffre, on le met seul contre les neuf autres : ses vrais positifs sont sur la diagonale, ses faux négatifs sur le reste de sa ligne, ses faux positifs sur le reste de sa colonne.</p>
            {digits ? <OneByOne digits={digits} /> : <Waiting failed={failed} />}
          </section>
          <section>
            <h2>D’un groupe à l’autre</h2>
            <p>La séance 2 compare les erreurs de son modèle de crédit entre hommes et femmes, au seuil 0,22. Refuser un bon client est une erreur que paie le client ; accepter un défaut, une erreur que paie la banque.</p>
            <div className="panel hand">
              <table aria-label="L’audit du cours, groupe par groupe">
                <thead><tr><th scope="col">Modèle</th><th scope="col">refus à tort, hommes</th><th scope="col">femmes</th><th scope="col">défauts acceptés, hommes</th><th scope="col">femmes</th></tr></thead>
                <tbody>
                  {COURSE_AUDIT.map((r) => (
                    <tr key={r.model}><th scope="row">{r.model}</th><td>{percent(r.falsePositive.men / 100)}</td><td>{percent(r.falsePositive.women / 100)}</td>
                      <td>{percent(r.falseNegative.men / 100)}</td><td>{percent(r.falseNegative.women / 100)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>Retirer le sexe réduit les écarts sans les annuler, et les prédictions bougent à peine (corrélation 0,998) : d’autres variables en tiennent lieu. Quand les parts de défaut diffèrent d’un groupe à l’autre (24,2 % et 20,8 % ici), des taux de refus égaux et des taux d’erreur égaux ne peuvent en général pas être obtenus à la fois : il faut choisir un critère. Le règlement européen sur l’IA classe la notation de crédit parmi les usages à haut risque.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>L’ordre des cases. La diapositive du cours met les défauts en haut à gauche ; scikit-learn met la réalité en lignes, la réponse en colonnes, et range les classes dans l’ordre 0 puis 1 : sa première case compte les vrais négatifs.</p>
            <p>La couleur des cases. Colorée par nombre de cas, la matrice attire l’œil sur les classes les plus fréquentes. Colorée en part de sa ligne, elle montre le risque qu’un cas d’une classe soit mal lu.</p>
            <p>Un seul seuil, ou une seule moyenne, peut laisser à un groupe l’essentiel d’une erreur : la matrice se regarde aussi groupe par groupe.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
