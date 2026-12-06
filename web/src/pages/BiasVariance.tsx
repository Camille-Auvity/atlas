import { useMemo, useRef, useState, type JSX, type PointerEvent, type SVGProps } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { PlayBar } from "../components/lab/PlayBar";
import { Plot } from "../components/lab/Plot";
import { ResultCard } from "../components/lab/ResultCard";
import { SemiLog } from "../components/lab/SemiLog";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, BG, CORAL, cx, cy, dataX, MINT, MUTED, SKY, TEXT, curve } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { BIAS, BIAS_CHALLENGES, biasFits } from "../lib/challenges/foundations";
import { decomposeAt, errorByDegree, repeatedFits } from "../lib/demos/foundations";
import { truth } from "../lib/demos/penalized";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { biasReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const { draws: DRAWS, shown: SHOWN_AT_START, x0: X0, noise: NOISE } = BIAS;
const REFERENCE_DRAWS = 200;
const DEGREES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const PARTS = [
  { id: "draws", name: tr("Tirage après tirage", "Draw after draw") },
  { id: "pieces", name: tr("Les trois morceaux", "The three pieces") },
  { id: "degree", name: tr("Selon le degré", "By degree") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  draws: tr("Appuyez sur Lecture : chaque tirage donne une nouvelle courbe corail. Le trait noir est leur moyenne.", "Press Play: each draw gives a new coral curve. The black line is their average."),
  pieces: tr("Glissez la verticale ambre : l’erreur en ce point se décompose en bruit, biais² et variance.", "Drag the amber vertical: the error at that point breaks down into noise, bias² and variance."),
  degree: tr("Un seul réglage, le degré. Le biais baisse quand le modèle s’assouplit, la variance monte.", "A single setting, the degree. Bias falls as the model gets more flexible, variance rises."),
};

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
type Fits = ReturnType<typeof repeatedFits>;

/** The curves fitted on successive samples, their mean, the truth, and the predictions at x₀. */
function Curves({ fits, x0, handlers, withSample = true }: {
  fits: Fits; x0: number; handlers?: SVGProps<SVGSVGElement>; withSample?: boolean;
}): JSX.Element {
  const latest = fits[fits.length - 1];
  const parts = decomposeAt(fits, x0, NOISE);
  return (
    <>
      <Plot label={tr("Courbes ajustées sur des échantillons successifs", "Curves fitted on successive samples")} handlers={handlers}>
        {fits.slice(0, -1).map((r, i) => <polyline key={i} points={curve(r.f)} fill="none" stroke={CORAL} strokeWidth={1.2} opacity={0.22} />)}
        {withSample && latest.sample.map((p, i) => <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={4.5} fill={SKY} stroke={BG} strokeWidth={1.5} />)}
        <polyline points={curve(latest.f)} fill="none" stroke={CORAL} strokeWidth={2.5} />
        <polyline points={curve((x) => fits.reduce((s, r) => s + r.f(x), 0) / fits.length)} fill="none" stroke={TEXT} strokeWidth={3.5} />
        <polyline points={curve(truth)} fill="none" stroke={MINT} strokeWidth={2.5} strokeDasharray="7 6" />
        <line x1={cx(x0)} x2={cx(x0)} y1={0} y2={430} stroke={AMBER} strokeWidth={1.5} />
        {parts.predictions.map((v, i) => <circle key={i} cx={cx(x0)} cy={clamp(cy(v), -999, 999)} r={3} fill={AMBER} opacity={0.65} />)}
        <circle cx={cx(x0)} cy={clamp(cy(parts.mean), -999, 999)} r={6} fill={TEXT} stroke={BG} strokeWidth={2} />
        <circle cx={cx(x0)} cy={cy(truth(x0))} r={6} fill={MINT} stroke={BG} strokeWidth={2} />
      </Plot>
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr("un ajustement par échantillon", "one fit per sample")}</b></span>
        <span><i style={{ background: TEXT }} /><b>{tr("leur moyenne", "their average")}</b></span>
        <span><i style={{ background: MINT }} /><b>{tr("vraie relation", "true relationship")}</b></span>
        {withSample && <span><i style={{ background: SKY }} /><b>{tr("dernier échantillon", "latest sample")}</b></span>}
        <span><i style={{ background: AMBER }} /><b>{tr("prédictions en x₀", "predictions at x₀")}</b></span>
      </div>
    </>
  );
}

export default function BiasVariance(): JSX.Element {
  useDocumentTitle(tr("Atlas — Biais et variance", "Atlas — Bias and variance"));

  const [part, setPart] = useState<Part>("draws");
  const [settings, setSettings] = useState({ degree: BIAS.degree, n: BIAS.n, noise: NOISE, x0: X0 });
  const [broken, setBroken] = useState(() => untouched(BIAS_CHALLENGES));
  const stepper = useStepper(SHOWN_AT_START, DRAWS, 450);
  const dragging = useRef(false);
  const { degree, n, noise, x0 } = settings;

  const fits = useMemo(() => repeatedFits(DRAWS, n, noise, degree), [n, noise, degree]);
  // The first part reveals the draws one by one; the others show all of them.
  const count = part === "draws" ? stepper.step : DRAWS;
  const shown = fits.slice(0, count);
  const parts = decomposeAt(shown, x0, noise);
  const byDegree = useMemo(
    () => (part === "degree" ? errorByDegree(DEGREES, REFERENCE_DRAWS, n, noise) : null),
    [part, n, noise],
  );

  const set = (change: Partial<typeof settings>) => {
    stepper.stop();
    setSettings((s) => ({ ...s, ...change }));
  };
  const reset = () => {
    set({ degree: BIAS.degree, n: BIAS.n, noise: NOISE, x0: X0 });
    stepper.go(SHOWN_AT_START);
  };
  const goTo = (step: number) => stepper.go(step);
  const open = (next: Part) => {
    stepper.stop();
    setPart(next);
  };

  const moveTo = (event: PointerEvent<SVGSVGElement>) => {
    const [px] = svgPoint(event.currentTarget, event);
    set({ x0: clamp(dataX(px), -0.95, 0.95) });
  };
  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      dragging.current = true;
      moveTo(event);
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      if (dragging.current) moveTo(event);
    },
    onPointerUp: () => {
      dragging.current = false;
    },
  };

  const byHand = decomposeAt(fits.slice(0, 5), x0, noise);
  const f0 = truth(x0);

  const degreeSlider = (
    <Slider question={tr("Quel degré pour la courbe ?", "What degree for the curve?")} value={degree} min={1} max={10} ends={tr(["rigide", "souple"], ["rigid", "flexible"])} onChange={(v) => set({ degree: v })} />
  );
  const sizeSlider = (
    <Slider question={tr("Combien de points par échantillon ?", "How many points per sample?")} value={n} min={12} max={60} ends={tr(["peu", "beaucoup"], ["few", "many"])} onChange={(v) => set({ n: v })} />
  );
  const result = (
    <ResultCard headline={[tr("Erreur attendue en x₀", "Expected error at x₀"), num(parts.total, 4)]} reading={biasReading(shown.length, parts.bias2, parts.variance, parts.noise2)}
      figures={[
        [tr("Biais² en x₀", "Bias² at x₀"), num(parts.bias2, 4), "train"],
        [tr("Variance en x₀", "Variance at x₀"), num(parts.variance, 4), "test"],
        [tr("Bruit σ²", "Noise σ²"), num(parts.noise2, 4)],
      ]} />
  );

  return (
    <ThreeMoments to="/biais-variance" title={tr("Biais et variance", "Bias and variance")}
      lead={tr("Refaites la même expérience avec d'autres données. Ce que le modèle rate toujours, c'est le biais. Ce qui change d'une fois à l'autre, c'est la variance.", "Repeat the same experiment with other data. What the model always misses is the bias. What changes from one time to the next is the variance.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]} result={result}
          controls={
            <>
              {part === "draws" && degreeSlider}
              {part === "pieces" && (
                <>
                  <Slider question={tr("Où mesurer l’erreur (x₀) ?", "Where to measure the error (x₀)?")} value={x0} output={num(x0, 2)} min={-0.95} max={0.95} step={0.01} onChange={(v) => set({ x0: v })} />
                  {sizeSlider}
                  <details className="more">
                    <summary>{tr("Un autre réglage", "Another setting")}</summary>
                    <Slider question={tr("Quel niveau de bruit ?", "How much noise?")} value={noise} output={num(noise, 2)} min={0.05} max={0.6} step={0.01} ends={tr(["net", "très bruité"], ["clean", "very noisy"])} onChange={(v) => set({ noise: v })} />
                  </details>
                </>
              )}
              {part === "degree" && (
                <>
                  {degreeSlider}
                  <details className="more">
                    <summary>{tr("Un autre réglage", "Another setting")}</summary>
                    <div className="control-block">{sizeSlider}</div>
                  </details>
                </>
              )}
            </>
          }>
          {part === "draws" && (
            <>
              <p className="hint">{tr("Glissez sur le graphique pour déplacer la verticale x₀.", "Drag on the chart to move the vertical x₀.")}</p>
              <Curves fits={shown} x0={x0} handlers={handlers} />
              <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => goTo(stepper.step - 1)} onForward={() => goTo(stepper.step + 1)}
                onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={tr(`tirage ${stepper.step} / ${DRAWS}`, `draw ${stepper.step} / ${DRAWS}`)} />
            </>
          )}
          {part === "pieces" && (
            <>
              <p className="hint">{tr(`Glissez sur le graphique pour déplacer la verticale x₀. Moyenne sur les ${DRAWS} tirages.`, `Drag on the chart to move the vertical x₀. Average over the ${DRAWS} draws.`)}</p>
              <Curves fits={shown} x0={x0} handlers={handlers} withSample={false} />
              <h3>{tr(`L'erreur attendue en x₀ = ${num(x0, 2)}, en trois morceaux`, `The expected error at x₀ = ${num(x0, 2)}, in three pieces`)}</h3>
              <div className="stack" role="img" aria-label={tr(`Bruit ${num(parts.noise2, 4)}, biais au carré ${num(parts.bias2, 4)}, variance ${num(parts.variance, 4)}`, `Noise ${num(parts.noise2, 4)}, squared bias ${num(parts.bias2, 4)}, variance ${num(parts.variance, 4)}`)}>
                {([[tr("bruit", "noise"), parts.noise2, MUTED], [tr("biais²", "bias²"), parts.bias2, SKY], ["variance", parts.variance, AMBER]] as const).map(([name, value, color]) => (
                  <i key={name} style={{ flexGrow: value / parts.total, background: color }} />
                ))}
              </div>
              <div className="legend">
                <span><i style={{ background: MUTED }} /><b>{tr("bruit", "noise")} {num(parts.noise2, 4)}</b></span>
                <span><i style={{ background: SKY }} /><b>{tr("biais²", "bias²")} {num(parts.bias2, 4)}</b></span>
                <span><i style={{ background: AMBER }} /><b>variance {num(parts.variance, 4)}</b></span>
              </div>
            </>
          )}
          {part === "degree" && byDegree && (
            <>
              <p className="hint">{tr("Cliquez pour choisir un degré. Échelle logarithmique.", "Click to choose a degree. Logarithmic scale.")}</p>
              <SemiLog degrees={DEGREES} selected={degree} label={tr("Biais, variance et erreur en fonction du degré", "Bias, variance and error as a function of degree")} onSelect={(d) => set({ degree: d })}
                series={[
                  { name: tr("erreur attendue", "expected error"), color: CORAL, values: byDegree.map((r) => r.total) },
                  { name: tr("biais²", "bias²"), color: SKY, values: byDegree.map((r) => r.bias2) },
                  { name: "variance", color: AMBER, values: byDegree.map((r) => r.variance) },
                  { name: tr("entraînement", "training"), color: MINT, values: byDegree.map((r) => r.training) },
                  { name: tr("bruit", "noise"), color: MUTED, values: byDegree.map((r) => r.noise2), dashed: true },
                ]} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>{tr("erreur attendue sur du neuf", "expected error on new data")}</b></span>
                <span><i style={{ background: SKY }} /><b>{tr("biais²", "bias²")}</b></span>
                <span><i style={{ background: AMBER }} /><b>variance</b></span>
                <span><i style={{ background: MINT }} /><b>{tr("erreur d'entraînement", "training error")}</b></span>
                <span><i style={{ background: MUTED }} /><b>{tr("bruit σ² (pointillés)", "noise σ² (dotted)")}</b></span>
              </div>
              <p className="muted small-text">{tr(`Moyennes sur ${REFERENCE_DRAWS} échantillons et sur x entre −0,9 et 0,9.`, `Averages over ${REFERENCE_DRAWS} samples and over x between −0.9 and 0.9.`)}</p>
            </>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={BIAS_CHALLENGES} state={broken} onState={setBroken}
          stage={(_, knobs) => <Curves fits={biasFits(knobs)} x0={X0} withSample={false} />}
          controls={(challenge, knobs, change) => (
            <>
              {challenge.offers.includes("degree") && (
                <Slider question={tr("Quel degré pour la courbe ?", "What degree for the curve?")} value={knobs.degree} min={1} max={10} ends={tr(["rigide", "souple"], ["rigid", "flexible"])} onChange={(v) => change({ degree: v })} />
              )}
              {challenge.offers.includes("n") && (
                <Slider question={tr("Combien de points par échantillon ?", "How many points per sample?")} value={knobs.n} min={12} max={60} ends={tr(["peu", "beaucoup"], ["few", "many"])} onChange={(v) => change({ n: v })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "Un jeu de données n’est qu’un tirage : recommencer donnerait une autre courbe.",
            "Biais : l’écart entre la courbe moyenne et la vraie relation. Il baisse quand le modèle s’assouplit.",
            "Variance : l’agitation autour de cette moyenne. Elle monte avec la souplesse et baisse avec le nombre de points.",
            "Le bruit reste, quel que soit le modèle.",
          ], [
            "A dataset is just one draw: starting over would give another curve.",
            "Bias: the gap between the average curve and the true relationship. It falls as the model gets more flexible.",
            "Variance: the scatter around that average. It rises with flexibility and falls with the number of points.",
            "The noise stays, whatever the model.",
          ])}
          source={<>{tr("Source : Introduction to Machine Learning, séance 1. Données simulées, calculs en JavaScript dans votre navigateur.", "Source: Introduction to Machine Learning, session 1. Simulated data, computed in JavaScript in your browser.")}{" "}
            <Link to="/validation-croisee">{tr("Comment choisir le degré : la validation croisée", "How to choose the degree: cross-validation")}</Link></>}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Un jeu de données n'est qu'un tirage parmi d'autres. Si l'on recommençait, on ajusterait une courbe un peu différente.", "A dataset is just one draw among many. If you started over, you would fit a slightly different curve.")}</p>
            <p>{tr("Le biais mesure l'écart entre la courbe moyenne et la vraie relation : le modèle est trop rigide pour la représenter. La variance mesure l'agitation autour de cette moyenne : elle grandit avec la souplesse et diminue quand on a plus de points.", "Bias measures the gap between the average curve and the true relationship: the model is too rigid to represent it. Variance measures the scatter around that average: it grows with flexibility and shrinks when you have more points.")}</p>
            <p>{tr("Il reste le bruit, qu'aucun modèle ne peut battre. En finance, il forme la plus grande part de la variance des rendements, d'où l'avantage fréquent des modèles simples.", "What remains is noise, which no model can beat. In finance, it makes up most of the variance of returns, hence the frequent advantage of simple models.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>E(y<sub>0</sub> − f̂(x<sub>0</sub>))<sup>2</sup></>} name={tr("erreur attendue", "expected error")} value={num(parts.total, 4)} color={TEXT} />
              <span>=</span>
              <Term expr={<>σ<sup>2</sup></>} name={tr("bruit", "noise")} value={num(parts.noise2, 4)} color={MUTED} />
              <span>+</span>
              <Term expr={<>(f(x<sub>0</sub>) − E f̂(x<sub>0</sub>))<sup>2</sup></>} name={tr("biais²", "bias²")} value={num(parts.bias2, 4)} color={SKY} />
              <span>+</span>
              <Term expr={<>E(f̂(x<sub>0</sub>) − E f̂(x<sub>0</sub>))<sup>2</sup></>} name="variance" value={num(parts.variance, 4)} color={AMBER} />
            </div>
            <p className="muted small-text">{tr(`Les espérances sont estimées par la moyenne sur les ${shown.length} tirages de « Manipuler ». Le bruit est connu, puisque les données sont simulées.`, `The expectations are estimated by the average over the ${shown.length} draws of “Play”. The noise is known, since the data are simulated.`)}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr(`Prenez les ${byHand.predictions.length} premiers tirages et leurs prédictions en x₀ = ${num(x0, 2)}, où la vraie valeur est f(x₀) = ${num(f0)}.`, `Take the first ${byHand.predictions.length} draws and their predictions at x₀ = ${num(x0, 2)}, where the true value is f(x₀) = ${num(f0)}.`)}</p>
            <div className="panel hand">
              <table>
                <thead><tr><th scope="col">{tr("Tirage", "Draw")}</th><th scope="col">f̂(x₀)</th><th scope="col">{tr("écart à la moyenne", "gap to the average")}</th><th scope="col">{tr("écart au carré", "squared gap")}</th></tr></thead>
                <tbody>
                  {byHand.predictions.map((v, i) => (
                    <tr key={i}><th scope="row">{i + 1}</th><td>{num(v)}</td><td>{num(v - byHand.mean)}</td><td>{num((v - byHand.mean) ** 2, 4)}</td></tr>
                  ))}
                  <tr><th scope="row">{tr("Moyenne", "Average")}</th><td>{num(byHand.mean)}</td><td colSpan={2}>{tr(`variance = moyenne des carrés = ${num(byHand.variance, 4)}`, `variance = average of the squares = ${num(byHand.variance, 4)}`)}</td></tr>
                  <tr><th scope="row">{tr("Biais²", "Bias²")}</th><td colSpan={3}>({num(f0)} − {num(byHand.mean)})² = {num(byHand.bias2, 4)}</td></tr>
                  <tr><th scope="row">Total</th><td colSpan={3}>{num(byHand.noise2, 4)} + {num(byHand.bias2, 4)} + {num(byHand.variance, 4)} = {num(byHand.total, 4)}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </CourseSheet>
      )} />
  );
}
