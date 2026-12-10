import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { LINE, lineRun, type LineKnobs } from "../../lib/challenges/regression";
import { fitLine, lineLoss, lineSample, missRates, rejectionRate } from "../../lib/demos/linear";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { ALPHA_Q, BETA_Q, CHANGES_OPTIONS, CHANGES_Q, DROP_OPTIONS, DROP_Q, GUESS, HEIGHT_Q, near, percent, ROBUST_OPTIONS, ROBUST_Q, SQUARE_OPTIONS, SQUARE_Q } from "./settings";
import { Cloud } from "./views";
import { dmath } from "../../lib/dmath";

const POINTS = lineSample(LINE.seed, LINE.n);
const BEST = fitLine(POINTS);
const FLOOR = lineLoss(POINTS, BEST);
const OUTLIER = -1.9;
/** The index of the option whose value is nearest to `value`, on a log scale. */
const nearest = (value: number, targets: number[]) => {
  const gaps = targets.map((t) => Math.abs(dmath.log(value / t)));
  return gaps.indexOf(Math.min(...gaps));
};
const tidy = (v: number) => (v < 0.005 ? 0 : v);

/** The lesson of linear regression: the line that hugs the points, the point that tilts it, the bell it cannot see, the series that look related, the noise that grows. */
export function LinearLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [line, setLine] = useState(GUESS);
  const [drop, setDrop] = useState(false);
  const [height, setHeight] = useState(OUTLIER);
  const [square, setSquare] = useState(false);
  const [changes, setChanges] = useState(false);
  const [robust, setRobust] = useState(false);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated data, not written down.
  const base: LineKnobs = { drop: false, height: OUTLIER, square: false, changes: false, robust: false };
  const ratio = lineLoss(POINTS, GUESS) / FLOOR;
  const rightStart = nearest(ratio, [1, 2, 10]);

  const withPoint = lineRun("outlier", base).fit;
  const withoutPoint = lineRun("outlier", { ...base, drop: true }).fit;
  const fall = 1 - withPoint.b / withoutPoint.b;
  const rightOutlier = fall < 0.15 ? 0 : fall < 0.45 ? 1 : 2;

  const bell = lineRun("bell", base).fit;
  const bellFixed = lineRun("bell", { ...base, square: true }).fit;
  const rightBell = bell.r2 >= 0.8 ? 0 : bell.r2 >= 0.2 ? 1 : 2;

  const walks = useMemo(() => rejectionRate(true, 1000, 60), []);
  const noises = useMemo(() => rejectionRate(false, 1000, 60), []);
  const rightWalk = walks < 0.12 ? 0 : walks < 0.4 ? 1 : 2;
  const walk = lineRun("walk", base).fit;

  const misses = useMemo(() => missRates(1000, 60), []);
  const rightFunnel = misses.classic < 0.1 ? 0 : misses.classic < 0.4 ? 1 : 2;
  const funnel = lineRun("funnel", base).fit;

  const loss = lineLoss(POINTS, line);
  const outlier = lineRun("outlier", { ...base, drop, height });
  const curved = lineRun("bell", { ...base, square });
  const series = lineRun("walk", { ...base, changes });
  const spread = lineRun("funnel", { ...base, robust });
  const tStat = series.fit.b / series.fit.se;

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("perte de votre droite", "loss of your line")} <b>{num(loss)}</b></span>
          <span>{tr("perte minimale", "minimum loss")} <b>{num(FLOOR)}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("pente de la droite", "slope of the line")} <b>{num(outlier.fit.b)}</b></span>
          <span>{tr("pente sans le point", "slope without the point")} <b>{num(withoutPoint.b)}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>R² <b>{num(tidy(curved.fit.r2), 2)}</b></span>
          <span>{tr("pente estimée β̂", "estimated slope β̂")} <b>{num(curved.fit.b)}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("statistique t de la pente", "t statistic of the slope")} <b>{num(tStat, 1)}</b></span>
          <span>R² <b>{num(tidy(series.fit.r2), 2)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("erreur type utilisée", "standard error used")} <b>{num(robust ? funnel.seWhite : funnel.se)}</b></span>
        <span>{tr("intervalles qui ratent la vraie pente", "intervals that miss the true slope")} <b>{percent(robust ? misses.white : misses.classic)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Cloud points={POINTS} line={line} squares />}
      {active === 1 && <Cloud points={outlier.points} line={outlier.fit} squares={false} rival={outlier.clean} />}
      {active === 2 && <Cloud points={curved.points} line={curved.fit} squares={false} axis={curved.axis} />}
      {active === 3 && <Cloud points={series.points} line={series.fit} squares={false} axis={series.axis} />}
      {active >= 4 && <Cloud points={spread.points} line={spread.fit} squares={false} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Une droite qui colle aux points", "A line that hugs the points")}
          keep={guessed.start ? tr("la meilleure droite est celle dont les carrés d’erreur couvrent le moins de surface, et la formule la donne d’un coup, sans tâtonner.", "the best line is the one whose squared errors cover the least area, and the formula gives it in one go, no trial and error.") : undefined}>
          <p>{tr(`Chaque point manque la droite de quelque chose ; élevé au carré, c’est un carré, et la perte est l’aire moyenne de ces carrés. ${LINE.n} points, une droite posée au hasard.`,
            `Each point misses the line by something; squared, it is a square, and the loss is the mean area of these squares. ${LINE.n} points, a line set at random.`)}</p>
          <Quiz question={tr(`La droite de départ a une perte de ${num(lineLoss(POINTS, GUESS))}. La droite des moindres carrés, que la formule calcule d’un coup, aura une perte…`, `The starting line has a loss of ${num(lineLoss(POINTS, GUESS))}. The least squares line, which the formula computes in one go, will have a loss…`)}
            options={[tr("à peu près la même", "about the same"), tr("environ 2 fois plus basse", "about 2 times lower"), tr("environ 10 fois plus basse", "about 10 times lower")]}
            right={rightStart}
            onAnswer={() => { guess("start"); setLine({ a: BEST.a, b: BEST.b }); }}
            why={tr(`Elle tombe à ${num(FLOOR)}, soit ${num(ratio, 1)} fois moins : α̂ = ${num(BEST.a)} et β̂ = ${num(BEST.b)}, que la formule donne sans essayer rien d’autre.`, `It falls to ${num(FLOOR)}, ${num(ratio, 1)} times lower: α̂ = ${num(BEST.a)} and β̂ = ${num(BEST.b)}, which the formula gives without trying anything else.`)} />
          <Do>
            <Slider question={ALPHA_Q} value={line.a} output={num(line.a, 2)} min={-2} max={2} step={0.01} ends={["−2", "2"]} onChange={(a) => setLine({ ...line, a })} />
            <Slider question={BETA_Q} value={line.b} output={num(line.b, 2)} min={-3} max={3} step={0.01} ends={["−3", "3"]} onChange={(b) => setLine({ ...line, b })} />
            <div className="control-block row">
              <button type="button" className="btn small" onClick={() => setLine({ a: BEST.a, b: BEST.b })}>{tr("Placer sur les moindres carrés", "Snap to least squares")}</button>
            </div>
          </Do>
          <See>{loss <= FLOOR * 1.005 + 1e-9
            ? tr(`Perte ${num(loss)} : c’est la perte minimale, aucune droite ne fait mieux sur ces points.`, `Loss ${num(loss)}: this is the minimum loss, no line does better on these points.`)
            : tr(`Perte ${num(loss)}, soit ${num(loss / FLOOR, 1)} fois la perte minimale (${num(FLOOR)}).`, `Loss ${num(loss)}, which is ${num(loss / FLOOR, 1)} times the minimum loss (${num(FLOOR)}).`)}</See>
        </Step>

        <Step title={tr("Un seul point qui tire la droite", "One point that pulls the line")}
          keep={guessed.outlier ? tr("une erreur élevée au carré pèse très lourd : un point hors norme incline toute la droite. On le vérifie, puis on le retire ou on le garde en le sachant.", "a squared error weighs a lot: an outlier tilts the whole line. Check it, then remove it or keep it knowingly.") : undefined}>
          <p>{tr(`Un 25e point, très bas, rejoint les ${LINE.n} autres, à l’extrémité droite du nuage.`, `A 25th point, very low, joins the other ${LINE.n}, at the right end of the cloud.`)}</p>
          <Quiz question={tr(`Sans lui, la pente vaut ${num(withoutPoint.b)}. Avec lui, elle va…`, `Without it, the slope is ${num(withoutPoint.b)}. With it, it will…`)}
            options={[tr("rester presque la même", "stay almost the same"), tr("baisser d’environ un tiers", "drop by about a third"), tr("baisser de plus de moitié", "drop by more than half")]}
            right={rightOutlier}
            onAnswer={() => guess("outlier")}
            why={tr(`Elle passe de ${num(withoutPoint.b)} à ${num(withPoint.b)}, soit ${percent(fall)} de moins, à cause d’un seul point sur ${LINE.n + 1}.`, `It goes from ${num(withoutPoint.b)} to ${num(withPoint.b)}, ${percent(fall)} lower, because of a single point out of ${LINE.n + 1}.`)} />
          <Do>
            <Choice question={DROP_Q} value={drop} options={DROP_OPTIONS} onChange={setDrop} />
            <Slider question={HEIGHT_Q} value={height} output={num(height, 1)} min={-1.9} max={1.9} step={0.1} ends={[tr("très bas", "very low"), tr("très haut", "very high")]} onChange={setHeight} />
          </Do>
          <See>{drop
            ? tr(`Sans le point, la pente est ${num(outlier.fit.b)} : celle des autres points.`, `Without the point, the slope is ${num(outlier.fit.b)}: that of the other points.`)
            : tr(`Avec le point à ${num(height, 1)}, la pente est ${num(outlier.fit.b)}, contre ${num(withoutPoint.b)} sans lui.`, `With the point at ${num(height, 1)}, the slope is ${num(outlier.fit.b)}, against ${num(withoutPoint.b)} without it.`)}</See>
        </Step>

        <Step title={tr("Une relation que la droite ne voit pas", "A relationship the line cannot see")}
          keep={guessed.bell ? tr("R² ne dit pas si la relation est forte, seulement si une droite la reproduit. Regardez le nuage avant de lire le chiffre.", "R² does not say whether the relationship is strong, only whether a line reproduces it. Look at the cloud before reading the figure.") : undefined}>
          <p>{tr("Ici y dépend presque entièrement de x, mais en cloche : haut aux deux bouts, bas au milieu.", "Here y depends almost entirely on x, but as a bell: high at both ends, low in the middle.")}</p>
          <Quiz question={tr("On ajuste une droite de y sur x. R², la part des variations de y que la droite reproduit, vaudra…", "A line of y on x is fitted. R², the share of the variation in y that the line reproduces, will be…")}
            options={[tr("plus de 0,8", "above 0.8"), tr("autour de 0,5", "around 0.5"), tr("presque 0", "almost 0")]}
            right={rightBell}
            onAnswer={() => { guess("bell"); setSquare(true); }}
            why={tr(`R² = ${num(tidy(bell.r2), 2)} et la pente ${num(bell.b)} : la droite ne voit rien. En expliquant y par x², R² monte à ${num(bellFixed.r2, 2)}.`, `R² = ${num(tidy(bell.r2), 2)} and the slope ${num(bell.b)}: the line sees nothing. Explaining y with x², R² climbs to ${num(bellFixed.r2, 2)}.`)} />
          <Do>
            <Choice question={SQUARE_Q} value={square} options={SQUARE_OPTIONS} onChange={setSquare} />
          </Do>
          <See>{square
            ? tr(`Sur x², la droite reproduit ${percent(curved.fit.r2)} des variations de y (R² = ${num(curved.fit.r2, 2)}). Le modèle reste linéaire en ses coefficients.`, `On x², the line reproduces ${percent(curved.fit.r2)} of the variation in y (R² = ${num(curved.fit.r2, 2)}). The model stays linear in its coefficients.`)
            : tr(`Sur x, la droite reproduit ${percent(curved.fit.r2)} des variations de y (R² = ${num(tidy(curved.fit.r2), 2)}) : presque rien.`, `On x, the line reproduces ${percent(curved.fit.r2)} of the variation in y (R² = ${num(tidy(curved.fit.r2), 2)}): almost nothing.`)}</See>
        </Step>

        <Step title={tr("Deux séries qui montent ensemble", "Two series that rise together")}
          keep={guessed.walk ? tr("sur deux séries qui dérivent, la régression voit un lien là où il n’y en a pas. Régressez les variations, pas les niveaux.", "on two series that drift, the regression sees a link where there is none. Regress the changes, not the levels.") : undefined}>
          <p>{tr("Deux marches aléatoires, indépendantes l’une de l’autre par construction, observées aux mêmes 60 dates. Une pente est jugée significative quand |t| dépasse 1,96.", "Two random walks, independent of each other by construction, observed at the same 60 dates. A slope is judged significant when |t| exceeds 1.96.")}</p>
          <Quiz question={tr("Sur 1 000 paires de séries indépendantes de ce genre, dans quelle part des cas la pente paraît-elle significative ?", "Across 1,000 pairs of independent series like these, in what share of cases does the slope look significant?")}
            options={[tr("environ 5 %", "about 5%"), tr("environ 20 %", "about 20%"), tr("plus de la moitié", "more than half")]}
            right={rightWalk}
            onAnswer={() => { guess("walk"); setChanges(true); }}
            why={tr(`Dans ${percent(walks)} des cas, contre ${percent(noises)} pour des bruits indépendants. Sur celles de la figure : t = ${num(walk.b / walk.se, 1)} et R² = ${num(walk.r2, 2)}.`, `In ${percent(walks)} of cases, against ${percent(noises)} for independent noise. On the ones in the chart: t = ${num(walk.b / walk.se, 1)} and R² = ${num(walk.r2, 2)}.`)} />
          <Do>
            <Choice question={CHANGES_Q} value={changes} options={CHANGES_OPTIONS} onChange={setChanges} />
          </Do>
          <See>{changes
            ? tr(`Sur les variations, t = ${num(tStat, 1)} et R² = ${num(tidy(series.fit.r2), 2)} : plus aucun lien apparent, comme il se doit.`, `On the changes, t = ${num(tStat, 1)} and R² = ${num(tidy(series.fit.r2), 2)}: no apparent link anymore, as it should be.`)
            : tr(`Sur les niveaux, t = ${num(tStat, 1)} et R² = ${num(series.fit.r2, 2)} : un lien net, qui n’existe pas.`, `On the levels, t = ${num(tStat, 1)} and R² = ${num(series.fit.r2, 2)}: a clear link, which does not exist.`)}</See>
        </Step>

        <Step title={tr("Un bruit qui grandit avec x", "Noise that grows with x")}
          keep={guessed.funnel ? tr("quand le bruit n’a pas la même variance partout, les erreurs types classiques sont trop optimistes : publiez celles de White, ou de Newey–West.", "when the noise does not have the same variance everywhere, classical standard errors are too optimistic: report White’s, or Newey–West.") : undefined}>
          <p>{tr("La pente est toujours celle qu’on attend, mais le bruit est faible au centre et fort aux extrémités. La droite n’en est pas changée ; l’erreur type de la pente, si.", "The slope is still the one expected, but the noise is weak at the center and strong at the ends. The line is not changed; the standard error of the slope is.")}</p>
          <Quiz question={tr("On construit l’intervalle à 95 % de la pente avec l’erreur type classique. Sur 1 000 tirages, il rate la vraie pente dans…", "The 95% interval of the slope is built with the classical standard error. Across 1,000 draws, it misses the true slope in…")}
            options={[tr("environ 5 % des cas, comme annoncé", "about 5% of cases, as announced"), tr("environ 20 % des cas", "about 20% of cases"), tr("plus de la moitié des cas", "more than half of the cases")]}
            right={rightFunnel}
            onAnswer={() => { guess("funnel"); setRobust(true); }}
            why={tr(`Dans ${percent(misses.classic)} des cas, au lieu de 5 %. Avec l’erreur type de White : ${percent(misses.white)}.`, `In ${percent(misses.classic)} of cases, instead of 5%. With White’s standard error: ${percent(misses.white)}.`)} />
          <Do>
            <Choice question={ROBUST_Q} value={robust} options={ROBUST_OPTIONS} onChange={setRobust} />
          </Do>
          <See>{tr(`Erreur type ${robust ? "de White" : "classique"} : ${num(robust ? funnel.seWhite : funnel.se)}. L’intervalle à 95 % rate la vraie pente dans ${percent(robust ? misses.white : misses.classic)} des tirages.`, `${robust ? "White’s" : "Classical"} standard error: ${num(robust ? funnel.seWhite : funnel.se)}. The 95% interval misses the true slope in ${percent(robust ? misses.white : misses.classic)} of the draws.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Vous ajustez la droite des moindres carrés sur ces points, puis vous additionnez tous les résidus (y − α̂ − β̂x). Que vaut la somme ?", "You fit the least squares line on these points, then add up all the residuals (y − α̂ − β̂x). What does the sum come to?"),
          options: [tr("Zéro", "Zero"), tr("La perte minimale", "The minimum loss")], right: 0,
          why: tr(`${near(POINTS.reduce((s, p) => s + p.y - BEST.a - BEST.b * p.x, 0))} : α̂ est choisi pour que la droite passe par le point moyen (${num(BEST.xMean)} ; ${num(BEST.yMean)}). Ce sont les carrés qui valent la perte minimale (${num(FLOOR)} en moyenne).`, `${near(POINTS.reduce((s, p) => s + p.y - BEST.a - BEST.b * p.x, 0))}: α̂ is chosen so that the line goes through the mean point (${num(BEST.xMean)}; ${num(BEST.yMean)}). It is the squares that make the minimum loss (${num(FLOOR)} on average).`),
        },
        {
          question: tr(`Sur ces points, R² = ${num(BEST.r2, 2)}. Que mesure ce nombre ?`, `On these points, R² = ${num(BEST.r2, 2)}. What does this number measure?`),
          options: [tr("La part des variations de y que la droite reproduit", "The share of the variation in y that the line reproduces"), tr("La probabilité que la droite soit la bonne", "The probability that the line is the right one")], right: 0,
          why: tr(`1 − ${num(BEST.ssr)} / ${num(BEST.sst)} = ${num(BEST.r2, 2)} : ${percent(BEST.r2)} des variations de y sont reproduites. Sur la cloche, la droite en reproduisait ${percent(tidy(bell.r2))}, alors que x déterminait y.`, `1 − ${num(BEST.ssr)} / ${num(BEST.sst)} = ${num(BEST.r2, 2)}: ${percent(BEST.r2)} of the variation in y is reproduced. On the bell, the line reproduced ${percent(tidy(bell.r2))}, although x determined y.`),
        },
        {
          question: tr(`Vous régressez le niveau d’une série qui dérive sur le niveau d’une autre, et vous obtenez t = ${num(walk.b / walk.se, 1)}. Y croire ?`, `You regress the level of a drifting series on the level of another, and get t = ${num(walk.b / walk.se, 1)}. Believe it?`),
          options: [tr("Oui : |t| dépasse largement 1,96", "Yes: |t| far exceeds 1.96"), tr("Non : régressez d’abord les variations", "No: regress the changes first")], right: 1,
          why: tr(`Deux séries indépendantes de ce genre paraissent liées dans ${percent(walks)} des cas. Sur les variations de la figure, t tombe à ${num(lineRun("walk", { ...base, changes: true }).fit.b / lineRun("walk", { ...base, changes: true }).fit.se, 1)}.`, `Two independent series like these look related in ${percent(walks)} of cases. On the changes in the chart, t falls to ${num(lineRun("walk", { ...base, changes: true }).fit.b / lineRun("walk", { ...base, changes: true }).fit.se, 1)}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("La meilleure droite minimise la moyenne des erreurs au carré : une formule exacte, sans tâtonner.", "The best line minimizes the mean of the squared errors: an exact formula, no trial and error.")}</li>
          <li>{tr("À l’optimum, les résidus ont une somme nulle et ne sont plus corrélés avec x.", "At the optimum, the residuals sum to zero and are no longer correlated with x.")}</li>
          <li>{tr("R² mesure la part des variations de y que la droite reproduit, pas la qualité du modèle : regardez le nuage avant le chiffre.", "R² measures the share of the variation in y that the line reproduces, not how good the model is: look at the cloud before the figure.")}</li>
          <li>{tr("Un point hors norme incline la droite ; deux séries qui dérivent paraissent liées ; un bruit inégal rend les erreurs types classiques trop optimistes.", "An outlier tilts the line; two drifting series look related; unequal noise makes classical standard errors too optimistic.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots, la formule en direct, et le calcul refait à la main", "The idea in words, the formula live, and the calculation redone by hand")}</summary>
          <Deeper points={POINTS} line={line} />
        </details>
      </div>
    </>
  );
}
