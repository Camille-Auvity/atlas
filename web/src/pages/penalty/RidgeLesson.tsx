import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Slider } from "../../components/lab/Controls";
import { best, lambdaAt } from "../../lib/challenges/penalty";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { fitAt, sampleWith, usePath } from "./lessonKit";
import { LAMBDA_ENDS, LAMBDA_Q, lambdaText, SETTINGS } from "./settings";
import { CurveView, PathView } from "./views";

const { exponents } = SETTINGS.ridge;

/** The lesson of Ridge: a flexible model fits the noise, the bill on the coefficients, the right λ, an outlier the penalty does not repair. */
export function RidgeLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [t, setT] = useState(0);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));
  const { lambdas, path } = usePath("ridge", exponents);

  // Every answer below is read from the fits, not written down.
  const top = best("ridge", exponents, false);
  const dirtyTop = best("ridge", exponents, true);
  const bare = fitAt(false, "ridge", exponents, 0);
  const tuned = fitAt(false, "ridge", exponents, top.at);
  const strongest = fitAt(false, "ridge", exponents, 100);
  const ratio = bare.test / bare.train;
  const rightOpening = ratio > 2 ? 2 : ratio > 1.3 ? 1 : 0;
  const rightShrink = tuned.zeros > 0 ? 2 : tuned.max < bare.max ? 1 : 0;
  const rightBest = top.at <= 5 ? 0 : top.at >= 95 ? 2 : 1;
  const rightOutlier = dirtyTop.test > top.test * 1.15 ? 1 : 0;

  const clean = fitAt(false, "ridge", exponents, t);
  const dirty = fitAt(true, "ridge", exponents, t);
  const lambda = lambdaAt(exponents, t);

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("erreur d’entraînement", "training error")} <b>{num(clean.train)}</b></span>
          <span>{tr("erreur test", "test error")} <b>{num(clean.test)}</b></span>
          <span>{tr("plus grand coefficient", "largest coefficient")} <b>{num(clean.max, 2)}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>λ <b>{lambdaText(lambda)}</b></span>
          <span>{tr("plus grand coefficient", "largest coefficient")} <b>{num(clean.max, 2)}</b></span>
          <span>{tr("coefficients nuls", "zero coefficients")} <b>{clean.zeros} / {clean.weights.length}</b></span>
        </div>
      );
    }
    const now = active === 2 ? clean : dirty;
    return (
      <div className="lesson-readout">
        <span>λ <b>{lambdaText(lambda)}</b></span>
        <span>{tr("erreur test", "test error")} <b>{num(now.test)}</b></span>
        <span>{tr("meilleure possible", "best possible")} <b>{num(active === 2 ? top.test : dirtyTop.test)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {(active === 0 || active === 2) && <CurveView sample={sampleWith(false)} run={clean} name="Ridge" />}
      {active === 1 && <PathView lambdas={lambdas} path={path} t={t} weights={clean.weights} name="Ridge" />}
      {active >= 3 && <CurveView sample={sampleWith(true)} run={dirty} name="Ridge" />}
    </>
  );

  const slider = <Slider question={LAMBDA_Q} value={t} output={lambdaText(lambda)} min={0} max={100} step={0.5} ends={LAMBDA_ENDS} onChange={setT} />;

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Neuf coefficients pour quatorze points", "Nine coefficients for fourteen points")}
          keep={guessed.open ? tr("sans pénalité, un modèle assez souple épouse le bruit des points : erreur d’entraînement très basse, erreur test élevée.", "with no penalty, a flexible enough model fits the noise of the points: a very low training error, a high test error.") : undefined}>
          <p>{tr("Un polynôme de degré 9 est ajusté à quatorze points bruités autour d’une courbe en S. Les points bleus servent à l’ajuster, les points ambre, à le tester. La ligne verte pointillée est la vraie relation.", "A degree-9 polynomial is fitted to fourteen noisy points around an S-shaped curve. The blue points are used to fit it, the amber points to test it. The dashed green line is the true relationship.")}</p>
          <Quiz question={tr(`Sans pénalité, l’erreur d’entraînement vaut ${num(bare.train)}. L’erreur sur les points de test sera…`, `With no penalty, the training error is ${num(bare.train)}. The error on the test points will be…`)}
            options={[tr("à peu près la même", "about the same"), tr("un peu plus grande (moins du double)", "a bit larger (less than twice)"), tr("beaucoup plus grande (plus du double)", "much larger (more than twice)")]}
            right={rightOpening}
            onAnswer={() => guess("open")}
            why={tr(`${num(bare.test)}, soit ${num(ratio, 1)} fois plus. La courbe passe près de chaque point d’entraînement, au prix d’un coefficient qui atteint ${num(bare.max, 1)} et de virages que les données de test ne suivent pas.`, `${num(bare.test)}, which is ${num(ratio, 1)} times more. The curve passes close to every training point, at the price of a coefficient that reaches ${num(bare.max, 1)} and of swings that the test data do not follow.`)} />
          <Do>{slider}</Do>
          <See>{tr(`λ = ${lambdaText(lambda)} : erreur d’entraînement ${num(clean.train)}, erreur test ${num(clean.test)}, plus grand coefficient ${num(clean.max, 2)}.`, `λ = ${lambdaText(lambda)}: training error ${num(clean.train)}, test error ${num(clean.test)}, largest coefficient ${num(clean.max, 2)}.`)}</See>
        </Step>

        <Step title={tr("Une facture sur la taille des coefficients", "A bill on the size of the coefficients")}
          keep={guessed.shrink ? tr("Ridge ajoute à l’erreur la somme des carrés des coefficients, multipliée par λ : les coefficients se resserrent vers zéro, sans jamais s’annuler.", "Ridge adds to the error the sum of the squared coefficients, multiplied by λ: the coefficients tighten toward zero, without ever reaching it.") : undefined}>
          <p>{tr("Les gros virages demandent de gros coefficients. Ridge les fait payer : on minimise l’erreur plus λ fois la somme des carrés des coefficients. Chaque ligne du graphique est un coefficient.", "Big swings call for big coefficients. Ridge makes them pay: it minimizes the error plus λ times the sum of the squared coefficients. Each line of the chart is a coefficient.")}</p>
          <Quiz question={tr(`On monte λ de presque rien à ${lambdaText(lambdaAt(exponents, top.at))}. Le plus grand coefficient passe de ${num(bare.max, 1)} à ${num(tuned.max, 2)}. Les autres coefficients…`, `λ is raised from almost nothing to ${lambdaText(lambdaAt(exponents, top.at))}. The largest coefficient goes from ${num(bare.max, 1)} to ${num(tuned.max, 2)}. The other coefficients…`)}
            options={[tr("grossissent pour compenser", "grow to compensate"), tr("se resserrent aussi, sans qu’aucun s’annule", "tighten too, without any becoming zero"), tr("s’annulent un à un", "drop to zero one by one")]}
            right={rightShrink}
            onAnswer={() => { guess("shrink"); setT(top.at); }}
            why={tr(`${tuned.zeros} coefficient nul sur ${tuned.weights.length} : ils se resserrent tous vers zéro, mais aucun n’y arrive. C’est ce qui distingue Ridge de LASSO.`, `${tuned.zeros} zero coefficients out of ${tuned.weights.length}: they all tighten toward zero, but none gets there. That is what sets Ridge apart from LASSO.`)} />
          <Do>{slider}</Do>
          <See>{tr(`λ = ${lambdaText(lambda)} : plus grand coefficient ${num(clean.max, 2)}, ${clean.zeros} coefficient nul sur ${clean.weights.length}.`, `λ = ${lambdaText(lambda)}: largest coefficient ${num(clean.max, 2)}, ${clean.zeros} zero coefficients out of ${clean.weights.length}.`)}</See>
        </Step>

        <Step title={tr("Le bon λ n’est ni zéro ni énorme", "The right λ is neither zero nor huge")}
          keep={guessed.best ? tr("trop peu de pénalité, la courbe épouse le bruit ; trop, elle s’aplatit : le bon λ est entre les deux, et se choisit par validation croisée.", "too little penalty, the curve fits the noise; too much, it flattens: the right λ is in between, and is chosen by cross-validation.") : undefined}>
          <p>{tr("Faites glisser λ et regardez l’erreur sur les points de test, qui n’ont pas servi à ajuster la courbe.", "Slide λ and watch the error on the test points, which were not used to fit the curve.")}</p>
          <Quiz question={tr("Quel λ donne la plus basse erreur sur les points de test ?", "Which λ gives the lowest error on the test points?")}
            options={[tr("le plus petit : presque aucune pénalité", "the smallest: almost no penalty"), tr("une valeur intermédiaire", "an intermediate value"), tr("le plus grand : une pénalité écrasante", "the largest: a crushing penalty")]}
            right={rightBest}
            onAnswer={() => { guess("best"); setT(top.at); }}
            why={tr(`λ = ${lambdaText(lambdaAt(exponents, top.at))} : erreur test ${num(top.test)}, contre ${num(bare.test)} sans pénalité et ${num(strongest.test)} au maximum, où la courbe est presque plate.`, `λ = ${lambdaText(lambdaAt(exponents, top.at))}: test error ${num(top.test)}, against ${num(bare.test)} with no penalty and ${num(strongest.test)} at the maximum, where the curve is almost flat.`)} />
          <Do>{slider}</Do>
          <See>{tr(`λ = ${lambdaText(lambda)} : erreur test ${num(clean.test)}, pour ${num(top.test)} au meilleur λ.`, `λ = ${lambdaText(lambda)}: test error ${num(clean.test)}, against ${num(top.test)} at the best λ.`)}</See>
        </Step>

        <Step title={tr("Un point aberrant, que la pénalité ne répare pas", "An outlier, which the penalty does not repair")}
          keep={guessed.outlier ? tr("la pénalité calme un modèle trop souple, elle ne répare pas une donnée fausse : un point aberrant se traite dans les données.", "the penalty calms a model that is too flexible, it does not repair a wrong data point: an outlier is dealt with in the data.") : undefined}>
          <p>{tr("Un quinzième point arrive, loin de la relation : x = 0,12, y = −1,75. On peut ensuite régler λ comme on veut.", "A fifteenth point arrives, far from the relationship: x = 0.12, y = −1.75. λ can then be set as you like.")}</p>
          <Quiz question={tr(`Sans ce point, le meilleur λ donne une erreur test de ${num(top.test)}. Avec lui, en réglant λ au mieux, l’erreur test revient-elle à ce niveau ?`, `Without this point, the best λ gives a test error of ${num(top.test)}. With it, setting λ at its best, does the test error come back to that level?`)}
            options={[tr("oui : la pénalité absorbe le point", "yes: the penalty absorbs the point"), tr("non : elle reste nettement plus haute", "no: it stays clearly higher")]}
            right={rightOutlier}
            onAnswer={() => { guess("outlier"); setT(dirtyTop.at); }}
            why={tr(`Le meilleur est ${num(dirtyTop.test)}, soit ${num(dirtyTop.test / top.test, 2)} fois l’erreur d’avant. Aucun λ n’y change grand-chose : c’est la donnée qui est fausse.`, `The best is ${num(dirtyTop.test)}, which is ${num(dirtyTop.test / top.test, 2)} times the error from before. No λ changes much: it is the data that is wrong.`)} />
          <Do>{slider}</Do>
          <See>{tr(`Avec le point aberrant, à λ = ${lambdaText(lambda)} : erreur test ${num(dirty.test)} (meilleure possible ${num(dirtyTop.test)}, contre ${num(top.test)} sans lui).`, `With the outlier, at λ = ${lambdaText(lambda)}: test error ${num(dirty.test)} (best possible ${num(dirtyTop.test)}, against ${num(top.test)} without it).`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr(`On pousse λ à son maximum (${lambdaText(lambdaAt(exponents, 100))}). Combien de coefficients valent exactement zéro ?`, `λ is pushed to its maximum (${lambdaText(lambdaAt(exponents, 100))}). How many coefficients are exactly zero?`),
          options: [tr("aucun : ils sont minuscules, pas nuls", "none: they are tiny, not zero"), tr("tous : la pénalité les écrase", "all: the penalty crushes them")], right: strongest.zeros === 0 ? 0 : 1,
          why: tr(`${strongest.zeros} sur ${strongest.weights.length} : le plus grand vaut ${num(strongest.max, 3)}, et la courbe est presque plate (erreur test ${num(strongest.test)}). Ridge resserre, il n’annule pas.`, `${strongest.zeros} out of ${strongest.weights.length}: the largest is ${num(strongest.max, 3)}, and the curve is almost flat (test error ${num(strongest.test)}). Ridge tightens, it does not zero.`),
        },
        {
          question: tr("Peut-on choisir λ en prenant celui qui donne la plus basse erreur d’entraînement ?", "Can λ be chosen as the one that gives the lowest training error?"),
          options: [tr("oui : plus elle est basse, mieux c’est", "yes: the lower, the better"), tr("non : elle est la plus basse sans pénalité, là où l’erreur test est la plus haute", "no: it is lowest with no penalty, where the test error is highest")], right: 1,
          why: tr(`Sans pénalité l’erreur d’entraînement vaut ${num(bare.train)}, contre ${num(tuned.train)} au meilleur λ, mais l’erreur test passe de ${num(bare.test)} à ${num(tuned.test)}. Le λ se choisit sur des données qui n’ont pas servi à ajuster.`, `With no penalty the training error is ${num(bare.train)}, against ${num(tuned.train)} at the best λ, but the test error goes from ${num(bare.test)} to ${num(tuned.test)}. λ is chosen on data that were not used for fitting.`),
        },
        {
          question: tr(`On a trouvé le meilleur λ en regardant ces points de test : erreur ${num(top.test)}. Peut-on l’annoncer comme la performance du modèle sur des données neuves ?`, `The best λ was found by looking at these test points: error ${num(top.test)}. Can it be reported as the model’s performance on new data?`),
          options: [tr("oui : c’est une erreur sur des données de test", "yes: it is an error on test data"), tr("non : le test a servi à choisir λ, le chiffre est trop optimiste", "no: the test set was used to choose λ, the figure is too optimistic")], right: 1,
          why: tr(`${num(top.test)} est le minimum sur ${lambdas.length} valeurs de λ, retenu parce qu’il était le plus bas sur ces mêmes points. On choisit λ par validation croisée, puis on mesure sur un test mis de côté.`, `${num(top.test)} is the minimum over ${lambdas.length} values of λ, kept because it was lowest on those very points. λ is chosen by cross-validation, then measured on a test set kept aside.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Ridge ajoute au risque la somme des carrés des coefficients, multipliée par λ.", "Ridge adds to the risk the sum of the squared coefficients, multiplied by λ.")}</li>
          <li>{tr("Quand λ monte, les coefficients se resserrent vers zéro sans jamais s’annuler.", "As λ rises, the coefficients shrink toward zero without ever reaching it.")}</li>
          <li>{tr("Un peu de biais contre beaucoup moins de variance : λ se choisit par validation croisée.", "A little bias for much less variance: λ is chosen by cross-validation.")}</li>
          <li>{tr("Les variables sont standardisées avant le calcul, pour que la pénalité les traite à égalité.", "The features are standardized before the calculation, so that the penalty treats them equally.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct et le calcul à la main", "The idea in plain words, the formula live and the calculation by hand")}</summary>
          <Deeper kind="ridge" n={sampleWith(false).train.length} trainError={clean.train} weights={clean.weights} lambda={lambda} lambdaText={lambdaText(lambda)} alpha={0} />
        </details>
      </div>
    </>
  );
}
