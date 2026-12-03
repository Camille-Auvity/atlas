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
  BEFORE, crashRun, futureRun, memoryRun, opening, percent, REGIME_CHALLENGES, sample, shortReturns, shortRun, SHORT, SIZE, startOf, strategies, windowFor,
  type Kind, type RegimeChallenge, type RegimeKnobs, type View,
} from "../lib/challenges/regimes";
import {
  accuracy, COURSE, density, duration, filter, fit, longRun, memoryless, smooth, step, switches,
  type Params,
} from "../lib/demos/regimes";
import { fr } from "../lib/format";
import { returnReading, sharpeReading, spellReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "mix", name: "Deux régimes" },
  { id: "months", name: "Mois par mois" },
  { id: "backtest", name: "Le backtest" },
] as const;
type Part = (typeof PARTS)[number]["id"];

const END = Number.MAX_SAFE_INTEGER;
const ASK: Record<Part, string> = {
  mix: "Glissez la ligne ambre : un rendement, et sa probabilité de venir du régime agité.",
  months: "Appuyez sur Lecture : chaque mois, la probabilité d’agitation est recalculée avec ce qu’on savait à la date. Cliquez un mois, ou glissez sa barre pour changer le rendement.",
  backtest: "Chaque fin de mois : rester investi si le calme est le plus probable, sinon placer sans risque. Comparez les richesses.",
};
const KINDS: [Kind, string][] = [["model", "simulées par le modèle"], ["fat", "un seul régime, queues épaisses"], ["short", "dix ans seulement"]];

const when = (t: number) => `année ${Math.floor(t / 12)}, mois ${(t % 12) + 1}`;

/** The chart of a challenge: months with their probability, the wealth of the strategies, or the distribution of a short history. */
function Challenged({ challenge, knobs }: { challenge: RegimeChallenge; knobs: RegimeKnobs }): JSX.Element {
  if (challenge.id === "memory") {
    const run = memoryRun(knobs);
    const from = windowFor({ returns: run.returns, states: run.states });
    return (
      <>
        <MonthsPlot returns={run.returns} states={run.states} filtered={run.filtered} smoothed={null} from={from} size={SIZE} current={from + SIZE - 1} />
        <div className="legend">
          <span><i style={{ background: CORAL }} /><b>filtrée : ce qu’on savait à la date</b></span>
          <span><i style={{ background: AMBER }} /><b>fond ambre : agitation réelle</b></span>
        </div>
      </>
    );
  }
  if (challenge.id === "future") {
    const run = futureRun();
    const series: Wealth[] = [
      { name: "toujours investi", color: MUTED, values: run.always.wealth },
      ...(knobs.signal === "live" ? [] : [{ name: knobs.signal === "smoothed" ? "lissées (regardent le futur)" : "filtrées", color: knobs.signal === "smoothed" ? SKY : CORAL, values: run[knobs.signal].wealth, dashed: knobs.signal === "smoothed" }]),
      { name: "temps réel", color: AMBER, values: run.live.wealth },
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
          <span><i style={{ background: MINT }} /><b>régime calme</b></span>
          <span><i style={{ background: CORAL }} /><b>régime agité</b></span>
          <span><i style={{ background: TEXT }} /><b>leur somme (pointillés)</b></span>
          <span><i style={{ background: MUTED }} /><b>{knobs.months} mois observés</b></span>
        </div>
      </>
    );
  }
  const { at, struck, after } = crashRun(knobs);
  return (
    <>
      <MonthsPlot returns={struck} states={null} filtered={after} smoothed={null} from={at - BEFORE} size={SIZE} current={at + 12} />
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>filtrée : probabilité d’agitation</b></span>
        <span><b>le krach de −25 % est la barre du mois {at + 1}</b></span>
      </div>
    </>
  );
}

