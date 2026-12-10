import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { BEYOND, byCoefficients, COEFFICIENTS, CURVES, curveRun, errorText, MOST } from "../../lib/challenges/splines";
import { NOISE, REACH, wave, type Kind } from "../../lib/demos/splines";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { dmath } from "../../lib/dmath";
import { Deeper } from "./Deeper";
import { KIND_NAMES, KIND_OPTIONS, KIND_Q, SIZE_Q, times } from "./settings";
import { ErrorChart, Fit } from "./views";

const FLOOR = NOISE * NOISE;
const KINDS: Kind[] = ["polynomial", "cubic", "natural"];
/** The index of the option whose value is nearest to `value`, on a log scale. */
const nearest = (value: number, targets: number[]) => {
  const gaps = targets.map((t) => Math.abs(dmath.log(value / t)));
  return gaps.indexOf(Math.min(...gaps));
};
const closest = (value: number, targets: number[]) => targets.indexOf(targets.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a)));

/** The lesson of polynomials and splines: too stiff, too supple, pieces of cubics, the stretch with no data, how many coefficients. */
export function SplinesLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [size1, setSize1] = useState(2);
  const [size2, setSize2] = useState(6);
  const [kind3, setKind3] = useState<Kind>("polynomial");
  const [size3, setSize3] = useState(16);
  const [kind4, setKind4] = useState<Kind>("polynomial");
  const [kind5, setKind5] = useState<Kind>("natural");
  const [size5, setSize5] = useState(8);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated data, not written down.
  const line = curveRun("polynomial", 2);
  const cubicPoly = curveRun("polynomial", 4);
  const drop = line.fresh / cubicPoly.fresh;
  const right1 = nearest(drop, [1, 2, 5]);

  const six = curveRun("polynomial", 6);
  const twenty = curveRun("polynomial", 20);
  const rise = twenty.fresh / six.fresh;
  const right2 = rise < 1.5 ? 0 : rise < 10 ? 1 : 2;

  const poly16 = curveRun("polynomial", 16);
  const cubic16 = curveRun("cubic", 16);
  const gain = poly16.fresh / cubic16.fresh;
  const right3 = gain < 1.5 ? 0 : gain < 6 ? 1 : 2;

  const strays = KINDS.map((k) => curveRun(k, 8).beyond);
  const right4 = strays.indexOf(Math.min(...strays));

  const natural = byCoefficients().natural.fresh;
  const bestSize = COEFFICIENTS[natural.indexOf(Math.min(...natural))];
  const right5 = closest(bestSize, [4, 12, MOST]);

  const one = curveRun("polynomial", size1);
  const two = curveRun("polynomial", size2);
  const three = curveRun(kind3, size3);
  const four = curveRun(kind4, 8);
  const five = curveRun(kind5, size5);

  const readout = (active: number) => {
    const pair = (a: string, av: string, b: string, bv: string) => (
      <div className="lesson-readout"><span>{a} <b>{av}</b></span><span>{b} <b>{bv}</b></span></div>
    );
    if (active === 0) return pair(tr("erreur sur du neuf", "error on fresh points"), errorText(one.fresh), tr("erreur d’entraînement", "training error"), errorText(one.train));
    if (active === 1) return pair(tr("erreur sur du neuf", "error on fresh points"), errorText(two.fresh), tr("erreur d’entraînement", "training error"), errorText(two.train));
    if (active === 2) return pair(tr("erreur sur du neuf", "error on fresh points"), errorText(three.fresh), tr("nœuds", "knots"), String(three.fit.knots.length));
    if (active === 3) return pair(tr(`valeur en x = ${num(BEYOND, 1)}`, `value at x = ${num(BEYOND, 1)}`), num(four.fit.f(BEYOND), 2), tr("vraie valeur", "true value"), num(wave(BEYOND), 2));
    return pair(tr("erreur sur du neuf", "error on fresh points"), errorText(five.fresh), tr("erreur d’entraînement", "training error"), errorText(five.train));
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Fit points={one.points} fit={one.fit} />}
      {active === 1 && <Fit points={two.points} fit={two.fit} />}
      {active === 2 && <Fit points={three.points} fit={three.fit} />}
      {active === 3 && <Fit points={four.points} fit={four.fit} />}
      {active >= 4 && <ErrorChart kind={kind5} size={size5} onSelect={setSize5} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Une droite ne suffit pas", "A line is not enough")}
          keep={guessed.start ? tr("un polynôme reste une régression linéaire : on ajoute des colonnes x², x³, … et la même formule des moindres carrés donne les coefficients.", "a polynomial is still a linear regression: columns x², x³, … are added and the same least squares formula gives the coefficients.") : undefined}>
          <p>{tr(`${one.points.length} points suivent une onde, avec du bruit. Une droite, qui a 2 coefficients, la manque ; un polynôme ajoute des colonnes x², x³… à la même régression.`,
            `${one.points.length} points follow a wave, with noise. A line, which has 2 coefficients, misses it; a polynomial adds columns x², x³… to the same regression.`)}</p>
          <Quiz question={tr(`La droite a une erreur de ${errorText(line.fresh)} sur 200 points neufs. Avec 4 coefficients (un polynôme de degré 3), l’erreur sera…`, `The line has an error of ${errorText(line.fresh)} on 200 fresh points. With 4 coefficients (a degree-3 polynomial), the error will be…`)}
            options={[tr("à peu près la même", "about the same"), tr("environ 2 fois plus basse", "about 2 times lower"), tr("environ 5 fois plus basse", "about 5 times lower")]}
            right={right1}
            onAnswer={() => { guess("start"); setSize1(4); }}
            why={tr(`Elle tombe à ${errorText(cubicPoly.fresh)}, soit ${num(drop, 1)} fois moins : le polynôme suit les deux bosses de l’onde. Le bruit seul laisserait ${num(FLOOR, 2)}.`,
              `It falls to ${errorText(cubicPoly.fresh)}, ${num(drop, 1)} times lower: the polynomial follows both bends of the wave. The noise alone would leave ${num(FLOOR, 2)}.`)} />
          <Do>
            <Slider question={SIZE_Q} value={size1} output={size1} min={2} max={8} ends={[tr("2 : une droite", "2: a line"), "8"]} onChange={setSize1} />
          </Do>
          <See>{size1 === 2
            ? tr(`Une droite : ${errorText(one.fresh)} sur des points neufs, contre ${num(FLOOR, 2)} pour le bruit seul.`, `A line: ${errorText(one.fresh)} on fresh points, against ${num(FLOOR, 2)} for the noise alone.`)
            : tr(`${size1} coefficients, un polynôme de degré ${size1 - 1} : ${errorText(one.fresh)} sur des points neufs, contre ${num(FLOOR, 2)} pour le bruit seul.`, `${size1} coefficients, a degree-${size1 - 1} polynomial: ${errorText(one.fresh)} on fresh points, against ${num(FLOOR, 2)} for the noise alone.`)}</See>
        </Step>

        <Step title={tr("Trop de coefficients", "Too many coefficients")}
          keep={guessed.many ? tr("l’erreur d’entraînement baisse à chaque coefficient ajouté ; celle sur du neuf finit par remonter, ici très brutalement : ne jugez jamais une courbe sur ses propres points.", "the training error falls with every coefficient added; the error on fresh points ends up rising, here very sharply: never judge a curve on its own points.") : undefined}>
          <p>{tr(`Chaque coefficient de plus laisse la courbe coller mieux aux points d’entraînement. Mais ces points sont ${CURVES.n}, et ils portent du bruit.`, `Each extra coefficient lets the curve hug the training points better. But there are only ${CURVES.n} of them, and they carry noise.`)}</p>
          <Quiz question={tr(`Avec 6 coefficients, l’erreur sur des points neufs est ${errorText(six.fresh)}. Avec 20, l’erreur sur les points d’entraînement tombe à ${errorText(twenty.train)}. Sur des points neufs, elle sera…`,
            `With 6 coefficients, the error on fresh points is ${errorText(six.fresh)}. With 20, the training error falls to ${errorText(twenty.train)}. On fresh points, it will be…`)}
            options={[tr("à peu près la même", "about the same"), tr("quelques fois plus haute", "a few times higher"), tr("plus de dix fois plus haute", "over ten times higher")]}
            right={right2}
            onAnswer={() => { guess("many"); setSize2(20); }}
            why={tr(`Elle monte à ${errorText(twenty.fresh)}, soit ${times(rise)} plus : le polynôme passe près de chaque point et se tord entre eux.`, `It climbs to ${errorText(twenty.fresh)}, ${times(rise)} more: the polynomial passes near every point and twists between them.`)} />
          <Do>
            <Slider question={SIZE_Q} value={size2} output={size2} min={4} max={MOST} ends={["4", String(MOST)]} onChange={setSize2} />
          </Do>
          <See>{tr(`${size2} coefficients : ${errorText(two.train)} sur les points d’entraînement, ${errorText(two.fresh)} sur des points neufs.`, `${size2} coefficients: ${errorText(two.train)} on the training points, ${errorText(two.fresh)} on fresh points.`)}</See>
        </Step>

        <Step title={tr("Des morceaux de cubiques raccordés", "Pieces of cubics, joined")}
          keep={guessed.pieces ? tr("à nombre de coefficients égal, des morceaux raccordés se tordent bien moins qu’un polynôme de haut degré : l’erreur sur du neuf monte doucement au lieu de s’effondrer.", "with the same number of coefficients, joined pieces twist far less than a high-degree polynomial: the error on fresh points rises gently instead of collapsing.") : undefined}>
          <p>{tr("Une spline cubique est faite de morceaux de cubiques raccordés en des nœuds (les repères ambre, au bas du graphique). Au raccord, la valeur, la pente et la courbure se rejoignent : la courbe reste lisse. Chaque nœud ajoute un coefficient.",
            "A cubic spline is made of pieces of cubics joined at knots (the amber marks at the bottom of the chart). At a joint, value, slope and curvature meet: the curve stays smooth. Each knot adds one coefficient.")}</p>
          <Quiz question={tr(`À 16 coefficients, le polynôme fait ${errorText(poly16.fresh)} d’erreur sur des points neufs. Avec 16 coefficients aussi, la spline cubique fera…`, `At 16 coefficients, the polynomial has an error of ${errorText(poly16.fresh)} on fresh points. With 16 coefficients too, the cubic spline will have…`)}
            options={[tr("à peu près la même", "about the same"), tr("environ 3 fois moins", "about 3 times less"), tr("plus de 10 fois moins", "over 10 times less")]}
            right={right3}
            onAnswer={() => { guess("pieces"); setKind3("cubic"); setSize3(16); }}
            why={tr(`${errorText(cubic16.fresh)}, soit ${times(gain)} moins, avec ${cubic16.fit.knots.length} nœuds placés là où sont les points.`, `${errorText(cubic16.fresh)}, ${times(gain)} less, with ${cubic16.fit.knots.length} knots placed where the points are.`)} />
          <Do>
            <Choice question={KIND_Q} value={kind3} options={KIND_OPTIONS.slice(0, 2)} onChange={setKind3} />
            <Slider question={SIZE_Q} value={size3} output={size3} min={4} max={MOST} ends={["4", String(MOST)]} onChange={setSize3} />
          </Do>
          <See>{tr(`${KIND_NAMES[kind3]} à ${size3} coefficients : ${errorText(three.fresh)} sur des points neufs${three.fit.knots.length ? `, avec ${three.fit.knots.length} nœuds` : ""}.`, `${KIND_NAMES[kind3]} with ${size3} coefficients: ${errorText(three.fresh)} on fresh points${three.fit.knots.length ? `, with ${three.fit.knots.length} knots` : ""}.`)}</See>
        </Step>

        <Step title={tr("Au-delà des points", "Beyond the points")}
          keep={guessed.beyond ? tr("hors des données, aucune courbe n’est fiable ; la spline naturelle se prolonge au moins en droite, au lieu de s’envoler.", "outside the data, no curve can be trusted; a natural spline at least continues as a straight line, instead of flying off.") : undefined}>
          <p>{tr(`Les points s’arrêtent à x = ${num(REACH, 2)} ; la zone grise n’en a aucun. Aucune courbe n’y sait quoi que ce soit, mais chacune s’y prolonge à sa façon. Ici, 8 coefficients pour chacune.`, `The points stop at x = ${num(REACH, 2)}; the grey zone has none. No curve knows anything there, but each continues in its own way. Here, 8 coefficients for each.`)}</p>
          <Quiz question={tr(`En x = ${num(BEYOND, 1)}, la vraie courbe vaut ${num(wave(BEYOND), 2)}. Laquelle des trois courbes en est la plus proche ?`, `At x = ${num(BEYOND, 1)}, the true curve is ${num(wave(BEYOND), 2)}. Which of the three curves is nearest to it?`)}
            options={KIND_OPTIONS.map(([, name]) => name)}
            right={right4}
            onAnswer={() => { guess("beyond"); setKind4(KINDS[right4]); }}
            why={tr(`Écarts en x = ${num(BEYOND, 1)} : ${KINDS.map((k, i) => `${KIND_NAMES[k]} ${num(strays[i], 1)}`).join(" ; ")}. La spline naturelle est forcée d’être une droite après son dernier nœud, le polynôme est libre de s’envoler.`,
              `Gaps at x = ${num(BEYOND, 1)}: ${KINDS.map((k, i) => `${KIND_NAMES[k]} ${num(strays[i], 1)}`).join("; ")}. The natural spline is forced to be a straight line after its last knot; the polynomial is free to fly off.`)} />
          <Do>
            <Choice question={KIND_Q} value={kind4} options={KIND_OPTIONS} onChange={setKind4} />
          </Do>
          <See>{tr(`${KIND_NAMES[kind4]} : ${num(four.fit.f(BEYOND), 2)} en x = ${num(BEYOND, 1)}, pour une vraie valeur de ${num(wave(BEYOND), 2)} (écart ${num(four.beyond, 2)}).`, `${KIND_NAMES[kind4]}: ${num(four.fit.f(BEYOND), 2)} at x = ${num(BEYOND, 1)}, for a true value of ${num(wave(BEYOND), 2)} (gap ${num(four.beyond, 2)}).`)}</See>
        </Step>

        <Step title={tr("Combien de coefficients ?", "How many coefficients?")}
          keep={guessed.choose ? tr("on choisit le nombre de coefficients sur des points que la courbe n’a pas vus (validation, validation croisée), jamais sur ses propres points.", "the number of coefficients is chosen on points the curve has not seen (validation, cross-validation), never on its own points.") : undefined}>
          <p>{tr("Trop peu de coefficients, la courbe est raide ; trop, elle est souple et suit le bruit. Entre les deux, l’erreur sur du neuf passe par un minimum. Ici on la calcule sur 200 points neufs simulés ; sur des données réelles, on l’estime par validation croisée.",
            "Too few coefficients and the curve is stiff; too many and it is supple and follows the noise. In between, the error on fresh points goes through a minimum. Here it is computed on 200 simulated fresh points; on real data, it is estimated by cross-validation.")}</p>
          <Quiz question={tr("Pour la spline naturelle, l’erreur sur des points neufs est la plus basse avec…", "For the natural spline, the error on fresh points is lowest with…")}
            options={[tr("autour de 4 coefficients", "around 4 coefficients"), tr("autour de 12 coefficients", "around 12 coefficients"), tr(`${MOST} coefficients, le maximum`, `${MOST} coefficients, the maximum`)]}
            right={right5}
            onAnswer={() => { guess("choose"); setKind5("natural"); setSize5(bestSize); }}
            why={tr(`Le minimum est ${errorText(Math.min(...natural))}, à ${bestSize} coefficients ; à ${MOST}, l’erreur est ${errorText(natural[natural.length - 1])}. Le bruit seul laisse ${num(FLOOR, 2)}, qu’aucune courbe n’atteint avec ${CURVES.n} points.`,
              `The minimum is ${errorText(Math.min(...natural))}, at ${bestSize} coefficients; at ${MOST}, the error is ${errorText(natural[natural.length - 1])}. The noise alone leaves ${num(FLOOR, 2)}, which no curve reaches with ${CURVES.n} points.`)} />
          <Do>
            <Choice question={KIND_Q} value={kind5} options={KIND_OPTIONS} onChange={setKind5} />
            <Slider question={SIZE_Q} value={size5} output={size5} min={2} max={MOST} ends={["2", String(MOST)]} onChange={setSize5} />
          </Do>
          <See>{tr(`${KIND_NAMES[kind5]} à ${size5} coefficients : ${errorText(five.fresh)} sur des points neufs, ${errorText(five.train)} sur ses points d’entraînement.`, `${KIND_NAMES[kind5]} with ${size5} coefficients: ${errorText(five.fresh)} on fresh points, ${errorText(five.train)} on its training points.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Vous ajustez un polynôme de degré 3 par moindres carrés. Est-ce une régression linéaire ?", "You fit a degree-3 polynomial by least squares. Is it a linear regression?"),
          options: [tr("Oui : elle est linéaire en ses coefficients", "Yes: it is linear in its coefficients"), tr("Non : la courbe n’est pas une droite", "No: the curve is not a line")], right: 0,
          why: tr("Les colonnes sont 1, x, x² et x³ ; les coefficients entrent en somme, donc la formule des moindres carrés s’applique telle quelle. C’est la courbe qui n’est pas une droite, pas le modèle.", "The columns are 1, x, x² and x³; the coefficients enter as a sum, so the least squares formula applies as it is. It is the curve that is not a line, not the model."),
        },
        {
          question: tr("Vous passez d’un polynôme de 10 à un polynôme de 16 coefficients, sur les mêmes points. L’erreur d’entraînement…", "You go from a polynomial of 10 coefficients to one of 16, on the same points. The training error…"),
          options: [tr("ne peut pas monter", "cannot rise"), tr("peut monter, si les colonnes ajoutées sont du bruit", "can rise, if the added columns are noise")], right: 0,
          why: tr(`Le polynôme à 10 coefficients est un cas particulier de celui à 16 (les coefficients en plus valent 0) : le meilleur des seconds ne peut pas être moins bon. ${errorText(curveRun("polynomial", 10).train)} à 10, ${errorText(curveRun("polynomial", 16).train)} à 16. Sur du neuf, c’est l’inverse : ${errorText(curveRun("polynomial", 10).fresh)} puis ${errorText(curveRun("polynomial", 16).fresh)}.`,
            `The 10-coefficient polynomial is a special case of the 16-coefficient one (the extra coefficients are 0): the best of the latter cannot be worse. ${errorText(curveRun("polynomial", 10).train)} at 10, ${errorText(curveRun("polynomial", 16).train)} at 16. On fresh points it is the other way round: ${errorText(curveRun("polynomial", 10).fresh)} then ${errorText(curveRun("polynomial", 16).fresh)}.`),
        },
        {
          question: tr("Au-delà de son dernier nœud, que fait une spline naturelle ?", "Beyond its last knot, what does a natural spline do?"),
          options: [tr("Elle continue en ligne droite", "It continues in a straight line"), tr("Elle continue en parabole", "It continues in a parabola")], right: 0,
          why: tr(`On le lui impose : sa courbure y est nulle. Avec 8 coefficients, sa pente est la même en x = 0,9 et en x = 1,05 : ${num((curveRun("natural", 8).fit.f(0.91) - curveRun("natural", 8).fit.f(0.9)) / 0.01, 2)} et ${num((curveRun("natural", 8).fit.f(1.06) - curveRun("natural", 8).fit.f(1.05)) / 0.01, 2)}.`,
            `It is imposed: its curvature is zero there. With 8 coefficients, its slope is the same at x = 0.9 and at x = 1.05: ${num((curveRun("natural", 8).fit.f(0.91) - curveRun("natural", 8).fit.f(0.9)) / 0.01, 2)} and ${num((curveRun("natural", 8).fit.f(1.06) - curveRun("natural", 8).fit.f(1.05)) / 0.01, 2)}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Un polynôme est une régression linéaire à laquelle on ajoute des colonnes x², x³, … ; une spline, une colonne par nœud.", "A polynomial is a linear regression to which columns x², x³, … are added; a spline adds one column per knot.")}</li>
          <li>{tr("L’erreur d’entraînement baisse à chaque coefficient ajouté ; celle sur du neuf passe par un minimum, puis remonte.", "The training error falls with every coefficient added; the error on fresh points goes through a minimum, then rises.")}</li>
          <li>{tr("À nombre de coefficients égal, une spline se tord bien moins qu’un polynôme de haut degré, surtout vers les bords.", "With the same number of coefficients, a spline twists far less than a high-degree polynomial, especially toward the edges.")}</li>
          <li>{tr("Hors des données, aucune courbe n’est fiable ; la spline naturelle se prolonge au moins en droite.", "Outside the data, no curve can be trusted; the natural spline at least continues as a straight line.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots, la formule en direct, et le calcul refait à la main", "The idea in words, the formula live, and the calculation redone by hand")}</summary>
          <Deeper kind={kind5} size={size5} />
        </details>
      </div>
    </>
  );
}
