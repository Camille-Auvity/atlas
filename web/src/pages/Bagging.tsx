import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { DrawnClients, Estimates, Fits, Months, SampleCurves } from "../components/lab/bagCharts";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { Legend } from "../components/lab/lossCharts";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, MUTED, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { BAG_CHALLENGES, BIAS_COUNTS, MODELS, type BagChallenge, type BagKnobs, type Stiffness } from "../lib/challenges/bagging";
import {
  bagged, BASES, blockDraw, BLOCKS, blockSpread, distinct, drawTimes, error, fit, FULL, GRID, MONTHS, PHI, resample, series, SETS, SHOWN, SIZE,
  SLIDE_DRAWS, spread, TRAIN, trueSpread, truth, unseen, type Base,
} from "../lib/demos/bagging";
import { fixed, num, percentOf, tiny } from "../lib/format";
import { tr } from "../lib/i18n";
import { averageReading, biasVarianceReading, resampleReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "draw", name: tr("Tirer avec remise", "Draw with replacement") },
  { id: "average", name: tr("Moyenner des modèles", "Average models") },
  { id: "samples", name: tr("Biais et variance", "Bias and variance") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  draw: tr(
    "On n’a qu’un échantillon. Tirez-en de nouveaux dedans, avec remise, et voyez de combien la part de défauts change d’un tirage à l’autre.",
    "You have only one sample. Draw new ones from it, with replacement, and see how much the share of defaults changes from one draw to the next.",
  ),
  average: tr(
    "Chaque modèle est appris sur son tirage. Faites la moyenne, et comparez avec le même modèle appris une seule fois.",
    "Each model is trained on its own draw. Average them, and compare with the same model trained once.",
  ),
  samples: tr(
    "La courbe est simulée : on peut donc recommencer avec beaucoup d’échantillons neufs. En haut un modèle sur chacun, en bas une moyenne sur chacun.",
    "The curve is simulated, so you can start over with many new samples. On top, one model on each; below, an average on each.",
  ),
};

const SIZE_Q = tr("Combien de clients dans l’échantillon ?", "How many clients in the sample?");
const DRAWS_Q = tr("Combien de tirages ?", "How many draws?");
const WHICH_Q = tr("Quel tirage regarder ?", "Which draw to look at?");
const MODEL_Q = tr("Quel modèle apprendre sur chaque tirage ?", "Which model to train on each draw?");
const COUNT_Q = tr("Combien de modèles moyenner ?", "How many models to average?");
const BLOCK_Q = tr("Combien de mois par bloc ?", "How many months per block?");
const SIZES = [20, 100, 500, 2000];
const DRAWS = [10, 50, 200, 1000];
const COUNTS = [1, 2, 5, 10, 25, 50, 100, 200];
/** How many models are averaged on each sample of the third part. */
const EACH = 50;
const NAMES = [
  tr("une droite", "a line"), tr("arbre à 1 coupe", "1-split tree"), tr("arbre à 3 niveaux", "3-level tree"), tr("arbre à 6 niveaux", "6-level tree"), tr("arbre profond", "deep tree"),
];
const OPTIONS = BASES.map((base, i): [Base, string] => [base, NAMES[i]]);
const OPENING = { size: 100, draws: 200, which: 1, base: FULL as Base, count: 25 };

const percent = (v: number) => percentOf(v, 1);
const three = (v: number) => num(v, 3);
/** Four decimals, even close to nothing: a squared bias reads better than a power of ten. */
const four = (v: number) => fixed(v, 4);

function CountSlider({ value, onChange }: { value: number; onChange: (count: number) => void }): JSX.Element {
  return <Slider question={COUNT_Q} value={COUNTS.indexOf(value)} output={String(value)} min={0} max={COUNTS.length - 1} ends={["1", "200"]} onChange={(i) => onChange(COUNTS[i])} />;
}