export default function RegimeLab(): JSX.Element {
  useDocumentTitle("Atlas — Détection de régimes");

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
    { name: "toujours investi", color: MUTED, values: results.always.wealth },
    ...(hindsight ? [{ name: "lissées", color: SKY, values: results.smoothed.wealth, dashed: true }] : []),
    { name: "filtrées", color: CORAL, values: results.filtered.wealth },
    { name: "temps réel", color: AMBER, values: results.live.wealth },
  ] : [];
  const rows = results ? [
    { name: "Toujours investi", course: "0,55", run: results.always },
    { name: "Probabilités lissées (regarde le futur)", course: "0,94", run: results.smoothed },
    { name: "Probabilités filtrées", course: "0,50", run: results.filtered },
    { name: "Filtrées, paramètres réestimés", course: "0,30 contre 0,47", run: results.live },
  ] : [];

  const month = part === "mix"
    ? { r, prior: shares[1], f: [density(r, params.mu[0], params.sigma[0]), density(r, params.mu[1], params.sigma[1])], posterior: alone.filtered }
    : { r: returns[t], prior: now.predicted, f: [density(returns[t], params.mu[0], params.sigma[0]), density(returns[t], params.mu[1], params.sigma[1])], posterior: now.filtered };

  /** What the data are, when they are not the ordinary two regimes. */
  const mixReading = view.kind === "fat"
    ? `Un seul régime, mais des queues épaisses : le modèle en « trouve » deux, d’écarts-types ${fr(estimate.sigma[0], 1)} % et ${fr(estimate.sigma[1], 1)} %, le second ne durant que ${fr(duration(estimate.stay[1]), 1)} mois en moyenne. Le nombre de régimes est une hypothèse, pas une découverte.`
    : view.kind === "short"
      ? `${SHORT} mois seulement : la moyenne calme est estimée à ${fr(estimate.mu[0], 2)} % par mois et la probabilité de rester calme à ${fr(estimate.stay[0], 2)}, alors que les données sont fabriquées avec ${fr(COURSE.mu[0], 2)} % et ${fr(COURSE.stay[0], 3)}.`
      : returnReading(alone.filtered);

  const kindChoice = (
    <Choice question="Quelles données ?" value={view.kind} options={KINDS} onChange={(kind) => { interrupt(); load(kind, 1); }} />
  );
  const sourceChoice = view.kind !== "fat" && (
    <Choice question="Quels paramètres ?" value={source} options={[["fit", "estimés"], ["course", "ceux du cours"]]} onChange={(next) => { interrupt(); setSource(next); setStay([null, null]); }} />
  );
  const redraw = (
    <div className="row control-block">
      <button type="button" className="btn small" onClick={() => { interrupt(); load(view.kind, view.seed + 1); }}>Nouveau tirage</button>
    </div>
  );

  return (
    <ThreeMoments to="/detection-de-regimes" title="Détection de régimes"
      lead="Le marché passe par des périodes calmes et agitées que personne n'annonce. Retrouvez-les à partir des seuls rendements, sans tricher avec le futur."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
          controls={
            <>
              {part === "mix" && (
                <Slider question="Quel rendement ce mois-ci ?" value={r} output={`${fr(r, 1)} %`} min={-25} max={20} step={0.1} ends={["krach", "euphorie"]} onChange={(v) => { interrupt(); setR(v); }} />
              )}
              {part === "months" && (
                <>
                  <Slider question="À partir de quand afficher ?" value={from} output={when(from)} min={0} max={returns.length - size} onChange={(v) => { interrupt(); setView((w) => ({ ...w, from: v })); }} />
                  <Slider question="Quelle chance de rester agité ?" value={params.stay[1]} output={fr(params.stay[1], 3)} min={0.5} max={0.995} step={0.005}
                    onChange={(v) => { interrupt(); setStay((s) => [s[0], v]); }} />
                </>
              )}
              {part === "backtest" && (
                <Choice question="Montrer les probabilités lissées ?" value={hindsight} options={[[true, "montrer"], [false, "cacher"]]} onChange={setHindsight} />
              )}
              <details className="more">
                <summary>Les autres réglages</summary>
                {part === "months" && (
                  <>
                    <Slider question="Quelle chance de rester calme ?" value={params.stay[0]} output={fr(params.stay[0], 3)} min={0.5} max={0.995} step={0.005}
                      onChange={(v) => { interrupt(); setStay((s) => [v, s[1]]); }} />
                    <Choice question="Montrer les probabilités lissées ?" value={hindsight} options={[[true, "montrer"], [false, "cacher"]]} onChange={setHindsight} />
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
              <ResultCard wide headline={["Agité, ce rendement seul", percent(alone.filtered)]} reading={mixReading}
                figures={[
                  ["Calme : moyenne, écart-type", `${fr(params.mu[0], 2)} ; ${fr(params.sigma[0], 1)}`, "train"],
                  ["Agité : moyenne, écart-type", `${fr(params.mu[1], 2)} ; ${fr(params.sigma[1], 1)}`, "test"],
                  ["Part de mois calmes à long terme", percent(shares[0])],
                  ["Durée moyenne du calme", `${fr(duration(params.stay[0]), 1)} mois`],
                  ["Durée moyenne de l'agitation", `${fr(duration(params.stay[1]), 1)} mois`],
                ]} />
            ) : part === "months" ? (
              <ResultCard headline={["Agité, filtrée", percent(filtered[t])]} reading={spellReading(filtered[t], hindsight ? smoothed[t] : null)}
                figures={[
                  ["Rendement du mois", `${fr(returns[t], 1)} %`],
                  ["Agité, avant de le voir", percent(now.predicted)],
                  ["Agité, lissée", percent(smoothed[t]), "train"],
                  ["Changements de régime (filtrées)", switches(filtered)],
                  !!base.states && ["Mois bien classés (filtrées)", percent(accuracy(filtered, base.states))],
                ]} />
            ) : results && (
              <ResultCard headline={["Sharpe, temps réel", fr(results.live.sharpe, 2)]} reading={sharpeReading(results.live.sharpe, results.always.sharpe)}
                figures={[
                  ["Sharpe, toujours investi", fr(results.always.sharpe, 2)],
                  ["Sharpe, filtrées", fr(results.filtered.sharpe, 2), "test"],
                  ["Sharpe, lissées", fr(results.smoothed.sharpe, 2), "train"],
                ]} />
            )
          }>
          {part === "mix" && (
            <>
              <MixPlot returns={returns} params={params} month={r} onMonth={(v) => { interrupt(); setR(v); }} />
              <div className="legend">
                <span><i style={{ background: MINT }} /><b>régime calme</b></span>
                <span><i style={{ background: CORAL }} /><b>régime agité</b></span>
                <span><i style={{ background: TEXT }} /><b>leur somme (pointillés)</b></span>
                <span><i style={{ background: MUTED }} /><b>{returns.length} mois observés</b></span>
              </div>
              <button type="button" className="btn control-block" onClick={reset}>Réinitialiser</button>
            </>
          )}
          {part === "months" && (
            <>
              <MonthsPlot returns={returns} states={base.states} filtered={filtered} smoothed={hindsight ? smoothed : null}
                from={from} size={size} current={t}
                onPick={(m) => { interrupt(); walk.go(m - from + 1); }}
                onDrag={(m, value) => { interrupt(); setEdits((e) => ({ ...e, [m]: value })); }} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>filtrée : ce qu'on savait à la date</b></span>
                {hindsight && <span><i style={{ background: SKY }} /><b>lissée : avec tout le futur (pointillés)</b></span>}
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
                <table aria-label="Résultats du backtest">
                  <thead><tr><th scope="col">Stratégie</th><th scope="col">Sharpe ici</th><th scope="col">mois investis</th><th scope="col">Sharpe du cours</th></tr></thead>
                  <tbody>
                    {rows.map((row) => <tr key={row.name}><th scope="row">{row.name}</th><td>{fr(row.run.sharpe, 2)}</td><td>{percent(row.run.invested)}</td><td>{row.course}</td></tr>)}
                  </tbody>
                </table>
              </div>
              <p className="muted small-text">Le cours mesure sur les vrais rendements américains ; sa ligne « réestimés » compare 1970–2026 au même « toujours investi » (0,47).</p>
            </>
          )}

          {part !== "mix" && (
            <PlayBar playing={stepper.running} onToggle={stepper.toggle}
              onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
              onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
              label={testing ? `${Math.round(count / 12)} ans de décisions` : when(t)} />
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={REGIME_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("memory") && (
                <Choice question="Les régimes ont-ils une mémoire ?" value={knobs.memory} options={[[true, "avec"], [false, "sans"]]} onChange={(memory) => set({ memory })} />
              )}
              {challenge.offers.includes("signal") && (
                <Choice question="Quelles probabilités pour décider ?" value={knobs.signal}
                  options={[["smoothed", "lissées (avec le futur)"], ["filtered", "filtrées"], ["live", "filtrées, réestimées chaque année"]]} onChange={(signal) => set({ signal })} />
              )}
              {challenge.offers.includes("months") && (
                <Slider question="Combien de mois d’histoire ?" value={knobs.months} min={SHORT} max={960} step={60} ends={[String(SHORT), "960"]} onChange={(months) => set({ months })} />
              )}
              {challenge.offers.includes("stay") && (
                <Slider question="Quelle chance de rester agité ?" value={knobs.stay} output={fr(knobs.stay, 3)} min={0.5} max={0.995} step={0.005} ends={["0,5", "0,995"]} onChange={(v) => set({ stay: v })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Chaque mois, le marché est dans un régime caché, calme ou agité : on ne voit que le rendement, tiré d’une loi propre au régime.",
            "Les régimes ont une mémoire : l’agitation dure. Le filtre combine ce qu’on croyait hier et ce que dit le rendement d’aujourd’hui.",
            "La probabilité lissée relit le passé avec le futur : elle ne doit jamais piloter une décision.",
            "Le nombre de régimes est une hypothèse, et six paramètres demandent beaucoup d’épisodes pour être estimés.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 6. Rendements simulés à partir des paramètres du cours, estimation et filtre calculés en JavaScript dans votre navigateur.{" "}
            <Link to="/acp">Revoir l'analyse en composantes</Link></>}>
        <section>
          <h2>L'idée en mots simples</h2>
          <p>Chaque mois, le marché est dans un régime caché : calme ou agité. On ne voit que le rendement, tiré d'une loi normale propre au régime. Un mois à −8 % ressemble bien plus à l'agitation qu'un mois à +1 %.</p>
          <p>Les régimes ont une mémoire : l'agitation dure. Le filtre combine ce qu'on croyait hier, poussé d'un mois par les probabilités de transition, avec ce que dit le rendement d'aujourd'hui.</p>
          <p>La probabilité lissée relit l'histoire avec tout ce qui a suivi. Elle décrit bien le passé, mais elle ne doit jamais piloter une décision : c'est regarder le futur.</p>
        </section>
        <section>
          <h2>La formule, en direct</h2>
          <div className="formula panel">
            <Term expr={<>P(agité | r)</>} name="après le rendement" value={percent(month.posterior, 1)} color={CORAL} />
            <span>=</span>
            <Term expr={<>f<sub>agité</sub>(r) × a priori</>} name="agité explique le mois" value={fr(month.f[1] * month.prior, 4)} color={AMBER} />
            <span>/</span>
            <Term expr={<>somme des deux régimes</>} name="vraisemblance du mois" value={fr(month.f[0] * (1 - month.prior) + month.f[1] * month.prior, 4)} color={TEXT} />
          </div>
          <p className="muted small-text">{part === "mix" ? "Sans passé, l'a priori est la part de long terme du régime." : "L'a priori est la probabilité d'hier poussée d'un mois par les transitions."}</p>
        </section>
        <section>
          <h2>Refaire le calcul à la main</h2>
          <p>Un pas du filtre pour le mois affiché ({when(t)}), de rendement {fr(returns[t], 1)} %. Hier, la probabilité d'agitation valait {percent(previous, 1)}.</p>
          <div className="panel hand">
            <table aria-label="Un pas du filtre">
              <thead><tr><th scope="col">Étape</th><th scope="col">calme</th><th scope="col">agité</th></tr></thead>
              <tbody>
                <tr><th scope="row">Vers ce régime depuis le calme</th><td>{fr(params.stay[0], 3)}</td><td>{fr(1 - params.stay[0], 3)}</td></tr>
                <tr><th scope="row">Vers ce régime depuis l'agité</th><td>{fr(1 - params.stay[1], 3)}</td><td>{fr(params.stay[1], 3)}</td></tr>
                <tr><th scope="row">A priori</th><td>{fr(1 - now.predicted, 3)}</td><td>{fr(now.predicted, 3)}</td></tr>
                <tr><th scope="row">Densité du rendement</th><td>{fr(density(returns[t], params.mu[0], params.sigma[0]), 4)}</td><td>{fr(density(returns[t], params.mu[1], params.sigma[1]), 4)}</td></tr>
                <tr><th scope="row">Produit</th><td>{fr(now.calm, 4)}</td><td>{fr(now.turbulent, 4)}</td></tr>
                <tr><th scope="row">Divisé par la somme</th><td>{fr(1 - now.filtered, 3)}</td><td>{fr(now.filtered, 3)}</td></tr>
              </tbody>
            </table>
          </div>
          <p>Le cours estime p<sub>calme→calme</sub> = {fr(COURSE.stay[0], 3)} et p<sub>agité→agité</sub> = {fr(COURSE.stay[1], 3)} : un calme dure en moyenne 1 / (1 − {fr(COURSE.stay[0], 3)}) = {fr(duration(COURSE.stay[0]), 0)} mois, une agitation {fr(duration(COURSE.stay[1]), 0)} mois, et {percent(longRun(COURSE)[0])} des mois sont calmes à long terme.</p>
        </section>
        </CourseSheet>
      )} />
  );
}
