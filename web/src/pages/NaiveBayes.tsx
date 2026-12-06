import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { BellChart, EvidenceChart, ReliabilityChart } from "../components/lab/bayesCharts";
import { Breaking } from "../components/lab/Breaking";
import { Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { NeighbourChart } from "../components/lab/knnCharts";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, SKY, TEXT } from "../components/lab/view";
import { cellMap } from "../lib/cells";
import { untouched } from "../lib/challenge";
import { BAYES_CHALLENGES, bayesRun, COLUMNS, FRESH, HEADLINE, repeated, TRAINING, wordName, type BayesChallenge, type BayesKnobs } from "../lib/challenges/bayes";
import { BORROWERS } from "../lib/challenges/knn";
import { badness, density, fitGaussian, fitWords, gaussianError, gaussianProbability, VOCABULARY, wordError, WORDS_PER_HEADLINE } from "../lib/demos/bayes";
import { errorsByK } from "../lib/demos/knn";
import { num, percentOf } from "../lib/format";
import { bellsReading, repeatReading, wordsReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LOCALE, tr } from "../lib/i18n";

const PARTS = [{ id: "words", name: tr("Peser les mots", "Weigh the words") }, { id: "bells", name: tr("Deux mesures", "Two measurements") }, { id: "repeat", name: tr("Le prix de la naïveté", "The price of naivety") }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  words: tr("Un titre de presse arrive. Choisissez ses mots : chacun pousse la probabilité d’une mauvaise nouvelle d’un côté ou de l’autre.", "A press headline comes in. Choose its words: each one pushes the probability of bad news one way or the other."),
  bells: tr("Les mêmes clients que pour les plus proches voisins. Cette fois, chaque classe est résumée par une cloche sur chaque colonne.", "The same clients as for nearest neighbors. This time, each class is summed up by a bell curve on each column."),
  repeat: tr("Plusieurs ratios financiers mesurent la même fragilité. Ajoutez-les un à un, et comparez ce que le modèle annonce à ce qui arrive.", "Several financial ratios measure the same weakness. Add them one at a time, and compare what the model announces with what happens."),
};
const CELLS = 40;
const NEIGHBOURS = 15;

const percent = (v: number, digits = 1) => (Number.isNaN(v) ? "–" : percentOf(v, digits));
const BELLS = fitGaussian(BORROWERS.train);
const BELLS_ERROR = gaussianError(BELLS, BORROWERS.test);
const NEIGHBOURS_ERROR = errorsByK(BORROWERS.train, BORROWERS.test, [NEIGHBOURS])[0];
const BELL_CELLS = cellMap(CELLS, (point) => gaussianProbability(BELLS, point) > 0.5);
const NAMES = ["x₁", "x₂"];

const headline = (words: number[]) => words.map(wordName);
/** A product of probabilities, written out in full with three significant figures. */
const written = (v: number) => v.toLocaleString(LOCALE, { maximumSignificantDigits: 3 });

function Reliability({ bins }: { bins: Parameters<typeof ReliabilityChart>[0]["bins"] }): JSX.Element {
  return (
    <>
      <ReliabilityChart bins={bins} />
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr("un groupe de clients, aussi gros que son effectif", "a group of clients, as large as its size")}</b></span>
        <span><i style={{ background: AMBER }} /><b>{tr("l’écart avec la promesse, la diagonale en pointillés", "the gap from the promise, the dashed diagonal")}</b></span>
      </div>
    </>
  );
}

/** The chart of a challenge: the weights of the headline's words, or what was announced against what happened. */
function Challenged({ challenge, knobs }: { challenge: BayesChallenge; knobs: BayesKnobs }): JSX.Element {
  const run = bayesRun(challenge.id, knobs);
  if (run.kind === "words") return <EvidenceChart words={headline(HEADLINE)} verdict={run.verdict} />;
  return <Reliability bins={run.bins} />;
}