/** Over many samples: the curves of one recipe, one for each. */
function Samples({ base, count, title }: { base: Base; count: number; title: string }): JSX.Element {
  const found = spread(base, count);
  return (
    <figure className="plain">
      <figcaption>{title}</figcaption>
      <SampleCurves curves={found.curves} centre={found.centre} grid={GRID}
        label={tr(`Sur ${SETS} échantillons, ${count === 1 ? "un modèle appris sur chacun" : `la moyenne de ${count} modèles sur chacun`}`,
          `Over ${SETS} samples, ${count === 1 ? "one model trained on each" : `the average of ${count} models on each`}`)} />
    </figure>
  );
}

function SamplesLegend(): JSX.Element {
  return (
    <>
      <Legend entries={[
        [SKY, tr(`${SHOWN} des ${SETS} courbes, une par échantillon`, `${SHOWN} of the ${SETS} curves, one per sample`)],
        [CORAL, tr(`la moyenne des ${SETS}`, `the average of all ${SETS}`)],
        [MINT, tr("la vraie courbe (tirets)", "the true curve (dashes)")],
      ]} />
      <p className="muted small-text">{tr(
        "La variance mesure l’écart des courbes à leur moyenne ; le biais², l’écart de cette moyenne à la vraie courbe, une fois retirée la part de hasard qui lui reste. Les deux sont moyennés le long de x.",
        "Variance measures how far the curves stray from their average; squared bias, how far that average is from the true curve, once the share of chance left in it is removed. Both are averaged along x.",
      )}</p>
    </>
  );
}

/** The picture of a broken average. */
function Challenged({ challenge, knobs }: { challenge: BagChallenge; knobs: BagKnobs }): JSX.Element {
  if (challenge.id === "memory") {
    const months = series();
    return (
      <>
        <figure className="plain">
          <figcaption>{tr("La série", "The series")}</figcaption>
          <Months values={months} colour={MINT} label={tr("La série mensuelle simulée", "The simulated monthly series")} />
        </figure>
        <figure className="plain">
          <figcaption>{knobs.block === 1 ? tr("Un tirage mois par mois", "A draw month by month") : tr(`Un tirage par blocs de ${knobs.block} mois`, `A draw in blocks of ${knobs.block} months`)}</figcaption>
          <Months values={blockDraw(knobs.block, 0).map((i) => months[i])} colour={CORAL} every={knobs.block}
            label={knobs.block === 1 ? tr("La même série après un tirage mois par mois", "The same series after a draw month by month") : tr("La même série après un tirage par blocs", "The same series after a draw in blocks")} />
        </figure>
        <p className="muted small-text">{tr(
          <>{MONTHS} mois simulés ; chaque mois reporte {Math.round(PHI * 100)} % du précédent, le reste est du hasard. Les blocs peuvent commencer à n’importe quel mois et se recouvrir. Les chiffres sont ceux de cette série : sur une autre, les mêmes blocs s’approchent plus ou moins du vrai.</>,
          <>{MONTHS} simulated months; each month carries over {Math.round(PHI * 100)}% of the previous one, the rest is chance. Blocks can start at any month and overlap. The figures are those of this series: on another, the same blocks come more or less close to the truth.</>,
        )}</p>
      </>
    );
  }
  if (challenge.id === "bias") {
    return (
      <>
        <Samples base={MODELS[knobs.base]} count={knobs.trees} title={knobs.trees === 1 ? tr("Un modèle par échantillon", "One model per sample") : tr(`Une moyenne de ${knobs.trees} modèles par échantillon`, `An average of ${knobs.trees} models per sample`)} />
        <SamplesLegend />
      </>
    );
  }
  const { models } = bagged(FULL, knobs.trees, { replace: knobs.replace, share: knobs.share });
  const mean: [string, string] = [CORAL, tr(`la moyenne de ${knobs.trees} arbres`, `the average of ${knobs.trees} trees`)];
  return (
    <>
      <Fits models={models} single={fit(TRAIN, FULL)} label={tr("Les points, la vraie courbe, l’arbre appris une fois et la moyenne", "The points, the true curve, the tree trained once and the average")} />
      <Legend entries={distinct(models) === 1
        ? [[CORAL, tr(`la moyenne : les ${knobs.trees} arbres et l’arbre appris une fois se confondent avec elle`, `the average: the ${knobs.trees} trees and the tree trained once all coincide with it`)], [MINT, tr("la vraie courbe (tirets)", "the true curve (dashes)")]]
        : [mean, [AMBER, tr("l’arbre appris une fois sur tout", "the tree trained once on everything")], [MUTED, tr("quelques-uns des arbres", "a few of the trees")], [MINT, tr("la vraie courbe (tirets)", "the true curve (dashes)")]]} />
    </>
  );
}

