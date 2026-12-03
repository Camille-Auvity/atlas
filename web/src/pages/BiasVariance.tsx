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
import { fr } from "../lib/format";
import { biasReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const { draws: DRAWS, shown: SHOWN_AT_START, x0: X0, noise: NOISE } = BIAS;
const REFERENCE_DRAWS = 200;
const DEGREES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const PARTS = [
  { id: "draws", name: "Tirage après tirage" },
  { id: "pieces", name: "Les trois morceaux" },
  { id: "degree", name: "Selon le degré" },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  draws: "Appuyez sur Lecture : chaque tirage donne une nouvelle courbe corail. Le trait noir est leur moyenne.",
  pieces: "Glissez la verticale ambre : l’erreur en ce point se décompose en bruit, biais² et variance.",
  degree: "Un seul réglage, le degré. Le biais baisse quand le modèle s’assouplit, la variance monte.",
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
      <Plot label="Courbes ajustées sur des échantillons successifs" handlers={handlers}>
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
        <span><i style={{ background: CORAL }} /><b>un ajustement par échantillon</b></span>
        <span><i style={{ background: TEXT }} /><b>leur moyenne</b></span>
        <span><i style={{ background: MINT }} /><b>vraie relation</b></span>
        {withSample && <span><i style={{ background: SKY }} /><b>dernier échantillon</b></span>}
        <span><i style={{ background: AMBER }} /><b>prédictions en x₀</b></span>
      </div>
    </>
  );
}

