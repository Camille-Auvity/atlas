import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { COUNTS, covers, envelopeOf, envelopeShares, errorOf, fitModel, LEFT, type Envelope, type Model, obsOf, spreadRatio } from "../../lib/challenges/poisson";
import { DISPERSED, fitPoisson, rateAt, TRUE } from "../../lib/demos/poisson";
import { dmath } from "../../lib/dmath";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { ENVELOPE_OPTIONS, ENVELOPE_Q, MODEL_OPTIONS, MODEL_Q, OFFSET_OPTIONS, OFFSET_Q, percent, POSITION_Q, SCALED_OPTIONS, SCALED_Q, lineCurve, meanTime, poissonCurve, truthCurve } from "./settings";
import { CountLegend, Counts } from "./views";
import { CORAL } from "../../components/lab/view";

const PLAIN = obsOf(COUNTS.seed, COUNTS.n);
const SPREAD = obsOf(COUNTS.seed, COUNTS.n, DISPERSED);
const TIMED = obsOf(COUNTS.seed, COUNTS.n, 0, true);
const closest = (value: number, targets: number[]) => targets.indexOf(targets.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a)));
const STEP = 0.5;

/** The lesson of Poisson regression: a count is not a line, a log link, a variance that follows the mean, counts more dispersed than that, a rate and not a count. */
export function PoissonLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [model1, setModel1] = useState<Model>("linear");
  const [where, setWhere] = useState(-0.6);
  const [envelope, setEnvelope] = useState<Envelope>("constant");
  const [scaled, setScaled] = useState(false);
  const [offset, setOffset] = useState(false);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated data, not written down.
  const line = fitModel("linear", PLAIN);
  const poisson = fitModel("poisson", PLAIN);
  const edge = line.f(LEFT);
  const right1 = edge < -0.05 ? 2 : edge < 0.05 ? 1 : 0;

  const ratio = dmath.exp(poisson.slope * STEP);
  const right2 = closest(ratio, [1.4, 2, 3.6]);

  const spread = spreadRatio(COUNTS.seed);
  const right3 = closest(spread, [1, 2, 4]);

  const fitSpread = fitPoisson(SPREAD);
  const right4 = closest(fitSpread.phi, [1, 5, 15]);

  const timedNo = fitPoisson(TIMED, false);
  const timedYes = fitPoisson(TIMED, true);
  const right5 = timedNo.b - TRUE.b > 0.25 ? 1 : timedNo.b - TRUE.b < -0.25 ? 2 : 0;

  const fit1 = fitModel(model1, PLAIN);
  const shares = envelopeShares(envelope, PLAIN, COUNTS.seed);
  const fit5 = offset ? timedYes : timedNo;
  const here = poisson.f(where);
  const there = poisson.f(where + STEP);

  const pair = (a: string, av: string, b: string, bv: string) => <div className="lesson-readout"><span>{a} <b>{av}</b></span><span>{b} <b>{bv}</b></span></div>;
  const readout = (active: number) => {
    if (active === 0) return pair(tr("valeur prédite au bord gauche", "value predicted at the left edge"), num(fit1.f(LEFT), 2), tr("erreur sur des comptes neufs", "error on fresh counts"), num(errorOf(fit1, COUNTS.seed), 2));
    if (active === 1) return pair(tr(`taux en x = ${num(where, 1)}`, `rate at x = ${num(where, 1)}`), num(here, 2), tr(`taux en x = ${num(where + STEP, 1)}`, `rate at x = ${num(where + STEP, 1)}`), num(there, 2));
    if (active === 2) return pair(tr("tiers de gauche dans la bande", "left third inside the band"), percent(shares[0]), tr("tiers de droite dans la bande", "right third inside the band"), percent(shares[2]));
    if (active === 3) return pair(tr("dispersion", "dispersion"), num(fitSpread.phi, 1), tr("demi-largeur de l’intervalle", "half-width of the interval"), num(1.96 * (scaled ? fitSpread.seScaled : fitSpread.se), 2));
    return pair(tr("pente lue", "slope read"), num(fit5.b, 2), tr("vraie pente", "true slope"), num(TRUE.b, 2));
  };

  const middle = envelopeOf(envelope, PLAIN).mid;
  const lines2 = [envelope === "constant" ? lineCurve(middle) : poissonCurve(middle, tr("moyenne ajustée", "fitted mean"))];
  const lines0 = [model1 === "linear" ? lineCurve(fit1.f) : poissonCurve(fit1.f)];
  const lines1 = [poissonCurve(poisson.f)];
  const lines3 = [poissonCurve(fitSpread.f), truthCurve(rateAt)];
  const lines4 = [poissonCurve((x) => fit5.f(x) * (offset ? meanTime(x) : 1), tr("moyenne ajustée", "fitted mean")), truthCurve((x) => rateAt(x) * meanTime(x))];
  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <><Counts obs={PLAIN} curves={lines0} /><CountLegend entries={lines0} /></>}
      {active === 1 && <><Counts obs={PLAIN} curves={lines1} /><CountLegend entries={lines1} /></>}
      {active === 2 && <><Counts obs={PLAIN} curves={lines2} band={envelope} /><CountLegend entries={lines2} extra={[{ name: tr("bande de ± 2 écarts", "band of ± 2 spreads"), color: CORAL }]} /></>}
      {active === 3 && <><Counts obs={SPREAD} curves={lines3} /><CountLegend entries={lines3} /></>}
      {active >= 4 && <><Counts obs={TIMED} curves={lines4} sized /><CountLegend entries={lines4} /></>}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Un compte n’est pas une droite", "A count is not a line")}
          keep={guessed.start ? tr("un compte est un entier positif ou nul : une droite finit par prévoir un compte négatif, et ses erreurs ne suivent pas la forme des comptes.", "a count is a whole number, zero or more: a line ends up predicting a negative count, and its errors do not follow the shape of counts.") : undefined}>
          <p>{tr(`Des comptes (ici, des appels reçus) sur ${PLAIN.length} observations : ils montent vite quand x grandit, et ils valent toujours 0, 1, 2… Une droite par moindres carrés suit la montée, mais elle est faite pour des nombres de toute taille.`, `Counts (here, calls received) over ${PLAIN.length} observations: they climb fast as x grows, and they are always 0, 1, 2… A least squares line follows the climb, but it is made for numbers of any size.`)}</p>
          <Quiz question={tr(`Au bord gauche du graphique (x = ${num(LEFT, 2)}), la droite ajustée prévoit…`, `At the left edge of the chart (x = ${num(LEFT, 2)}), the fitted line predicts…`)}
            options={[tr("un compte d’environ 0,4", "a count of about 0.4"), tr("un compte nul", "a zero count"), tr("un compte négatif", "a negative count")]}
            right={right1}
            onAnswer={() => { guess("start"); setModel1("linear"); }}
            why={tr(`${num(edge, 2)} : une droite ne s’arrête pas à zéro. La vraie moyenne y est ${num(rateAt(LEFT), 2)} ; la régression de Poisson y prévoit ${num(poisson.f(LEFT), 2)}.`, `${num(edge, 2)}: a line does not stop at zero. The true mean there is ${num(rateAt(LEFT), 2)}; the Poisson regression predicts ${num(poisson.f(LEFT), 2)}.`)} />
          <Do>
            <Choice question={MODEL_Q} value={model1} options={MODEL_OPTIONS} onChange={setModel1} />
          </Do>
          <See>{model1 === "linear"
            ? tr(`Une droite : ${num(fit1.f(LEFT), 2)} au bord gauche, une erreur de ${num(errorOf(fit1, COUNTS.seed), 2)} sur des comptes neufs.`, `A line: ${num(fit1.f(LEFT), 2)} at the left edge, an error of ${num(errorOf(fit1, COUNTS.seed), 2)} on fresh counts.`)
            : tr(`Poisson : ${num(fit1.f(LEFT), 2)} au bord gauche, toujours positif ; une erreur de ${num(errorOf(fit1, COUNTS.seed), 2)} sur des comptes neufs.`, `Poisson: ${num(fit1.f(LEFT), 2)} at the left edge, always positive; an error of ${num(errorOf(fit1, COUNTS.seed), 2)} on fresh counts.`)}</See>
        </Step>

        <Step title={tr("Un lien logarithmique", "A log link")}
          keep={guessed.link ? tr("on modélise le logarithme de la moyenne par une droite : la moyenne est exp(a + b x), toujours positive, et chaque unité de x la multiplie par e^b.", "the logarithm of the mean is modelled by a line: the mean is exp(a + b x), always positive, and each unit of x multiplies it by e^b.") : undefined}>
          <p>{tr("Au lieu de modéliser la moyenne par une droite, on modélise son logarithme : moyenne = exp(a + b x). Une exponentielle ne peut pas être négative, et elle monte plus vite à droite. Un pas de x multiplie toujours la moyenne par le même facteur.", "Instead of modelling the mean by a line, its logarithm is modelled: mean = exp(a + b x). An exponential cannot be negative, and it climbs faster on the right. A step of x always multiplies the mean by the same factor.")}</p>
          <Quiz question={tr(`La pente trouvée est b = ${num(poisson.slope, 2)}. Quand x augmente de ${num(STEP, 1)}, le taux est multiplié par…`, `The slope found is b = ${num(poisson.slope, 2)}. When x rises by ${num(STEP, 1)}, the rate is multiplied by…`)}
            options={["1,4", "2,0", "3,6"].map((v) => tr(v, v.replace(",", ".")))}
            right={right2}
            onAnswer={() => guess("link")}
            why={tr(`e^(${num(poisson.slope, 2)} × ${num(STEP, 1)}) = ${num(ratio, 2)}. Pour un pas de 1, ce serait ${num(dmath.exp(poisson.slope), 2)} : le facteur ne dépend pas de l’endroit où l’on se place.`, `e^(${num(poisson.slope, 2)} × ${num(STEP, 1)}) = ${num(ratio, 2)}. For a step of 1, it would be ${num(dmath.exp(poisson.slope), 2)}: the factor does not depend on where you stand.`)} />
          <Do>
            <Slider question={POSITION_Q} value={where} output={num(where, 1)} min={-0.9} max={0.4} step={0.1} ends={["−0,9", "0,4"]} onChange={setWhere} />
          </Do>
          <See>{tr(`En x = ${num(where, 1)}, le taux est ${num(here, 2)} ; ${num(STEP, 1)} plus loin, ${num(there, 2)}. Le rapport est ${num(there / here, 2)}, le même partout.`, `At x = ${num(where, 1)}, the rate is ${num(here, 2)}; ${num(STEP, 1)} further, ${num(there, 2)}. The ratio is ${num(there / here, 2)}, the same everywhere.`)}</See>
        </Step>

        <Step title={tr("La variance suit la moyenne", "The variance follows the mean")}
          keep={guessed.variance ? tr("pour un compte de Poisson, la variance est égale à la moyenne : là où le taux est grand, les comptes sont plus dispersés. Une bande de largeur constante ne le voit pas.", "for a Poisson count, the variance equals the mean: where the rate is large, the counts are more spread out. A band of constant width does not see it.") : undefined}>
          <p>{tr("Un compte de Poisson a une variance égale à sa moyenne. Là où le taux est de 0,5, les comptes varient peu ; là où il est de 4, ils varient bien plus. Une droite moyenne les mêmes écarts partout.", "A Poisson count has a variance equal to its mean. Where the rate is 0.5, the counts vary little; where it is 4, they vary far more. A line averages the same spread everywhere.")}</p>
          <Quiz question={tr("Sur 3 000 comptes neufs, l’écart-type des comptes du tiers de droite (taux élevé) est, par rapport à celui du tiers de gauche…", "On 3,000 fresh counts, the spread of the counts in the right third (high rate) is, compared with that of the left third…")}
            options={[tr("à peu près le même", "about the same"), tr("environ 2 fois plus grand", "about 2 times larger"), tr("environ 4 fois plus grand", "about 4 times larger")]}
            right={right3}
            onAnswer={() => { guess("variance"); setEnvelope("poisson"); }}
            why={tr(`${num(spread, 1)} fois plus grand. Si la variance est la moyenne, l’écart-type est sa racine : un taux 6 fois plus grand donne un écart-type environ 2,5 fois plus grand.`, `${num(spread, 1)} times larger. If the variance is the mean, the spread is its square root: a rate 6 times larger gives a spread about 2.5 times larger.`)} />
          <Do>
            <Choice question={ENVELOPE_Q} value={envelope} options={ENVELOPE_OPTIONS} onChange={setEnvelope} />
          </Do>
          <See>{tr(`Part des comptes neufs dans la bande, de gauche à droite : ${percent(shares[0])}, ${percent(shares[1])}, ${percent(shares[2])}. Visé : environ 95 % partout.`, `Share of fresh counts inside the band, from left to right: ${percent(shares[0])}, ${percent(shares[1])}, ${percent(shares[2])}. Aimed at: about 95% everywhere.`)}</See>
        </Step>

        <Step title={tr("Plus dispersés que Poisson", "More dispersed than Poisson")}
          keep={guessed.dispersed ? tr("la dispersion mesure combien les comptes varient par rapport à leur moyenne : 1 pour du vrai Poisson ; au-dessus, l’intervalle classique de la pente est trop étroit et on le corrige.", "the dispersion measures how much the counts vary compared with their mean: 1 for true Poisson; above that, the classic interval of the slope is too narrow and it is scaled.") : undefined}>
          <p>{tr("Dans la vie, les comptes varient souvent plus que leur moyenne : des facteurs cachés font monter le taux, ici, ou le font baisser, là. On mesure la dispersion : la somme des (compte − moyenne)² / moyenne, divisée par n − 2. Elle vaut 1 pour du vrai Poisson.", "In real life, counts often vary more than their mean: hidden factors push the rate up here, or down there. The dispersion is measured: the sum of (count − mean)² / mean, divided by n − 2. It is 1 for true Poisson.")}</p>
          <Quiz question={tr("Sur ces comptes plus variables que leur moyenne, la dispersion vaut…", "On these counts that vary more than their mean, the dispersion is…")}
            options={[tr("environ 1", "about 1"), tr("environ 5", "about 5"), tr("environ 15", "about 15")]}
            right={right4}
            onAnswer={() => { guess("dispersed"); setScaled(true); }}
            why={tr(`${num(fitSpread.phi, 1)} : les comptes varient ${num(fitSpread.phi, 1)} fois plus que leur moyenne. L’intervalle classique (± ${num(1.96 * fitSpread.se, 2)}) contient la vraie pente ${percent(covers(false))} du temps sur 200 échantillons, pour 95 % promis ; corrigé (± ${num(1.96 * fitSpread.seScaled, 2)}), ${percent(covers(true))}.`,
              `${num(fitSpread.phi, 1)}: the counts vary ${num(fitSpread.phi, 1)} times more than their mean. The classic interval (± ${num(1.96 * fitSpread.se, 2)}) holds the true slope ${percent(covers(false))} of the time over 200 samples, for 95% promised; scaled (± ${num(1.96 * fitSpread.seScaled, 2)}), ${percent(covers(true))}.`)} />
          <Do>
            <Choice question={SCALED_Q} value={scaled} options={SCALED_OPTIONS} onChange={setScaled} />
          </Do>
          <See>{tr(`Intervalle ${scaled ? "corrigé" : "classique"} : ${num(fitSpread.b, 2)} ± ${num(1.96 * (scaled ? fitSpread.seScaled : fitSpread.se), 2)}. Sur 200 échantillons, il contient la vraie pente (${num(TRUE.b, 2)}) ${percent(covers(scaled))} du temps.`,
            `${scaled ? "Scaled" : "Classic"} interval: ${num(fitSpread.b, 2)} ± ${num(1.96 * (scaled ? fitSpread.seScaled : fitSpread.se), 2)}. Over 200 samples, it holds the true slope (${num(TRUE.b, 2)}) ${percent(covers(scaled))} of the time.`)}</See>
        </Step>

        <Step title={tr("Un taux, pas un compte", "A rate, not a count")}
          keep={guessed.rate ? tr("quand les durées d’observation diffèrent, on modélise un taux : le logarithme de la durée entre dans le modèle avec un coefficient fixé à 1, qu’on appelle un décalage (offset).", "when the observation times differ, a rate is modelled: the logarithm of the time enters the model with a coefficient fixed at 1, which is called an offset.") : undefined}>
          <p>{tr("Un compte dépend de la durée pendant laquelle on a observé : deux jours d’appels, pas un. Ici, les durées (la taille des cercles) sont plus longues quand x est grand. On modélise alors un taux, par unité de temps, et on ajoute log(durée) au modèle sans lui donner de coefficient à estimer.", "A count depends on how long it was observed: two days of calls, not one. Here, the times (the size of the circles) are longer when x is large. A rate is then modelled, per unit of time, and log(time) is added to the model without a coefficient to estimate.")}</p>
          <Quiz question={tr("Sans tenir compte des durées, la pente lue sera, par rapport à la vraie…", "Without accounting for the times, the slope read will be, compared with the true one…")}
            options={[tr("à peu près la même", "about the same"), tr("beaucoup plus forte", "much steeper"), tr("beaucoup plus faible", "much gentler")]}
            right={right5}
            onAnswer={() => { guess("rate"); setOffset(true); }}
            why={tr(`${num(timedNo.b, 2)}, contre une vraie pente de ${num(TRUE.b, 2)} : les comptes les plus grands viennent des durées les plus longues, que le modèle met sur le compte de x. Avec le décalage : ${num(timedYes.b, 2)}.`,
              `${num(timedNo.b, 2)}, against a true slope of ${num(TRUE.b, 2)}: the largest counts come from the longest times, which the model puts down to x. With the offset: ${num(timedYes.b, 2)}.`)} />
          <Do>
            <Choice question={OFFSET_Q} value={offset} options={OFFSET_OPTIONS} onChange={setOffset} />
          </Do>
          <See>{offset
            ? tr(`Avec la durée en décalage : pente ${num(fit5.b, 2)}, pour une vraie pente de ${num(TRUE.b, 2)}.`, `With the time as an offset: slope ${num(fit5.b, 2)}, for a true slope of ${num(TRUE.b, 2)}.`)
            : tr(`Durées ignorées : pente ${num(fit5.b, 2)}, pour une vraie pente de ${num(TRUE.b, 2)}.`, `Times ignored: slope ${num(fit5.b, 2)}, for a true slope of ${num(TRUE.b, 2)}.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Vous modélisez le nombre de pannes par mois d’une machine. Quelle régression ?", "You model the number of failures per month of a machine. Which regression?"),
          options: [tr("Poisson : un compte, une moyenne positive", "Poisson: a count, a positive mean"), tr("Linéaire : c’est un nombre", "Linear: it is a number")], right: 0,
          why: tr(`Un nombre de pannes est un entier, zéro ou plus. Sur ces données, la droite prévoit ${num(edge, 2)} au bord gauche ; Poisson reste positif (${num(poisson.f(LEFT), 2)}).`, `A number of failures is a whole number, zero or more. On these data, the line predicts ${num(edge, 2)} at the left edge; Poisson stays positive (${num(poisson.f(LEFT), 2)}).`),
        },
        {
          question: tr(`La pente d’une régression de Poisson est b = ${num(poisson.slope, 2)}. Que signifie-t-elle ?`, `The slope of a Poisson regression is b = ${num(poisson.slope, 2)}. What does it mean?`),
          options: [tr(`Chaque unité de x multiplie le taux par ${num(dmath.exp(poisson.slope), 2)}`, `Each unit of x multiplies the rate by ${num(dmath.exp(poisson.slope), 2)}`), tr(`Chaque unité de x ajoute ${num(poisson.slope, 2)} au compte`, `Each unit of x adds ${num(poisson.slope, 2)} to the count`)], right: 0,
          why: tr("Le modèle est linéaire pour le logarithme de la moyenne : ajouter b au logarithme revient à multiplier la moyenne par e^b.", "The model is linear for the logarithm of the mean: adding b to the logarithm amounts to multiplying the mean by e^b."),
        },
        {
          question: tr("La dispersion de vos comptes est 4. Que faites-vous des intervalles de confiance ?", "The dispersion of your counts is 4. What do you do with the confidence intervals?"),
          options: [tr("Je les élargis (quasi-Poisson, ou loi binomiale négative)", "I widen them (quasi-Poisson, or negative binomial)"), tr("Rien : la moyenne est bien estimée", "Nothing: the mean is well estimated")], right: 0,
          why: tr("Les coefficients restent bons, mais leurs erreurs types, calculées comme si la variance était la moyenne, sont trop petites : de l’ordre de √4 = 2 fois trop.", "The coefficients stay good, but their standard errors, computed as if the variance were the mean, are too small: by a factor of about √4 = 2."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Pour des comptes, on modélise le logarithme de la moyenne par une droite : moyenne = exp(a + b x), toujours positive.", "For counts, the logarithm of the mean is modelled by a line: mean = exp(a + b x), always positive.")}</li>
          <li>{tr("Un pas de x multiplie le taux par e^b, partout pareil ; b se lit comme un taux de croissance.", "A step of x multiplies the rate by e^b, the same everywhere; b reads as a growth rate.")}</li>
          <li>{tr("Pour Poisson, la variance égale la moyenne. Si les comptes varient plus (dispersion au-dessus de 1), les intervalles classiques sont trop étroits : on les corrige.", "For Poisson, the variance equals the mean. If the counts vary more (dispersion above 1), the classic intervals are too narrow: they are scaled.")}</li>
          <li>{tr("Quand les durées d’observation diffèrent, on ajoute log(durée) en décalage pour modéliser un taux.", "When observation times differ, log(time) is added as an offset to model a rate.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots, la formule en direct, et le calcul refait à la main", "The idea in words, the formula live, and the calculation redone by hand")}</summary>
          <Deeper />
        </details>
      </div>
    </>
  );
}
