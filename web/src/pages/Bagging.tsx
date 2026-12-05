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
import { fr, tiny } from "../lib/format";
import { averageReading, biasVarianceReading, resampleReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "draw", name: "Tirer avec remise" }, { id: "average", name: "Moyenner des modèles" }, { id: "samples", name: "Biais et variance" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  draw: "On n’a qu’un échantillon. Tirez-en de nouveaux dedans, avec remise, et voyez de combien la part de défauts change d’un tirage à l’autre.",
  average: "Chaque modèle est appris sur son tirage. Faites la moyenne, et comparez avec le même modèle appris une seule fois.",
  samples: "La courbe est simulée : on peut donc recommencer avec beaucoup d’échantillons neufs. En haut un modèle sur chacun, en bas une moyenne sur chacun.",
};

const SIZE_Q = "Combien de clients dans l’échantillon ?";
const DRAWS_Q = "Combien de tirages ?";
const WHICH_Q = "Quel tirage regarder ?";
const MODEL_Q = "Quel modèle apprendre sur chaque tirage ?";
const COUNT_Q = "Combien de modèles moyenner ?";
const BLOCK_Q = "Combien de mois par bloc ?";
const SIZES = [20, 100, 500, 2000];
const DRAWS = [10, 50, 200, 1000];
const COUNTS = [1, 2, 5, 10, 25, 50, 100, 200];
/** How many models are averaged on each sample of the third part. */
const EACH = 50;
const NAMES = ["une droite", "arbre à 1 coupe", "arbre à 3 niveaux", "arbre à 6 niveaux", "arbre profond"];
const OPTIONS = BASES.map((base, i): [Base, string] => [base, NAMES[i]]);
const OPENING = { size: 100, draws: 200, which: 1, base: FULL as Base, count: 25 };

const percent = (v: number) => `${fr(v * 100, 1)} %`;
const three = (v: number) => fr(v, 3);
/** Four decimals, even close to nothing: a squared bias reads better than a power of ten. */
const four = (v: number) => v.toFixed(4).replace(".", ",");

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
        label={`Sur ${SETS} échantillons, ${count === 1 ? "un modèle appris sur chacun" : `la moyenne de ${count} modèles sur chacun`}`} />
    </figure>
  );
}

function SamplesLegend(): JSX.Element {
  return (
    <>
      <Legend entries={[[SKY, `${SHOWN} des ${SETS} courbes, une par échantillon`], [CORAL, `la moyenne des ${SETS}`], [MINT, "la vraie courbe (tirets)"]]} />
      <p className="muted small-text">La variance mesure l’écart des courbes à leur moyenne ; le biais², l’écart de cette moyenne à la vraie courbe, une fois retirée la part de hasard qui lui reste. Les deux sont moyennés le long de x.</p>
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
          <figcaption>La série</figcaption>
          <Months values={months} colour={MINT} label="La série mensuelle simulée" />
        </figure>
        <figure className="plain">
          <figcaption>{knobs.block === 1 ? "Un tirage mois par mois" : `Un tirage par blocs de ${knobs.block} mois`}</figcaption>
          <Months values={blockDraw(knobs.block, 0).map((i) => months[i])} colour={CORAL} every={knobs.block}
            label={knobs.block === 1 ? "La même série après un tirage mois par mois" : "La même série après un tirage par blocs"} />
        </figure>
        <p className="muted small-text">{MONTHS} mois simulés ; chaque mois reporte {Math.round(PHI * 100)} % du précédent, le reste est du hasard. Les blocs peuvent commencer à n’importe quel mois et se recouvrir. Les chiffres sont ceux de cette série : sur une autre, les mêmes blocs s’approchent plus ou moins du vrai.</p>
      </>
    );
  }
  if (challenge.id === "bias") {
    return (
      <>
        <Samples base={MODELS[knobs.base]} count={knobs.trees} title={knobs.trees === 1 ? "Un modèle par échantillon" : `Une moyenne de ${knobs.trees} modèles par échantillon`} />
        <SamplesLegend />
      </>
    );
  }
  const { models } = bagged(FULL, knobs.trees, { replace: knobs.replace, share: knobs.share });
  const mean: [string, string] = [CORAL, `la moyenne de ${knobs.trees} arbres`];
  return (
    <>
      <Fits models={models} single={fit(TRAIN, FULL)} label="Les points, la vraie courbe, l’arbre appris une fois et la moyenne" />
      <Legend entries={distinct(models) === 1
        ? [[CORAL, `la moyenne : les ${knobs.trees} arbres et l’arbre appris une fois se confondent avec elle`], [MINT, "la vraie courbe (tirets)"]]
        : [mean, [AMBER, "l’arbre appris une fois sur tout"], [MUTED, "quelques-uns des arbres"], [MINT, "la vraie courbe (tirets)"]]} />
    </>
  );
}

