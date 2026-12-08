import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Slider } from "../../components/lab/Controls";
import { GeometryChart } from "../../components/lab/charts";
import { best, DATA, DEFAULT_ALPHA, keptText, lambdaAt, methodOf, OTHER, runOn, sameSet } from "../../lib/challenges/penalty";
import { design, fit, POWERS } from "../../lib/demos/penalized";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { cornerAt, fitAt, sampleWith, usePath, zerosOfTwo } from "./lessonKit";
import { ALPHA_ENDS, ALPHA_Q, LAMBDA_ENDS, LAMBDA_Q, lambdaText, SETTINGS } from "./settings";
import { CurveView, PathView } from "./views";

const { exponents, start } = SETTINGS.elastic;
const MIXES = [0, 0.25, 0.5, 0.75, 1];
const SELECTION_T = 40;

/** The lowest test error over every λ of the slider, and where it is, for one mix. */
const bestFor = (alpha: number) => {
  let found = { test: Infinity, at: 0 };
  for (let t = 0; t <= 100; t++) {
    const test = fitAt(false, "elastic", exponents, t, alpha).test;
    if (test < found.test) found = { test, at: t };
  }
  return found;
};

/** The lesson of Elastic Net: a circle with rounded corners between two bills, what the mix changes, no mix wins in advance, an outlier all the same. */
export function ElasticLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [t, setT] = useState(0);
  const [alpha, setAlpha] = useState(1);
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));
  const { lambdas, path } = usePath("elastic", exponents, alpha);

  // Every answer below is read from the fits, not written down.
  const corner = cornerAt(exponents);
  const ridgeAtCorner = zerosOfTwo("elastic", exponents, corner, 0);
  const lassoAtCorner = zerosOfTwo("elastic", exponents, corner, 1);
  const rightCircle = ridgeAtCorner === 0 && lassoAtCorner > 0 ? 1 : 0;
  const zerosAt = (a: number) => fitAt(false, "elastic", exponents, start, a).zeros;
  const [ridgeZeros, midZeros, lassoZeros] = [zerosAt(0), zerosAt(DEFAULT_ALPHA), zerosAt(1)];
  const rightMid = midZeros === 0 ? 0 : midZeros >= lassoZeros ? 2 : 1;
  const bests = useMemo(() => MIXES.map((a) => ({ alpha: a, ...bestFor(a) })), []);
  const winner = bests.reduce((a, b) => (b.test < a.test ? b : a));
  const rightMix = winner.alpha === 0 ? 0 : winner.alpha === 1 ? 2 : 1;
  const dirtyTop = best("elastic", exponents, true);
  const cleanTop = best("elastic", exponents, false);
  const rightOutlier = dirtyTop.test > cleanTop.test * 1.15 ? 1 : 0;
  const fixed = fitAt(false, "elastic", exponents, SELECTION_T, DEFAULT_ALPHA);
  const fixedOther = runOn(OTHER, methodOf("elastic", DEFAULT_ALPHA), lambdaAt(exponents, SELECTION_T));
  const rightSame = sameSet(fixed.weights, fixedOther.weights) ? 0 : 1;
  const strongestMix = fitAt(false, "elastic", exponents, 100, DEFAULT_ALPHA);
  const strongestRidge = fitAt(false, "elastic", exponents, 100, 0);

  // Ridge and Elastic Net at α = 0 do not average the error the same way: Ridge's λ is n times larger for the same coefficients.
  const model = useMemo(() => design(DATA.train, POWERS), []);
  const n = DATA.train.length;
  const viaRidge = fit(model, 0.1 * n, { kind: "ridge" });
  const viaElastic = fit(model, 0.1, { kind: "elastic", alpha: 0 });
  const gap = Math.max(...viaRidge.map((v, j) => Math.abs(v - viaElastic[j])));

  const clean = fitAt(false, "elastic", exponents, t, alpha);
  const dirty = fitAt(true, "elastic", exponents, t, alpha);
  const lambda = lambdaAt(exponents, t);
  const lambdaSlider = <Slider question={LAMBDA_Q} value={t} output={lambdaText(lambda)} min={0} max={100} step={0.5} ends={LAMBDA_ENDS} onChange={setT} />;
  const alphaSlider = <Slider question={ALPHA_Q} value={alpha} output={num(alpha, 2)} min={0} max={1} step={0.05} ends={ALPHA_ENDS} onChange={setAlpha} />;

  const readout = (active: number) => {
    if (active === 0) return <div className="lesson-readout"><span>α <b>{num(alpha, 2)}</b></span><span>λ <b>{lambdaText(lambda)}</b></span></div>;
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>α <b>{num(alpha, 2)}</b></span>
          <span>{tr("coefficients nuls", "zero coefficients")} <b>{clean.zeros} / {clean.weights.length}</b></span>
          <span>λ <b>{lambdaText(lambda)}</b></span>
        </div>
      );
    }
    const now = active === 3 ? dirty : clean;
    return (
      <div className="lesson-readout">
        <span>α <b>{num(alpha, 2)}</b></span>
        <span>{tr("erreur test", "test error")} <b>{num(now.test)}</b></span>
        <span>{tr("coefficients nuls", "zero coefficients")} <b>{now.zeros} / {now.weights.length}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <GeometryChart train={DATA.train} lambda={lambda} method={methodOf("elastic", alpha)} name="Elastic Net" />}
      {active === 1 && <PathView lambdas={lambdas} path={path} t={t} weights={clean.weights} name="Elastic Net" />}
      {active === 2 && <CurveView sample={sampleWith(false)} run={clean} name="Elastic Net" />}
      {active >= 3 && <CurveView sample={sampleWith(true)} run={dirty} name="Elastic Net" />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Deux factures, un curseur", "Two bills, one slider")}
          keep={guessed.circle ? tr("Elastic Net additionne les deux pénalités : α règle le mélange, de Ridge (α = 0, un cercle sans coin) à LASSO (α = 1, un losange).", "Elastic Net adds the two penalties: α sets the mix, from Ridge (α = 0, a circle with no corner) to LASSO (α = 1, a diamond).") : undefined}>
          <p>{tr("Deux variables seulement, x et x³. À α = 1, la zone autorisée est le losange de LASSO ; à α = 0, le cercle de Ridge. Entre les deux, un losange aux coins arrondis.", "Two features only, x and x³. At α = 1, the allowed region is LASSO’s diamond; at α = 0, Ridge’s circle. In between, a diamond with rounded corners.")}</p>
          <Quiz question={tr(`Pour λ = ${lambdaText(lambdaAt(exponents, corner))}, LASSO (α = 1) place le contact sur un coin : un coefficient est exactement nul. Et à α = 0 (le cercle) ?`, `For λ = ${lambdaText(lambdaAt(exponents, corner))}, LASSO (α = 1) puts the contact on a corner: one coefficient is exactly zero. And at α = 0 (the circle)?`)}
            options={[tr("un coefficient est nul aussi", "a coefficient is zero too"), tr("aucun : un cercle n’a pas de coin", "none: a circle has no corner")]}
            right={rightCircle}
            onAnswer={() => { guess("circle"); setAlpha(1); setT(corner); }}
            why={tr(`${ridgeAtCorner} coefficient nul à α = 0, contre ${lassoAtCorner} à α = 1. Baissez α : le coin s’arrondit, et le coefficient cesse d’être exactement nul.`, `${ridgeAtCorner} zero coefficients at α = 0, against ${lassoAtCorner} at α = 1. Lower α: the corner rounds off, and the coefficient stops being exactly zero.`)} />
          <Do>{alphaSlider}{lambdaSlider}</Do>
          <See>{tr(`α = ${num(alpha, 2)}, λ = ${lambdaText(lambda)} : ${zerosOfTwo("elastic", exponents, t, alpha)} coefficient nul sur 2.`, `α = ${num(alpha, 2)}, λ = ${lambdaText(lambda)}: ${zerosOfTwo("elastic", exponents, t, alpha)} zero coefficients out of 2.`)}</See>
        </Step>

        <Step title={tr("La part L1 sélectionne", "The L1 part selects")}
          keep={guessed.mid ? tr("plus α baisse, moins de coefficients tombent à zéro : la part L1 sélectionne, la part L2 resserre sans annuler.", "the lower α goes, the fewer coefficients drop to zero: the L1 part selects, the L2 part tightens without zeroing.") : undefined}>
          <p>{tr("Retour aux neuf variables. À λ fixé, faites varier α et regardez combien de coefficients touchent zéro.", "Back to the nine features. With λ fixed, vary α and watch how many coefficients touch zero.")}</p>
          <Quiz question={tr(`Au même λ = ${lambdaText(lambdaAt(exponents, start))}, il y a ${ridgeZeros} coefficient nul à α = 0 et ${lassoZeros} à α = 1. À α = ${num(DEFAULT_ALPHA, 1)} ?`, `At the same λ = ${lambdaText(lambdaAt(exponents, start))}, there are ${ridgeZeros} zero coefficients at α = 0 and ${lassoZeros} at α = 1. At α = ${num(DEFAULT_ALPHA, 1)}?`)}
            options={[tr("aucun", "none"), tr("entre les deux", "in between"), tr("autant qu’à α = 1 ou plus", "as many as at α = 1 or more")]}
            right={rightMid}
            onAnswer={() => { guess("mid"); setAlpha(DEFAULT_ALPHA); setT(start); }}
            why={tr(`${midZeros} sur 9 : entre Ridge (${ridgeZeros}) et LASSO (${lassoZeros}). Le curseur α règle combien de variables sont écartées.`, `${midZeros} out of 9: between Ridge (${ridgeZeros}) and LASSO (${lassoZeros}). The α slider sets how many features are dropped.`)} />
          <Do>{alphaSlider}{lambdaSlider}</Do>
          <See>{tr(`α = ${num(alpha, 2)}, λ = ${lambdaText(lambda)} : ${clean.zeros} coefficients nuls sur ${clean.weights.length} (gardées : ${keptText(clean.weights)}).`, `α = ${num(alpha, 2)}, λ = ${lambdaText(lambda)}: ${clean.zeros} zero coefficients out of ${clean.weights.length} (kept: ${keptText(clean.weights)}).`)}</See>
        </Step>

        <Step title={tr("Aucun mélange ne gagne d’avance", "No mix wins in advance")}
          keep={guessed.mix ? tr("selon les données, Ridge, LASSO ou un mélange donne la meilleure erreur test : λ et α se choisissent ensemble, par validation croisée.", "depending on the data, Ridge, LASSO or a mix gives the best test error: λ and α are chosen together, by cross-validation.") : undefined}>
          <p>{tr("Pour chaque mélange, on cherche le meilleur λ sur les points de test, puis on compare.", "For each mix, the best λ is looked for on the test points, then they are compared.")}</p>
          <Quiz question={tr("Parmi α = 0 (Ridge), α = 0,25, 0,5, 0,75 et α = 1 (LASSO), chacun à son meilleur λ, lequel donne la plus basse erreur test sur ces données ?", "Among α = 0 (Ridge), α = 0.25, 0.5, 0.75 and α = 1 (LASSO), each at its best λ, which gives the lowest test error on this data?")}
            options={[tr("Ridge (α = 0)", "Ridge (α = 0)"), tr("un vrai mélange (0 < α < 1)", "a true mix (0 < α < 1)"), tr("LASSO (α = 1)", "LASSO (α = 1)")]}
            right={rightMix}
            onAnswer={() => { guess("mix"); setAlpha(winner.alpha); setT(winner.at); }}
            why={tr(`α = ${num(winner.alpha, 2)} : ${num(winner.test)}. Les autres : ${bests.filter((b) => b.alpha !== winner.alpha).map((b) => `α = ${num(b.alpha, 2)}, ${num(b.test)}`).join(" ; ")}. Sur d’autres données, le classement pourrait changer.`,
              `α = ${num(winner.alpha, 2)}: ${num(winner.test)}. The others: ${bests.filter((b) => b.alpha !== winner.alpha).map((b) => `α = ${num(b.alpha, 2)}, ${num(b.test)}`).join("; ")}. On other data, the ranking could change.`)} />
          <Do>{alphaSlider}{lambdaSlider}</Do>
          <See>{tr(`α = ${num(alpha, 2)}, λ = ${lambdaText(lambda)} : erreur test ${num(clean.test)}, ${clean.zeros} coefficients nuls. Meilleurs réglages par mélange : ${bests.map((b) => `α = ${num(b.alpha, 2)}, ${num(b.test)}`).join(" ; ")}.`,
            `α = ${num(alpha, 2)}, λ = ${lambdaText(lambda)}: test error ${num(clean.test)}, ${clean.zeros} zero coefficients. Best settings by mix: ${bests.map((b) => `α = ${num(b.alpha, 2)}, ${num(b.test)}`).join("; ")}.`)}</See>
        </Step>

        <Step title={tr("Un point aberrant, quel que soit le mélange", "An outlier, whatever the mix")}
          keep={guessed.outlier ? tr("aucun mélange ne répare un point aberrant : la pénalité calme un modèle trop souple, pas une donnée fausse.", "no mix repairs an outlier: the penalty calms a model that is too flexible, not a wrong data point.") : undefined}>
          <p>{tr("Un quinzième point arrive, loin de la relation : x = 0,12, y = −1,75. On peut régler λ et α comme on veut.", "A fifteenth point arrives, far from the relationship: x = 0.12, y = −1.75. λ and α can be set as you like.")}</p>
          <Quiz question={tr(`Sans ce point, le meilleur λ (à α = ${num(DEFAULT_ALPHA, 1)}) donne une erreur test de ${num(cleanTop.test)}. Avec lui, en réglant λ au mieux, l’erreur test revient-elle à ce niveau ?`, `Without this point, the best λ (at α = ${num(DEFAULT_ALPHA, 1)}) gives a test error of ${num(cleanTop.test)}. With it, setting λ at its best, does the test error come back to that level?`)}
            options={[tr("oui : le mélange absorbe le point", "yes: the mix absorbs the point"), tr("non : elle reste nettement plus haute", "no: it stays clearly higher")]}
            right={rightOutlier}
            onAnswer={() => { guess("outlier"); setT(dirtyTop.at); setAlpha(DEFAULT_ALPHA); }}
            why={tr(`Le meilleur est ${num(dirtyTop.test)}, soit ${num(dirtyTop.test / cleanTop.test, 2)} fois l’erreur d’avant. C’est la donnée qui est fausse : aucune pénalité n’y change grand-chose.`, `The best is ${num(dirtyTop.test)}, which is ${num(dirtyTop.test / cleanTop.test, 2)} times the error from before. It is the data that is wrong: no penalty changes much.`)} />
          <Do>{alphaSlider}{lambdaSlider}</Do>
          <See>{tr(`Avec le point aberrant, à α = ${num(alpha, 2)} et λ = ${lambdaText(lambda)} : erreur test ${num(dirty.test)} (meilleure possible ${num(dirtyTop.test)}, contre ${num(cleanTop.test)} sans lui).`, `With the outlier, at α = ${num(alpha, 2)} and λ = ${lambdaText(lambda)}: test error ${num(dirty.test)} (best possible ${num(dirtyTop.test)}, against ${num(cleanTop.test)} without it).`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Ridge à λ = 1,4 et Elastic Net à α = 0, λ = 0,1 : les mêmes coefficients, pour quatorze points. Les λ de Ridge et d’Elastic Net sont-ils sur la même échelle ?", "Ridge at λ = 1.4 and Elastic Net at α = 0, λ = 0.1: the same coefficients, for fourteen points. Are the λ of Ridge and of Elastic Net on the same scale?"),
          options: [tr("oui : même λ, mêmes coefficients", "yes: same λ, same coefficients"), tr("non : l’erreur de Ridge n’est pas moyennée, son λ vaut 14 fois celui d’Elastic Net", "no: Ridge’s error is not averaged, its λ is 14 times Elastic Net’s")], right: 1,
          why: tr(`Écart maximal entre les deux jeux de coefficients : ${gap.toExponential(1).replace(".", ",")}. On ne compare donc pas le λ d’une méthode à celui de l’autre.`, `Largest gap between the two sets of coefficients: ${gap.toExponential(1)}. The λ of one method cannot be compared with the other’s.`),
        },
        {
          question: tr(`À λ maximal (${lambdaText(lambdaAt(exponents, 100))}), combien de coefficients sont nuls à α = 0, puis à α = ${num(DEFAULT_ALPHA, 1)} ?`, `At the maximum λ (${lambdaText(lambdaAt(exponents, 100))}), how many coefficients are zero at α = 0, then at α = ${num(DEFAULT_ALPHA, 1)}?`),
          options: [tr("aucun dans les deux cas", "none in either case"), tr("aucun à α = 0, tous à α = 0,5", "none at α = 0, all at α = 0.5"), tr("tous dans les deux cas", "all in both cases")], right: strongestRidge.zeros === 0 && strongestMix.zeros === strongestMix.weights.length ? 1 : strongestRidge.zeros === 0 ? 0 : 2,
          why: tr(`α = 0 : ${strongestRidge.zeros} nul (le plus grand coefficient vaut ${num(strongestRidge.max, 2)}). α = ${num(DEFAULT_ALPHA, 1)} : ${strongestMix.zeros} nuls sur ${strongestMix.weights.length}, la courbe est plate. Dès que la part L1 existe, tout peut s’annuler.`, `α = 0: ${strongestRidge.zeros} zero (the largest coefficient is ${num(strongestRidge.max, 2)}). α = ${num(DEFAULT_ALPHA, 1)}: ${strongestMix.zeros} zeros out of ${strongestMix.weights.length}, the curve is flat. As soon as the L1 part exists, everything can drop to zero.`),
        },
        {
          question: tr(`Même relation, un nouvel échantillon, α = ${num(DEFAULT_ALPHA, 1)} et λ = ${lambdaText(lambdaAt(exponents, SELECTION_T))} : le mélange garde-t-il les mêmes variables ?`, `The same relationship, a new sample, α = ${num(DEFAULT_ALPHA, 1)} and λ = ${lambdaText(lambdaAt(exponents, SELECTION_T))}: does the mix keep the same features?`),
          options: [tr("oui : la part L2 stabilise tout", "yes: the L2 part stabilizes everything"), tr("pas forcément : la sélection dépend encore de l’échantillon", "not necessarily: the selection still depends on the sample")], right: rightSame === 0 ? 0 : 1,
          why: tr(`Premier échantillon : ${keptText(fixed.weights)}. Second : ${keptText(fixedOther.weights)}. Les variables gardées ne sont pas « les causes ».`, `First sample: ${keptText(fixed.weights)}. Second: ${keptText(fixedOther.weights)}. The features that are kept are not “the causes”.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Elastic Net additionne une pénalité L1 et une pénalité L2 ; α règle le mélange.", "Elastic Net adds an L1 penalty and an L2 penalty; α sets the mix.")}</li>
          <li>{tr("À α = 1 on retrouve LASSO, à α = 0 Ridge.", "At α = 1 you get LASSO back, at α = 0 Ridge.")}</li>
          <li>{tr("La part L1 sélectionne, la part L2 stabilise et garde ensemble les variables corrélées.", "The L1 part selects, the L2 part stabilizes and keeps correlated features together.")}</li>
          <li>{tr("λ et α se choisissent tous les deux par validation croisée.", "λ and α are both chosen by cross-validation.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct et le calcul à la main", "The idea in plain words, the formula live and the calculation by hand")}</summary>
          <Deeper kind="elastic" n={DATA.train.length} trainError={clean.train} weights={clean.weights} lambda={lambda} lambdaText={lambdaText(lambda)} alpha={alpha} />
        </details>
      </div>
    </>
  );
}
