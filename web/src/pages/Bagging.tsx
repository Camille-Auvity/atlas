import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { BAG_CHALLENGES, BIAS_COUNTS, type Stiffness } from "../lib/challenges/bagging";
import { bagged, type Base, BLOCKS, drawTimes, error, fit, resample, SIZE, spread, TRAIN, truth } from "../lib/demos/bagging";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { averageReading, biasVarianceReading, resampleReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { BaggingLesson } from "./bagging/Lesson";
import { BaggingMemo } from "./bagging/Memo";
import {
  ASK, BLOCK_Q, COUNT_Q, DRAWS, DRAWS_Q, EACH, four, MODEL_Q, OPENING, OPTIONS, PARTS, percent, SIZE_Q, SIZES, three, WHICH_Q, type Part,
} from "./bagging/settings";
import { Averaged, Bootstrap, Challenged, CountSlider, Draw, Variation } from "./bagging/views";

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
          <Draw sample={found.sample} times={times} size={size} looked={looked} />
          <Bootstrap found={found} draws={draws} />
          <p className="muted small-text">{tr(
            <>Clients simulés, {Math.round(found.observed * 100)} % de défauts. Chaque tirage prend {size} clients parmi les {size}, avec remise. La formule d’une part : √(p(1 − p)/n).</>,
            <>Simulated clients, {Math.round(found.observed * 100)}% defaults. Each draw takes {size} clients out of {size}, with replacement. The formula for a share: √(p(1 − p)/n).</>,
          )}</p>
        </>
      );
    }
    if (part === "average") return <Averaged count={count} base={base} />;
    return <Variation base={base} />;
  };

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
        <Choice question={MODEL_Q} value={base} options={OPTIONS} onChange={setBase} />
        {part === "average" && <CountSlider value={count} onChange={setCount} />}
      </>
    );
  };

  return (
    <FicheLayers to="/bagging" title="Bagging" minutes={15}
      lead={tr("Apprendre le même modèle sur des tirages différents des mêmes données, puis faire la moyenne.", "Train the same model on different draws of the same data, then average.")}
      goals={[
        tr("comprendre ce qu’est un tirage avec remise, et pourquoi il laisse de côté 37 % des observations ;", "understand what a draw with replacement is, and why it leaves out 37% of the observations;"),
        tr("voir ce que la moyenne de modèles enlève, la variance, et ce qu’elle laisse, le biais ;", "see what averaging models removes, the variance, and what it leaves, the bias;"),
        tr("savoir quand le tirage au sort ne suffit pas : des observations qui se suivent, ou des arbres qui se ressemblent.", "know when random draws are not enough: observations that follow one another, or trees that look alike."),
      ]}
      needs={[{ to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") }, { to: "/arbre-de-decision", name: tr("Arbre de décision", "Decision tree") }]}
      lesson={(go) => <BaggingLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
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
      memo={() => <BaggingMemo />} />
  );
}
