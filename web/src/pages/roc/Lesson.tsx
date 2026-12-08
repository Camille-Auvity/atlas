import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Slider } from "../../components/lab/Controls";
import { CostChart, RocChart } from "../../components/lab/rocCharts";
import { COSTS, LEAK, TEST_SIZES, testSamples } from "../../lib/challenges/roc";
import { auc, cheapest, clients, costThreshold, countsAt, POPULATION, rankAuc, rocCurve, scored, SEPARATION, totalCost } from "../../lib/demos/roc";
import { num } from "../../lib/format";
import { rankingReading, thresholdCostReading } from "../../lib/readings";
import { LOCALE, tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { grouped, MISSED, OPENING_THRESHOLD, percent, RATIO_ENDS, RATIO_Q, ratioOutput, SEPARATION_ENDS, SEPARATION_Q, spread, TARGET_RECALL, TEST_SIZE_ENDS, TEST_SIZE_Q, THRESHOLD_ENDS, THRESHOLD_Q } from "./settings";
import { RocLegend } from "./views";

const BIG_TEST = 400;
const round = (v: number) => Math.round(v * 100) / 100;

/** The lesson of the ROC curve and the AUC: one point per threshold, the AUC as a probability, the threshold from the costs, the AUC on a small test. */
export function RocLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [separation, setSeparation] = useState(SEPARATION.start);
  const [threshold, setThreshold] = useState(OPENING_THRESHOLD);
  const [ratio, setRatio] = useState(MISSED);
  const [testSize, setTestSize] = useState(TEST_SIZES.min);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  const obs = useMemo(() => clients(POPULATION.seed, POPULATION.n, SEPARATION.start, POPULATION.rate), []);
  const base = useMemo(() => scored(obs), [obs]);
  const curve = useMemo(() => rocCurve(base), [base]);
  const area = useMemo(() => auc(curve), [curve]);
  const leaked = useMemo(() => scored(obs.map((o) => ({ s: o.s + LEAK * o.y, y: o.y }))), [obs]);
  // Step 2 pulls the two groups together or apart; every other step keeps the clients of the fiche.
  const varied = useMemo(() => scored(clients(POPULATION.seed, POPULATION.n, separation, POPULATION.rate)), [separation]);
  const variedCurve = useMemo(() => rocCurve(varied), [varied]);
  const variedArea = auc(variedCurve);
  const variedPairs = rankAuc(varied);
  const cheap = useMemo(() => cheapest(base, ratio, COSTS.refused), [base, ratio]);
  const samples = useMemo(() => testSamples(testSize), [testSize]);
  const sampleCurves = useMemo(() => samples.map(rocCurve), [samples]);
  const sampleSpread = useMemo(() => spread(samples.map(rankAuc)), [samples]);

  // Every answer below is read from the simulated clients, not written down.
  const opening = countsAt(base, OPENING_THRESHOLD);
  const eighty = curve.find((p) => p.tpr >= TARGET_RECALL) ?? curve[curve.length - 1];
  const rightEighty = eighty.fpr > 0.4 ? 2 : eighty.fpr > 0.2 ? 1 : 0;
  const defaults = opening.tp + opening.fn;
  const pairs = defaults * (base.length - defaults);
  const rule = costThreshold(MISSED, COSTS.refused);
  const atRule = countsAt(base, round(rule));
  const cheapest5 = cheapest(base, MISSED, COSTS.refused);
  const costOpening = totalCost(opening, MISSED, COSTS.refused);
  const costRule = totalCost(atRule, MISSED, COSTS.refused);
  const small = spread(testSamples(TEST_SIZES.min).map(rankAuc));
  const big = spread(testSamples(BIG_TEST).map(rankAuc));
  const shrink = small.sd / big.sd;
  const rightShrink = shrink > 2 ? 1 : 0;
  const tenRule = costThreshold(10, COSTS.refused);
  const atTen = countsAt(base, round(tenRule));

  const at = countsAt(base, threshold);
  const cost = totalCost(at, ratio, COSTS.refused);
  const ruleNow = costThreshold(ratio, COSTS.refused);

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("défauts détectés", "defaults caught")} <b>{percent(at.recall)}</b></span>
          <span>{tr("bons clients refusés", "good clients turned away")} <b>{percent(at.falsePositiveRate)}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>AUC <b>{num(variedArea, 3)}</b></span>
          <span>{tr("paires bien classées", "pairs ranked correctly")} <b>{percent(variedPairs)}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("coût total", "total cost")} <b>{grouped(cost)}</b></span>
          <span>{tr("coût minimal", "minimum cost")} <b>{grouped(cheap.cost)}</b></span>
          <span>{tr("seuil des coûts", "cost threshold")} <b>{num(ruleNow, 2)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr(`AUC sur ${samples.length} échantillons`, `AUC on ${samples.length} samples`)} <b>{num(sampleSpread.low, 2)} – {num(sampleSpread.high, 2)}</b></span>
        <span>{tr("écart-type", "standard deviation")} <b>{num(sampleSpread.sd, 3)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && (
        <>
          <RocChart main={curve} dot={{ fpr: at.falsePositiveRate, tpr: at.recall }} />
          <RocLegend />
        </>
      )}
      {active === 1 && (
        <>
          <RocChart main={variedCurve} />
          <RocLegend dot={false} />
        </>
      )}
      {active === 2 && (
        <>
          <CostChart clients={base} missed={ratio} refused={COSTS.refused} threshold={threshold} rule={ruleNow} onSelect={setThreshold} />
          <p className="muted small-text">{tr("Cliquez sur le graphique pour choisir le seuil.", "Click on the chart to choose the threshold.")}</p>
        </>
      )}
      {active >= 3 && (
        <>
          <RocChart main={curve} others={sampleCurves} />
          <RocLegend others dot={false} />
        </>
      )}
    </>
  );

  const thresholdSlider = <Slider question={THRESHOLD_Q} value={threshold} output={num(threshold, 2)} min={0.02} max={0.98} step={0.01} ends={THRESHOLD_ENDS} onChange={setThreshold} />;

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Un point par seuil", "One point per threshold")}
          keep={guessed.point ? tr("chaque seuil donne un point de la courbe ROC : en baissant le seuil, on détecte plus de défauts mais on refuse plus de bons clients.", "each threshold gives one point of the ROC curve: lowering the threshold catches more defaults but turns away more good clients.") : undefined}>
          <p>{tr(`Un modèle donne à ${base.length.toLocaleString(LOCALE)} clients une probabilité de défaut, et on refuse ceux qui dépassent le seuil. À chaque seuil, deux taux : la part des défauts détectés (le rappel) et la part des bons clients refusés à tort. Ils forment un point ; tous les seuils, une courbe.`,
            `A model gives ${base.length.toLocaleString(LOCALE)} clients a probability of default, and those above the threshold are turned away. At each threshold, two rates: the share of defaults caught (the recall) and the share of good clients wrongly turned away. They form a point; all the thresholds, a curve.`)}</p>
          <Quiz question={tr(`Au seuil ${num(OPENING_THRESHOLD, 2)}, le modèle détecte ${percent(opening.recall)} des défauts en refusant ${percent(opening.falsePositiveRate)} des bons clients. Pour détecter ${percent(TARGET_RECALL, 0)} des défauts, quelle part des bons clients faudra-t-il refuser ?`,
            `At threshold ${num(OPENING_THRESHOLD, 2)}, the model catches ${percent(opening.recall)} of the defaults while turning away ${percent(opening.falsePositiveRate)} of the good clients. To catch ${percent(TARGET_RECALL, 0)} of the defaults, what share of the good clients will have to be turned away?`)}
            options={[tr("moins de 20 %", "less than 20%"), tr("entre 20 et 40 %", "between 20 and 40%"), tr("plus de 40 %", "more than 40%")]}
            right={rightEighty}
            onAnswer={() => { guess("point"); setThreshold(round(eighty.threshold)); }}
            why={tr(`${percent(eighty.fpr)}, au seuil ${num(eighty.threshold, 2)}. La courbe monte vite au début puis s’aplatit : les derniers défauts coûtent cher en bons clients refusés.`, `${percent(eighty.fpr)}, at threshold ${num(eighty.threshold, 2)}. The curve climbs fast at first and then flattens: the last defaults cost many good clients turned away.`)} />
          <Do>{thresholdSlider}</Do>
          <See>{tr(`Au seuil ${num(threshold, 2)} : ${percent(at.recall)} des défauts détectés, ${percent(at.falsePositiveRate)} des bons clients refusés : c’est le point (${percent(at.falsePositiveRate, 0)} ; ${percent(at.recall, 0)}) de la courbe.`,
            `At threshold ${num(threshold, 2)}: ${percent(at.recall)} of the defaults caught, ${percent(at.falsePositiveRate)} of the good clients turned away: the point (${percent(at.falsePositiveRate, 0)}, ${percent(at.recall, 0)}) of the curve.`)}</See>
        </Step>

        <Step title={tr("L’AUC : une probabilité de bon classement", "The AUC: a probability of ranking well")}
          keep={guessed.auc ? tr("l’AUC est la probabilité qu’un client qui fait défaut reçoive un score plus élevé qu’un bon client tiré au hasard : 0,5 au hasard, 1 pour un classement parfait.", "the AUC is the probability that a client who defaults gets a higher score than a good client drawn at random: 0.5 by chance, 1 for a perfect ranking.") : undefined}>
          <p>{tr("Pour résumer la courbe en un nombre, on prend l’aire sous la courbe : l’AUC. Elle n’a pas besoin de seuil.", "To sum up the curve in one number, we take the area under it: the AUC. It needs no threshold.")}</p>
          <Quiz question={tr(`L’aire sous la courbe vaut ${num(area, 3)}. On tire au hasard un client qui fait défaut et un bon client. Dans quelle part des cas le défaut a-t-il le score le plus élevé ?`,
            `The area under the curve is ${num(area, 3)}. A client who defaults and a good client are drawn at random. In what share of cases does the default have the higher score?`)}
            options={[tr("environ la moitié, comme à pile ou face", "about half, like a coin toss"), tr(`environ ${percent(area, 0)} : l’AUC elle-même`, `about ${percent(area, 0)}: the AUC itself`), tr(`environ ${percent(defaults / base.length, 0)} : la part des défauts`, `about ${percent(defaults / base.length, 0)}: the share of defaults`)]}
            right={1}
            onAnswer={() => { guess("auc"); setSeparation(0); }}
            why={tr(`Sur les ${grouped(pairs)} paires (défaut, bon client), ${percent(rankAuc(base))} sont bien classées : le même nombre que l’aire, ${num(area, 3)}. Rapprochez les deux groupes et il tombe vers 0,5.`, `Of the ${grouped(pairs)} pairs (default, good client), ${percent(rankAuc(base))} are ranked correctly: the same number as the area, ${num(area, 3)}. Bring the two groups closer and it falls toward 0.5.`)} />
          <Do><Slider question={SEPARATION_Q} value={separation} output={num(separation, 2)} min={SEPARATION.min} max={SEPARATION.max} step={0.05} ends={SEPARATION_ENDS} onChange={setSeparation} /></Do>
          <See>{tr(`Écart ${num(separation, 2)} : l’aire vaut ${num(variedArea, 3)} et ${percent(variedPairs)} des paires sont bien classées. ${rankingReading(variedArea)}`,
            `Gap ${num(separation, 2)}: the area is ${num(variedArea, 3)} and ${percent(variedPairs)} of the pairs are ranked correctly. ${rankingReading(variedArea)}`)}</See>
        </Step>

        <Step title={tr("Le seuil se choisit avec les coûts", "The threshold is chosen from the costs")}
          keep={guessed.cost ? tr("l’AUC ne dit rien du seuil : on refuse un client dès que sa probabilité dépasse cFP / (cFP + cFN), le seuil des coûts.", "the AUC says nothing of the threshold: a client is turned away as soon as their probability exceeds cFP / (cFP + cFN), the cost threshold.") : undefined}>
          <p>{tr(`Refuser un bon client coûte 1, laisser passer un défaut coûte ${MISSED}. L’AUC, elle, ne parle pas de coût : ${num(area, 3)} que l’on refuse à 0,5 ou à 0,2.`, `Turning away a good client costs 1, letting a default through costs ${MISSED}. The AUC does not speak of cost: it is ${num(area, 3)} whether you turn clients away at 0.5 or at 0.2.`)}</p>
          <Quiz question={tr(`Un défaut manqué coûte ${MISSED} fois un bon client refusé. À partir de quelle probabilité vaut-il mieux refuser un client ?`, `A missed default costs ${MISSED} times a good client turned away. From what probability is it better to turn a client away?`)}
            options={[tr("0,5 : dès qu’une chance sur deux", "0.5: as soon as it is one chance in two"), tr(`environ ${num(rule, 2)} : 1 / (1 + ${MISSED})`, `about ${num(rule, 2)}: 1 / (1 + ${MISSED})`), tr(`environ ${num(1 - rule, 2)} : seulement les cas presque sûrs`, `about ${num(1 - rule, 2)}: only the almost certain cases`)]}
            right={1}
            onAnswer={() => { guess("cost"); setThreshold(round(rule)); }}
            why={tr(`Refuser un client de probabilité p coûte (1 − p) en moyenne, l’accepter coûte ${MISSED} p : on refuse dès que p dépasse 1 / (1 + ${MISSED}) = ${num(rule, 3)}. Le coût total passe de ${grouped(costOpening)} au seuil 0,5 à ${grouped(costRule)} ; le minimum sur ces clients est ${grouped(cheapest5.cost)}.`,
              `Turning away a client of probability p costs (1 − p) on average, accepting costs ${MISSED} p: turn away as soon as p exceeds 1 / (1 + ${MISSED}) = ${num(rule, 3)}. The total cost goes from ${grouped(costOpening)} at threshold 0.5 to ${grouped(costRule)}; the minimum on these clients is ${grouped(cheapest5.cost)}.`)} />
          <Do>
            <Slider question={RATIO_Q} value={ratio} output={ratioOutput(ratio)} min={1} max={10} step={0.5} ends={RATIO_ENDS} onChange={setRatio} />
            {thresholdSlider}
          </Do>
          <See>{tr(`Au seuil ${num(threshold, 2)} : coût total ${grouped(cost)}, minimum ${grouped(cheap.cost)}, seuil des coûts ${num(ruleNow, 2)}. ${thresholdCostReading({ threshold, rule: ruleNow, cost, cheapest: cheap.cost })}`,
            `At threshold ${num(threshold, 2)}: total cost ${grouped(cost)}, minimum ${grouped(cheap.cost)}, cost threshold ${num(ruleNow, 2)}. ${thresholdCostReading({ threshold, rule: ruleNow, cost, cheapest: cheap.cost })}`)}</See>
        </Step>

        <Step title={tr("Un AUC sur un petit test varie", "An AUC on a small test varies")}
          keep={guessed.small ? tr("un AUC calculé sur un petit échantillon de test change beaucoup d’un échantillon à l’autre : on le rapporte avec sa dispersion, et un AUC de 1,000 est presque toujours une fuite.", "an AUC computed on a small test sample changes a lot from one sample to the next: report it with its spread, and an AUC of 1.000 is almost always a leak.") : undefined}>
          <p>{tr("Le modèle ne change pas, mais on ne l’évalue jamais que sur un échantillon de test. Les courbes pâles sont le même modèle sur d’autres échantillons.", "The model does not change, but it is only ever evaluated on a test sample. The faint curves are the same model on other samples.")}</p>
          <Quiz question={tr(`Sur ${TEST_SIZES.min} clients de test, l’AUC du même modèle va de ${num(small.low, 2)} à ${num(small.high, 2)} selon l’échantillon (écart-type ${num(small.sd, 3)}). Sur ${BIG_TEST} clients, cet écart-type sera…`,
            `On ${TEST_SIZES.min} test clients, the AUC of the same model runs from ${num(small.low, 2)} to ${num(small.high, 2)} depending on the sample (standard deviation ${num(small.sd, 3)}). On ${BIG_TEST} clients, that standard deviation will be…`)}
            options={[tr("à peu près le même", "about the same"), tr("divisé par plus de deux", "divided by more than two"), tr("nul : un modèle n’a qu’un seul AUC", "zero: a model has only one AUC")]}
            right={rightShrink}
            onAnswer={() => { guess("small"); setTestSize(BIG_TEST); }}
            why={tr(`${num(big.sd, 3)} contre ${num(small.sd, 3)} : divisé par ${num(shrink, 1)}. Il ne devient jamais nul : l’AUC d’un modèle dépend de l’échantillon qui sert à le mesurer.`, `${num(big.sd, 3)} against ${num(small.sd, 3)}: divided by ${num(shrink, 1)}. It never becomes zero: a model’s AUC depends on the sample that measures it.`)} />
          <Do><Slider question={TEST_SIZE_Q} value={testSize} output={String(testSize)} min={TEST_SIZES.min} max={TEST_SIZES.max} step={TEST_SIZES.step} ends={TEST_SIZE_ENDS} onChange={setTestSize} /></Do>
          <See>{tr(`Avec ${testSize} clients par échantillon : ${samples.length} AUC, de ${num(sampleSpread.low, 2)} à ${num(sampleSpread.high, 2)}, écart-type ${num(sampleSpread.sd, 3)}.`,
            `With ${testSize} clients per sample: ${samples.length} AUCs, from ${num(sampleSpread.low, 2)} to ${num(sampleSpread.high, 2)}, standard deviation ${num(sampleSpread.sd, 3)}.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("On ajoute au modèle une colonne : le retard de paiement observé après le défaut. L’AUC passe à 1,000. Faut-il s’en réjouir ?", "A column is added to the model: the payment delay observed after the default. The AUC goes to 1.000. Is it a reason to celebrate?"),
          options: [tr("Oui : le modèle est devenu parfait", "Yes: the model has become perfect"), tr("Non : c’est une fuite, la colonne n’existe pas encore au moment de décider", "No: it is a leak, the column does not exist yet at the moment of deciding")], right: 1,
          why: tr(`Avec cette colonne l’AUC vaut ${num(rankAuc(leaked), 3)}, contre ${num(area, 3)} sans elle. Un AUC aussi proche de 1 doit éveiller le soupçon.`, `With that column the AUC is ${num(rankAuc(leaked), 3)}, against ${num(area, 3)} without it. An AUC this close to 1 should raise suspicion.`),
        },
        {
          question: tr(`On passe le seuil de ${num(OPENING_THRESHOLD, 2)} à ${num(round(rule), 2)}. L’AUC du modèle…`, `The threshold goes from ${num(OPENING_THRESHOLD, 2)} to ${num(round(rule), 2)}. The model’s AUC…`),
          options: [tr("monte, car on détecte plus de défauts", "rises, since more defaults are caught"), tr("ne change pas : seul le point glisse le long de la courbe", "does not change: only the dot slides along the curve")], right: 1,
          why: tr(`Il reste à ${num(area, 3)} : la courbe est la même. Le point passe de (${percent(opening.falsePositiveRate)} ; ${percent(opening.recall)}) à (${percent(atRule.falsePositiveRate)} ; ${percent(atRule.recall)}), et le coût de ${grouped(costOpening)} à ${grouped(costRule)}.`,
            `It stays at ${num(area, 3)}: the curve is the same. The dot goes from (${percent(opening.falsePositiveRate)}, ${percent(opening.recall)}) to (${percent(atRule.falsePositiveRate)}, ${percent(atRule.recall)}), and the cost from ${grouped(costOpening)} to ${grouped(costRule)}.`),
        },
        {
          question: tr(`Un défaut manqué coûte maintenant 10 fois un bon client refusé, au lieu de ${MISSED}. Le seuil des coûts…`, `A missed default now costs 10 times a good client turned away, instead of ${MISSED}. The cost threshold…`),
          options: [tr(`monte au-dessus de ${num(rule, 2)}`, `rises above ${num(rule, 2)}`), tr(`descend sous ${num(rule, 2)} : on refuse plus facilement`, `falls below ${num(rule, 2)}: clients are turned away more readily`)], right: 1,
          why: tr(`Il vaut 1 / (1 + 10) = ${num(tenRule, 3)}. Avec ce prix, le coût total est de ${grouped(totalCost(atTen, 10, COSTS.refused))} au seuil ${num(round(tenRule), 2)}, contre ${grouped(totalCost(atRule, 10, COSTS.refused))} au seuil ${num(round(rule), 2)}.`,
            `It is 1 / (1 + 10) = ${num(tenRule, 3)}. At that price, the total cost is ${grouped(totalCost(atTen, 10, COSTS.refused))} at threshold ${num(round(tenRule), 2)}, against ${grouped(totalCost(atRule, 10, COSTS.refused))} at threshold ${num(round(rule), 2)}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("La courbe ROC trace les défauts détectés contre les bons clients refusés, pour tous les seuils : chaque point est un seuil.", "The ROC curve plots the defaults caught against the good clients turned away, for every threshold: each point is a threshold.")}</li>
          <li>{tr("L’AUC, l’aire sous la courbe, est la probabilité qu’un défaut soit mieux classé qu’un bon client : 0,5 au hasard, 1 si parfait.", "The AUC, the area under the curve, is the probability that a default is ranked above a good client: 0.5 by chance, 1 if perfect.")}</li>
          <li>{tr("L’AUC juge le classement et ne dit rien des coûts : le seuil se déduit des coûts, refuser si p̂ > cFP / (cFP + cFN).", "The AUC judges the ranking and says nothing of the costs: the threshold follows from the costs, turn away if p̂ > cFP / (cFP + cFN).")}</li>
          <li>{tr("Un AUC proche de 1 est suspect, et sur un petit test il change d’un échantillon à l’autre : on le rapporte avec sa dispersion.", "An AUC close to 1 is suspect, and on a small test it changes from one sample to the next: report it with its spread.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("Les formules en direct, le calcul à la main et les deux calculs de l’AUC", "The formulas live, the calculation by hand and the two ways to compute the AUC")}</summary>
          <Deeper sample={base} threshold={threshold} ratio={ratio} />
        </details>
      </div>
    </>
  );
}