export default function NaiveBayes(): JSX.Element {
  useDocumentTitle(tr("Atlas — Bayes naïf", "Atlas — Naive Bayes"));

  const [part, setPart] = useState<Part>("words");
  const [words, setWords] = useState([7, 8, 1]);
  const [alpha, setAlpha] = useState(1);
  const [client, setClient] = useState<[number, number]>([0.72, 0.62]);
  const [columns, setColumns] = useState(1);
  const [broken, setBroken] = useState(() => untouched(BAYES_CHALLENGES));

  const model = useMemo(() => fitWords(TRAINING, alpha), [alpha]);
  const verdict = badness(model, words);
  const missed = useMemo(() => wordError(model, FRESH), [model]);
  const toggle = (w: number) => setWords((chosen) => (chosen.includes(w) ? chosen.filter((v) => v !== w) : [...chosen, w]));

  const share = gaussianProbability(BELLS, client);
  const ratio = (j: number) => density(BELLS.classes[1][j], client[j]) / density(BELLS.classes[0][j], client[j]);

  const product = (c: "bad" | "good") => words.reduce((t, w) => t * model.p[c][w], c === "bad" ? model.prior : 1 - model.prior);

  const askAlpha = (value: number, onChange: (next: number) => void, max: number) => (
    <Slider question={tr("Combien de comptages ajouter à chaque mot (α) ?", "How many counts to add to each word (α)?")} value={value} output={num(value, 1)} min={0} max={max} step={0.5}
      ends={tr(["aucun", "beaucoup"], ["none", "a lot"])} onChange={onChange} />
  );

  const result = () => {
    if (part === "words") {
      return (
        <ResultCard wide headline={[tr("Probabilité de mauvaise nouvelle", "Probability of bad news"), percent(verdict.p, 0)]} reading={wordsReading({ words: words.length, p: verdict.p })}
          figures={[
            [tr("A priori", "Prior"), percent(model.prior, 0)],
            [tr("Mots lus", "Words read"), String(words.length)],
            [tr("Titres de test mal classés", "Test headlines misclassified"), percent(missed)],
          ]} />
      );
    }
    if (part === "bells") {
      return (
        <ResultCard wide headline={[tr("Probabilité de défaut estimée", "Estimated probability of default"), percent(share, 0)]} reading={bellsReading({ p: share })}
          figures={[
            [tr("A priori", "Prior"), percent(BELLS.prior, 0)],
            [tr("Facteur apporté par x₁", "Factor brought by x₁"), `× ${num(ratio(0), 2)}`],
            [tr("Facteur apporté par x₂", "Factor brought by x₂"), `× ${num(ratio(1), 2)}`],
            [tr("Erreur sur de nouveaux clients", "Error on new clients"), percent(BELLS_ERROR)],
            [tr(`Avec les ${NEIGHBOURS} plus proches voisins`, `With the ${NEIGHBOURS} nearest neighbors`), percent(NEIGHBOURS_ERROR)],
          ]} />
      );
    }
    const run = repeated(columns);
    return (
      <ResultCard wide headline={[tr("Écart annoncé / observé", "Gap announced / observed"), `${num(run.gap * 100, 1)} points`]} reading={repeatReading({ columns, gap: run.gap })}
        figures={[
          [tr("Nouveaux clients mal classés", "New clients misclassified"), percent(run.error)],
          [tr("Annoncés à plus de 99 % ou moins de 1 %", "Announced above 99% or below 1%"), percent(run.sure, 0)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "words") {
      return (
        <>
          <EvidenceChart words={headline(words)} verdict={verdict} />
          <p className="muted small-text">{tr(`Appris sur ${TRAINING.length} titres simulés de ${WORDS_PER_HEADLINE} mots. Chaque barre multiplie (×) ou divise (÷) la cote d’une mauvaise nouvelle, le rapport entre ses chances et celles d’une bonne.`, `Learned from ${TRAINING.length} simulated headlines of ${WORDS_PER_HEADLINE} words. Each bar multiplies (×) or divides (÷) the odds of bad news, the ratio between its chances and those of good news.`)}</p>
        </>
      );
    }
    if (part === "bells") {
      return (
        <>
          <NeighbourChart rows={BORROWERS.train} cells={BELL_CELLS} client={client} onSelect={setClient}
            label={tr("Les clients, la réponse des cloches partout, et le nouveau client", "The clients, the bell curves’ answer everywhere, and the new client")} />
          <div className="legend">
            <span><i style={{ background: CORAL }} /><b>{tr("défaut, ou zone où le modèle dit « défaut »", "default, or area where the model says “default”")}</b></span>
            <span><i style={{ background: SKY }} /><b>{tr("sans défaut", "no default")}</b></span>
            <span><i style={{ background: TEXT }} /><b>{tr("le losange : le nouveau client", "the diamond: the new client")}</b></span>
          </div>
          {NAMES.map((name, j) => <BellChart key={name} feature={name} bells={[BELLS.classes[0][j], BELLS.classes[1][j]]} value={client[j]} />)}
          <p className="muted small-text">{tr(`${BORROWERS.train.length} anciens clients simulés. Pour chaque colonne et chaque classe, une loi normale avec la moyenne et l’écart-type observés. Les clients sans défaut entourent les autres : une seule cloche les décrit mal, et les plus proches voisins font mieux ici.`, `${BORROWERS.train.length} simulated past clients. For each column and each class, a normal distribution with the observed mean and standard deviation. The clients with no default surround the others: a single bell curve describes them badly, and nearest neighbors do better here.`)}</p>
        </>
      );
    }
    return (
      <>
        <Reliability bins={repeated(columns).bins} />
        <p className="muted small-text">{tr("4000 clients simulés pour apprendre, 4000 autres pour juger. Chaque ratio est la même fragilité, plus un petit bruit qui lui est propre.", "4000 simulated clients to learn from, 4000 others to judge. Each ratio is the same weakness, plus a little noise of its own.")}</p>
      </>
    );
  };

  return (
    <ThreeMoments to="/bayes-naif" title={tr("Bayes naïf", "Naive Bayes")}
      lead={tr("Partir de ce qu’on croyait avant de regarder, puis laisser chaque indice peser à son tour. La naïveté : traiter les indices comme s’ils ne se disaient jamais la même chose.", "Start from what you believed before looking, then let each clue weigh in turn. The naivety: treating the clues as if they never said the same thing.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "words" ? (
            <>
              <div className="control-block">
                <span className="slider-label">{tr("Quels mots contient le titre ?", "Which words does the headline contain?")}</span>
                <div className="chips" role="group" aria-label={tr("Les mots du titre", "The headline’s words")}>
                  {VOCABULARY.map((word, w) => <button key={word} type="button" aria-pressed={words.includes(w)} onClick={() => toggle(w)}>{wordName(w)}</button>)}
                </div>
              </div>
              {askAlpha(alpha, setAlpha, 5)}
            </>
          ) : part === "bells" ? (
            <>
              <Slider question={tr("Première caractéristique du nouveau client (x₁)", "First feature of the new client (x₁)")} value={client[0]} output={num(client[0], 2)} min={0} max={1} step={0.01}
                onChange={(next) => setClient([next, client[1]])} />
              <Slider question={tr("Seconde caractéristique (x₂)", "Second feature (x₂)")} value={client[1]} output={num(client[1], 2)} min={0} max={1} step={0.01}
                onChange={(next) => setClient([client[0], next])} />
            </>
          ) : (
            <Slider question={tr("Combien de ratios donner au modèle ?", "How many ratios to give the model?")} value={columns} output={String(columns)} min={1} max={COLUMNS}
              ends={[tr("un seul", "just one"), String(COLUMNS)]} onChange={setColumns} />
          )}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={BAYES_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("alpha") && askAlpha(knobs.alpha, (next) => set({ alpha: next }), 50)}
              {challenge.offers.includes("columns") && (
                <Slider question={tr("Combien de ratios garder ?", "How many ratios to keep?")} value={knobs.columns} output={String(knobs.columns)} min={1} max={COLUMNS}
                  ends={[tr("un seul", "just one"), String(COLUMNS)]} onChange={(next) => set({ columns: next })} />
              )}
              {challenge.offers.includes("prior") && (
                <Slider question={tr("Quelle part de défauts annoncer au modèle (a priori) ?", "What share of defaults to tell the model (prior)?")} value={knobs.prior} output={percent(knobs.prior, 0)} min={0.01} max={0.5} step={0.01}
                  ends={tr(["rare", "un sur deux"], ["rare", "one in two"])} onChange={(next) => set({ prior: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "La règle de Bayes retourne la question : de « ce mot est-il courant dans les mauvaises nouvelles ? » à « ce titre est-il une mauvaise nouvelle ? ».",
            "Bayes naïf suppose les indices indépendants à l’intérieur de chaque classe : il multiplie l’a priori par un facteur par indice, estimé séparément.",
            "Un comptage nul annule tout : on ajoute α à chaque comptage (lissage de Laplace).",
            "Des indices redondants sont comptés plusieurs fois : le classement résiste souvent, les probabilités beaucoup moins. L’a priori, lui, doit être celui de la population visée.",
          ], [
            "Bayes’ rule turns the question around: from “is this word common in bad news?” to “is this headline bad news?”.",
            "Naive Bayes assumes the clues are independent within each class: it multiplies the prior by one factor per clue, estimated separately.",
            "A zero count cancels everything: you add α to each count (Laplace smoothing).",
            "Redundant clues are counted several times: the ranking often holds up, the probabilities much less. The prior, for its part, must be that of the target population.",
          ])}
          source={<>{tr("Au-delà des diapositives : Introduction to Machine Learning n’a pas de séance sur Bayes naïf ; la règle de Bayes y sert au filtre des régimes (séance 6). Titres et clients simulés, calculs en JavaScript dans votre navigateur.", "Beyond the slides: Introduction to Machine Learning has no session on naive Bayes; Bayes’ rule is used there for the regime filter (session 6). Simulated headlines and clients, computed in JavaScript in your browser.")}{" "}
            <Link to="/detection-de-regimes">{tr("Voir aussi la détection de régimes", "See also regime detection")}</Link></>}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Avant de lire un titre, on sait déjà quelle part des titres annonce une mauvaise nouvelle : c’est l’a priori. Puis chaque mot fait pencher la balance, selon qu’il est plus courant dans les mauvaises nouvelles ou dans les bonnes.", "Before reading a headline, you already know what share of headlines announce bad news: that is the prior. Then each word tips the scale, depending on whether it is more common in bad news or in good.")}</p>
            <p>{tr("La règle est exacte ; la naïveté est de multiplier les facteurs comme si les mots arrivaient indépendamment les uns des autres. C’est faux, mais cela permet d’apprendre avec très peu de données.", "The rule is exact; the naivety is multiplying the factors as if the words arrived independently of one another. That is false, but it lets you learn from very little data.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>{tr("P(mauvaise | mots) ∝ P(mauvaise) × Π P(mot | mauvaise)", "P(bad | words) ∝ P(bad) × Π P(word | bad)")}</>} name={tr("la probabilité d’une mauvaise nouvelle", "the probability of bad news")} value={percent(verdict.p, 0)} color={CORAL} />
              <span>,</span>
              <Term expr={<>{tr("P(mot | classe) = (n + α) / (N + α V)", "P(word | class) = (n + α) / (N + α V)")}</>} name={tr("le comptage ajouté à chaque mot", "the count added to each word")} value={`α = ${num(alpha, 1)}`} color={AMBER} />
            </div>
            <p>{tr(<>n compte les apparitions du mot dans la classe, N tous les mots de la classe, et V = {VOCABULARY.length} est la taille du vocabulaire. Pour des mesures continues, P(mot | classe) laisse la place à la densité d’une loi normale.</>, <>n counts the word’s appearances in the class, N all the words of the class, and V = {VOCABULARY.length} is the size of the vocabulary. For continuous measurements, P(word | class) gives way to the density of a normal distribution.</>)}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
            <p>{tr("Une ligne par facteur, puis le produit de chaque colonne. Les mots sont ceux choisis dans « Peser les mots ».", "One row per factor, then the product of each column. The words are those chosen in “Weigh the words”.")}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Le titre à la main", "The headline by hand")}>
                <thead><tr><th scope="col">{tr("facteur", "factor")}</th><th scope="col">{tr("mauvaise", "bad")}</th><th scope="col">{tr("bonne", "good")}</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("a priori", "prior")}</th><td>{num(model.prior, 3)}</td><td>{num(1 - model.prior, 3)}</td></tr>
                  {words.map((w) => <tr key={w}><th scope="row">{wordName(w)}</th><td>{num(model.p.bad[w], 3)}</td><td>{num(model.p.good[w], 3)}</td></tr>)}
                  <tr><th scope="row">{tr("produit", "product")}</th><td>{written(product("bad"))}</td><td>{written(product("good"))}</td></tr>
                </tbody>
              </table>
            </div>
            <p>{tr(<>La probabilité de mauvaise nouvelle est le produit de sa colonne divisé par la somme des deux produits : {percent(verdict.p, 0)}.</>, <>The probability of bad news is the product of its column divided by the sum of the two products: {percent(verdict.p, 0)}.</>)}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("Les probabilités annoncées sont souvent trop tranchées, car des indices liés sont comptés comme des preuves séparées. Si vous avez besoin d’une probabilité, et pas seulement d’un classement, vérifiez qu’elle tient parole sur des données mises de côté.", "The announced probabilities are often too extreme, because linked clues are counted as separate pieces of evidence. If you need a probability, and not just a ranking, check that it keeps its word on data set aside.")}</p>
            <p>{tr("Un modèle entraîné sur des classes rééquilibrées garde l’a priori de cet échantillon : remplacez-le par la part réelle de la population. Et sur des clients où deux colonnes ne comptent qu’ensemble, chaque cloche prise seule ne voit rien.", "A model trained on rebalanced classes keeps that sample’s prior: replace it with the real share of the population. And on clients where two columns matter only together, each bell curve taken alone sees nothing.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
