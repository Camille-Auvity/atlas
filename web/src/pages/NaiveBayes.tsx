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
import { BAYES_CHALLENGES, bayesRun, COLUMNS, FRESH, HEADLINE, repeated, TRAINING, type BayesChallenge, type BayesKnobs } from "../lib/challenges/bayes";
import { BORROWERS } from "../lib/challenges/knn";
import { badness, density, fitGaussian, fitWords, gaussianError, gaussianProbability, VOCABULARY, wordError, WORDS_PER_HEADLINE } from "../lib/demos/bayes";
import { errorsByK } from "../lib/demos/knn";
import { fr } from "../lib/format";
import { bellsReading, repeatReading, wordsReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "words", name: "Peser les mots" }, { id: "bells", name: "Deux mesures" }, { id: "repeat", name: "Le prix de la naïveté" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  words: "Un titre de presse arrive. Choisissez ses mots : chacun pousse la probabilité d’une mauvaise nouvelle d’un côté ou de l’autre.",
  bells: "Les mêmes clients que pour les plus proches voisins. Cette fois, chaque classe est résumée par une cloche sur chaque colonne.",
  repeat: "Plusieurs ratios financiers mesurent la même fragilité. Ajoutez-les un à un, et comparez ce que le modèle annonce à ce qui arrive.",
};
const CELLS = 40;
const NEIGHBOURS = 15;

const percent = (v: number, digits = 1) => (Number.isNaN(v) ? "–" : `${fr(v * 100, digits)} %`);
const BELLS = fitGaussian(BORROWERS.train);
const BELLS_ERROR = gaussianError(BELLS, BORROWERS.test);
const NEIGHBOURS_ERROR = errorsByK(BORROWERS.train, BORROWERS.test, [NEIGHBOURS])[0];
const BELL_CELLS = cellMap(CELLS, (point) => gaussianProbability(BELLS, point) > 0.5);
const NAMES = ["x₁", "x₂"];

const headline = (words: number[]) => words.map((w) => VOCABULARY[w]);
/** A product of probabilities, written out in full with three significant figures. */
const written = (v: number) => v.toLocaleString("fr-FR", { maximumSignificantDigits: 3 });