export default function BiasVariance(): JSX.Element {
  useDocumentTitle("Atlas — Biais et variance");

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
    <Slider question="Quel degré pour la courbe ?" value={degree} min={1} max={10} ends={["rigide", "souple"]} onChange={(v) => set({ degree: v })} />
  );
  const sizeSlider = (
    <Slider question="Combien de points par échantillon ?" value={n} min={12} max={60} ends={["peu", "beaucoup"]} onChange={(v) => set({ n: v })} />
  );
  const result = (
    <ResultCard headline={["Erreur attendue en x₀", fr(parts.total, 4)]} reading={biasReading(shown.length, parts.bias2, parts.variance, parts.noise2)}
      figures={[
        ["Biais² en x₀", fr(parts.bias2, 4), "train"],
        ["Variance en x₀", fr(parts.variance, 4), "test"],
        ["Bruit σ²", fr(parts.noise2, 4)],
      ]} />
  );

  return (
    <ThreeMoments to="/biais-variance" title="Biais et variance"
      lead="Refaites la même expérience avec d'autres données. Ce que le modèle rate toujours, c'est le biais. Ce qui change d'une fois à l'autre, c'est la variance."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]} result={result}
          controls={
            <>
              {part === "draws" && degreeSlider}
              {part === "pieces" && (
                <>
                  <Slider question="Où mesurer l’erreur (x₀) ?" value={x0} output={fr(x0, 2)} min={-0.95} max={0.95} step={0.01} onChange={(v) => set({ x0: v })} />
                  {sizeSlider}
                  <details className="more">
                    <summary>Un autre réglage</summary>
                    <Slider question="Quel niveau de bruit ?" value={noise} output={fr(noise, 2)} min={0.05} max={0.6} step={0.01} ends={["net", "très bruité"]} onChange={(v) => set({ noise: v })} />
                  </details>
                </>
              )}
              {part === "degree" && (
                <>
                  {degreeSlider}
                  <details className="more">
                    <summary>Un autre réglage</summary>
                    <div className="control-block">{sizeSlider}</div>
                  </details>
                </>
              )}
            </>
          }>
          {part === "draws" && (
            <>
              <p className="hint">Glissez sur le graphique pour déplacer la verticale x₀.</p>
              <Curves fits={shown} x0={x0} handlers={handlers} />
              <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => goTo(stepper.step - 1)} onForward={() => goTo(stepper.step + 1)}
                onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={`tirage ${stepper.step} / ${DRAWS}`} />
            </>
          )}
          {part === "pieces" && (
            <>
              <p className="hint">Glissez sur le graphique pour déplacer la verticale x₀. Moyenne sur les {DRAWS} tirages.</p>
              <Curves fits={shown} x0={x0} handlers={handlers} withSample={false} />
              <h3>L'erreur attendue en x₀ = {fr(x0, 2)}, en trois morceaux</h3>
              <div className="stack" role="img" aria-label={`Bruit ${fr(parts.noise2, 4)}, biais au carré ${fr(parts.bias2, 4)}, variance ${fr(parts.variance, 4)}`}>
                {([["bruit", parts.noise2, MUTED], ["biais²", parts.bias2, SKY], ["variance", parts.variance, AMBER]] as const).map(([name, value, color]) => (
                  <i key={name} style={{ flexGrow: value / parts.total, background: color }} />
                ))}
              </div>
              <div className="legend">
                <span><i style={{ background: MUTED }} /><b>bruit {fr(parts.noise2, 4)}</b></span>
                <span><i style={{ background: SKY }} /><b>biais² {fr(parts.bias2, 4)}</b></span>
                <span><i style={{ background: AMBER }} /><b>variance {fr(parts.variance, 4)}</b></span>
              </div>
            </>
          )}
          {part === "degree" && byDegree && (
            <>
              <p className="hint">Cliquez pour choisir un degré. Échelle logarithmique.</p>
              <SemiLog degrees={DEGREES} selected={degree} label="Biais, variance et erreur en fonction du degré" onSelect={(d) => set({ degree: d })}
                series={[
                  { name: "erreur attendue", color: CORAL, values: byDegree.map((r) => r.total) },
                  { name: "biais²", color: SKY, values: byDegree.map((r) => r.bias2) },
                  { name: "variance", color: AMBER, values: byDegree.map((r) => r.variance) },
                  { name: "entraînement", color: MINT, values: byDegree.map((r) => r.training) },
                  { name: "bruit", color: MUTED, values: byDegree.map((r) => r.noise2), dashed: true },
                ]} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>erreur attendue sur du neuf</b></span>
                <span><i style={{ background: SKY }} /><b>biais²</b></span>
                <span><i style={{ background: AMBER }} /><b>variance</b></span>
                <span><i style={{ background: MINT }} /><b>erreur d'entraînement</b></span>
                <span><i style={{ background: MUTED }} /><b>bruit σ² (pointillés)</b></span>
              </div>
              <p className="muted small-text">Moyennes sur {REFERENCE_DRAWS} échantillons et sur x entre −0,9 et 0,9.</p>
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
                <Slider question="Quel degré pour la courbe ?" value={knobs.degree} min={1} max={10} ends={["rigide", "souple"]} onChange={(v) => change({ degree: v })} />
              )}
              {challenge.offers.includes("n") && (
                <Slider question="Combien de points par échantillon ?" value={knobs.n} min={12} max={60} ends={["peu", "beaucoup"]} onChange={(v) => change({ n: v })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Un jeu de données n’est qu’un tirage : recommencer donnerait une autre courbe.",
            "Biais : l’écart entre la courbe moyenne et la vraie relation. Il baisse quand le modèle s’assouplit.",
            "Variance : l’agitation autour de cette moyenne. Elle monte avec la souplesse et baisse avec le nombre de points.",
            "Le bruit reste, quel que soit le modèle.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 1. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/validation-croisee">Comment choisir le degré : la validation croisée</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Un jeu de données n'est qu'un tirage parmi d'autres. Si l'on recommençait, on ajusterait une courbe un peu différente.</p>
            <p>Le biais mesure l'écart entre la courbe moyenne et la vraie relation : le modèle est trop rigide pour la représenter. La variance mesure l'agitation autour de cette moyenne : elle grandit avec la souplesse et diminue quand on a plus de points.</p>
            <p>Il reste le bruit, qu'aucun modèle ne peut battre. En finance, il forme la plus grande part de la variance des rendements, d'où l'avantage fréquent des modèles simples.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>E(y<sub>0</sub> − f̂(x<sub>0</sub>))<sup>2</sup></>} name="erreur attendue" value={fr(parts.total, 4)} color={TEXT} />
              <span>=</span>
              <Term expr={<>σ<sup>2</sup></>} name="bruit" value={fr(parts.noise2, 4)} color={MUTED} />
              <span>+</span>
              <Term expr={<>(f(x<sub>0</sub>) − E f̂(x<sub>0</sub>))<sup>2</sup></>} name="biais²" value={fr(parts.bias2, 4)} color={SKY} />
              <span>+</span>
              <Term expr={<>E(f̂(x<sub>0</sub>) − E f̂(x<sub>0</sub>))<sup>2</sup></>} name="variance" value={fr(parts.variance, 4)} color={AMBER} />
            </div>
            <p className="muted small-text">Les espérances sont estimées par la moyenne sur les {shown.length} tirages de « Manipuler ». Le bruit est connu, puisque les données sont simulées.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Prenez les {byHand.predictions.length} premiers tirages et leurs prédictions en x₀ = {fr(x0, 2)}, où la vraie valeur est f(x₀) = {fr(f0)}.</p>
            <div className="panel hand">
              <table>
                <thead><tr><th scope="col">Tirage</th><th scope="col">f̂(x₀)</th><th scope="col">écart à la moyenne</th><th scope="col">écart au carré</th></tr></thead>
                <tbody>
                  {byHand.predictions.map((v, i) => (
                    <tr key={i}><th scope="row">{i + 1}</th><td>{fr(v)}</td><td>{fr(v - byHand.mean)}</td><td>{fr((v - byHand.mean) ** 2, 4)}</td></tr>
                  ))}
                  <tr><th scope="row">Moyenne</th><td>{fr(byHand.mean)}</td><td colSpan={2}>variance = moyenne des carrés = {fr(byHand.variance, 4)}</td></tr>
                  <tr><th scope="row">Biais²</th><td colSpan={3}>({fr(f0)} − {fr(byHand.mean)})² = {fr(byHand.bias2, 4)}</td></tr>
                  <tr><th scope="row">Total</th><td colSpan={3}>{fr(byHand.noise2, 4)} + {fr(byHand.bias2, 4)} + {fr(byHand.variance, 4)} = {fr(byHand.total, 4)}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </CourseSheet>
      )} />
  );
}
