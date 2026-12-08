import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Slider } from "../../components/lab/Controls";
import { GeometryChart } from "../../components/lab/charts";
import { best, DATA, keptText, lambdaAt, methodOf, OTHER, runOn, sameSet } from "../../lib/challenges/penalty";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { cornerAt, fitAt, sampleWith, usePath, zerosOfTwo } from "./lessonKit";
import { LAMBDA_ENDS, LAMBDA_Q, lambdaText, SETTINGS } from "./settings";
import { CurveView, Kept, PathView } from "./views";

const { exponents } = SETTINGS.lasso;
const SELECTION_T = 40;

/** The lesson of LASSO: a corner at zero, exact zeros along λ, everything lost when λ is too strong, a selection that depends on the sample. */
export function LassoLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [t, setT] = useState(0);
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));
  const { lambdas, path } = usePath("lasso", exponents);

  // Every answer below is read from the fits, not written down.
  const corner = cornerAt(exponents);
  const exact = zerosOfTwo("lasso", exponents, corner) === 1;
  const top = best("lasso", exponents, false);
  const ridgeTop = best("ridge", SETTINGS.ridge.exponents, false);
  const tuned = fitAt(false, "lasso", exponents, top.at);
  const tunedOther = runOn(OTHER, methodOf("lasso"), lambdaAt(exponents, top.at));
  const bare = fitAt(false, "lasso", exponents, 0);
  const strongest = fitAt(false, "lasso", exponents, 100);
  const rightZeros = tuned.zeros === 0 ? 0 : tuned.zeros <= 5 ? 1 : 2;
  const rightFlat = strongest.zeros === strongest.weights.length ? 0 : 1;
  const fixed = fitAt(false, "lasso", exponents, SELECTION_T);
  const fixedOther = runOn(OTHER, methodOf("lasso"), lambdaAt(exponents, SELECTION_T));
  const rightSame = sameSet(fixed.weights, fixedOther.weights) ? 0 : 1;

  const clean = fitAt(false, "lasso", exponents, t);
  const other = runOn(OTHER, methodOf("lasso"), lambdaAt(exponents, t));
  const lambda = lambdaAt(exponents, t);
  const slider = <Slider question={LAMBDA_Q} value={t} output={lambdaText(lambda)} min={0} max={100} step={0.5} ends={LAMBDA_ENDS} onChange={setT} />;

  const readout = (active: number) => {
    if (active === 0) return <div className="lesson-readout"><span>λ <b>{lambdaText(lambda)}</b></span></div>;
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>λ <b>{lambdaText(lambda)}</b></span>
          <span>{tr("variables gardées, premier échantillon", "features kept, first sample")} <b>{clean.weights.length - clean.zeros} / {clean.weights.length}</b></span>
          <span>{tr("second échantillon", "second sample")} <b>{other.weights.length - other.zeros} / {other.weights.length}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>λ <b>{lambdaText(lambda)}</b></span>
        <span>{tr("coefficients nuls", "zero coefficients")} <b>{clean.zeros} / {clean.weights.length}</b></span>
        <span>{tr("erreur test", "test error")} <b>{num(clean.test)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <GeometryChart train={DATA.train} lambda={lambda} method={methodOf("lasso")} name="LASSO" />}
      {active === 1 && <PathView lambdas={lambdas} path={path} t={t} weights={clean.weights} name="LASSO" />}
      {active === 2 && <CurveView sample={sampleWith(false)} run={clean} name="LASSO" />}
      {active >= 3 && (
        <>
          <p className="hint">{tr("Les deux échantillons viennent de la même relation. Un cercle plein : la variable est gardée.", "Both samples come from the same relationship. A filled circle: the feature is kept.")}</p>
          <Kept one={clean.weights} two={other.weights} />
        </>
      )}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Une facture avec un coin en zéro", "A bill with a corner at zero")}
          keep={guessed.corner ? tr("LASSO pénalise la somme des valeurs absolues : la zone autorisée est un losange, dont les coins sont sur les axes, et le contact tombe souvent sur un coin.", "LASSO penalizes the sum of the absolute values: the allowed region is a diamond, whose corners sit on the axes, and the contact often lands on a corner.") : undefined}>
          <p>{tr("Pour voir la géométrie, on ne garde que deux variables, x et x³. Les ellipses ambre sont les niveaux d’erreur autour des moindres carrés ; la zone corail est ce que la pénalité autorise. L’estimation est le point de la zone le plus proche de la solution sans pénalité.", "To see the geometry, only two features are kept, x and x³. The amber ellipses are the error levels around least squares; the coral region is what the penalty allows. The estimate is the point of the region closest to the solution with no penalty.")}</p>
          <Quiz question={tr("On monte λ : le losange se resserre jusqu’à ce que le contact avec l’ellipse tombe sur un de ses coins, posé sur un axe. Que vaut alors ce coefficient ?", "λ is raised: the diamond tightens until contact with the ellipse lands on one of its corners, sitting on an axis. What is this coefficient then?")}
            options={[tr("très petit, mais pas nul", "very small, but not zero"), tr("exactement zéro", "exactly zero"), tr("la moitié de sa valeur sans pénalité", "half its value with no penalty")]}
            right={exact ? 1 : 0}
            onAnswer={() => { guess("corner"); setT(corner); }}
            why={tr(`Exactement zéro : à λ = ${lambdaText(lambdaAt(exponents, corner))}, un des deux coefficients est nul alors que l’autre ne l’est pas. Sur un côté du losange les deux restent non nuls ; sur un coin, l’un s’annule.`, `Exactly zero: at λ = ${lambdaText(lambdaAt(exponents, corner))}, one of the two coefficients is zero while the other is not. On a side of the diamond both stay nonzero; on a corner, one drops to zero.`)} />
          <Do>{slider}</Do>
          <See>{tr(`λ = ${lambdaText(lambda)} : ${zerosOfTwo("lasso", exponents, t) === 0 ? "les deux coefficients sont non nuls, le contact est sur un côté." : zerosOfTwo("lasso", exponents, t) === 1 ? "le contact est sur un coin : un coefficient vaut exactement zéro." : "la pénalité est si forte que les deux coefficients sont nuls."}`,
            `λ = ${lambdaText(lambda)}: ${zerosOfTwo("lasso", exponents, t) === 0 ? "both coefficients are nonzero, the contact is on a side." : zerosOfTwo("lasso", exponents, t) === 1 ? "the contact is on a corner: one coefficient is exactly zero." : "the penalty is so strong that both coefficients are zero."}`)}</See>
        </Step>

        <Step title={tr("Des coefficients exactement nuls", "Coefficients of exactly zero")}
          keep={guessed.zeros ? tr("avec LASSO, des coefficients tombent exactement à zéro quand λ monte : le modèle garde moins de variables, sans qu’on les ait choisies à la main.", "with LASSO, coefficients drop to exactly zero as λ rises: the model keeps fewer features, without anyone choosing them by hand.") : undefined}>
          <p>{tr("Retour aux neuf variables x, x², …, x⁹. Chaque ligne du graphique est un coefficient : quand elle touche zéro, la variable est écartée.", "Back to the nine features x, x², …, x⁹. Each line of the chart is a coefficient: when it touches zero, the feature is dropped.")}</p>
          <Quiz question={tr(`Au λ qui donne la plus basse erreur test (${lambdaText(lambdaAt(exponents, top.at))}), combien de coefficients sur 9 valent exactement zéro ?`, `At the λ that gives the lowest test error (${lambdaText(lambdaAt(exponents, top.at))}), how many coefficients out of 9 are exactly zero?`)}
            options={[tr("aucun", "none"), tr("de 1 à 5", "1 to 5"), tr("6 ou plus", "6 or more")]}
            right={rightZeros}
            onAnswer={() => { guess("zeros"); setT(top.at); }}
            why={tr(`${tuned.zeros} sur 9, et il reste ${keptText(tuned.weights)}. Pourtant l’erreur test (${num(top.test)}) est la plus basse : écarter des variables n’a pas coûté de précision.`, `${tuned.zeros} out of 9, leaving ${keptText(tuned.weights)}. Yet the test error (${num(top.test)}) is the lowest: dropping features did not cost accuracy.`)} />
          <Do>{slider}</Do>
          <See>{tr(`λ = ${lambdaText(lambda)} : ${clean.zeros} coefficients nuls sur ${clean.weights.length} (variables gardées : ${keptText(clean.weights)}), erreur test ${num(clean.test)}.`, `λ = ${lambdaText(lambda)}: ${clean.zeros} zero coefficients out of ${clean.weights.length} (features kept: ${keptText(clean.weights)}), test error ${num(clean.test)}.`)}</See>
        </Step>

        <Step title={tr("Trop de pénalité : plus aucune variable", "Too much penalty: no feature left")}
          keep={guessed.flat ? tr("un λ trop fort écarte toutes les variables : le modèle prédit la moyenne, quel que soit x. λ se choisit sur des données neuves, comme pour Ridge.", "a λ too strong drops every feature: the model predicts the mean, whatever x is. λ is chosen on new data, as for Ridge.") : undefined}>
          <p>{tr("Si écarter des variables est possible, on peut aussi écarter les neuf.", "If dropping features is possible, all nine can be dropped too.")}</p>
          <Quiz question={tr(`On pousse λ à son maximum (${lambdaText(lambdaAt(exponents, 100))}). Que prédit le modèle ?`, `λ is pushed to its maximum (${lambdaText(lambdaAt(exponents, 100))}). What does the model predict?`)}
            options={[tr("la moyenne des y, quel que soit x", "the mean of y, whatever x is"), tr("une droite", "a straight line"), tr("à peu près la courbe du meilleur λ", "about the curve of the best λ")]}
            right={rightFlat}
            onAnswer={() => { guess("flat"); setT(100); }}
            why={tr(`${strongest.zeros} coefficients nuls sur ${strongest.weights.length} : la courbe est plate. L’erreur test monte à ${num(strongest.test)}, contre ${num(top.test)} au meilleur λ.`, `${strongest.zeros} zero coefficients out of ${strongest.weights.length}: the curve is flat. The test error climbs to ${num(strongest.test)}, against ${num(top.test)} at the best λ.`)} />
          <Do>{slider}</Do>
          <See>{tr(`λ = ${lambdaText(lambda)} : ${clean.zeros} coefficients nuls sur ${clean.weights.length}, erreur test ${num(clean.test)}.`, `λ = ${lambdaText(lambda)}: ${clean.zeros} zero coefficients out of ${clean.weights.length}, test error ${num(clean.test)}.`)}</See>
        </Step>

        <Step title={tr("Une sélection qui change avec l’échantillon", "A selection that changes with the sample")}
          keep={guessed.same ? tr("la sélection dépend de l’échantillon : sur d’autres données de la même relation, LASSO peut garder d’autres variables. Les variables gardées ne sont pas « les causes ».", "the selection depends on the sample: on other data from the same relationship, LASSO may keep other features. The features that are kept are not “the causes”.") : undefined}>
          <p>{tr("Les puissances de x se ressemblent beaucoup : x, x³, x⁵ varient presque ensemble. Quand deux variables disent à peu près la même chose, LASSO peut en garder une ou l’autre.", "The powers of x look a lot alike: x, x³, x⁵ move almost together. When two features say about the same thing, LASSO may keep one or the other.")}</p>
          <Quiz question={tr(`Même relation, un nouvel échantillon de quatorze points, le même λ = ${lambdaText(lambdaAt(exponents, SELECTION_T))}. Les variables gardées…`, `The same relationship, a new sample of fourteen points, the same λ = ${lambdaText(lambdaAt(exponents, SELECTION_T))}. The features kept…`)}
            options={[tr("sont les mêmes", "are the same"), tr("ne sont pas les mêmes", "are not the same")]}
            right={rightSame}
            onAnswer={() => { guess("same"); setT(SELECTION_T); }}
            why={tr(`Premier échantillon : ${keptText(fixed.weights)}. Second : ${keptText(fixedOther.weights)}. Le tableau des variables gardées le montre.`, `First sample: ${keptText(fixed.weights)}. Second: ${keptText(fixedOther.weights)}. The table of the features kept shows it.`)} />
          <Do>{slider}</Do>
          <See>{tr(`λ = ${lambdaText(lambda)} : premier échantillon ${keptText(clean.weights)} ; second échantillon ${keptText(other.weights)}.`, `λ = ${lambdaText(lambda)}: first sample ${keptText(clean.weights)}; second sample ${keptText(other.weights)}.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Sur ces données, à son meilleur λ, laquelle de Ridge et de LASSO a l’erreur test la plus basse ?", "On this data, each at its best λ, which of Ridge and LASSO has the lowest test error?"),
          options: ["Ridge", "LASSO"], right: top.test < ridgeTop.test ? 1 : 0,
          why: tr(`LASSO : ${num(top.test)}, contre ${num(ridgeTop.test)} pour Ridge. Ce n’est vrai que pour ces données : quand beaucoup de variables comptent, Ridge peut faire mieux.`, `LASSO: ${num(top.test)}, against ${num(ridgeTop.test)} for Ridge. This is only true for this data: when many features matter, Ridge may do better.`),
        },
        {
          question: tr(`Au meilleur λ, LASSO garde ${keptText(tuned.weights)}. Peut-on dire que ce sont les variables qui comptent vraiment ?`, `At the best λ, LASSO keeps ${keptText(tuned.weights)}. Can it be said that these are the features that really matter?`),
          options: [tr("oui : LASSO a trouvé les causes", "yes: LASSO found the causes"), tr("non : sur un autre échantillon, il en garde d’autres", "no: on another sample, it keeps others")], right: 1,
          why: tr(`Au même λ, le second échantillon garde ${keptText(tunedOther.weights)}. Les puissances de x se ressemblent : l’une peut remplacer l’autre.`, `At the same λ, the second sample keeps ${keptText(tunedOther.weights)}. The powers of x look alike: one may stand in for another.`),
        },
        {
          question: tr("Avec un λ presque nul, LASSO ressemble aux moindres carrés. Que devient la courbe ?", "With a λ almost zero, LASSO looks like least squares. What happens to the curve?"),
          options: [tr("elle reste plate", "it stays flat"), tr("elle épouse les points et l’erreur test remonte", "it fits the points and the test error climbs back")], right: 1,
          why: tr(`À λ = ${lambdaText(lambdaAt(exponents, 0))} : erreur d’entraînement ${num(bare.train)}, erreur test ${num(bare.test)}, contre ${num(top.test)} au meilleur λ.`, `At λ = ${lambdaText(lambdaAt(exponents, 0))}: training error ${num(bare.train)}, test error ${num(bare.test)}, against ${num(top.test)} at the best λ.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("LASSO pénalise la somme des valeurs absolues : des coefficients tombent exactement à zéro.", "LASSO penalizes the sum of the absolute values: some coefficients drop to exactly zero.")}</li>
          <li>{tr("Le modèle choisit ses variables, mais cette sélection change facilement d’un échantillon à l’autre.", "The model chooses its features, but this selection changes easily from one sample to the next.")}</li>
          <li>{tr("Les variables gardées ne sont pas « les causes ».", "The features that are kept are not “the causes”.")}</li>
          <li>{tr("λ se choisit par validation croisée, comme pour Ridge.", "λ is chosen by cross-validation, as for Ridge.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct et le calcul à la main", "The idea in plain words, the formula live and the calculation by hand")}</summary>
          <Deeper kind="lasso" n={DATA.train.length} trainError={clean.train} weights={clean.weights} lambda={lambda} lambdaText={lambdaText(lambda)} alpha={1} />
        </details>
      </div>
    </>
  );
}