function Reliability({ bins }: { bins: Parameters<typeof ReliabilityChart>[0]["bins"] }): JSX.Element {
  return (
    <>
      <ReliabilityChart bins={bins} />
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>un groupe de clients, aussi gros que son effectif</b></span>
        <span><i style={{ background: AMBER }} /><b>l’écart avec la promesse, la diagonale en pointillés</b></span>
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
  useDocumentTitle("Atlas — Bayes naïf");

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
    <Slider question="Combien de comptages ajouter à chaque mot (α) ?" value={value} output={fr(value, 1)} min={0} max={max} step={0.5}
      ends={["aucun", "beaucoup"]} onChange={onChange} />
  );

  const result = () => {
    if (part === "words") {
      return (
        <ResultCard wide headline={["Probabilité de mauvaise nouvelle", percent(verdict.p, 0)]} reading={wordsReading({ words: words.length, p: verdict.p })}
          figures={[
            ["A priori", percent(model.prior, 0)],
            ["Mots lus", String(words.length)],
            ["Titres de test mal classés", percent(missed)],
          ]} />
      );
    }
    if (part === "bells") {
      return (
        <ResultCard wide headline={["Probabilité de défaut estimée", percent(share, 0)]} reading={bellsReading({ p: share })}
          figures={[
            ["A priori", percent(BELLS.prior, 0)],
            ["Facteur apporté par x₁", `× ${fr(ratio(0), 2)}`],
            ["Facteur apporté par x₂", `× ${fr(ratio(1), 2)}`],
            ["Erreur sur de nouveaux clients", percent(BELLS_ERROR)],
            [`Avec les ${NEIGHBOURS} plus proches voisins`, percent(NEIGHBOURS_ERROR)],
          ]} />
      );
    }
    const run = repeated(columns);
    return (
      <ResultCard wide headline={["Écart annoncé / observé", `${fr(run.gap * 100, 1)} points`]} reading={repeatReading({ columns, gap: run.gap })}
        figures={[
          ["Nouveaux clients mal classés", percent(run.error)],
          ["Annoncés à plus de 99 % ou moins de 1 %", percent(run.sure, 0)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "words") {
      return (
        <>
          <EvidenceChart words={headline(words)} verdict={verdict} />
          <p className="muted small-text">Appris sur {TRAINING.length} titres simulés de {WORDS_PER_HEADLINE} mots. Chaque barre multiplie (×) ou divise (÷) la cote d’une mauvaise nouvelle, le rapport entre ses chances et celles d’une bonne.</p>
        </>
      );
    }
    if (part === "bells") {
      return (
        <>
          <NeighbourChart rows={BORROWERS.train} cells={BELL_CELLS} client={client} onSelect={setClient}
            label="Les clients, la réponse des cloches partout, et le nouveau client" />
          <div className="legend">
            <span><i style={{ background: CORAL }} /><b>défaut, ou zone où le modèle dit « défaut »</b></span>
            <span><i style={{ background: SKY }} /><b>sans défaut</b></span>
            <span><i style={{ background: TEXT }} /><b>le losange : le nouveau client</b></span>
          </div>
          {NAMES.map((name, j) => <BellChart key={name} feature={name} bells={[BELLS.classes[0][j], BELLS.classes[1][j]]} value={client[j]} />)}
          <p className="muted small-text">{BORROWERS.train.length} anciens clients simulés. Pour chaque colonne et chaque classe, une loi normale avec la moyenne et l’écart-type observés. Les clients sans défaut entourent les autres : une seule cloche les décrit mal, et les plus proches voisins font mieux ici.</p>
        </>
      );
    }
    return (
      <>
        <Reliability bins={repeated(columns).bins} />
        <p className="muted small-text">4000 clients simulés pour apprendre, 4000 autres pour juger. Chaque ratio est la même fragilité, plus un petit bruit qui lui est propre.</p>
      </>
    );
  };

  return (
    <ThreeMoments to="/bayes-naif" title="Bayes naïf"
      lead="Partir de ce qu’on croyait avant de regarder, puis laisser chaque indice peser à son tour. La naïveté : traiter les indices comme s’ils ne se disaient jamais la même chose."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "words" ? (
            <>
              <div className="control-block">
                <span className="slider-label">Quels mots contient le titre ?</span>
                <div className="chips" role="group" aria-label="Les mots du titre">
                  {VOCABULARY.map((word, w) => <button key={word} type="button" aria-pressed={words.includes(w)} onClick={() => toggle(w)}>{word}</button>)}
                </div>
              </div>
              {askAlpha(alpha, setAlpha, 5)}
            </>
          ) : part === "bells" ? (
            <>
              <Slider question="Première caractéristique du nouveau client (x₁)" value={client[0]} output={fr(client[0], 2)} min={0} max={1} step={0.01}
                onChange={(next) => setClient([next, client[1]])} />
              <Slider question="Seconde caractéristique (x₂)" value={client[1]} output={fr(client[1], 2)} min={0} max={1} step={0.01}
                onChange={(next) => setClient([client[0], next])} />
            </>
          ) : (
            <Slider question="Combien de ratios donner au modèle ?" value={columns} output={String(columns)} min={1} max={COLUMNS}
              ends={["un seul", String(COLUMNS)]} onChange={setColumns} />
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
                <Slider question="Combien de ratios garder ?" value={knobs.columns} output={String(knobs.columns)} min={1} max={COLUMNS}
                  ends={["un seul", String(COLUMNS)]} onChange={(next) => set({ columns: next })} />
              )}
              {challenge.offers.includes("prior") && (
                <Slider question="Quelle part de défauts annoncer au modèle (a priori) ?" value={knobs.prior} output={percent(knobs.prior, 0)} min={0.01} max={0.5} step={0.01}
                  ends={["rare", "un sur deux"]} onChange={(next) => set({ prior: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "La règle de Bayes retourne la question : de « ce mot est-il courant dans les mauvaises nouvelles ? » à « ce titre est-il une mauvaise nouvelle ? ».",
            "Bayes naïf suppose les indices indépendants à l’intérieur de chaque classe : il multiplie l’a priori par un facteur par indice, estimé séparément.",
            "Un comptage nul annule tout : on ajoute α à chaque comptage (lissage de Laplace).",
            "Des indices redondants sont comptés plusieurs fois : le classement résiste souvent, les probabilités beaucoup moins. L’a priori, lui, doit être celui de la population visée.",
          ]}
          source={<>Au-delà des diapositives : Introduction to Machine Learning n’a pas de séance sur Bayes naïf ; la règle de Bayes y sert au filtre des régimes (séance 6). Titres et clients simulés, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/detection-de-regimes">Voir aussi la détection de régimes</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Avant de lire un titre, on sait déjà quelle part des titres annonce une mauvaise nouvelle : c’est l’a priori. Puis chaque mot fait pencher la balance, selon qu’il est plus courant dans les mauvaises nouvelles ou dans les bonnes.</p>
            <p>La règle est exacte ; la naïveté est de multiplier les facteurs comme si les mots arrivaient indépendamment les uns des autres. C’est faux, mais cela permet d’apprendre avec très peu de données.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>P(mauvaise | mots) ∝ P(mauvaise) × Π P(mot | mauvaise)</>} name="la probabilité d’une mauvaise nouvelle" value={percent(verdict.p, 0)} color={CORAL} />
              <span>,</span>
              <Term expr={<>P(mot | classe) = (n + α) / (N + α V)</>} name="le comptage ajouté à chaque mot" value={`α = ${fr(alpha, 1)}`} color={AMBER} />
            </div>
            <p>n compte les apparitions du mot dans la classe, N tous les mots de la classe, et V = {VOCABULARY.length} est la taille du vocabulaire. Pour des mesures continues, P(mot | classe) laisse la place à la densité d’une loi normale.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Une ligne par facteur, puis le produit de chaque colonne. Les mots sont ceux choisis dans « Peser les mots ».</p>
            <div className="panel hand">
              <table className="fit" aria-label="Le titre à la main">
                <thead><tr><th scope="col">facteur</th><th scope="col">mauvaise</th><th scope="col">bonne</th></tr></thead>
                <tbody>
                  <tr><th scope="row">a priori</th><td>{fr(model.prior, 3)}</td><td>{fr(1 - model.prior, 3)}</td></tr>
                  {words.map((w) => <tr key={w}><th scope="row">{VOCABULARY[w]}</th><td>{fr(model.p.bad[w], 3)}</td><td>{fr(model.p.good[w], 3)}</td></tr>)}
                  <tr><th scope="row">produit</th><td>{written(product("bad"))}</td><td>{written(product("good"))}</td></tr>
                </tbody>
              </table>
            </div>
            <p>La probabilité de mauvaise nouvelle est le produit de sa colonne divisé par la somme des deux produits : {percent(verdict.p, 0)}.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Les probabilités annoncées sont souvent trop tranchées, car des indices liés sont comptés comme des preuves séparées. Si vous avez besoin d’une probabilité, et pas seulement d’un classement, vérifiez qu’elle tient parole sur des données mises de côté.</p>
            <p>Un modèle entraîné sur des classes rééquilibrées garde l’a priori de cet échantillon : remplacez-le par la part réelle de la population. Et sur des clients où deux colonnes ne comptent qu’ensemble, chaque cloche prise seule ne voit rien.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
