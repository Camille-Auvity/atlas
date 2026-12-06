import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { MixPlot, MonthsPlot, WealthPlot, type Wealth } from "../components/lab/regimeCharts";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, MUTED, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  BEFORE, crashRun, futureRun, memoryRun, opening, percent, REGIME_CHALLENGES, sample, shortReturns, shortRun, shortStory, SHORT, SIZE, startOf, strategies, windowFor,
  type Kind, type RegimeChallenge, type RegimeKnobs, type View,
} from "../lib/challenges/regimes";
import {
  accuracy, COURSE, density, duration, filter, fit, longRun, memoryless, smooth, step, switches,
  type Params,
} from "../lib/demos/regimes";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { returnReading, sharpeReading, spellReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "mix", name: tr("Deux régimes", "Two regimes") },
  { id: "months", name: tr("Mois par mois", "Month by month") },
  { id: "backtest", name: tr("Le backtest", "The backtest") },
] as const;
type Part = (typeof PARTS)[number]["id"];

const END = Number.MAX_SAFE_INTEGER;
const ASK: Record<Part, string> = {
  mix: tr("Glissez la ligne ambre : un rendement, et sa probabilité de venir du régime agité.", "Drag the amber line: a return, and its probability of coming from the turbulent regime."),
  months: tr("Appuyez sur Lecture : chaque mois, la probabilité d’agitation est recalculée avec ce qu’on savait à la date. Cliquez un mois, ou glissez sa barre pour changer le rendement.",
    "Press Play: each month, the probability of turbulence is recomputed with what was known at the date. Click a month, or drag its bar to change the return."),
  backtest: tr("Chaque fin de mois : rester investi si le calme est le plus probable, sinon placer sans risque. Comparez les richesses.", "At each month end: stay invested if calm is the more likely, otherwise move to a risk-free asset. Compare the wealth."),
};
const KINDS: [Kind, string][] = [["model", tr("simulées par le modèle", "simulated by the model")], ["fat", tr("un seul régime, queues épaisses", "a single regime, fat tails")], ["short", tr("dix ans seulement", "only ten years")]];

/** A percentage as the language writes it: a space before the sign in French, none in English. */
const pc = (v: number | string) => tr(`${v} %`, `${v}%`);

const when = (t: number) => tr(`année ${Math.floor(t / 12)}, mois ${(t % 12) + 1}`, `year ${Math.floor(t / 12)}, month ${(t % 12) + 1}`);

/** The chart of a challenge: months with their probability, the wealth of the strategies, or the distribution of a short history. */
function Challenged({ challenge, knobs }: { challenge: RegimeChallenge; knobs: RegimeKnobs }): JSX.Element {
  if (challenge.id === "memory") {
    const run = memoryRun(knobs);
    const from = windowFor({ returns: run.returns, states: run.states });
    return (
      <>
        <MonthsPlot returns={run.returns} states={run.states} filtered={run.filtered} smoothed={null} from={from} size={SIZE} current={from + SIZE - 1} />
        <div className="legend">
          <span><i style={{ background: CORAL }} /><b>{tr("filtrée : ce qu’on savait à la date", "filtered: what was known at the date")}</b></span>
          <span><i style={{ background: AMBER }} /><b>{tr("fond ambre : agitation réelle", "amber background: actual turbulence")}</b></span>
        </div>
      </>
    );
  }
  if (challenge.id === "future") {
    const run = futureRun();
    const series: Wealth[] = [
      { name: tr("toujours investi", "always invested"), color: MUTED, values: run.always.wealth },
      ...(knobs.signal === "live" ? [] : [{ name: knobs.signal === "smoothed" ? tr("lissées (regardent le futur)", "smoothed (look at the future)") : tr("filtrées", "filtered"), color: knobs.signal === "smoothed" ? SKY : CORAL, values: run[knobs.signal].wealth, dashed: knobs.signal === "smoothed" }]),
      { name: tr("temps réel", "real time"), color: AMBER, values: run.live.wealth },
    ];
    return (
      <>
        <WealthPlot series={series} count={run.always.wealth.length - 1} firstYear={run.from / 12} />
        <div className="legend">
          {series.map((w) => <span key={w.name}><i style={{ background: w.color }} /><b>{w.name}</b></span>)}
        </div>
      </>
    );
  }
  if (challenge.id === "short") {
    const { found } = shortRun(knobs);
    return (
      <>
        <MixPlot returns={shortReturns(knobs.months)} params={found} month={0} />
        <div className="legend">
          <span><i style={{ background: MINT }} /><b>{tr("régime calme", "calm regime")}</b></span>
          <span><i style={{ background: CORAL }} /><b>{tr("régime agité", "turbulent regime")}</b></span>
          <span><i style={{ background: TEXT }} /><b>{tr("leur somme (pointillés)", "their sum (dotted)")}</b></span>
          <span><i style={{ background: MUTED }} /><b>{tr(`${knobs.months} mois observés`, `${knobs.months} months observed`)}</b></span>
        </div>
      </>
    );
  }
  const { at, struck, after } = crashRun(knobs);
  return (
    <>
      <MonthsPlot returns={struck} states={null} filtered={after} smoothed={null} from={at - BEFORE} size={SIZE} current={at + 12} />
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr("filtrée : probabilité d’agitation", "filtered: probability of turbulence")}</b></span>
        <span><b>{tr(`le krach de −25 % est la barre du mois ${at + 1}`, `the −25% crash is the bar of month ${at + 1}`)}</b></span>
      </div>
    </>
  );
}

