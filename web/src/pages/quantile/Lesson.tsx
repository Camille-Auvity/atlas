import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { BAND, bandOf, CROSS, CROSS_SIZES, ends, type Method, OUTLIERS, pointsOf, QUANTILE, thirds } from "../../lib/challenges/quantile";
import { fitLine } from "../../lib/demos/linear";
import { fitQuantile, pinballLoss, quantileBand, sampleQuantile, shareUnder } from "../../lib/demos/quantile";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { BAND_OPTIONS, BAND_Q, CONSTANT_Q, OUTLIER_OPTIONS, OUTLIERS_Q, meanLine, percent, POINTS_Q, QUANTILE_Q, quantileLine, TAUS } from "./settings";
import { BandLegend, LineLegend, Scatter } from "./views";

const POINTS = pointsOf(QUANTILE.seed, QUANTILE.n);
const WIDE = pointsOf(BAND.seed, BAND.n);
const closest = (value: number, targets: number[]) => targets.indexOf(targets.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a)));

/** The lesson of quantile regression: a loss that leans, a line per quantile, a line that outliers do not tilt, a band that follows the noise, lines that cross. */
export function QuantileLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [tau1, setTau1] = useState(0.5);
  const [height, setHeight] = useState(0);
  const [tau2, setTau2] = useState(0.5);
  const [keep, setKeep] = useState(false);
  const [method4, setMethod4] = useState<Method>("mean");
  const [n5, setN5] = useState(CROSS.n);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated data, not written down.
  const ys = POINTS.map((p) => p.y);
  const best90 = sampleQuantile(ys, 0.9);
  const under90 = shareUnder({ a: best90, b: 0 }, POINTS);
  const right1 = closest(under90, [0.5, 0.9, 1]);

  const median = fitQuantile(POINTS, 0.5);
  const upper = fitQuantile(POINTS, 0.9);
  const mean = fitLine(POINTS);
  const right2 = upper.b - median.b > 0.1 ? 0 : upper.b - median.b < -0.1 ? 2 : 1;

  const withThem = [...POINTS, ...OUTLIERS];
  const meanWith = fitLine(withThem);
  const medianWith = fitQuantile(withThem, 0.5);
  const keepRatio = meanWith.b / mean.b;
  const right3 = keepRatio > 0.8 ? 0 : keepRatio > 0.3 ? 1 : 2;

  const olsShares = thirds(bandOf("mean", WIDE, BAND.tail), BAND.seed);
  const quantileShares = thirds(bandOf("quantile", WIDE, BAND.tail), BAND.seed);
  const right4 = closest(olsShares[2], [0.8, 0.65, 0.5]);

  const [gapLeft, gapRight] = ends(quantileBand(pointsOf(CROSS.seed, CROSS.n), CROSS.tail));
  const right5 = gapLeft < 0 ? 1 : gapRight < 0 ? 2 : 0;

  const flat = { a: height, b: 0 };
  const optimum = sampleQuantile(ys, tau1);
  const line2 = fitQuantile(POINTS, tau2);
  const shown = keep ? withThem : POINTS;
  const meanShown = fitLine(shown);
  const medianShown = fitQuantile(shown, 0.5);
  const band4 = bandOf(method4, WIDE, BAND.tail);
  const shares4 = thirds(band4, BAND.seed);
  const band5 = quantileBand(pointsOf(CROSS.seed, n5), CROSS.tail);
  const [leftNow, rightNow] = ends(band5);

  const pair = (a: string, av: string, b: string, bv: string) => <div className="lesson-readout"><span>{a} <b>{av}</b></span><span>{b} <b>{bv}</b></span></div>;
  const readout = (active: number) => {
    if (active === 0) return pair(tr("perte en V", "V-shaped loss"), num(pinballLoss(POINTS, flat, tau1)), tr("part des points dessous", "share of points under"), percent(shareUnder(flat, POINTS)));
    if (active === 1) return pair(tr("part des points sous la droite", "share of points under the line"), percent(shareUnder(line2, POINTS)), tr("pente", "slope"), num(line2.b, 2));
    if (active === 2) return pair(tr("pente des moindres carrés", "least squares slope"), num(meanShown.b, 2), tr("pente de la médiane", "median slope"), num(medianShown.b, 2));
    if (active === 3) return pair(tr("tiers de gauche", "left third"), percent(shares4[0]), tr("tiers de droite", "right third"), percent(shares4[2]));
    return pair(tr("écart à gauche", "gap on the left"), num(leftNow), tr("écart à droite", "gap on the right"), num(rightNow));
  };

  const flatLine = [quantileLine(flat, tr("droite horizontale", "horizontal line"))];
  const lines2 = [quantileLine(line2, tr("droite de quantile", "quantile line")), meanLine(mean)];
  const lines3 = [quantileLine(medianShown, tr("médiane", "median")), meanLine(meanShown)];
  const lines5 = [quantileLine(band5.high, tr("droite à 90 %", "90% line")), { ...meanLine(band5.low), name: tr("droite à 10 %", "10% line") }];
  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <><Scatter points={POINTS} lines={flatLine} split={flat} /><LineLegend entries={flatLine} points={tr("points (pleins : sous la droite, creux : au-dessus)", "points (filled: under the line, hollow: above it)")} /></>}
      {active === 1 && <><Scatter points={POINTS} lines={lines2} split={line2} /><LineLegend entries={lines2} /></>}
      {active === 2 && <><Scatter points={shown} lines={lines3} split={medianShown} /><LineLegend entries={lines3} /></>}
      {active === 3 && <><Scatter points={WIDE} band={band4} thirds /><BandLegend /></>}
      {active >= 4 && <><Scatter points={pointsOf(CROSS.seed, n5)} lines={lines5} split={band5.high} /><LineLegend entries={lines5} /></>}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Une perte qui penche", "A loss that leans")}
          keep={guessed.start ? tr("la perte en V penche : un point au-dessus de la droite coûte τ par unité, un point en dessous 1 − τ. La hauteur qui la minimise laisse une part τ des points en dessous : c’est le quantile.", "the V-shaped loss leans: a point above the line costs τ per unit, a point below it 1 − τ. The height that minimizes it leaves a share τ of the points under it: that is the quantile.") : undefined}>
          <p>{tr(`Pour commencer, une droite horizontale à la hauteur qu’on veut, sur ${POINTS.length} points. Chaque erreur est comptée en valeur absolue, mais pas au même prix selon qu’on est au-dessus ou en dessous de la droite.`, `To start, a horizontal line at any height, on ${POINTS.length} points. Each error is counted in absolute value, but not at the same price above and below the line.`)}</p>
          <Quiz question={tr("Avec τ = 0,9, un point au-dessus de la droite coûte 0,9 par unité d’erreur, un point en dessous 0,1. La hauteur qui rend la perte la plus petite laissera sous elle…", "With τ = 0.9, a point above the line costs 0.9 per unit of error, a point below it 0.1. The height that makes the loss smallest will leave under it…")}
            options={[tr("la moitié des points", "half of the points"), tr("9 points sur 10", "9 points out of 10"), tr("tous les points", "all the points")]}
            right={right1}
            onAnswer={() => { guess("start"); setTau1(0.9); setHeight(Number(best90.toFixed(2))); }}
            why={tr(`${percent(under90)} des points, à la hauteur ${num(best90, 2)}. Monter la droite fait gagner 0,9 par point au-dessus d’elle et perdre 0,1 par point en dessous : on s’arrête quand 90 % des points sont dessous.`,
              `${percent(under90)} of the points, at height ${num(best90, 2)}. Raising the line gains 0.9 per point above it and loses 0.1 per point under it: it stops when 90% of the points are under.`)} />
          <Do>
            <Choice question={QUANTILE_Q} value={tau1} options={TAUS} onChange={(v) => { setTau1(v); setHeight(Number(sampleQuantile(ys, v).toFixed(2))); }} />
            <Slider question={CONSTANT_Q} value={height} output={num(height, 2)} min={-1} max={1.6} step={0.05} ends={["−1", "1,6"]} onChange={setHeight} />
          </Do>
          <See>{tr(`À la hauteur ${num(height, 2)}, la perte vaut ${num(pinballLoss(POINTS, flat, tau1))} et ${percent(shareUnder(flat, POINTS))} des points sont dessous. Le minimum, pour τ = ${percent(tau1)}, est à ${num(optimum, 2)} : ${percent(shareUnder({ a: optimum, b: 0 }, POINTS))} des points sont dessous.`,
            `At height ${num(height, 2)}, the loss is ${num(pinballLoss(POINTS, flat, tau1))} and ${percent(shareUnder(flat, POINTS))} of the points are under it. The minimum, for τ = ${percent(tau1)}, is at ${num(optimum, 2)}: ${percent(shareUnder({ a: optimum, b: 0 }, POINTS))} of the points are under it.`)}</See>
        </Step>

        <Step title={tr("Une droite par quantile", "A line per quantile")}
          keep={guessed.lines ? tr("la droite d’un quantile s’incline selon le bruit : quand il grandit vers la droite, la droite à 90 % est plus raide que la médiane, et celle à 10 % l’est moins.", "the line of a quantile tilts with the noise: when it grows to the right, the 90% line is steeper than the median, and the 10% line less so.") : undefined}>
          <p>{tr("Sur ces points, le bruit grandit vers la droite. On laisse la droite s’incliner : pour chaque τ, elle se place seule là où la perte en V est la plus petite. Les moindres carrés (en pointillés) n’en donnent qu’une, au milieu du nuage.", "On these points, the noise grows to the right. The line is free to tilt: for each τ, it places itself where the V-shaped loss is smallest. Least squares (dotted) gives only one, in the middle of the cloud.")}</p>
          <Quiz question={tr(`La droite de la médiane a une pente de ${num(median.b, 2)}. Celle du quantile à 90 % aura une pente…`, `The median line has a slope of ${num(median.b, 2)}. The 90% quantile line will have a slope…`)}
            options={[tr("plus forte", "steeper"), tr("à peu près la même", "about the same"), tr("plus faible", "gentler")]}
            right={right2}
            onAnswer={() => { guess("lines"); setTau2(0.9); }}
            why={tr(`${num(upper.b, 2)}, contre ${num(median.b, 2)} : le bruit est plus grand à droite, donc les points hauts le sont encore plus ; la droite qui laisse 90 % des points sous elle monte plus vite que la médiane.`,
              `${num(upper.b, 2)}, against ${num(median.b, 2)}: the noise is larger on the right, so the high points are even higher there; the line that leaves 90% of the points under it climbs faster than the median.`)} />
          <Do>
            <Choice question={QUANTILE_Q} value={tau2} options={TAUS} onChange={setTau2} />
          </Do>
          <See>{tr(`Pour τ = ${percent(tau2)} : pente ${num(line2.b, 2)}, ${percent(shareUnder(line2, POINTS))} des points dessous. Les moindres carrés : pente ${num(mean.b, 2)}.`, `For τ = ${percent(tau2)}: slope ${num(line2.b, 2)}, ${percent(shareUnder(line2, POINTS))} of the points under. Least squares: slope ${num(mean.b, 2)}.`)}</See>
        </Step>

        <Step title={tr("Trois points aberrants", "Three outliers")}
          keep={guessed.outliers ? tr("la médiane ne se laisse pas tirer par quelques points extrêmes, parce que l’erreur est comptée en valeur absolue et non au carré.", "the median is not pulled by a few extreme points, because the error is counted in absolute value and not squared.") : undefined}>
          <p>{tr(`Trois points très bas s’ajoutent, à droite. Pour les moindres carrés, une erreur de 3 pèse 9 fois plus qu’une erreur de 1 ; pour la médiane, 3 fois plus.`, `Three very low points are added, on the right. For least squares, an error of 3 weighs 9 times more than an error of 1; for the median, 3 times more.`)}</p>
          <Quiz question={tr(`Sans ces points, la pente des moindres carrés est ${num(mean.b, 2)}. Avec eux, elle sera…`, `Without these points, the least squares slope is ${num(mean.b, 2)}. With them, it will be…`)}
            options={[tr("à peu près la même", "about the same"), tr("à peu près moitié moindre", "about half as large"), tr("négative", "negative")]}
            right={right3}
            onAnswer={() => { guess("outliers"); setKeep(true); }}
            why={tr(`${num(meanWith.b, 2)}. La médiane, elle, passe de ${num(median.b, 2)} à ${num(medianWith.b, 2)} : trois points sur ${POINTS.length + 3} ne déplacent pas le point où la moitié des autres se trouve de chaque côté.`,
              `${num(meanWith.b, 2)}. The median goes from ${num(median.b, 2)} to ${num(medianWith.b, 2)}: three points out of ${POINTS.length + 3} do not move the point where half of the others lie on each side.`)} />
          <Do>
            <Choice question={OUTLIERS_Q} value={keep} options={OUTLIER_OPTIONS} onChange={setKeep} />
          </Do>
          <See>{tr(`Moindres carrés : pente ${num(meanShown.b, 2)}. Médiane : pente ${num(medianShown.b, 2)}.`, `Least squares: slope ${num(meanShown.b, 2)}. Median: slope ${num(medianShown.b, 2)}.`)}</See>
        </Step>

        <Step title={tr("Une bande qui suit le bruit", "A band that follows the noise")}
          keep={guessed.band ? tr("deux droites de quantiles (ici 10 % et 90 %) forment une bande dont la largeur suit le bruit ; une bande de largeur constante, réglée sur la moyenne, rate à gauche et à droite.", "two quantile lines (here 10% and 90%) make a band whose width follows the noise; a band of constant width, set on the mean, misses on the left and on the right.") : undefined}>
          <p>{tr(`On veut une bande qui contienne 80 % des points. Première idée : la droite des moindres carrés, avec la même demi-largeur partout, réglée pour contenir 80 % des ${BAND.n} points d’entraînement. Seconde idée : les droites à 10 % et à 90 %. On compte ensuite la part de 3 000 points neufs qui tombent dans chaque tiers du graphique.`,
            `We want a band that holds 80% of the points. First idea: the least squares line, with the same half-width everywhere, set to hold 80% of the ${BAND.n} training points. Second idea: the 10% and 90% lines. We then count the share of 3,000 fresh points that fall in each third of the chart.`)}</p>
          <Quiz question={tr("La bande de largeur constante tient 80 % des points d’entraînement. Dans le tiers de droite, où le bruit est le plus grand, elle tiendra, sur des points neufs…", "The constant-width band holds 80% of the training points. In the right third, where the noise is largest, it will hold, on fresh points…")}
            options={[tr("encore 80 %", "still 80%"), tr("environ 65 %", "about 65%"), tr("environ 50 %", "about 50%")]}
            right={right4}
            onAnswer={() => { guess("band"); setMethod4("quantile"); }}
            why={tr(`${percent(olsShares[2])}, et ${percent(olsShares[0])} dans le tiers de gauche : la même largeur partout est trop grande là où le bruit est petit et trop petite là où il est grand. Avec deux quantiles : ${percent(quantileShares[0])}, ${percent(quantileShares[1])} et ${percent(quantileShares[2])}.`,
              `${percent(olsShares[2])}, and ${percent(olsShares[0])} in the left third: the same width everywhere is too wide where the noise is small and too narrow where it is large. With two quantiles: ${percent(quantileShares[0])}, ${percent(quantileShares[1])} and ${percent(quantileShares[2])}.`)} />
          <Do>
            <Choice question={BAND_Q} value={method4} options={BAND_OPTIONS} onChange={setMethod4} />
          </Do>
          <See>{tr(`Tiers de gauche, du milieu, de droite : ${percent(shares4[0])}, ${percent(shares4[1])}, ${percent(shares4[2])} des points neufs dans la bande, pour 80 % visés.`, `Left, middle and right thirds: ${percent(shares4[0])}, ${percent(shares4[1])}, ${percent(shares4[2])} of the fresh points inside the band, for 80% aimed at.`)}</See>
        </Step>

        <Step title={tr("Des droites qui se croisent", "Lines that cross")}
          keep={guessed.cross ? tr("chaque droite de quantile est calculée à part : avec peu de points, celles de quantiles voisins peuvent se croiser, ce qu’aucune loi de probabilité ne permet. Plus de points, ou des quantiles moins extrêmes, les écartent.", "each quantile line is computed on its own: with few points, those of neighbouring quantiles can cross, which no probability law allows. More points, or less extreme quantiles, keep them apart.") : undefined}>
          <p>{tr(`Les droites à 10 % et à 90 % sont calculées chacune de son côté. Avec ${CROSS.n} points seulement, chacune ne s’appuie que sur deux points et suit leurs caprices.`, `The 10% and 90% lines are each computed on their own. With only ${CROSS.n} points, each rests on just two points and follows their whims.`)}</p>
          <Quiz question={tr(`Avec ${CROSS.n} points, la droite à 90 % doit rester au-dessus de celle à 10 %. Sur ces points…`, `With ${CROSS.n} points, the 90% line must stay above the 10% line. On these points…`)}
            options={[tr("elles ne se croisent pas", "they do not cross"), tr("elles se croisent à gauche", "they cross on the left"), tr("elles se croisent à droite", "they cross on the right")]}
            right={right5}
            onAnswer={() => { guess("cross"); setN5(CROSS_SIZES[2]); }}
            why={tr(`Écart à gauche : ${num(gapLeft)}, à droite : ${num(gapRight)}. ${gapLeft < 0 ? "À gauche, où le bruit est faible, l’écart entre les deux droites est petit ; il suffit de quelques points pour le renverser." : ""} Avec 40 points, l’écart le plus étroit vaut ${num(Math.min(...ends(quantileBand(pointsOf(CROSS.seed, 40), CROSS.tail))))}.`,
              `Gap on the left: ${num(gapLeft)}, on the right: ${num(gapRight)}. ${gapLeft < 0 ? "On the left, where the noise is weak, the gap between the two lines is small; a few points are enough to flip it." : ""} With 40 points, the narrowest gap is ${num(Math.min(...ends(quantileBand(pointsOf(CROSS.seed, 40), CROSS.tail))))}.`)} />
          <Do>
            <Choice question={POINTS_Q} value={n5} options={CROSS_SIZES.map((n): [number, string] => [n, String(n)])} onChange={setN5} />
          </Do>
          <See>{leftNow > 0 && rightNow > 0
            ? tr(`Avec ${n5} points, l’écart est ${num(leftNow)} à gauche et ${num(rightNow)} à droite : les droites ne se croisent pas.`, `With ${n5} points, the gap is ${num(leftNow)} on the left and ${num(rightNow)} on the right: the lines do not cross.`)
            : tr(`Avec ${n5} points, l’écart est ${num(leftNow)} à gauche et ${num(rightNow)} à droite : les droites se croisent.`, `With ${n5} points, the gap is ${num(leftNow)} on the left and ${num(rightNow)} on the right: the lines cross.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Vous voulez prévoir le prix qui sera dépassé 1 jour sur 10. Quelle régression ?", "You want to predict the price that will be exceeded 1 day out of 10. Which regression?"),
          options: [tr("Régression quantile à τ = 0,9", "Quantile regression at τ = 0.9"), tr("Régression quantile à τ = 0,1", "Quantile regression at τ = 0.1")], right: 0,
          why: tr("Le quantile à 0,9 laisse 90 % des cas en dessous : seul 1 cas sur 10 le dépasse. Le quantile à 0,1 donnerait le niveau sous lequel on tombe 1 jour sur 10.", "The 0.9 quantile leaves 90% of cases under it: only 1 case in 10 exceeds it. The 0.1 quantile would give the level below which one falls 1 day in 10."),
        },
        {
          question: tr("Pour τ = 0,5, la perte en V est…", "For τ = 0.5, the V-shaped loss is…"),
          options: [tr("la moitié de l’erreur absolue : la médiane", "half the absolute error: the median"), tr("l’erreur au carré : la moyenne", "the squared error: the mean")], right: 0,
          why: tr(`Les deux côtés coûtent 0,5 par unité d’erreur. Sur ces ${POINTS.length} points, la droite qui la minimise laisse ${percent(shareUnder(median, POINTS))} des points dessous.`, `Both sides cost 0.5 per unit of error. On these ${POINTS.length} points, the line that minimizes it leaves ${percent(shareUnder(median, POINTS))} of the points under it.`),
        },
        {
          question: tr("Vous tracez les droites à 10 %, 50 % et 90 %, et deux d’entre elles se croisent sur un bord. Que faire ?", "You draw the 10%, 50% and 90% lines, and two of them cross at an edge. What do you do?"),
          options: [tr("Ajouter des points, ou prendre des quantiles moins extrêmes", "Add points, or take less extreme quantiles"), tr("Rien : c’est normal", "Nothing: it is normal")], right: 0,
          why: tr("Un quantile plus haut ne peut pas être plus bas : le croisement vient du bruit d’estimation, qui est grand quand une droite ne s’appuie que sur quelques points.", "A higher quantile cannot be lower: the crossing comes from estimation noise, which is large when a line rests on only a few points."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("La régression quantile minimise la perte en V : τ par unité d’erreur au-dessus de la droite, 1 − τ en dessous. La droite laisse une part τ des points dessous.", "Quantile regression minimizes the V-shaped loss: τ per unit of error above the line, 1 − τ below it. The line leaves a share τ of the points under it.")}</li>
          <li>{tr("Avec τ = 1/2, c’est la médiane : une droite que quelques points extrêmes ne tirent presque pas.", "With τ = 1/2, it is the median: a line that a few extreme points hardly pull.")}</li>
          <li>{tr("Deux quantiles font une bande qui suit le bruit, là où une largeur constante rate d’un côté ou de l’autre.", "Two quantiles make a band that follows the noise, where a constant width misses on one side or the other.")}</li>
          <li>{tr("Chaque droite est calculée seule : avec peu de points, ou des quantiles très extrêmes, elles peuvent se croiser.", "Each line is computed alone: with few points, or very extreme quantiles, they can cross.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots, la formule en direct, et le calcul refait à la main", "The idea in words, the formula live, and the calculation redone by hand")}</summary>
          <Deeper tau={tau2} />
        </details>
      </div>
    </>
  );
}