export default function Bagging(): JSX.Element {
  useDocumentTitle("Atlas — Bagging");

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
        <ResultCard wide headline={["Écart-type des tirages", four(found.spread)]} reading={resampleReading({ spread: found.spread, formula: found.formula, draws })}
          figures={[
            ["Écart-type par la formule", four(found.formula)],
            ["Part de défauts, échantillon", percent(found.observed)],
            ["Part de défauts, ce tirage", percent(found.estimates[looked - 1])],
            ["Clients jamais tirés, ce tirage", percent(left)],
          ]} />
      );
    }
    if (part === "average") {
      const bag = bagged(base, count);
      const average = error(bag.value);
      const single = error(fit(TRAIN, base));
      return (
        <ResultCard wide headline={["Erreur de la moyenne, sur des points neufs", three(average)]} reading={averageReading({ count, average, single })}
          figures={[
            ["Le même modèle, une fois sur tout l’échantillon", three(single)],
            ["Un modèle sur un tirage, en moyenne", three(bag.models.reduce((s, m) => s + error(m), 0) / count)],
            ["La vraie courbe, sur ces points", three(error(truth))],
          ]} />
      );
    }
    const one = spread(base, 1);
    const bag = spread(base, EACH);
    const ratio = one.variance / bag.variance;
    return (
      <ResultCard wide headline={["Variance, face à un seul modèle", ratio < 1.25 ? "à peu près la même" : `divisée par ${fr(ratio, 1)}`]}
        reading={biasVarianceReading({ one, bag })}
        figures={[
          ["Variance, un modèle", four(one.variance)],
          [`Variance, moyenne de ${EACH}`, four(bag.variance)],
          ["Biais², un modèle", four(one.bias2)],
          [`Biais², moyenne de ${EACH}`, four(bag.bias2)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "draw") {
      return (
        <>
          <p className="hint">Le tirage n° {looked} : {size > 40 ? `combien de fois y entrent les 40 premiers clients, sur ${size}.` : "combien de fois chaque client y entre."}</p>
          <DrawnClients sample={found.sample} times={times} />
          <Legend entries={[[AMBER, "bord épais ambre : un défaut"], [MUTED, "pâle : jamais tiré"]]} />
          <Estimates found={found} label="La part de défauts de chaque tirage, comptée par tranches" />
          <Legend entries={[[SKY, `les ${draws} tirages`], [TEXT, "l’échantillon"], [CORAL, "± l’écart-type des tirages (barre)"], [AMBER, "± l’écart-type par la formule (tirets)"]]} />
          <p className="muted small-text">Clients simulés, {Math.round(found.observed * 100)} % de défauts. Chaque tirage prend {size} clients parmi les {size}, avec remise. La formule d’une part : √(p(1 − p)/n).</p>
        </>
      );
    }
    if (part === "average") {
      const bag = bagged(base, count);
      return (
        <>
          <Fits models={bag.models} label={`Sur ${SIZE} points : les points, la vraie courbe et la moyenne des modèles`} />
          <Legend entries={[[CORAL, `la moyenne de ${count} modèle${count > 1 ? "s" : ""}`], [MUTED, count > 5 ? "les 5 premiers modèles" : "chaque modèle"], [MINT, "la vraie courbe (tirets)"]]} />
          <p className="muted small-text">{SIZE} points simulés autour d’une courbe, avec du bruit. L’erreur est le carré moyen de l’écart, mesuré sur 1 000 points jamais vus.</p>
        </>
      );
    }
    return (
      <>
        <Samples base={base} count={1} title="Un modèle par échantillon" />
        <Samples base={base} count={EACH} title={`Une moyenne de ${EACH} modèles par échantillon`} />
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
          <Slider question={WHICH_Q} value={looked} output={`n° ${looked}`} min={1} max={draws} ends={["le premier", "le dernier"]} onChange={setWhich} />
          <button type="button" className="btn small" onClick={() => { setSize(OPENING.size); setDraws(OPENING.draws); setWhich(OPENING.which); }}>Réinitialiser</button>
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
      lead="Apprendre le même modèle sur des tirages différents des mêmes données, puis faire la moyenne."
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
                  <Choice question="Comment tirer les points de chaque arbre ?" value={knobs.replace} options={[[false, "sans remise"], [true, "avec remise"]]} onChange={(replace) => set({ replace })} />
                  <Choice question="Combien de points par tirage ?" value={knobs.share} options={[[1, `tous : ${SIZE}`], [0.5, `la moitié : ${SIZE / 2}`]]} onChange={(share) => set({ share })} />
                </>
              );
            }
            if (challenge.id === "bias") {
              return (
                <>
                  <Choice<Stiffness> question={MODEL_Q} value={knobs.base} options={[["line", "une droite"], ["stump", "un arbre à une coupe"], ["deep", "un arbre profond"]]} onChange={(next) => set({ base: next })} />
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
            retain={[
              "Un tirage avec remise laisse de côté environ 37 % des observations.",
              "Le bagging apprend le même modèle sur des tirages différents, puis fait la moyenne.",
              "La moyenne enlève de la variance, pas le biais : il faut partir d’un modèle peu biaisé et qui varie beaucoup, comme un arbre assez profond.",
              "Des observations qui se suivent ne se tirent pas une par une : on tire des blocs.",
            ]}
            source={<>Source : Introduction to Machine Learning, séance 4 : le bootstrap, le bagging, la variance d’une moyenne d’arbres corrélés, les observations hors du sac, et les deux mises en garde sur les séries mensuelles et la régression linéaire. Le bootstrap est dû à Efron, 1979. La date du bagging, proposé par Breiman, en 1996, la mesure du biais et de la variance sur {SETS} échantillons, le tirage sans remise, le choix de la longueur des blocs et les trois défis vont au-delà des diapositives. Clients, points et mois simulés pour la fiche, calculés dans votre navigateur. Voir aussi{" "}
              <Link to="/biais-variance">le biais et la variance</Link> · <Link to="/arbre-de-decision">l’arbre de décision</Link> · <Link to="/foret-aleatoire">la forêt aléatoire</Link> · <Link to="/boosting">le boosting</Link></>}>
            <section>
              <h2>L'idée en mots simples</h2>
              <p>Un modèle très souple change beaucoup quand l’échantillon change un peu. Avec d’autres échantillons, on pourrait en apprendre plusieurs et faire la moyenne ; on n’en a qu’un.</p>
              <p>Le bootstrap en fabrique d’autres : on tire n observations parmi les n, avec remise. Certaines reviennent plusieurs fois, d’autres manquent.</p>
              <p>Le bagging apprend un modèle sur chaque tirage, puis fait la moyenne des réponses. En classement, on moyenne les probabilités ou on prend le vote de la majorité.</p>
            </section>
            <section>
              <h2>La formule, en direct</h2>
              <p>La probabilité qu’une observation donnée manque à un tirage, avec la taille d’échantillon de la première partie.</p>
              <div className="formula panel">
                <Term expr={<>(1 − 1/n)ⁿ</>} name={`avec n = ${size}`} value={three(unseen(size))} color={CORAL} />
                <span>,</span>
                <Term expr={<>tirage n° {looked}</>} name="la part des clients qui lui manquent" value={three(left)} color={TEXT} />
              </div>
              <p>Quand n grandit, la formule tend vers 1/e ≈ 0,368. La moyenne de B modèles s’écrit f(x) = (f₁(x) + … + f_B(x)) / B.</p>
            </section>
            <section>
              <h2>Refaire le calcul à la main</h2>
              <div className="panel hand">
                <table className="fit words" aria-label="Quatre tirages de six maisons, comme sur les diapositives">
                  <thead><tr><th scope="col">tirage</th><th scope="col">maisons tirées</th><th scope="col">jamais vues</th></tr></thead>
                  <tbody>{SLIDE_DRAWS.map((d, i) => <tr key={d.drawn}><th scope="row">{i + 1}</th><td>{d.drawn}</td><td>{d.missed}</td></tr>)}</tbody>
                </table>
              </div>
              <p>La maison B n’est vue ni par le modèle 1 ni par le modèle 4 : eux seuls la jugent comme une maison neuve. C’est l’idée de <Link to="/foret-aleatoire">l’erreur hors du sac, sur la fiche Forêt aléatoire</Link>.</p>
              <p>La diapositive vérifie aussi le bootstrap sur la part de défauts de 21 000 clients : un écart-type de 0,0028 sur 1 000 tirages, contre 0,0029 par la formule.</p>
            </section>
            <section>
              <h2>Combien la moyenne aide</h2>
              <p>Si les B modèles ont la même variance σ² et une corrélation ρ deux à deux, la variance de leur moyenne vaut ρσ² + (1 − ρ)σ²/B. Beaucoup de modèles enlèvent le second terme, jamais le premier.</p>
              <div className="panel hand">
                <table className="fit" aria-label="La part de la variance d’un arbre qui reste après la moyenne">
                  <thead><tr><th scope="col">B</th>{[0, 0.3, 0.6, 0.9].map((r) => <th key={r} scope="col">ρ = {fr(r, 1)}</th>)}</tr></thead>
                  <tbody>{[1, 10, 100].map((b) => <tr key={b}><th scope="row">{b}</th>{[0, 0.3, 0.6, 0.9].map((r) => <td key={r}>{fr(r + (1 - r) / b, 2)}</td>)}</tr>)}</tbody>
                </table>
              </div>
              <p>Sur les {SETS} échantillons de la fiche, un arbre profond a une variance de {three(deep.variance)}, la moyenne de {EACH} arbres de {three(averaged.variance)}. Le biais² reste petit : {tiny(deep.bias2)} pour un arbre, {tiny(averaged.bias2)} pour la moyenne, qui y perd même un peu. La variance ne tombe pas à zéro : les tirages se recouvrent et les arbres se ressemblent. La forêt aléatoire cherche à les rendre moins semblables.</p>
            </section>
            <section>
              <h2>Les pièges</h2>
              <p>La moyenne n’enlève pas le biais. Avec des arbres à une seule coupe, le biais² passe de {three(stump.bias2)} à {three(stumps.bias2)} seulement.</p>
              <p>Le plus profond n’est pas forcément le meilleur. Sur les {SIZE} points de la fiche, la moyenne de 100 arbres à 3 niveaux se trompe de {three(error(bagged(3, 100).value))}, celle de 100 arbres profonds de {three(error(bagged(FULL, 100).value))}, sur des points neufs.</p>
              <p>Moyenner un modèle stable ne change presque rien : avec une droite, l’erreur passe de {three(line)} à {three(lines)}.</p>
              <p>Le bootstrap suppose des observations indépendantes. Sur la série mensuelle du troisième défi, tirée mois par mois, il annonce un écart-type de {three(blockSpread(1))} pour la moyenne, alors que le vrai vaut {three(trueSpread())}. Par blocs de 12 mois il annonce {three(blockSpread(12))} : mieux, sans être exact, et la longueur des blocs reste un choix.</p>
              <p>La moyenne d’arbres reste une fonction en escalier : au-delà des points observés, elle demeure plate.</p>
            </section>
          </CourseSheet>
        );
      }} />
  );
}
