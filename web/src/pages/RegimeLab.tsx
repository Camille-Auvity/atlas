import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { LabHead } from "../components/lab/LabHead";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { MixPlot, MonthsPlot, WealthPlot, type Wealth } from "../components/lab/regimeCharts";
import { Term } from "../components/lab/Term";
import { useStepper } from "../components/lab/useStepper";
import { AMBER, CORAL, MINT, MUTED, SKY, TEXT } from "../components/lab/view";
import {
  accuracy, backtest, COURSE, density, duration, fatTails, filter, fit, longRun, memoryless, realTime, simulate, smooth, step, switches,
  type Params,
} from "../lib/demos/regimes";
import { fr } from "../lib/format";
import { returnReading, sharpeReading, spellReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

type Tab = "mix" | "months" | "backtest";
/** "model": drawn from the course's two regimes. "fat": one regime with fat tails. "short": ten years. */
type Kind = "model" | "fat" | "short";
type Sample = { returns: number[]; states: number[] | null };

const END = Number.MAX_SAFE_INTEGER;
const MONTHS = 957;
const SHORT = 120;
const SIZE = 60;
const DRAWS = 20;
const HINTS: Record<Tab, string> = {
  mix: "Glissez la ligne ambre : un rendement, et sa probabilité de venir du régime agité.",
  months: "Cliquez un mois, ou glissez sa barre pour changer le rendement. Fond ambre : agitation réelle.",
  backtest: "Chaque fin de mois : rester investi si le calme est le plus probable, sinon placer sans risque.",
};

const percent = (v: number, digits = 0) => `${fr(v * 100, digits)} %`;
const when = (t: number) => `année ${Math.floor(t / 12)}, mois ${(t % 12) + 1}`;

function sample(kind: Kind, seed: number): Sample {
  if (kind === "fat") return { returns: fatTails(MONTHS, seed), states: null };
  return simulate(COURSE, kind === "short" ? SHORT : MONTHS, kind === "short" ? 101 + seed : seed);
}

/** A window that opens on calm months and walks into a long turbulent spell. */
function windowFor({ returns, states }: Sample): number {
  const marks = states ?? filter(returns, fit(returns).params).filtered.map((p) => (p > 0.5 ? 1 : 0));
  const first = returns.length > 400 ? 240 : 12;
  for (let t = first; t + 40 < returns.length; t++) {
    if (marks[t - 1] === 0 && marks.slice(t, t + 8).every((s) => s === 1)) return Math.max(0, t - 18);
  }
  return Math.max(0, Math.min(first, returns.length - SIZE));
}

/** Months shown before the isolated crash. */
const BEFORE = 36;

/** The middle of the two calmest years, after the first twenty. */
function quietest(turbulent: number[]): number {
  const noise = (t: number) => turbulent.slice(t - 12, t + 13).reduce((a, p) => a + p, 0);
  let found = 240;
  for (let t = 240; t + SIZE - BEFORE < turbulent.length; t++) if (noise(t) < noise(found)) found = t;
  return found;
}

const startOf = (n: number) => (n > 400 ? 240 : 60);

/** The strategies of the course, on the months after the first twenty years. */
function strategies(returns: number[], params: Params) {
  const from = startOf(returns.length);
  return {
    from,
    always: backtest(returns, null, from),
    smoothed: backtest(returns, smooth(returns, params), from),
    filtered: backtest(returns, filter(returns, params).filtered, from),
    live: backtest(returns, realTime(returns, from), from),
  };
}

type View = { kind: Kind; seed: number; from: number };
const opening = (): View => ({ kind: "model", seed: 1, from: windowFor(sample("model", 1)) });

export default function RegimeLab(): JSX.Element {
  useDocumentTitle("Atlas — Détection de régimes");

  const [tab, setTab] = useState<Tab>("mix");
  const [view, setView] = useState(opening);
  const [edits, setEdits] = useState<Record<number, number>>({});
  const [source, setSource] = useState<"fit" | "course">("fit");
  const [memory, setMemory] = useState(true);
  const [stay, setStay] = useState<[number | null, number | null]>([null, null]);
  const [hindsight, setHindsight] = useState(true);
  const [r, setR] = useState(-8);
  const [verdict, setVerdict] = useState<string | null>(null);

  const base = useMemo(() => sample(view.kind, view.seed), [view.kind, view.seed]);
  const returns = useMemo(() => base.returns.map((v, t) => edits[t] ?? v), [base, edits]);
  const estimate = useMemo(() => fit(returns).params, [returns]);
  const chosen = source === "course" && view.kind !== "fat" ? COURSE : estimate;
  const tuned: Params = useMemo(() => ({ ...chosen, stay: [stay[0] ?? chosen.stay[0], stay[1] ?? chosen.stay[1]] }), [chosen, stay]);
  const params = useMemo(() => (memory ? tuned : memoryless(tuned)), [tuned, memory]);
  const filtered = useMemo(() => filter(returns, params).filtered, [returns, params]);
  const smoothed = useMemo(() => smooth(returns, params), [returns, params]);
  const testing = tab === "backtest";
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
    setVerdict(null);
  };
  const load = (kind: Kind, seed: number) => {
    setView({ kind, seed, from: windowFor(sample(kind, seed)) });
    setEdits({});
    setStay([null, null]);
    walk.end();
    grow.end();
  };
  const reset = () => {
    interrupt();
    setTab("mix");
    load("model", 1);
    setSource("fit");
    setMemory(true);
    setHindsight(true);
    setR(-8);
  };

  const breakWith = (scenario: "memory" | "future" | "live" | "fat" | "short" | "crash") => {
    walk.stop();
    grow.stop();
    walk.end();
    grow.end();
    setStay([null, null]);
    setSource("fit");
    setMemory(scenario !== "memory");
    setEdits({});
    const ordinary = view.kind === "model" ? view : opening();
    const data = sample("model", ordinary.seed);
    const found = fit(data.returns).params;

    if (scenario === "fat") {
      const heavy = fatTails(MONTHS, 1);
      const two = fit(heavy).params;
      setTab("months");
      setView({ kind: "fat", seed: 1, from: windowFor({ returns: heavy, states: null }) });
      setVerdict(`Un seul régime, mais des queues épaisses : le modèle en « trouve » deux, d'écarts-types ${fr(two.sigma[0], 1)} % et ${fr(two.sigma[1], 1)} %, le second ne durant que ${fr(duration(two.stay[1]), 1)} mois en moyenne. Le nombre de régimes est une hypothèse, pas une découverte.`);
    } else if (scenario === "short") {
      const ten = sample("short", 1);
      const few = fit(ten.returns).params;
      setTab("mix");
      setView({ kind: "short", seed: 1, from: windowFor(ten) });
      setVerdict(`${SHORT} mois seulement : sur ce tirage, la moyenne calme est estimée à ${fr(few.mu[0], 2)} % par mois et la probabilité de rester calme à ${fr(few.stay[0], 2)}, alors que les données sont fabriquées avec ${fr(COURSE.mu[0], 2)} % et ${fr(COURSE.stay[0], 3)}. Trop peu d'épisodes pour estimer six paramètres.`);
    } else {
      setView(ordinary);
      if (scenario === "memory") {
        const kept = switches(filter(data.returns, found).filtered);
        const lost = switches(filter(data.returns, memoryless(found)).filtered);
        setTab("months");
        setVerdict(`Sans mémoire, chaque mois est tiré à neuf : le régime le plus probable change ${lost} fois en ${MONTHS} mois, contre ${kept} fois avec mémoire. Avec la mémoire, l'agitation dure.`);
      } else if (scenario === "future") {
        const s = strategies(data.returns, found);
        setTab("backtest");
        setHindsight(true);
        setVerdict(`Avec les probabilités lissées, le ratio de Sharpe monte à ${fr(s.smoothed.sharpe, 2)}, contre ${fr(s.always.sharpe, 2)} en restant toujours investi. Mais elles utilisent les rendements futurs. Avec les filtrées, connues à la date de la décision : ${fr(s.filtered.sharpe, 2)}.`);
      } else if (scenario === "live") {
        const s = strategies(data.returns, found);
        let wins = 0;
        for (let seed = 1; seed <= DRAWS; seed++) {
          const other = simulate(COURSE, MONTHS, seed).returns;
          if (backtest(other, realTime(other, 240), 240).sharpe > backtest(other, null, 240).sharpe) wins++;
        }
        setTab("backtest");
        setVerdict(`Paramètres réestimés chaque année sur le seul passé : Sharpe ${fr(s.live.sharpe, 2)}, contre ${fr(s.filtered.sharpe, 2)} avec les paramètres de tout l'échantillon et ${fr(s.always.sharpe, 2)} toujours investi. Sur ${DRAWS} tirages, la stratégie en temps réel bat « toujours investi » ${wins} fois, alors que ces données suivent exactement le modèle. Sur les vrais rendements, le cours trouve 0,30 contre 0,47.`);
      } else {
        const calm = filter(data.returns, found).filtered;
        const at = quietest(calm);
        const struck = data.returns.map((v, i) => (i === at ? -25 : v));
        const after = filter(struck, fit(struck).params).filtered;
        let lasting = 0;
        while (at + lasting < after.length && after[at + lasting] > 0.5) lasting++;
        setTab("months");
        setView({ ...ordinary, from: at - BEFORE });
        setEdits({ [at]: -25 });
        walk.go(BEFORE + 1);
        setVerdict(`Un krach de −25 % placé dans une période calme : la probabilité d'agitation passe de ${percent(after[at - 1])} le mois d'avant à ${percent(after[at])}. ${lasting > 1 ? `Elle ne repasse sous 50 % que ${lasting} mois plus tard.` : "Elle repasse sous 50 % dès le mois suivant."}`);
      }
    }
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

  const month = tab === "mix"
    ? { r, prior: shares[1], f: [density(r, params.mu[0], params.sigma[0]), density(r, params.mu[1], params.sigma[1])], posterior: alone.filtered }
    : { r: returns[t], prior: now.predicted, f: [density(returns[t], params.mu[0], params.sigma[0]), density(returns[t], params.mu[1], params.sigma[1])], posterior: now.filtered };

  return (
    <>
      <LabHead to="/detection-de-regimes" title="Détection de régimes"
        lead="Le marché passe par des périodes calmes et agitées que personne n'annonce. Retrouvez-les à partir des seuls rendements, sans tricher avec le futur." />

      <div className="lab">
        <section className="stage panel" aria-label="Graphique">
          <div className="stage-top">
            <div className="seg" role="tablist" aria-label="Graphique affiché">
              <button type="button" role="tab" aria-selected={tab === "mix"} onClick={() => { interrupt(); setTab("mix"); }}>Deux régimes</button>
              <button type="button" role="tab" aria-selected={tab === "months"} onClick={() => { interrupt(); setTab("months"); }}>Mois par mois</button>
              <button type="button" role="tab" aria-selected={tab === "backtest"} onClick={() => { interrupt(); setTab("backtest"); }}>Le backtest</button>
            </div>
            <p className="hint">{HINTS[tab]}</p>
          </div>

          {tab === "mix" && (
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
          {tab === "months" && (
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

          {tab !== "mix" && (
            <PlayBar playing={stepper.running} onToggle={() => { setVerdict(null); stepper.toggle(); }}
              onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
              onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
              label={testing ? `${Math.round(count / 12)} ans de décisions` : when(t)} />
          )}
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            {tab === "mix" && (
              <label className="slider">
                <span className="slider-label"><span>Quel rendement ce mois-ci ?</span><output>{fr(r, 1)} %</output></span>
                <input type="range" min={-25} max={20} step={0.1} value={r} aria-label="Quel rendement ce mois-ci ?" onChange={(e) => { interrupt(); setR(Number(e.target.value)); }} />
                <span className="ends"><span>krach</span><span>euphorie</span></span>
              </label>
            )}
            {tab === "months" && (
              <>
                <label className="slider">
                  <span className="slider-label"><span>À partir de quand afficher ?</span><output>{when(from)}</output></span>
                  <input type="range" min={0} max={returns.length - size} step={1} value={from} aria-label="À partir de quand afficher ?" onChange={(e) => { interrupt(); setView((v) => ({ ...v, from: Number(e.target.value) })); }} />
                </label>
                {([0, 1] as const).map((k) => (
                  <label key={k} className="slider control-block">
                    <span className="slider-label"><span>{k === 0 ? "Quelle chance de rester calme ?" : "Quelle chance de rester agité ?"}</span><output>{fr(params.stay[k], 3)}</output></span>
                    <input type="range" min={0.5} max={0.995} step={0.005} value={params.stay[k]} disabled={!memory} aria-label={k === 0 ? "Quelle chance de rester calme ?" : "Quelle chance de rester agité ?"}
                      onChange={(e) => { interrupt(); const v = Number(e.target.value); setStay((s) => (k === 0 ? [v, s[1]] : [s[0], v])); }} />
                  </label>
                ))}
                <div className="control-block">
                  <span className="slider-label">Montrer les probabilités lissées ?</span>
                  <div className="seg" role="group" aria-label="Montrer les probabilités lissées ?">
                    <button type="button" aria-pressed={hindsight} onClick={() => setHindsight(true)}>montrer</button>
                    <button type="button" aria-pressed={!hindsight} onClick={() => setHindsight(false)}>cacher</button>
                  </div>
                </div>
              </>
            )}
            <div className="control-block">
              <span className="slider-label">Les régimes ont-ils une mémoire ?</span>
              <div className="seg" role="group" aria-label="Les régimes ont-ils une mémoire ?">
                <button type="button" aria-pressed={memory} onClick={() => { interrupt(); setMemory(true); }}>avec</button>
                <button type="button" aria-pressed={!memory} onClick={() => { interrupt(); setMemory(false); }}>sans</button>
              </div>
            </div>
            {view.kind !== "fat" && (
              <div className="control-block">
                <span className="slider-label">Quels paramètres ?</span>
                <div className="seg" role="group" aria-label="Quels paramètres ?">
                  <button type="button" aria-pressed={source === "fit"} onClick={() => { interrupt(); setSource("fit"); setStay([null, null]); }}>estimés</button>
                  <button type="button" aria-pressed={source === "course"} onClick={() => { interrupt(); setSource("course"); setStay([null, null]); }}>ceux du cours</button>
                </div>
              </div>
            )}

            <div className="row control-block">
              <button type="button" className="btn small" onClick={() => { interrupt(); load(view.kind, view.seed + 1); }}>Nouveau tirage</button>
            </div>
          </div>

          {tab === "mix" && (
            <ResultCard wide headline={["Agité, ce rendement seul", percent(alone.filtered)]} reading={returnReading(alone.filtered)}
              figures={[
                ["Calme : moyenne, écart-type", `${fr(params.mu[0], 2)} ; ${fr(params.sigma[0], 1)}`, "train"],
                ["Agité : moyenne, écart-type", `${fr(params.mu[1], 2)} ; ${fr(params.sigma[1], 1)}`, "test"],
                ["Part de mois calmes à long terme", percent(shares[0])],
                ["Durée moyenne du calme", `${fr(duration(params.stay[0]), 1)} mois`],
                ["Durée moyenne de l'agitation", `${fr(duration(params.stay[1]), 1)} mois`],
              ]} />
          )}
          {tab === "months" && (
            <ResultCard headline={["Agité, filtrée", percent(filtered[t])]} reading={spellReading(filtered[t], hindsight ? smoothed[t] : null)}
              figures={[
                ["Rendement du mois", `${fr(returns[t], 1)} %`],
                ["Agité, avant de le voir", percent(now.predicted)],
                ["Agité, lissée", percent(smoothed[t]), "train"],
                ["Changements de régime (filtrées)", switches(filtered)],
                !!base.states && ["Mois bien classés (filtrées)", percent(accuracy(filtered, base.states))],
              ]} />
          )}
          {testing && results && (
            <ResultCard headline={["Sharpe, temps réel", fr(results.live.sharpe, 2)]} reading={sharpeReading(results.live.sharpe, results.always.sharpe)}
              figures={[
                ["Sharpe, toujours investi", fr(results.always.sharpe, 2)],
                ["Sharpe, filtrées", fr(results.filtered.sharpe, 2), "test"],
                ["Sharpe, lissées", fr(results.smoothed.sharpe, 2), "train"],
              ]} />
          )}

          <div className="panel">
            <h3>Casse le modèle</h3>
            <div className="breaks">
              <button type="button" className="btn primary" onClick={() => breakWith("memory")}>Retirer la mémoire</button>
              <button type="button" className="btn" onClick={() => breakWith("future")}>Regarder le futur</button>
              <button type="button" className="btn" onClick={() => breakWith("live")}>Estimer en temps réel</button>
              <button type="button" className="btn" onClick={() => breakWith("fat")}>Un seul régime à queues épaisses</button>
              <button type="button" className="btn" onClick={() => breakWith("short")}>Très peu d'histoire</button>
              <button type="button" className="btn" onClick={() => breakWith("crash")}>Un krach isolé</button>
            </div>
            {verdict && <p className="verdict" role="status">{verdict}</p>}
          </div>
        </aside>
      </div>

      <div className="explain">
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
          <p className="muted small-text">{tab === "mix" ? "Sans passé, l'a priori est la part de long terme du régime." : "L'a priori est la probabilité d'hier poussée d'un mois par les transitions."}</p>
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
        <p className="source">
          Source : Introduction to Machine Learning, séance 6. Rendements simulés à partir des paramètres du cours, estimation et filtre calculés en JavaScript dans votre navigateur.{" "}
          <Link to="/acp">Revoir l'analyse en composantes</Link>
        </p>
      </div>
    </>
  );
}
