import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { CloudPlot, LoadingsPlot, MonthPlot } from "../../components/lab/pcaCharts";
import { AMBER, CORAL, LOADING_COLORS, SKY } from "../../components/lab/view";
import {
  analysed, chosen, curveData, CLOUD_SEED, CURVE_SEED, monthError, monthRange, sharesOn, shapiest, USUAL,
} from "../../lib/challenges/pca";
import { planePca, rateCloud, rebuild, rebuildError, varianceAlong } from "../../lib/demos/pca";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { angleReading, componentsReading } from "../../lib/readings";
import { Deeper } from "./Deeper";

const percent = (v: number, digits = 1) => percentOf(v, digits);
const degrees = (v: number) => `${num(v, 0)}°`;

/** The share of variance the reader wants to keep, in the lesson's question. */
const WANTED = 0.95;

/** How many times the weights of a component change sign along the curve: 0 for the level, 1 for the slope, 2 for the curvature. */
const crossings = (weights: number[]): number => weights.reduce((t, w, j) => (j > 0 && w * weights[j - 1] < 0 ? t + 1 : t), 0);

/** The lesson of the principal components: the direction of greatest variance, a whole curve in three numbers, what the weights say, and what breaks them. */
export function PcaLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [angle, setAngle] = useState(16);
  const [kept, setKept] = useState(1);
  const [mixed, setMixed] = useState(false);
  const [standard, setStandard] = useState(false);
  const [tried, setTried] = useState(false);

  const raw = useMemo(() => rateCloud(CLOUD_SEED), []);
  const plane = useMemo(() => planePca(raw), [raw]);
  const reach = Math.max(100, ...raw.map((p) => Math.abs(p[1]) * 1.08));
  const names: [string, string] = [tr("variation du 2 ans (pb)", "2-year change (bp)"), tr("variation du 10 ans (pb)", "10-year change (bp)")];
  const total = plane.a + plane.d;

  const sets = useMemo(() => curveData(CURVE_SEED), []);
  const { rows, model } = useMemo(() => chosen(sets, USUAL), [sets]);
  const month = useMemo(() => shapiest(model, rows), [model, rows]);
  const shares = useMemo(() => sharesOn(model, rows), [model, rows]);
  const actual = rows[month];
  const rebuilt = rebuild(model, actual, kept);
  const range = monthRange(actual, false);
  const overall = useMemo(() => rebuildError(model, rows, kept), [model, rows, kept]);
  const typical = Math.sqrt(model.values.reduce((t, v) => t + v, 0) / model.values.length);
  const keptShare = shares.slice(0, kept).reduce((t, v) => t + v, 0);

  // The questions are answered from the data on screen.
  const bestAngle = Math.round(plane.angle);
  const angleChoices = [...new Set([0, 90, 135, bestAngle])].sort((a, b) => a - b);
  const enough = shares.reduce<{ sum: number; found: number }>((t, v, k) => {
    const sum = t.sum + v;
    return { sum, found: t.found === 0 && sum >= WANTED ? k + 1 : t.found };
  }, { sum: 0, found: 0 }).found;
  const countChoices = [...new Set([1, 2, 3, 4, enough])].sort((a, b) => a - b);
  const bends = model.vectors.slice(0, 3).map(crossings);
  const meaning = [tr("le niveau de la courbe", "the level of the curve"), tr("sa pente", "its slope"), tr("sa courbure", "its curvature")];

  const mixedRun = planePca(analysed(raw, true, false));
  const fairRun = planePca(analysed(raw, true, true));
  const shown = analysed(raw, mixed, standard);
  const unitPlane = planePca(shown);
  const unitReach = standard ? 3.5 : Math.max(100, ...shown.map((p) => Math.abs(p[1]) * 1.08));
  const unitNames: [string, string] = standard
    ? [tr("2 ans (écarts-types)", "2-year (standard deviations)"), tr("10 ans (écarts-types)", "10-year (standard deviations)")]
    : [mixed ? tr("variation du 2 ans (%)", "2-year change (%)") : names[0], names[1]];
  const mixedLands = [plane.angle, 0, 90].reduce((a, b) => (Math.abs(b - mixedRun.angle) < Math.abs(a - mixedRun.angle) ? b : a));

  const stage = (active: number) => {
    if (active === 2) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("composantes gardées", "components kept")} <b>{kept}</b> / 30</span>
            <span>{tr("variance gardée", "variance kept")} <b>{percent(keptShare)}</b></span>
            <span>{tr("erreur ce mois-ci", "error this month")} <b>{num(monthError(actual, rebuilt), 1)} {tr("pb", "bp")}</b></span>
          </div>
          <div className="panel">
            <MonthPlot actual={actual} rebuilt={rebuilt} low={range.low} high={range.high} />
          </div>
          <div className="legend">
            <span><i style={{ background: SKY }} /><b>{tr(`variations du mois ${month + 1} (pb)`, `changes in month ${month + 1} (bp)`)}</b></span>
            <span><i style={{ background: CORAL }} /><b>{tr(`reconstruite avec ${kept} composante${kept > 1 ? "s" : ""}`, `rebuilt with ${kept} component${kept === 1 ? "" : "s"}`)}</b></span>
          </div>
        </>
      );
    }
    if (active === 3) {
      return (
        <>
          <div className="panel">
            <LoadingsPlot vectors={model.vectors} kept={3} />
          </div>
          <div className="legend">
            {[tr("PC1 : niveau", "PC1: level"), tr("PC2 : pente", "PC2: slope"), tr("PC3 : courbure", "PC3: curvature")].map((name, k) => (
              <span key={name}><i style={{ background: LOADING_COLORS[k] }} /><b>{name}</b></span>
            ))}
          </div>
        </>
      );
    }
    const units = active >= 4;
    return (
      <>
        <div className="lesson-readout">
          {units ? (
            <>
              <span>{tr("angle de PC1", "PC1 angle")} <b>{degrees(unitPlane.angle)}</b></span>
              <span>{tr("part de PC1", "PC1 share")} <b>{percent(unitPlane.share)}</b></span>
            </>
          ) : (
            <>
              <span>{tr("direction", "direction")} <b>{degrees(angle)}</b></span>
              <span>{tr("variance le long", "variance along")} <b>{num(varianceAlong(plane, angle), 0)}</b></span>
              <span>{tr("part de la variance totale", "share of total variance")} <b>{percent(varianceAlong(plane, angle) / total)}</b></span>
            </>
          )}
        </div>
        <div className="panel">
          {units
            ? <CloudPlot points={shown} mean={unitPlane.mean} angle={unitPlane.angle} first={unitPlane.angle} reach={unitReach} names={unitNames} />
            : <CloudPlot points={raw} mean={plane.mean} angle={angle} first={plane.angle} reach={reach} names={names} onTurn={(d) => setAngle(Math.round(d / 3) * 3)} />}
        </div>
        <div className="legend">
          <span><i style={{ background: SKY }} /><b>{tr("un mois", "one month")}</b></span>
          <span><i style={{ background: AMBER }} /><b>{units ? tr("PC1 et projections", "PC1 and projections") : tr("direction choisie et projections", "chosen direction and projections")}</b></span>
          {!units && <span><i style={{ background: CORAL }} /><b>{tr("PC1 (pointillés)", "PC1 (dashed)")}</b></span>}
        </div>
      </>
    );
  };

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Deux taux qui bougent ensemble", "Two rates that move together")}
          keep={tr("quand des variables bougent ensemble, elles répètent la même information : on cherche la direction où les données varient le plus.", "when variables move together, they repeat the same information: look for the direction along which the data vary the most.")}>
          <p>{tr("Chaque point est un mois : de combien le taux à 2 ans et le taux à 10 ans ont bougé. Ils montent et descendent ensemble, le nuage est allongé. On projette tous les points sur une droite et on regarde combien ces projections varient.",
            "Each point is a month: how much the 2-year and the 10-year rates moved. They rise and fall together, so the cloud is stretched. You project every point onto a line and look at how much those projections vary.")}</p>
          <Do>
            <Slider question={tr("Dans quelle direction regarder ?", "Which direction to look along?")} value={angle} output={degrees(angle)} min={0} max={180} step={3}
              ends={[tr("2 ans seul", "2-year only"), "180°"]} onChange={setAngle} />
            <p className="muted small-text">{tr("Vous pouvez aussi tourner la droite ambre en la glissant.", "You can also turn the amber line by dragging it.")}</p>
          </Do>
          <See>{tr(`À ${degrees(angle)}, les projections portent ${percent(varianceAlong(plane, angle) / total)} de la variance totale (${num(varianceAlong(plane, angle), 0)} sur ${num(total, 0)} pb²).`,
            `At ${degrees(angle)}, the projections carry ${percent(varianceAlong(plane, angle) / total)} of the total variance (${num(varianceAlong(plane, angle), 0)} out of ${num(total, 0)} bp²).`)}</See>
        </Step>

        <Step title={tr("La meilleure direction", "The best direction")}
          keep={tried ? tr("la première composante, PC1, est la direction de plus grande variance ; PC2 est la meilleure direction perpendiculaire, et ainsi de suite.", "the first component, PC1, is the direction of greatest variance; PC2 is the best perpendicular direction, and so on.") : undefined}>
          <Quiz question={tr("Où la variance des projections est-elle la plus grande ?", "Where is the variance of the projections the greatest?")}
            options={angleChoices.map((a) => (a === 0 ? tr("à 0° : le 2 ans seul", "at 0°: the 2-year alone") : a === 90 ? tr("à 90° : le 10 ans seul", "at 90°: the 10-year alone") : tr(`à ${degrees(a)}`, `at ${degrees(a)}`)))}
            right={angleChoices.indexOf(bestAngle)}
            onAnswer={() => { setTried(true); setAngle(Math.round(plane.angle / 3) * 3); }}
            why={tr(`À 0°, la variance vaut ${num(varianceAlong(plane, 0), 0)} ; à 90°, ${num(varianceAlong(plane, 90), 0)} ; à ${degrees(bestAngle)}, ${num(plane.big, 0)}, le maximum, la plus grande valeur propre de la matrice de covariance.`,
              `At 0°, the variance is ${num(varianceAlong(plane, 0), 0)}; at 90°, ${num(varianceAlong(plane, 90), 0)}; at ${degrees(bestAngle)}, ${num(plane.big, 0)}, the maximum, the largest eigenvalue of the covariance matrix.`)} />
          <Do>
            <div className="row">
              <button type="button" className="btn" onClick={() => { setTried(true); setAngle(Math.round(plane.angle / 3) * 3); }}>{tr("Aller sur PC1", "Go to PC1")}</button>
              <button type="button" className="btn" onClick={() => setAngle(Math.round((plane.angle + 90) / 3) * 3 % 180)}>{tr("Aller sur PC2", "Go to PC2")}</button>
            </div>
          </Do>
          <See>{angleReading(varianceAlong(plane, angle) / total, plane.share, 1 - plane.share)}{tr(` PC1 porte ${percent(plane.share)} de la variance, PC2 ${percent(1 - plane.share)}.`, ` PC1 carries ${percent(plane.share)} of the variance, PC2 ${percent(1 - plane.share)}.`)}</See>
        </Step>

        <Step title={tr("Trente taux, quelques nombres", "Thirty rates, a few numbers")}
          keep={tr("on garde les premières composantes et on laisse les autres : la courbe est reconstruite à partir de quelques scores, avec une petite erreur.", "keep the first components and drop the rest: the curve is rebuilt from a few scores, with a small error.")}>
          <p>{tr("Une courbe de taux, c’est trente maturités, donc trente nombres par mois. Mais ils bougent ensemble : quelques composantes suffisent. Le mois affiché est celui que le niveau seul reconstruit le plus mal.",
            "A yield curve is thirty maturities, so thirty numbers a month. But they move together: a few components are enough. The month shown is the one the level alone rebuilds the worst.")}</p>
          <Do>
            <Slider question={tr("Combien de composantes garder ?", "How many components to keep?")} value={kept} min={0} max={8} ends={[tr("la moyenne seule", "the mean only"), "8"]} onChange={setKept} />
          </Do>
          <See>{componentsReading(kept, overall, typical, false)}{tr(` Variance gardée : ${percent(keptShare)}.`, ` Variance kept: ${percent(keptShare)}.`)}</See>
          <Quiz question={tr(`Combien de composantes faut-il pour garder au moins ${percent(WANTED, 0)} de la variance ?`, `How many components does it take to keep at least ${percent(WANTED, 0)} of the variance?`)}
            options={countChoices.map((c) => tr(`${c} composante${c > 1 ? "s" : ""}`, `${c} component${c > 1 ? "s" : ""}`))}
            right={countChoices.indexOf(enough)}
            onAnswer={() => setKept(enough)}
            why={tr(`En cumulé, ${percent(shares.slice(0, enough - 1).reduce((t, v) => t + v, 0))} avec ${enough - 1}, puis ${percent(shares.slice(0, enough).reduce((t, v) => t + v, 0))} avec ${enough}. Rien n’impose ${percent(WANTED, 0)} : c’est un jugement, on s’arrête avant que les barres deviennent plates.`,
              `Cumulated, ${percent(shares.slice(0, enough - 1).reduce((t, v) => t + v, 0))} with ${enough - 1}, then ${percent(shares.slice(0, enough).reduce((t, v) => t + v, 0))} with ${enough}. Nothing requires ${percent(WANTED, 0)}: it is a judgment call, you stop before the bars go flat.`)} />
        </Step>

        <Step title={tr("Lire les composantes", "Reading the components")}
          keep={tr("les poids disent ce que fait chaque composante : sur une courbe de taux, le niveau, la pente et la courbure.", "the weights say what each component does: on a yield curve, the level, the slope and the curvature.")}>
          <p>{tr("Chaque composante donne un poids à chaque maturité. Regardez combien de fois chaque courbe traverse zéro : cela dit ce qu’elle décrit.", "Each component gives a weight to every maturity. Look at how many times each curve crosses zero: that tells what it describes.")}</p>
          <Quiz question={tr("PC1 a tous ses poids du même signe. Que décrit-elle ?", "PC1 has all its weights of the same sign. What does it describe?")}
            options={meaning.map((m) => m)} right={bends[0]}
            why={tr(`Le signe de ses poids ne change jamais (${bends[0]} fois) : toute la courbe monte ou descend ensemble, c’est le niveau.`, `The sign of its weights never changes (${bends[0]} times): the whole curve rises or falls together, that is the level.`)} />
          <See>{tr(`Les poids de PC1 changent de signe ${bends[0]} fois, ceux de PC2 ${bends[1]} fois, ceux de PC3 ${bends[2]} fois : le niveau, la pente, la courbure.`,
            `The weights of PC1 change sign ${bends[0]} times, those of PC2 ${bends[1]} times, those of PC3 ${bends[2]} times: the level, the slope, the curvature.`)}</See>
        </Step>

        <Step title={tr("Quand l’ACP se trompe", "When PCA goes wrong")}
          keep={tr("la direction de plus grande variance dépend de l’unité : standardisez avant de comparer des variables différentes.", "the direction of greatest variance depends on the unit: standardize before comparing different variables.")}>
          <p>{tr("Remettons le taux à 2 ans en pourcentage au lieu de points de base. Ses nombres deviennent cent fois plus petits, donc sa variance aussi.", "Let’s put the 2-year rate back in percent instead of basis points. Its numbers become a hundred times smaller, and so does its variance.")}</p>
          <Quiz question={tr("Le taux à 2 ans passe en %. Que devient la direction de PC1 ?", "The 2-year rate switches to %. What becomes of the direction of PC1?")}
            options={[tr(`elle reste à ${degrees(plane.angle)}`, `it stays at ${degrees(plane.angle)}`), tr("elle se couche sur le 2 ans (0°)", "it lies down along the 2-year (0°)"), tr("elle se couche sur le 10 ans (90°)", "it lies down along the 10-year (90°)")]}
            right={[plane.angle, 0, 90].indexOf(mixedLands)}
            onAnswer={() => { setMixed(true); setStandard(false); }}
            why={tr(`PC1 passe de ${degrees(plane.angle)} à ${degrees(mixedRun.angle)} et « explique » ${percent(mixedRun.share)} : l’unité décide seule. Standardisées, les mêmes données donnent ${degrees(fairRun.angle)}.`,
              `PC1 goes from ${degrees(plane.angle)} to ${degrees(mixedRun.angle)} and “explains” ${percent(mixedRun.share)}: the unit alone decides. Standardized, the same data give ${degrees(fairRun.angle)}.`)} />
          <Do>
            <Choice question={tr("Quelle unité pour le taux à 2 ans ?", "Which unit for the 2-year rate?")} value={mixed} options={[[false, tr("points de base", "basis points")], [true, "%"]]} onChange={setMixed} />
            <Choice question={tr("Brutes ou standardisées ?", "Raw or standardized?")} value={standard} options={[[false, tr("brutes", "raw")], [true, tr("standardisées", "standardized")]]} onChange={setStandard} />
          </Do>
          <See>{tr(`PC1 est à ${degrees(unitPlane.angle)} et porte ${percent(unitPlane.share)} de la variance.`, `PC1 is at ${degrees(unitPlane.angle)} and carries ${percent(unitPlane.share)} of the variance.`)}{mixed && !standard && tr(" Le 10 ans écrase le 2 ans : la direction ne dit plus rien des deux taux ensemble.", " The 10-year crushes the 2-year: the direction no longer says anything about the two rates together.")}{standard && tr(" Les deux taux comptent à égalité.", " Both rates count equally.")}</See>
        </Step>

        <Step title={tr("Et avec de vraies données ?", "And with real data?")}>
          <p>{tr("L’atelier prend une courbe de trente maturités et la reconstruit, et les défis cassent l’analyse : un mois de crise, des niveaux au lieu des variations, d’anciens poids sur une nouvelle époque.", "The workshop takes a thirty-maturity curve and rebuilds it, and the challenges break the analysis: a crisis month, levels instead of changes, old weights on a new era.")}</p>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Les poids d’une composante ont une somme des carrés égale à 1. Pourquoi ?", "The weights of a component have a sum of squares equal to 1. Why?"),
          options: [tr("Sinon on gonflerait la variance à volonté", "Otherwise you could inflate the variance at will"), tr("Pour que les composantes soient indépendantes", "So that the components are independent")], right: 0,
          why: tr("Multiplier les poids par 10 multiplierait la variance des projections par 100 : sans cette règle, il n’y aurait pas de plus grande direction.", "Multiplying the weights by 10 would multiply the variance of the projections by 100: without that rule, there would be no greatest direction."),
        },
        {
          question: tr("On analyse les niveaux des taux plutôt que leurs variations. Que trouve PC1 ?", "You analyze the levels of the rates rather than their changes. What does PC1 find?"),
          options: [tr("La forme de la courbe", "The shape of the curve"), tr("Surtout le passage du temps, la dérive des taux", "Mostly the passing of time, the drift of the rates")], right: 1,
          why: tr("Les niveaux dérivent ensemble sur des années : PC1 suit cette dérive, pas un mouvement de la courbe. On travaille sur les variations.", "Levels drift together over years: PC1 follows that drift, not a movement of the curve. You work on changes."),
        },
        {
          question: tr("Des poids appris sur une époque, une courbe d’une autre époque. Que faire ?", "Weights learned in one era, a curve from another era. What to do?"),
          options: [tr("Les réestimer : les poids appartiennent à une époque", "Re-estimate them: the weights belong to an era"), tr("Les garder : ils sont universels", "Keep them: they are universal")], right: 0,
          why: tr("Quand la structure des mouvements change, d’anciens poids reconstruisent mal : l’erreur est bien plus grande qu’avec des poids réestimés.", "When the structure of the movements changes, old weights rebuild badly: the error is much larger than with re-estimated weights."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("L’ACP cherche la direction où les données varient le plus, puis la meilleure direction perpendiculaire, et ainsi de suite.", "PCA looks for the direction where the data vary the most, then the best perpendicular direction, and so on.")}</li>
          <li>{tr("Sur une courbe de taux, trois composantes se lisent : le niveau, la pente et la courbure ; quelques-unes suffisent à la reconstruire.", "On a yield curve, three components can be read: the level, the slope and the curvature; a few are enough to rebuild it.")}</li>
          <li>{tr("Standardisez avant de comparer des unités différentes, travaillez sur des variations, et réestimez les poids quand l’époque change.", "Standardize before comparing different units, work on changes, and re-estimate the weights when the era changes.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct et le calcul à la main", "The idea in plain words, the formula live and the calculation by hand")}</summary>
          <Deeper plane={plane} angle={angle} model={model} actual={actual} month={month} kept={kept} sets={sets} />
        </details>
      </div>
    </>
  );
}
