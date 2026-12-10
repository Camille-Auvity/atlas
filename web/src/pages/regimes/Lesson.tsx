import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { MixPlot, MonthsPlot, WealthPlot, type Wealth } from "../../components/lab/regimeCharts";
import { useStepper } from "../../components/lab/useStepper";
import { AMBER, CORAL, MINT, MUTED, SKY, TEXT } from "../../components/lab/view";
import { opening, percent, sample, SIZE, startOf, strategies, type Kind } from "../../lib/challenges/regimes";
import { duration, filter, fit, longRun, memoryless, smooth, step, type Params } from "../../lib/demos/regimes";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { returnReading, sharpeReading, spellReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { HINDSIGHT_OPTIONS, HINDSIGHT_QUESTION, KIND_QUESTION, KINDS, mixReading, pc, RETURN_QUESTION, STAY_QUESTION, when } from "./settings";
import { legendKeys } from "../../components/lab/patterns";

/** The lesson of regime detection: a return and two regimes, the filter and its memory, the backtest, the number of regimes. */
export function RegimeLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [r, setR] = useState(1);
  const [stayTurbulent, setStayTurbulent] = useState<number | null>(null);
  const [hindsight, setHindsight] = useState(false);
  const [kind, setKind] = useState<Kind>("model");
  const [spoken, setSpoken] = useState({ flip: false });

  const view = useMemo(() => opening(), []);
  const base = useMemo(() => sample("model", 1), []);
  const estimate = useMemo(() => fit(base.returns).params, [base]);
  const params: Params = useMemo(() => ({ ...estimate, stay: [estimate.stay[0], stayTurbulent ?? estimate.stay[1]] }), [estimate, stayTurbulent]);
  const returns = base.returns;
  const filtered = useMemo(() => filter(returns, params), [returns, params]);
  const smoothed = useMemo(() => smooth(returns, params), [returns, params]);
  const results = useMemo(() => strategies(returns, estimate), [returns, estimate]);

  const walk = useStepper(1, SIZE, 260);
  const from = view.from;
  const t = from + walk.step - 1;
  const shares = longRun(params);
  const alone = step(r, shares[1], memoryless(params));
  const previous = t > 0 ? filtered.filtered[t - 1] : longRun(params)[1];
  const now = step(returns[t], previous, params);

  const other = useMemo(() => sample(kind, 1), [kind]);
  const otherEstimate = useMemo(() => fit(other.returns).params, [other]);

  const wealth: Wealth[] = [
    { name: tr("toujours investi", "always invested"), color: MUTED, values: results.always.wealth },
    ...(hindsight ? [{ name: tr("lissées", "smoothed"), color: SKY, values: results.smoothed.wealth, dashed: true }] : []),
    { name: tr("filtrées", "filtered"), color: CORAL, values: results.filtered.wealth },
    { name: tr("temps réel", "real time"), color: AMBER, values: results.live.wealth },
  ];

  // The questions are answered from the model on screen.
  const crash = -8;
  const crashAlone = step(crash, longRun(estimate)[1], memoryless(estimate)).filtered;
  const ordinaryAlone = step(1, longRun(estimate)[1], memoryless(estimate)).filtered;
  const lowHigh = (p: number, a: number, b: number) => (p < a ? 0 : p < b ? 1 : 2);
  const crashRight = lowHigh(crashAlone, 0.3, 0.7);
  const filteredEstimate = useMemo(() => filter(returns, estimate), [returns, estimate]);
  const window = Array.from({ length: SIZE }, (_, i) => from + i);
  const jumpAt = window.reduce((best, m) => (filteredEstimate.filtered[m] - filteredEstimate.predicted[m] > filteredEstimate.filtered[best] - filteredEstimate.predicted[best] ? m : best), window[0]);
  const jumpBefore = filteredEstimate.predicted[jumpAt];
  const jumpAfter = filteredEstimate.filtered[jumpAt];
  const jumpRight = lowHigh(jumpAfter, 0.5, 0.9);
  const sharpes = [results.always.sharpe, results.smoothed.sharpe, results.filtered.sharpe];
  const sharpeRight = sharpes.indexOf(Math.max(...sharpes));
  const fatEstimate = useMemo(() => fit(sample("fat", 1).returns).params, []);

  const stage = (active: number) => {
    if (active === 0) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("rendement du mois", "return of the month")} <b>{pc(num(r, 1))}</b></span>
            <span>{tr("agité, ce rendement seul", "turbulent, this return alone")} <b>{percent(alone.filtered)}</b></span>
            <span>{tr("part de mois agités à long terme", "share of turbulent months in the long run")} <b>{percent(shares[1])}</b></span>
          </div>
          <div className="panel">
            <MixPlot returns={returns} params={params} month={r} onMonth={setR} />
          </div>
          <div className="legend">
            <span><i style={{ background: MINT }} /><b>{tr("régime calme", "calm regime")}</b></span>
            <span><i style={{ background: CORAL }} /><b>{tr("régime agité", "turbulent regime")}</b></span>
            <span><i style={{ background: TEXT }} /><b>{tr("leur somme (pointillés)", "their sum (dotted)")}</b></span>
          </div>
        </>
      );
    }
    if (active === 1) {
      return (
        <>
          <div className="lesson-readout">
            <span>{when(t)}</span>
            <span>{tr("rendement", "return")} <b>{pc(num(returns[t], 1))}</b></span>
            <span>{tr("agité, avant de le voir", "turbulent, before seeing it")} <b>{percent(now.predicted)}</b></span>
            <span>{tr("agité, filtrée", "turbulent, filtered")} <b>{percent(filtered.filtered[t])}</b></span>
          </div>
          <div className="panel">
            <MonthsPlot returns={returns} states={base.states} filtered={filtered.filtered} smoothed={hindsight ? smoothed : null} from={from} size={SIZE} current={t} onPick={(m) => walk.go(m - from + 1)} />
          </div>
          <div className="legend">
            <span><i style={{ background: CORAL }} /><b>{tr("filtrée : ce qu’on savait à la date", "filtered: what was known at the date")}</b></span>
            {hindsight && <span><i style={{ background: SKY }} /><b>{tr("lissée : avec tout le futur (pointillés)", "smoothed: with the whole future (dashed)")}</b></span>}
          </div>
        </>
      );
    }
    if (active === 2) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("Sharpe, toujours investi", "Sharpe, always invested")} <b>{num(results.always.sharpe, 2)}</b></span>
            <span>{tr("Sharpe, filtrées", "Sharpe, filtered")} <b>{num(results.filtered.sharpe, 2)}</b></span>
            <span>{tr("Sharpe, temps réel", "Sharpe, real time")} <b>{num(results.live.sharpe, 2)}</b></span>
            {hindsight && <span>{tr("Sharpe, lissées", "Sharpe, smoothed")} <b>{num(results.smoothed.sharpe, 2)}</b></span>}
          </div>
          <div className="panel">
            <WealthPlot series={wealth} count={returns.length - startOf(returns.length)} firstYear={results.from / 12} />
          </div>
          <div className="legend">
            {wealth.map((w, k) => <span key={w.name}><i className={legendKeys(wealth)[k]} style={{ background: w.color }} /><b>{w.name}</b></span>)}
          </div>
        </>
      );
    }
    return (
      <>
        <div className="lesson-readout">
          <span>{tr("calme : écart-type", "calm: standard deviation")} <b>{num(otherEstimate.sigma[0], 1)} %</b></span>
          <span>{tr("agité : écart-type", "turbulent: standard deviation")} <b>{num(otherEstimate.sigma[1], 1)} %</b></span>
          <span>{tr("durée moyenne de l’agitation", "average length of turbulence")} <b>{tr(`${num(duration(otherEstimate.stay[1]), 1)} mois`, `${num(duration(otherEstimate.stay[1]), 1)} months`)}</b></span>
        </div>
        <div className="panel">
          <MixPlot returns={other.returns} params={otherEstimate} month={0} />
        </div>
        <div className="legend">
          <span><i style={{ background: MINT }} /><b>{tr("régime calme", "calm regime")}</b></span>
          <span><i style={{ background: CORAL }} /><b>{tr("régime agité", "turbulent regime")}</b></span>
          <span><i style={{ background: MUTED }} /><b>{tr(`${other.returns.length} mois observés`, `${other.returns.length} months observed`)}</b></span>
        </div>
      </>
    );
  };

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Un rendement, deux régimes", "A return, two regimes")}
          keep={tr("chaque mois, le marché est dans un régime caché, calme ou agité ; on ne voit que le rendement, tiré d’une loi propre au régime.", "each month, the market is in a hidden regime, calm or turbulent; you only see the return, drawn from a law specific to the regime.")}>
          <p>{tr("Personne n’annonce qu’un marché devient agité. On ne voit que le rendement du mois, tiré d’une loi normale propre au régime : étroite quand tout est calme, large quand tout s’agite. Un rendement très bas ressemble bien plus à l’agitation qu’un rendement ordinaire.", "Nobody announces that a market is becoming turbulent. You only see the return of the month, drawn from a normal law specific to the regime: narrow when all is calm, wide when all is turbulent. A very low return looks far more like turbulence than an ordinary one.")}</p>
          <Quiz question={tr(`Pris seul, sans rien savoir des mois d’avant, un mois à ${pc(num(crash, 0))} vient du régime agité avec quelle probabilité ?`, `Taken alone, knowing nothing of the months before, a month at ${pc(num(crash, 0))} comes from the turbulent regime with what probability?`)}
            options={[tr("moins de 30 %", "less than 30%"), tr("entre 30 % et 70 %", "between 30% and 70%"), tr("plus de 70 %", "more than 70%")]}
            right={crashRight}
            onAnswer={() => setR(crash)}
            why={tr(`${percent(crashAlone)} : à ${pc(num(crash, 0))}, la loi agitée (écart-type ${num(estimate.sigma[1], 1)} %) est bien plus probable que la calme (${num(estimate.sigma[0], 1)} %). Pour un mois à +1 %, la probabilité est encore de ${percent(ordinaryAlone)} : l’agitation n’est jamais exclue.`,
              `${percent(crashAlone)}: at ${pc(num(crash, 0))}, the turbulent law (standard deviation ${num(estimate.sigma[1], 1)}%) is far more likely than the calm one (${num(estimate.sigma[0], 1)}%). For a month at +1%, the probability is still ${percent(ordinaryAlone)}: turbulence is never ruled out.`)} />
          <Do>
            <Slider question={RETURN_QUESTION} value={r} output={pc(num(r, 1))} min={-25} max={20} step={0.1} ends={[tr("krach", "crash"), tr("euphorie", "euphoria")]} onChange={setR} />
          </Do>
          <See>{returnReading(alone.filtered)}</See>
        </Step>

        <Step title={tr("Le filtre se souvient", "The filter remembers")}
          keep={spoken.flip ? tr("les régimes ont une mémoire : l’agitation dure. Le filtre combine ce qu’on croyait hier, poussé d’un mois, et ce que dit le rendement d’aujourd’hui.", "regimes have a memory: turbulence lasts. The filter combines what we believed yesterday, moved forward a month, and what today’s return says.") : undefined}>
          <p>{tr("Les régimes durent : une agitation est suivie, le plus souvent, d’une autre. Le filtre part de la probabilité d’hier, la pousse d’un mois avec les probabilités de transition (l’a priori), puis la corrige avec le rendement du jour. Il ne sait que ce qu’on savait à la date.", "Regimes last: turbulence is most often followed by more. The filter starts from yesterday’s probability, moves it forward a month with the transition probabilities (the prior), then corrects it with today’s return. It only knows what was known at the date.")}</p>
          <Quiz question={tr(`Au mois « ${when(jumpAt)} », le rendement est de ${pc(num(returns[jumpAt], 1))}. Avant de le voir, le filtre croyait à ${percent(jumpBefore)} d’agitation. Après l’avoir vu ?`, `In the month “${when(jumpAt)}”, the return is ${pc(num(returns[jumpAt], 1))}. Before seeing it, the filter believed in ${percent(jumpBefore)} turbulence. After seeing it?`)}
            options={[tr("moins de 50 %", "less than 50%"), tr("entre 50 % et 90 %", "between 50% and 90%"), tr("plus de 90 %", "more than 90%")]}
            right={jumpRight}
            onAnswer={() => { setSpoken({ flip: true }); setStayTurbulent(null); walk.go(jumpAt - from + 1); }}
            why={tr(`${percent(jumpAfter)} : à ${pc(num(returns[jumpAt], 1))}, la loi agitée explique le mois bien mieux que la calme, et le filtre passe de ${percent(jumpBefore)} à ${percent(jumpAfter)}. C’est la formule de Bayes : a priori × vraisemblance.`,
              `${percent(jumpAfter)}: at ${pc(num(returns[jumpAt], 1))}, the turbulent law explains the month far better than the calm one, and the filter goes from ${percent(jumpBefore)} to ${percent(jumpAfter)}. It is Bayes’ formula: prior × likelihood.`)} />
          <Do>
            <div className="row">
              <button type="button" className="btn primary" onClick={() => walk.go(walk.step + 1)} disabled={walk.step >= SIZE}>{tr("Mois suivant", "Next month")}</button>
              <button type="button" className="btn" onClick={walk.toggle}>{walk.running ? tr("Pause", "Pause") : tr("Lecture", "Play")}</button>
              <button type="button" className="btn" onClick={() => walk.go(1)}>{tr("Recommencer", "Start again")}</button>
            </div>
            <Slider question={STAY_QUESTION} value={params.stay[1]} output={num(params.stay[1], 3)} min={0.5} max={0.995} step={0.005} onChange={setStayTurbulent} />
            <Choice question={HINDSIGHT_QUESTION} value={hindsight} options={HINDSIGHT_OPTIONS} onChange={setHindsight} />
          </Do>
          <See>{spellReading(filtered.filtered[t], hindsight ? smoothed[t] : null)}</See>
        </Step>

        <Step title={tr("Ne pas regarder le futur", "Do not look at the future")}
          keep={tr("la probabilité lissée relit le passé avec le futur : elle ne doit jamais piloter une décision.", "the smoothed probability rereads the past with the future: it must never drive a decision.")}>
          <p>{tr("Chaque fin de mois : rester investi si le calme est le plus probable, sinon placer sans risque. On compare le Sharpe (le rendement par unité de risque) de plusieurs façons de décider, sur les mois après les vingt premières années.", "At each month end: stay invested if calm is the more likely, otherwise move to a risk-free asset. We compare the Sharpe ratio (return per unit of risk) of several ways of deciding, over the months after the first twenty years.")}</p>
          <Quiz question={tr("Laquelle de ces trois façons de décider a le meilleur Sharpe sur ces données ?", "Which of these three ways of deciding has the best Sharpe ratio on this data?")}
            options={[tr("toujours investi", "always invested"), tr("probabilités lissées", "smoothed probabilities"), tr("probabilités filtrées", "filtered probabilities")]}
            right={sharpeRight}
            onAnswer={() => setHindsight(true)}
            why={tr(`Sharpe : lissées ${num(results.smoothed.sharpe, 2)}, filtrées ${num(results.filtered.sharpe, 2)}, toujours investi ${num(results.always.sharpe, 2)}. Mais les lissées regardent le futur : on ne peut pas les avoir en direct. En temps réel, avec les paramètres réestimés chaque année, le Sharpe tombe à ${num(results.live.sharpe, 2)}.`,
              `Sharpe: smoothed ${num(results.smoothed.sharpe, 2)}, filtered ${num(results.filtered.sharpe, 2)}, always invested ${num(results.always.sharpe, 2)}. But the smoothed ones look at the future: you cannot have them live. In real time, with the parameters re-estimated every year, the Sharpe falls to ${num(results.live.sharpe, 2)}.`)} />
          <Do>
            <Choice question={HINDSIGHT_QUESTION} value={hindsight} options={HINDSIGHT_OPTIONS} onChange={setHindsight} />
          </Do>
          <See>{sharpeReading(results.live.sharpe, results.always.sharpe)}</See>
        </Step>

        <Step title={tr("Le nombre de régimes est une hypothèse", "The number of regimes is an assumption")}
          keep={tr("le nombre de régimes est une hypothèse, et six paramètres demandent beaucoup d’épisodes pour être estimés.", "the number of regimes is an assumption, and six parameters take many episodes to estimate.")}>
          <p>{tr("Le modèle suppose deux régimes, et en trouvera deux sur n’importe quelles données. Des rendements d’un seul régime, mais à queues épaisses (des mois extrêmes plus fréquents que ne le dit la loi normale), suffisent à lui en faire « découvrir » un second.", "The model assumes two regimes, and will find two on any data. Returns from a single regime, but with fat tails (extreme months more frequent than the normal law says), are enough to make it “discover” a second one.")}</p>
          <Quiz question={tr("Sur des rendements d’un seul régime à queues épaisses, le modèle à deux régimes en trouve-t-il deux ?", "On returns from a single regime with fat tails, does the two-regime model find two?")}
            options={[tr("Non, il voit qu’il n’y en a qu’un", "No, it sees that there is only one"), tr("Oui, il en « trouve » deux", "Yes, it “finds” two")]}
            right={1}
            onAnswer={() => setKind("fat")}
            why={tr(`Il en trouve deux, d’écarts-types ${num(fatEstimate.sigma[0], 1)} % et ${num(fatEstimate.sigma[1], 1)} %, le second ne durant que ${num(duration(fatEstimate.stay[1]), 1)} mois en moyenne. Le nombre de régimes est une hypothèse, pas une découverte.`,
              `It finds two, with standard deviations of ${num(fatEstimate.sigma[0], 1)}% and ${num(fatEstimate.sigma[1], 1)}%, the second lasting only ${num(duration(fatEstimate.stay[1]), 1)} months on average. The number of regimes is an assumption, not a discovery.`)} />
          <Do>
            <Choice question={KIND_QUESTION} value={kind} options={KINDS} onChange={setKind} />
          </Do>
          <See>{mixReading(kind, otherEstimate, 0.5)}</See>
        </Step>

        <Step title={tr("Et si on casse les réglages ?", "And if you break the settings?")}>
          <p>{tr("L’atelier laisse jouer avec le rendement, le filtre, le backtest et les données, et les défis cassent la détection : un modèle sans mémoire, un futur regardé, trop peu d’histoire, un krach isolé.", "The workshop lets you play with the return, the filter, the backtest and the data, and the challenges break the detection: a model without memory, a future looked at, too little history, an isolated crash.")}</p>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Les régimes ont une mémoire : après un mois agité, le mois suivant a…", "Regimes have a memory: after a turbulent month, the next month has…"),
          options: [tr("plus de chances d’être agité", "a better chance of being turbulent"), tr("la même chance qu’un mois quelconque", "the same chance as any month")], right: 0,
          why: tr("C’est la probabilité de rester dans le régime : l’agitation dure, et l’a priori du filtre en tient compte.", "It is the probability of staying in the regime: turbulence lasts, and the filter’s prior takes it into account."),
        },
        {
          question: tr("Quelle probabilité peut piloter une décision d’investissement ?", "Which probability can drive an investment decision?"),
          options: [tr("la filtrée, avec ce qu’on savait à la date", "the filtered one, with what was known at the date"), tr("la lissée, plus précise", "the smoothed one, more precise")], right: 0,
          why: tr("La lissée utilise des mois qui ne sont pas encore arrivés : elle flatte le backtest, et on ne peut pas l’avoir en direct.", "The smoothed one uses months that have not arrived yet: it flatters the backtest, and you cannot have it live."),
        },
        {
          question: tr("Le modèle trouve deux régimes sur des données. Cela prouve-t-il qu’il y en a deux ?", "The model finds two regimes on some data. Does that prove there are two?"),
          options: [tr("Non : le nombre est une hypothèse du modèle", "No: the number is an assumption of the model"), tr("Oui, il les a découverts", "Yes, it discovered them")], right: 0,
          why: tr("Même des queues épaisses sans aucun changement de régime lui en font trouver deux.", "Even fat tails with no regime change at all make it find two."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Chaque mois, le marché est dans un régime caché, calme ou agité : on ne voit que le rendement, tiré d’une loi propre au régime.", "Each month, the market is in a hidden regime, calm or turbulent: you only see the return, drawn from a law specific to the regime.")}</li>
          <li>{tr("Les régimes ont une mémoire : le filtre combine ce qu’on croyait hier et ce que dit le rendement d’aujourd’hui. La probabilité lissée ne doit jamais piloter une décision.", "Regimes have a memory: the filter combines what we believed yesterday with what today’s return says. The smoothed probability must never drive a decision.")}</li>
          <li>{tr("Le nombre de régimes est une hypothèse, et six paramètres demandent beaucoup d’épisodes pour être estimés.", "The number of regimes is an assumption, and six parameters take many episodes to estimate.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct et un pas du filtre à la main", "The idea in plain words, the formula live and one step of the filter by hand")}</summary>
          <Deeper t={t} value={returns[t]} previous={previous} params={params} now={now} />
        </details>
      </div>
    </>
  );
}