export default function Bagging(): JSX.Element {
  useDocumentTitle(tr("Atlas — Bagging", "Atlas — Bagging"));

  const [part, setPart] = useState<Part>("draw");
  const [size, setSize] = useState(OPENING.size);
  const [draws, setDraws] = useState(OPENING.draws);
  const [which, setWhich] = useState(OPENING.which);
  const [base, setBase] = useState<Base>(OPENING.base);
  const [count, setCount] = useState(OPENING.count);
  const [broken, setBroken] = useState(() => untouched(BAG_CHALLENGES));

  const found = resample(size, draws);
  const looked = Math.min(which, draws);
  const times = drawTimes(size, looked - 1);
  const left = times.filter((k) => k === 0).length / size;

  const result = () => {
    if (part === "draw") {
      return (
        <ResultCard wide headline={[tr("Écart-type des tirages", "Standard deviation of the draws"), four(found.spread)]} reading={resampleReading({ spread: found.spread, formula: found.formula, draws })}
          figures={[
            [tr("Écart-type par la formule", "Standard deviation by the formula"), four(found.formula)],
            [tr("Part de défauts, échantillon", "Share of defaults, sample"), percent(found.observed)],
            [tr("Part de défauts, ce tirage", "Share of defaults, this draw"), percent(found.estimates[looked - 1])],
            [tr("Clients jamais tirés, ce tirage", "Clients never drawn, this draw"), percent(left)],
          ]} />
      );
    }
    if (part === "average") {
      const bag = bagged(base, count);
      const average = error(bag.value);
      const single = error(fit(TRAIN, base));
      return (
        <ResultCard wide headline={[tr("Erreur de la moyenne, sur des points neufs", "Error of the average, on new points"), three(average)]} reading={averageReading({ count, average, single })}
          figures={[
            [tr("Le même modèle, une fois sur tout l’échantillon", "The same model, once on the whole sample"), three(single)],
            [tr("Un modèle sur un tirage, en moyenne", "One model on one draw, on average"), three(bag.models.reduce((s, m) => s + error(m), 0) / count)],
            [tr("La vraie courbe, sur ces points", "The true curve, on these points"), three(error(truth))],
          ]} />
      );
    }
    const one = spread(base, 1);
    const bag = spread(base, EACH);
    const ratio = one.variance / bag.variance;
    return (
      <ResultCard wide headline={[tr("Variance, face à un seul modèle", "Variance, against a single model"), ratio < 1.25 ? tr("à peu près la même", "about the same") : tr(`divisée par ${num(ratio, 1)}`, `divided by ${num(ratio, 1)}`)]}
        reading={biasVarianceReading({ one, bag })}
        figures={[
          [tr("Variance, un modèle", "Variance, one model"), four(one.variance)],
          [tr(`Variance, moyenne de ${EACH}`, `Variance, average of ${EACH}`), four(bag.variance)],
          [tr("Biais², un modèle", "Squared bias, one model"), four(one.bias2)],
          [tr(`Biais², moyenne de ${EACH}`, `Squared bias, average of ${EACH}`), four(bag.bias2)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "draw") {
      return (
        <>
          <p className="hint">{tr(`Le tirage n° ${looked} : `, `Draw #${looked}: `)}{size > 40
            ? tr(`combien de fois y entrent les 40 premiers clients, sur ${size}.`, `how many times each of the first 40 clients, out of ${size}, enters it.`)
            : tr("combien de fois chaque client y entre.", "how many times each client enters it.")}</p>
          <DrawnClients sample={found.sample} times={times} />
          <Legend entries={[[AMBER, tr("bord épais ambre : un défaut", "thick amber edge: a default")], [MUTED, tr("pâle : jamais tiré", "pale: never drawn")]]} />
          <Estimates found={found} label={tr("La part de défauts de chaque tirage, comptée par tranches", "The share of defaults in each draw, counted in bins")} />
          <Legend entries={[
            [SKY, tr(`les ${draws} tirages`, `the ${draws} draws`)], [TEXT, tr("l’échantillon", "the sample")],
            [CORAL, tr("± l’écart-type des tirages (barre)", "± the standard deviation of the draws (bar)")], [AMBER, tr("± l’écart-type par la formule (tirets)", "± the standard deviation by the formula (dashes)")],
          ]} />
          <p className="muted small-text">{tr(
            <>Clients simulés, {Math.round(found.observed * 100)} % de défauts. Chaque tirage prend {size} clients parmi les {size}, avec remise. La formule d’une part : √(p(1 − p)/n).</>,
            <>Simulated clients, {Math.round(found.observed * 100)}% defaults. Each draw takes {size} clients out of {size}, with replacement. The formula for a share: √(p(1 − p)/n).</>,
          )}</p>
        </>
      );
    }
    if (part === "average") {
      const bag = bagged(base, count);
      return (
        <>
          <Fits models={bag.models} label={tr(`Sur ${SIZE} points : les points, la vraie courbe et la moyenne des modèles`, `On ${SIZE} points: the points, the true curve and the average of the models`)} />
          <Legend entries={[
            [CORAL, tr(`la moyenne de ${count} modèle${count > 1 ? "s" : ""}`, `the average of ${count} model${count > 1 ? "s" : ""}`)],
            [MUTED, count > 5 ? tr("les 5 premiers modèles", "the first 5 models") : tr("chaque modèle", "each model")],
            [MINT, tr("la vraie courbe (tirets)", "the true curve (dashes)")],
          ]} />
          <p className="muted small-text">{tr(
            `${SIZE} points simulés autour d’une courbe, avec du bruit. L’erreur est le carré moyen de l’écart, mesuré sur 1 000 points jamais vus.`,
            `${SIZE} points simulated around a curve, with noise. The error is the mean squared gap, measured on 1,000 points never seen.`,
          )}</p>
        </>
      );
    }
    return (
      <>
        <Samples base={base} count={1} title={tr("Un modèle par échantillon", "One model per sample")} />
        <Samples base={base} count={EACH} title={tr(`Une moyenne de ${EACH} modèles par échantillon`, `An average of ${EACH} models per sample`)} />
        <SamplesLegend />
      </>
    );
  };

  const modelChoice = <Choice question={MODEL_Q} value={base} options={OPTIONS} onChange={setBase} />;

  const controls = () => {
    if (part === "draw") {
      return (
        <>
          <Slider question={SIZE_Q} value={SIZES.indexOf(size)} output={String(size)} min={0} max={SIZES.length - 1} ends={["20", "2000"]} onChange={(i) => setSize(SIZES[i])} />
          <Slider question={DRAWS_Q} value={DRAWS.indexOf(draws)} output={String(draws)} min={0} max={DRAWS.length - 1} ends={["10", "1000"]} onChange={(i) => { setDraws(DRAWS[i]); setWhich((w) => Math.min(w, DRAWS[i])); }} />
          <Slider question={WHICH_Q} value={looked} output={tr(`n° ${looked}`, `#${looked}`)} min={1} max={draws} ends={[tr("le premier", "the first"), tr("le dernier", "the last")]} onChange={setWhich} />
          <button type="button" className="btn small" onClick={() => { setSize(OPENING.size); setDraws(OPENING.draws); setWhich(OPENING.which); }}>{tr("Réinitialiser", "Reset")}</button>
        </>
      );
    }
    return (
      <>
        {modelChoice}
        {part === "average" && <CountSlider value={count} onChange={setCount} />}
      </>
    );
  };

  return (
    <ThreeMoments to="/bagging" title="Bagging"
      lead={tr("Apprendre le même modèle sur des tirages différents des mêmes données, puis faire la moyenne.", "Train the same model on different draws of the same data, then average.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={BAG_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            if (challenge.id === "copies") {
              return (
                <>
                  <Choice question={tr("Comment tirer les points de chaque arbre ?", "How to draw the points of each tree?")} value={knobs.replace} options={[[false, tr("sans remise", "without replacement")], [true, tr("avec remise", "with replacement")]]} onChange={(replace) => set({ replace })} />
                  <Choice question={tr("Combien de points par tirage ?", "How many points per draw?")} value={knobs.share} options={[[1, tr(`tous : ${SIZE}`, `all: ${SIZE}`)], [0.5, tr(`la moitié : ${SIZE / 2}`, `half: ${SIZE / 2}`)]]} onChange={(share) => set({ share })} />
                </>
              );
            }
            if (challenge.id === "bias") {
              return (
                <>
                  <Choice<Stiffness> question={MODEL_Q} value={knobs.base} options={[["line", tr("une droite", "a line")], ["stump", tr("un arbre à une coupe", "a one-split tree")], ["deep", tr("un arbre profond", "a deep tree")]]} onChange={(next) => set({ base: next })} />
                  <Slider question={COUNT_Q} value={BIAS_COUNTS.indexOf(knobs.trees)} output={String(knobs.trees)} min={0} max={BIAS_COUNTS.length - 1}
                    ends={[String(BIAS_COUNTS[0]), String(BIAS_COUNTS[BIAS_COUNTS.length - 1])]} onChange={(i) => set({ trees: BIAS_COUNTS[i] })} />
                </>
              );
            }
            return <Slider question={BLOCK_Q} value={BLOCKS.indexOf(knobs.block)} output={String(knobs.block)} min={0} max={BLOCKS.length - 1} ends={["1", "24"]} onChange={(i) => set({ block: BLOCKS[i] })} />;
          }} />
      )}
      course={() => {
        const deep = spread(FULL, 1);
        const averaged = spread(FULL, EACH);
        const stump = spread(1, 1);
        const stumps = spread(1, EACH);
        const line = error(fit(TRAIN, "line"));
        const lines = error(bagged("line", 100).value);
        return (
          <CourseSheet
            retain={tr([
              "Un tirage avec remise laisse de côté environ 37 % des observations.",
              "Le bagging apprend le même modèle sur des tirages différents, puis fait la moyenne.",
              "La moyenne enlève de la variance, pas le biais : il faut partir d’un modèle peu biaisé et qui varie beaucoup, comme un arbre assez profond.",
              "Des observations qui se suivent ne se tirent pas une par une : on tire des blocs.",
            ], [
              "A draw with replacement leaves out about 37% of the observations.",
              "Bagging trains the same model on different draws, then averages.",
              "Averaging removes variance, not bias: start from a model with little bias that varies a lot, like a fairly deep tree.",
              "Observations that follow one another are not drawn one by one: you draw blocks.",
            ])}
            source={tr(
              <>Source : Introduction to Machine Learning, séance 4 : le bootstrap, le bagging, la variance d’une moyenne d’arbres corrélés, les observations hors du sac, et les deux mises en garde sur les séries mensuelles et la régression linéaire. Le bootstrap est dû à Efron, 1979. La date du bagging, proposé par Breiman, en 1996, la mesure du biais et de la variance sur {SETS} échantillons, le tirage sans remise, le choix de la longueur des blocs et les trois défis vont au-delà des diapositives. Clients, points et mois simulés pour la fiche, calculés dans votre navigateur. Voir aussi{" "}
              <Link to="/biais-variance">le biais et la variance</Link> · <Link to="/arbre-de-decision">l’arbre de décision</Link> · <Link to="/foret-aleatoire">la forêt aléatoire</Link> · <Link to="/boosting">le boosting</Link></>,
              <>Source: Introduction to Machine Learning, session 4: the bootstrap, bagging, the variance of an average of correlated trees, out-of-bag observations, and the two warnings on monthly series and linear regression. The bootstrap is due to Efron, 1979. The date of bagging, proposed by Breiman, in 1996, the measure of bias and variance over {SETS} samples, drawing without replacement, the choice of block length and the three challenges go beyond the slides. Clients, points and months are simulated for the entry and computed in your browser. See also{" "}
              <Link to="/biais-variance">bias and variance</Link> · <Link to="/arbre-de-decision">the decision tree</Link> · <Link to="/foret-aleatoire">the random forest</Link> · <Link to="/boosting">boosting</Link></>,
            )}>
            <section>
              <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
              <p>{tr("Un modèle très souple change beaucoup quand l’échantillon change un peu. Avec d’autres échantillons, on pourrait en apprendre plusieurs et faire la moyenne ; on n’en a qu’un.",
                "A very flexible model changes a lot when the sample changes a little. With other samples, you could train several and average them; you have only one.")}</p>
              <p>{tr("Le bootstrap en fabrique d’autres : on tire n observations parmi les n, avec remise. Certaines reviennent plusieurs fois, d’autres manquent.",
                "The bootstrap makes others: you draw n observations out of n, with replacement. Some come back several times, others are missing.")}</p>
              <p>{tr("Le bagging apprend un modèle sur chaque tirage, puis fait la moyenne des réponses. En classement, on moyenne les probabilités ou on prend le vote de la majorité.",
                "Bagging trains a model on each draw, then averages the answers. In classification, you average the probabilities or take the majority vote.")}</p>
            </section>
            <section>
              <h2>{tr("La formule, en direct", "The formula, live")}</h2>
              <p>{tr("La probabilité qu’une observation donnée manque à un tirage, avec la taille d’échantillon de la première partie.", "The probability that a given observation is missing from a draw, with the sample size of the first part.")}</p>
              <div className="formula panel">
                <Term expr={<>(1 − 1/n)ⁿ</>} name={tr(`avec n = ${size}`, `with n = ${size}`)} value={three(unseen(size))} color={CORAL} />
                <span>,</span>
                <Term expr={<>{tr("tirage n°", "draw #")} {looked}</>} name={tr("la part des clients qui lui manquent", "the share of clients missing from it")} value={three(left)} color={TEXT} />
              </div>
              <p>{tr(`Quand n grandit, la formule tend vers 1/e ≈ 0,368. La moyenne de B modèles s’écrit f(x) = (f₁(x) + … + f_B(x)) / B.`, `As n grows, the formula tends to 1/e ≈ 0.368. The average of B models is written f(x) = (f₁(x) + … + f_B(x)) / B.`)}</p>
            </section>
            <section>
              <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
              <div className="panel hand">
                <table className="fit words" aria-label={tr("Quatre tirages de six maisons, comme sur les diapositives", "Four draws of six houses, as on the slides")}>
                  <thead><tr><th scope="col">{tr("tirage", "draw")}</th><th scope="col">{tr("maisons tirées", "houses drawn")}</th><th scope="col">{tr("jamais vues", "never seen")}</th></tr></thead>
                  <tbody>{SLIDE_DRAWS.map((d, i) => <tr key={d.drawn}><th scope="row">{i + 1}</th><td>{d.drawn}</td><td>{d.missed}</td></tr>)}</tbody>
                </table>
              </div>
              <p>{tr(
                <>La maison B n’est vue ni par le modèle 1 ni par le modèle 4 : eux seuls la jugent comme une maison neuve. C’est l’idée de <Link to="/foret-aleatoire">l’erreur hors du sac, sur la fiche Forêt aléatoire</Link>.</>,
                <>House B is seen by neither model 1 nor model 4: only they judge it as a new house. This is the idea of <Link to="/foret-aleatoire">the out-of-bag error, in the Random forest entry</Link>.</>,
              )}</p>
              <p>{tr("La diapositive vérifie aussi le bootstrap sur la part de défauts de 21 000 clients : un écart-type de 0,0028 sur 1 000 tirages, contre 0,0029 par la formule.",
                "The slide also checks the bootstrap on the share of defaults of 21,000 clients: a standard deviation of 0.0028 over 1,000 draws, against 0.0029 by the formula.")}</p>
            </section>
            <section>
              <h2>{tr("Combien la moyenne aide", "How much averaging helps")}</h2>
              <p>{tr("Si les B modèles ont la même variance σ² et une corrélation ρ deux à deux, la variance de leur moyenne vaut ρσ² + (1 − ρ)σ²/B. Beaucoup de modèles enlèvent le second terme, jamais le premier.", "If the B models have the same variance σ² and a pairwise correlation ρ, the variance of their average is ρσ² + (1 − ρ)σ²/B. Many models remove the second term, never the first.")}</p>
              <div className="panel hand">
                <table className="fit" aria-label={tr("La part de la variance d’un arbre qui reste après la moyenne", "The share of a tree’s variance that is left after averaging")}>
                  <thead><tr><th scope="col">B</th>{[0, 0.3, 0.6, 0.9].map((r) => <th key={r} scope="col">ρ = {num(r, 1)}</th>)}</tr></thead>
                  <tbody>{[1, 10, 100].map((b) => <tr key={b}><th scope="row">{b}</th>{[0, 0.3, 0.6, 0.9].map((r) => <td key={r}>{num(r + (1 - r) / b, 2)}</td>)}</tr>)}</tbody>
                </table>
              </div>
              <p>{tr(
                <>Sur les {SETS} échantillons de la fiche, un arbre profond a une variance de {three(deep.variance)}, la moyenne de {EACH} arbres de {three(averaged.variance)}. Le biais² reste petit : {tiny(deep.bias2)} pour un arbre, {tiny(averaged.bias2)} pour la moyenne, qui y perd même un peu. La variance ne tombe pas à zéro : les tirages se recouvrent et les arbres se ressemblent. La forêt aléatoire cherche à les rendre moins semblables.</>,
                <>Over the {SETS} samples of the entry, a deep tree has a variance of {three(deep.variance)}, the average of {EACH} trees {three(averaged.variance)}. The squared bias stays small: {tiny(deep.bias2)} for one tree, {tiny(averaged.bias2)} for the average, which even loses a little. The variance does not fall to zero: the draws overlap and the trees look alike. The random forest tries to make them less alike.</>,
              )}</p>
            </section>
            <section>
              <h2>{tr("Les pièges", "Pitfalls")}</h2>
              <p>{tr(
                <>La moyenne n’enlève pas le biais. Avec des arbres à une seule coupe, le biais² passe de {three(stump.bias2)} à {three(stumps.bias2)} seulement.</>,
                <>Averaging does not remove bias. With one-split trees, the squared bias goes from {three(stump.bias2)} to only {three(stumps.bias2)}.</>,
              )}</p>
              <p>{tr(
                <>Le plus profond n’est pas forcément le meilleur. Sur les {SIZE} points de la fiche, la moyenne de 100 arbres à 3 niveaux se trompe de {three(error(bagged(3, 100).value))}, celle de 100 arbres profonds de {three(error(bagged(FULL, 100).value))}, sur des points neufs.</>,
                <>The deepest is not necessarily the best. On the {SIZE} points of the entry, the average of 100 3-level trees is off by {three(error(bagged(3, 100).value))}, that of 100 deep trees by {three(error(bagged(FULL, 100).value))}, on new points.</>,
              )}</p>
              <p>{tr(
                <>Moyenner un modèle stable ne change presque rien : avec une droite, l’erreur passe de {three(line)} à {three(lines)}.</>,
                <>Averaging a stable model changes almost nothing: with a line, the error goes from {three(line)} to {three(lines)}.</>,
              )}</p>
              <p>{tr(
                <>Le bootstrap suppose des observations indépendantes. Sur la série mensuelle du troisième défi, tirée mois par mois, il annonce un écart-type de {three(blockSpread(1))} pour la moyenne, alors que le vrai vaut {three(trueSpread())}. Par blocs de 12 mois il annonce {three(blockSpread(12))} : mieux, sans être exact, et la longueur des blocs reste un choix.</>,
                <>The bootstrap assumes independent observations. On the monthly series of the third challenge, drawn month by month, it reports a standard deviation of {three(blockSpread(1))} for the mean, while the true one is {three(trueSpread())}. With blocks of 12 months it reports {three(blockSpread(12))}: better, without being exact, and the block length remains a choice.</>,
              )}</p>
              <p>{tr("La moyenne d’arbres reste une fonction en escalier : au-delà des points observés, elle demeure plate.", "An average of trees is still a step function: beyond the observed points, it stays flat.")}</p>
            </section>
          </CourseSheet>
        );
      }} />
  );
}