export default function RegimeLab(): JSX.Element {
  useDocumentTitle(tr("Atlas — Détection de régimes", "Atlas — Regime detection"));

  const [part, setPart] = useState<Part>("mix");
  const [view, setView] = useState<View>(opening);
  const [edits, setEdits] = useState<Record<number, number>>({});
  const [source, setSource] = useState<"fit" | "course">("fit");
  const [stay, setStay] = useState<[number | null, number | null]>([null, null]);
  const [hindsight, setHindsight] = useState(true);
  const [r, setR] = useState(-8);
  const [broken, setBroken] = useState(() => untouched(REGIME_CHALLENGES));

  const base = useMemo(() => sample(view.kind, view.seed), [view.kind, view.seed]);
  const returns = useMemo(() => base.returns.map((v, t) => edits[t] ?? v), [base, edits]);
  const estimate = useMemo(() => fit(returns).params, [returns]);
  const chosen = source === "course" && view.kind !== "fat" ? COURSE : estimate;
  const params: Params = useMemo(() => ({ ...chosen, stay: [stay[0] ?? chosen.stay[0], stay[1] ?? chosen.stay[1]] }), [chosen, stay]);
  const filtered = useMemo(() => filter(returns, params).filtered, [returns, params]);
  const smoothed = useMemo(() => smooth(returns, params), [returns, params]);
  const testing = part === "backtest";
  const results = useMemo(() => (testing ? strategies(returns, params) : null), [testing, returns, params]);

  const size = Math.min(SIZE, returns.length);
  const from = Math.min(view.from, returns.length - size);
  const walk = useStepper(END, size, 260);
  const years = Math.ceil((returns.length - startOf(returns.length)) / 12);
  const grow = useStepper(END, years + 1, years > 30 ? 90 : 450);
  const stepper = testing ? grow : walk;
  const t = from + walk.step - 1;
  const count = Math.min(returns.length - startOf(returns.length), (grow.step - 1) * 12);

  const previous = t > 0 ? filtered[t - 1] : longRun(params)[1];
  const now = step(returns[t], previous, params);
  const shares = longRun(params);
  const alone = step(r, shares[1], memoryless(params));

  const interrupt = () => {
    walk.stop();
    grow.stop();
  };
  const load = (kind: Kind, seed: number) => {
    setView({ kind, seed, from: windowFor(sample(kind, seed)) });
    setEdits({});
    setStay([null, null]);
    walk.end();
    grow.end();
  };
  const open = (next: Part) => {
    interrupt();
    setPart(next);
  };
  const reset = () => {
    interrupt();
    setPart("mix");
    load("model", 1);
    setSource("fit");
    setHindsight(true);
    setR(-8);
  };

  const wealth: Wealth[] = results ? [
    { name: tr("toujours investi", "always invested"), color: MUTED, values: results.always.wealth },
    ...(hindsight ? [{ name: tr("lissées", "smoothed"), color: SKY, values: results.smoothed.wealth, dashed: true }] : []),
    { name: tr("filtrées", "filtered"), color: CORAL, values: results.filtered.wealth },
    { name: tr("temps réel", "real time"), color: AMBER, values: results.live.wealth },
  ] : [];
  const rows = results ? [
    { name: tr("Toujours investi", "Always invested"), course: num(0.55, 2), run: results.always },
    { name: tr("Probabilités lissées (regarde le futur)", "Smoothed probabilities (look at the future)"), course: num(0.94, 2), run: results.smoothed },
    { name: tr("Probabilités filtrées", "Filtered probabilities"), course: num(0.5, 2), run: results.filtered },
    { name: tr("Filtrées, paramètres réestimés", "Filtered, parameters re-estimated"), course: tr(`${num(0.3, 2)} contre ${num(0.47, 2)}`, `${num(0.3, 2)} versus ${num(0.47, 2)}`), run: results.live },
  ] : [];

  const month = part === "mix"
    ? { r, prior: shares[1], f: [density(r, params.mu[0], params.sigma[0]), density(r, params.mu[1], params.sigma[1])], posterior: alone.filtered }
    : { r: returns[t], prior: now.predicted, f: [density(returns[t], params.mu[0], params.sigma[0]), density(returns[t], params.mu[1], params.sigma[1])], posterior: now.filtered };

  /** What the data are, when they are not the ordinary two regimes. */
  const mixReading = view.kind === "fat"
    ? tr(`Un seul régime, mais des queues épaisses : le modèle en « trouve » deux, d’écarts-types ${num(estimate.sigma[0], 1)} % et ${num(estimate.sigma[1], 1)} %, le second ne durant que ${num(duration(estimate.stay[1]), 1)} mois en moyenne. Le nombre de régimes est une hypothèse, pas une découverte.`,
      `A single regime, but fat tails: the model “finds” two, with standard deviations of ${num(estimate.sigma[0], 1)}% and ${num(estimate.sigma[1], 1)}%, the second lasting only ${num(duration(estimate.stay[1]), 1)} months on average. The number of regimes is an assumption, not a discovery.`)
    : view.kind === "short"
      ? shortStory(estimate)
      : returnReading(alone.filtered);

  const kindChoice = (
    <Choice question={tr("Quelles données ?", "Which data?")} value={view.kind} options={KINDS} onChange={(kind) => { interrupt(); load(kind, 1); }} />
  );
  const sourceChoice = view.kind !== "fat" && (
    <Choice question={tr("Quels paramètres ?", "Which parameters?")} value={source} options={[["fit", tr("estimés", "estimated")], ["course", tr("ceux du cours", "the course’s")]]} onChange={(next) => { interrupt(); setSource(next); setStay([null, null]); }} />
  );
  const redraw = (
    <div className="row control-block">
      <button type="button" className="btn small" onClick={() => { interrupt(); load(view.kind, view.seed + 1); }}>{tr("Nouveau tirage", "New draw")}</button>
    </div>
  );

  return (
    <ThreeMoments to="/detection-de-regimes" title={tr("Détection de régimes", "Regime detection")}
      lead={tr("Le marché passe par des périodes calmes et agitées que personne n'annonce. Retrouvez-les à partir des seuls rendements, sans tricher avec le futur.", "The market goes through calm and turbulent periods that nobody announces. Find them from the returns alone, without cheating with the future.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
          controls={
            <>
              {part === "mix" && (
                <Slider question={tr("Quel rendement ce mois-ci ?", "What return this month?")} value={r} output={pc(num(r, 1))} min={-25} max={20} step={0.1} ends={[tr("krach", "crash"), tr("euphorie", "euphoria")]} onChange={(v) => { interrupt(); setR(v); }} />
              )}
              {part === "months" && (
                <>
                  <Slider question={tr("À partir de quand afficher ?", "From when to show?")} value={from} output={when(from)} min={0} max={returns.length - size} onChange={(v) => { interrupt(); setView((w) => ({ ...w, from: v })); }} />
                  <Slider question={tr("Quelle chance de rester agité ?", "How likely to stay turbulent?")} value={params.stay[1]} output={num(params.stay[1], 3)} min={0.5} max={0.995} step={0.005}
                    onChange={(v) => { interrupt(); setStay((s) => [s[0], v]); }} />
                </>
              )}
              {part === "backtest" && (
                <Choice question={tr("Montrer les probabilités lissées ?", "Show the smoothed probabilities?")} value={hindsight} options={[[true, tr("montrer", "show")], [false, tr("cacher", "hide")]]} onChange={setHindsight} />
              )}
              <details className="more">
                <summary>{tr("Les autres réglages", "The other settings")}</summary>
                {part === "months" && (
                  <>
                    <Slider question={tr("Quelle chance de rester calme ?", "How likely to stay calm?")} value={params.stay[0]} output={num(params.stay[0], 3)} min={0.5} max={0.995} step={0.005}
                      onChange={(v) => { interrupt(); setStay((s) => [v, s[1]]); }} />
                    <Choice question={tr("Montrer les probabilités lissées ?", "Show the smoothed probabilities?")} value={hindsight} options={[[true, tr("montrer", "show")], [false, tr("cacher", "hide")]]} onChange={setHindsight} />
                  </>
                )}
                {kindChoice}
                {sourceChoice}
                {redraw}
              </details>
            </>
          }
          result={
            part === "mix" ? (
              <ResultCard wide headline={[tr("Agité, ce rendement seul", "Turbulent, this return alone"), percent(alone.filtered)]} reading={mixReading}
                figures={[
                  [tr("Calme : moyenne, écart-type", "Calm: mean, standard deviation"), tr(`${num(params.mu[0], 2)} ; ${num(params.sigma[0], 1)}`, `${num(params.mu[0], 2)}; ${num(params.sigma[0], 1)}`), "train"],
                  [tr("Agité : moyenne, écart-type", "Turbulent: mean, standard deviation"), tr(`${num(params.mu[1], 2)} ; ${num(params.sigma[1], 1)}`, `${num(params.mu[1], 2)}; ${num(params.sigma[1], 1)}`), "test"],
                  [tr("Part de mois calmes à long terme", "Share of calm months in the long run"), percent(shares[0])],
                  [tr("Durée moyenne du calme", "Average length of calm"), tr(`${num(duration(params.stay[0]), 1)} mois`, `${num(duration(params.stay[0]), 1)} months`)],
                  [tr("Durée moyenne de l'agitation", "Average length of turbulence"), tr(`${num(duration(params.stay[1]), 1)} mois`, `${num(duration(params.stay[1]), 1)} months`)],
                ]} />
            ) : part === "months" ? (
              <ResultCard headline={[tr("Agité, filtrée", "Turbulent, filtered"), percent(filtered[t])]} reading={spellReading(filtered[t], hindsight ? smoothed[t] : null)}
                figures={[
                  [tr("Rendement du mois", "Return of the month"), pc(num(returns[t], 1))],
                  [tr("Agité, avant de le voir", "Turbulent, before seeing it"), percent(now.predicted)],
                  [tr("Agité, lissée", "Turbulent, smoothed"), percent(smoothed[t]), "train"],
                  [tr("Changements de régime (filtrées)", "Regime changes (filtered)"), switches(filtered)],
                  !!base.states && [tr("Mois bien classés (filtrées)", "Months correctly classified (filtered)"), percent(accuracy(filtered, base.states))],
                ]} />
            ) : results && (
              <ResultCard headline={[tr("Sharpe, temps réel", "Sharpe, real time"), num(results.live.sharpe, 2)]} reading={sharpeReading(results.live.sharpe, results.always.sharpe)}
                figures={[
                  [tr("Sharpe, toujours investi", "Sharpe, always invested"), num(results.always.sharpe, 2)],
                  [tr("Sharpe, filtrées", "Sharpe, filtered"), num(results.filtered.sharpe, 2), "test"],
                  [tr("Sharpe, lissées", "Sharpe, smoothed"), num(results.smoothed.sharpe, 2), "train"],
                ]} />
            )
          }>
          {part === "mix" && (
            <>
              <MixPlot returns={returns} params={params} month={r} onMonth={(v) => { interrupt(); setR(v); }} />
              <div className="legend">
                <span><i style={{ background: MINT }} /><b>{tr("régime calme", "calm regime")}</b></span>
                <span><i style={{ background: CORAL }} /><b>{tr("régime agité", "turbulent regime")}</b></span>
                <span><i style={{ background: TEXT }} /><b>{tr("leur somme (pointillés)", "their sum (dotted)")}</b></span>
                <span><i style={{ background: MUTED }} /><b>{tr(`${returns.length} mois observés`, `${returns.length} months observed`)}</b></span>
              </div>
              <button type="button" className="btn control-block" onClick={reset}>{tr("Réinitialiser", "Reset")}</button>
            </>
          )}
          {part === "months" && (
            <>
              <MonthsPlot returns={returns} states={base.states} filtered={filtered} smoothed={hindsight ? smoothed : null}
                from={from} size={size} current={t}
                onPick={(m) => { interrupt(); walk.go(m - from + 1); }}
                onDrag={(m, value) => { interrupt(); setEdits((e) => ({ ...e, [m]: value })); }} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>{tr("filtrée : ce qu'on savait à la date", "filtered: what was known at the date")}</b></span>
                {hindsight && <span><i style={{ background: SKY }} /><b>{tr("lissée : avec tout le futur (pointillés)", "smoothed: with the whole future (dashed)")}</b></span>}
              </div>
            </>
          )}
          {testing && results && (
            <>
              <WealthPlot series={wealth} count={count} firstYear={results.from / 12} />
              <div className="legend">
                {wealth.map((w) => <span key={w.name}><i style={{ background: w.color }} /><b>{w.name}</b></span>)}
              </div>
              <div className="panel hand">
                <table aria-label={tr("Résultats du backtest", "Backtest results")}>
                  <thead><tr><th scope="col">{tr("Stratégie", "Strategy")}</th><th scope="col">{tr("Sharpe ici", "Sharpe here")}</th><th scope="col">{tr("mois investis", "months invested")}</th><th scope="col">{tr("Sharpe du cours", "Course Sharpe")}</th></tr></thead>
                  <tbody>
                    {rows.map((row) => <tr key={row.name}><th scope="row">{row.name}</th><td>{num(row.run.sharpe, 2)}</td><td>{percent(row.run.invested)}</td><td>{row.course}</td></tr>)}
                  </tbody>
                </table>
              </div>
              <p className="muted small-text">{tr(`Le cours mesure sur les vrais rendements américains ; sa ligne « réestimés » compare 1970–2026 au même « toujours investi » (${num(0.47, 2)}).`, `The course measures on the real US returns; its “re-estimated” line compares 1970–2026 with the same “always invested” (${num(0.47, 2)}).`)}</p>
            </>
          )}

          {part !== "mix" && (
            <PlayBar playing={stepper.running} onToggle={stepper.toggle}
              onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
              onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
              label={testing ? tr(`${Math.round(count / 12)} ans de décisions`, `${Math.round(count / 12)} years of decisions`) : when(t)} />
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={REGIME_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("memory") && (
                <Choice question={tr("Les régimes ont-ils une mémoire ?", "Do the regimes have a memory?")} value={knobs.memory} options={[[true, tr("avec", "with")], [false, tr("sans", "without")]]} onChange={(memory) => set({ memory })} />
              )}
              {challenge.offers.includes("signal") && (
                <Choice question={tr("Quelles probabilités pour décider ?", "Which probabilities to decide with?")} value={knobs.signal}
                  options={[["smoothed", tr("lissées (avec le futur)", "smoothed (with the future)")], ["filtered", tr("filtrées", "filtered")], ["live", tr("filtrées, réestimées chaque année", "filtered, re-estimated every year")]]} onChange={(signal) => set({ signal })} />
              )}
              {challenge.offers.includes("months") && (
                <Slider question={tr("Combien de mois d’histoire ?", "How many months of history?")} value={knobs.months} min={SHORT} max={960} step={60} ends={[String(SHORT), "960"]} onChange={(months) => set({ months })} />
              )}
              {challenge.offers.includes("stay") && (
                <Slider question={tr("Quelle chance de rester agité ?", "How likely to stay turbulent?")} value={knobs.stay} output={num(knobs.stay, 3)} min={0.5} max={0.995} step={0.005} ends={[num(0.5, 1), num(0.995, 3)]} onChange={(v) => set({ stay: v })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "Chaque mois, le marché est dans un régime caché, calme ou agité : on ne voit que le rendement, tiré d’une loi propre au régime.",
            "Les régimes ont une mémoire : l’agitation dure. Le filtre combine ce qu’on croyait hier et ce que dit le rendement d’aujourd’hui.",
            "La probabilité lissée relit le passé avec le futur : elle ne doit jamais piloter une décision.",
            "Le nombre de régimes est une hypothèse, et six paramètres demandent beaucoup d’épisodes pour être estimés.",
          ], [
            "Each month, the market is in a hidden regime, calm or turbulent: you only see the return, drawn from a law specific to the regime.",
            "Regimes have a memory: turbulence lasts. The filter combines what we believed yesterday with what today’s return says.",
            "The smoothed probability rereads the past with the future: it must never drive a decision.",
            "The number of regimes is an assumption, and six parameters take many episodes to estimate.",
          ])}
          source={tr(<>Source : Introduction to Machine Learning, séance 6. Rendements simulés à partir des paramètres du cours, estimation et filtre calculés en JavaScript dans votre navigateur.{" "}
            <Link to="/acp">Revoir l'analyse en composantes</Link></>, <>Source: Introduction to Machine Learning, session 6. Returns simulated from the course’s parameters, estimation and filter computed in JavaScript in your browser.{" "}
            <Link to="/acp">Review principal component analysis</Link></>)}>
        <section>
          <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
          <p>{tr("Chaque mois, le marché est dans un régime caché : calme ou agité. On ne voit que le rendement, tiré d'une loi normale propre au régime. Un mois à −8 % ressemble bien plus à l'agitation qu'un mois à +1 %.",
            "Each month, the market is in a hidden regime: calm or turbulent. You only see the return, drawn from a normal law specific to the regime. A month at −8% looks far more like turbulence than a month at +1%.")}</p>
          <p>{tr("Les régimes ont une mémoire : l'agitation dure. Le filtre combine ce qu'on croyait hier, poussé d'un mois par les probabilités de transition, avec ce que dit le rendement d'aujourd'hui.",
            "Regimes have a memory: turbulence lasts. The filter combines what we believed yesterday, moved forward a month by the transition probabilities, with what today’s return says.")}</p>
          <p>{tr("La probabilité lissée relit l'histoire avec tout ce qui a suivi. Elle décrit bien le passé, mais elle ne doit jamais piloter une décision : c'est regarder le futur.",
            "The smoothed probability rereads history with everything that followed. It describes the past well, but it must never drive a decision: that is looking at the future.")}</p>
        </section>
        <section>
          <h2>{tr("La formule, en direct", "The formula, live")}</h2>
          <div className="formula panel">
            <Term expr={tr(<>P(agité | r)</>, <>P(turbulent | r)</>)} name={tr("après le rendement", "after the return")} value={percent(month.posterior, 1)} color={CORAL} />
            <span>=</span>
            <Term expr={tr(<>f<sub>agité</sub>(r) × a priori</>, <>f<sub>turbulent</sub>(r) × prior</>)} name={tr("agité explique le mois", "turbulent explains the month")} value={num(month.f[1] * month.prior, 4)} color={AMBER} />
            <span>/</span>
            <Term expr={tr(<>somme des deux régimes</>, <>sum of the two regimes</>)} name={tr("vraisemblance du mois", "likelihood of the month")} value={num(month.f[0] * (1 - month.prior) + month.f[1] * month.prior, 4)} color={TEXT} />
          </div>
          <p className="muted small-text">{part === "mix" ? tr("Sans passé, l'a priori est la part de long terme du régime.", "With no past, the prior is the regime’s long-run share.") : tr("L'a priori est la probabilité d'hier poussée d'un mois par les transitions.", "The prior is yesterday’s probability moved forward a month by the transitions.")}</p>
        </section>
        <section>
          <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
          <p>{tr(`Un pas du filtre pour le mois affiché (${when(t)}), de rendement ${num(returns[t], 1)} %. Hier, la probabilité d'agitation valait ${percent(previous, 1)}.`, `One step of the filter for the month shown (${when(t)}), with a return of ${num(returns[t], 1)}%. Yesterday, the probability of turbulence was ${percent(previous, 1)}.`)}</p>
          <div className="panel hand">
            <table aria-label={tr("Un pas du filtre", "One step of the filter")}>
              <thead><tr><th scope="col">{tr("Étape", "Step")}</th><th scope="col">{tr("calme", "calm")}</th><th scope="col">{tr("agité", "turbulent")}</th></tr></thead>
              <tbody>
                <tr><th scope="row">{tr("Vers ce régime depuis le calme", "To this regime from calm")}</th><td>{num(params.stay[0], 3)}</td><td>{num(1 - params.stay[0], 3)}</td></tr>
                <tr><th scope="row">{tr("Vers ce régime depuis l'agité", "To this regime from turbulent")}</th><td>{num(1 - params.stay[1], 3)}</td><td>{num(params.stay[1], 3)}</td></tr>
                <tr><th scope="row">{tr("A priori", "Prior")}</th><td>{num(1 - now.predicted, 3)}</td><td>{num(now.predicted, 3)}</td></tr>
                <tr><th scope="row">{tr("Densité du rendement", "Density of the return")}</th><td>{num(density(returns[t], params.mu[0], params.sigma[0]), 4)}</td><td>{num(density(returns[t], params.mu[1], params.sigma[1]), 4)}</td></tr>
                <tr><th scope="row">{tr("Produit", "Product")}</th><td>{num(now.calm, 4)}</td><td>{num(now.turbulent, 4)}</td></tr>
                <tr><th scope="row">{tr("Divisé par la somme", "Divided by the sum")}</th><td>{num(1 - now.filtered, 3)}</td><td>{num(now.filtered, 3)}</td></tr>
              </tbody>
            </table>
          </div>
          <p>{tr(<>Le cours estime p<sub>calme→calme</sub> = {num(COURSE.stay[0], 3)} et p<sub>agité→agité</sub> = {num(COURSE.stay[1], 3)} : un calme dure en moyenne 1 / (1 − {num(COURSE.stay[0], 3)}) = {num(duration(COURSE.stay[0]), 0)} mois, une agitation {num(duration(COURSE.stay[1]), 0)} mois, et {percent(longRun(COURSE)[0])} des mois sont calmes à long terme.</>,
            <>The course estimates p<sub>calm→calm</sub> = {num(COURSE.stay[0], 3)} and p<sub>turbulent→turbulent</sub> = {num(COURSE.stay[1], 3)}: a calm spell lasts on average 1 / (1 − {num(COURSE.stay[0], 3)}) = {num(duration(COURSE.stay[0]), 0)} months, a turbulent one {num(duration(COURSE.stay[1]), 0)} months, and {percent(longRun(COURSE)[0])} of months are calm in the long run.</>)}</p>
        </section>
        </CourseSheet>
      )} />
  );
}
