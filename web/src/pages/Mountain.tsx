import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { MountainLegend, MountainMap } from "../components/lab/mountainCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, SKY } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { MOUNTAIN_CHALLENGES, type MountainChallenge } from "../lib/challenges/mountain";
import {
  added, altitude, curvature, gradient, heading, lowest, MAX_BUMPS, moved, PRESETS, removed, reshaped, run, spotAt, steepness,
  type Point, type Relief,
} from "../lib/demos/mountain";
import { fr } from "../lib/format";
import { groundReading, landingReading, reliefReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "feel", name: "Sentir la pente" }, { id: "walk", name: "Descendre" }, { id: "sculpt", name: "Sculpter le relief" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  feel: "Déplacez la bille sur la carte. La flèche montre où le sol monte : plus elle est longue, épaisse et vive, plus la pente est raide.",
  walk: "Appuyez sur Lecture : à chaque pas, la bille part à l’opposé de la flèche. Changez de départ, puis de pas, et regardez où elle s’arrête.",
  sculpt: "Déplacez les poignées, ou réglez la bosse choisie. Puis regardez si la descente trouve encore le point le plus bas.",
};

const STEPS = 80;
const PERIOD = 110;
const OPENING = { preset: PRESETS[0].id, walker: [0.35, 0.5] as Point, eta: 0.03 };
const ETA = { min: 0.002, max: 0.06, step: 0.001 };

const POSITION_X = "Position est–ouest (θ₁)";
const POSITION_Y = "Position sud–nord (θ₂)";
const ETA_Q = "Quel pas de descente η ?";
const RELIEF_Q = "Quel relief ?";
const BUMP_Q = "Quelle bosse ?";
const HEIGHT_Q = "Hauteur de la bosse (négative : un creux)";
const WIDTH_Q = "Largeur de la bosse";
const BUMP_X = "Bosse : est–ouest";
const BUMP_Y = "Bosse : sud–nord";
const START_X = "Départ : est–ouest (θ₁)";
const START_Y = "Départ : sud–nord (θ₂)";

const presetOf = (id: string) => PRESETS.find((p) => p.id === id)!;
const bumpName = (relief: Relief, i: number) => `${relief[i].height < 0 ? "Creux" : "Sommet"} ${i + 1}`;
const coord = (v: number) => fr(v, 2);

function Challenged({ challenge, knobs, set }: {
  challenge: MountainChallenge; knobs: { start: Point; eta: number }; set: (change: { start: Point }) => void;
}): JSX.Element {
  const walk = run(challenge.relief, knobs.start, knobs.eta, challenge.steps);
  const low = useMemo(() => lowest(challenge.relief).at, [challenge]);
  return (
    <>
      <MountainMap relief={challenge.relief} label={`Le relief et la descente de ${challenge.steps} pas depuis (${coord(knobs.start[0])} ; ${coord(knobs.start[1])})`}
        walker={knobs.start} here={walk.end} path={walk.path} low={low}
        onWalker={challenge.offers.includes("start") ? (start) => set({ start }) : undefined} />
      <MountainLegend bumps path />
    </>
  );
}

export default function Mountain(): JSX.Element {
  useDocumentTitle("Atlas — La montagne du gradient");

  const [part, setPart] = useState<Part>("feel");
  const [presetId, setPresetId] = useState<string | null>(OPENING.preset);
  const [relief, setRelief] = useState<Relief>(presetOf(OPENING.preset).relief);
  const [walker, setWalker] = useState<Point>(OPENING.walker);
  const [eta, setEta] = useState(OPENING.eta);
  const [selected, setSelected] = useState(0);
  const [broken, setBroken] = useState(() => untouched(MOUNTAIN_CHALLENGES));
  const stepper = useStepper(1, STEPS + 1, PERIOD);

  const walk = useMemo(() => run(relief, walker, eta, STEPS), [relief, walker, eta]);
  const floor = useMemo(() => lowest(relief), [relief]);
  const frame = part === "walk" ? stepper.step - 1 : part === "sculpt" ? STEPS : 0;
  const here = walk.path[frame];
  const g = gradient(relief, here[0], here[1]);
  const steep = steepness(g);
  const up = heading(g).word;
  const down = heading([-g[0], -g[1]]).word;
  const spot = spotAt(relief, here[0], here[1]);
  const index = Math.min(selected, relief.length - 1);
  const bump = relief[index];

  /** A change of the ground or of the start: the descent waits to be walked again. */
  const rewind = () => stepper.go(1);
  const put = (next: Relief, preset: string | null = null) => { setRelief(next); setPresetId(preset); rewind(); };
  const start = (next: Point) => { setWalker(next); rewind(); };
  const choose = (id: string) => { put(presetOf(id).relief, id); setSelected(0); };

  const touched = walk.path.slice(0, frame + 1).some(([x, y]) => x === 0 || x === 1 || y === 0 || y === 1);
  const summits = relief.filter((b) => b.height > 0).length;
  const basins = relief.length - summits;

  const positions = (point: Point, onChange: (next: Point) => void, names: [string, string]) => (
    <>
      <Slider question={names[0]} value={point[0]} output={coord(point[0])} min={0} max={1} step={0.01} onChange={(v) => onChange([v, point[1]])} />
      <Slider question={names[1]} value={point[1]} output={coord(point[1])} min={0} max={1} step={0.01} onChange={(v) => onChange([point[0], v])} />
    </>
  );
  const etaSlider = <Slider question={ETA_Q} value={eta} output={fr(eta, 3)} min={ETA.min} max={ETA.max} step={ETA.step}
    ends={["petit pas", "grand pas"]} onChange={(v) => { setEta(v); rewind(); }} />;
  const presets = <Choice question={RELIEF_Q} value={presetId} options={PRESETS.map((p): [string, string] => [p.id, p.name])} onChange={choose} />;

  const result = () => {
    if (part === "feel") {
      return (
        <ResultCard wide headline={["Altitude ici", fr(altitude(relief, here[0], here[1]), 2)]} reading={groundReading({ steep, up, down, spot })}
          figures={[["Pente (longueur du gradient)", fr(steep, 2)], ["Le sol monte vers", up], ["Angle, depuis l’est", `${fr(heading(g).degrees, 0)} °`]]} />
      );
    }
    if (part === "walk") {
      return (
        <ResultCard wide headline={[`Altitude après ${frame} pas`, fr(altitude(relief, here[0], here[1]), 2)]}
          reading={landingReading({ steps: frame, altitude: altitude(relief, here[0], here[1]), floor: floor.altitude, slope: steep, edge: touched, spot })}
          figures={[["Pente ici", fr(steep, 2)], ["Pas de descente η", fr(eta, 3)], ["Point le plus bas du relief", fr(floor.altitude, 2)]]} />
      );
    }
    return (
      <ResultCard wide headline={["Point le plus bas du relief", fr(floor.altitude, 2)]}
        reading={reliefReading({ summits, basins, floor: floor.altitude, altitude: walk.altitude })}
        figures={[["Où la descente s’arrête", fr(walk.altitude, 2)], ["Bosses sur la carte", `${relief.length} sur ${MAX_BUMPS}`]]} />
    );
  };

  const chart = () => (
    <>
      <p className="hint">{part === "sculpt" ? `Altitude des bosses : ${relief.map((b, i) => `${bumpName(relief, i)} ${fr(b.height, 2)}`).join(" · ")}.` : "Cliquez sur la carte pour poser la bille, ou faites-la glisser."}</p>
      <MountainMap relief={relief} label={part === "feel" ? "Le relief vu de dessus, la bille et la flèche de la pente" : "Le relief vu de dessus et la descente de la bille"}
        walker={walker} onWalker={start} here={part === "feel" ? undefined : here} path={part === "feel" ? undefined : walk.path.slice(0, frame + 1)}
        low={part === "sculpt" ? floor.at : undefined}
        bumps={part === "sculpt" ? { selected: index, onSelect: setSelected, onMove: (i, x, y) => put(moved(relief, i, x, y)) } : undefined} />
      <MountainLegend bumps={part === "sculpt"} path={part !== "feel"} />
      {part === "walk" && (
        <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
          onReset={rewind} speed={stepper.speed} onSpeed={stepper.setSpeed} label={`pas ${frame} sur ${STEPS}`} />
      )}
    </>
  );

  const controls = () => {
    if (part === "feel") return <>{presets}{positions(walker, start, [POSITION_X, POSITION_Y])}</>;
    if (part === "walk") {
      return (
        <>
          {etaSlider}
          {presets}
          <details className="more"><summary>Changer le départ</summary>{positions(walker, start, [START_X, START_Y])}</details>
        </>
      );
    }
    return (
      <>
        {presets}
        <Choice question={BUMP_Q} value={index} options={relief.map((_, i): [number, string] => [i, bumpName(relief, i)])} onChange={setSelected} />
        <Slider question={HEIGHT_Q} value={bump.height} output={fr(bump.height, 2)} min={-1.2} max={1.2} step={0.05} onChange={(height) => put(reshaped(relief, index, { height }))} />
        <Slider question={WIDTH_Q} value={bump.width} output={fr(bump.width, 2)} min={0.05} max={0.3} step={0.01} onChange={(width) => put(reshaped(relief, index, { width }))} />
        <div className="row">
          <button type="button" className="btn small" disabled={relief.length >= MAX_BUMPS} onClick={() => { put(added(relief, "sommet", 0.5, 0.5)); setSelected(relief.length); }}>Ajouter un sommet</button>
          <button type="button" className="btn small" disabled={relief.length >= MAX_BUMPS} onClick={() => { put(added(relief, "creux", 0.5, 0.5)); setSelected(relief.length); }}>Ajouter un creux</button>
          <button type="button" className="btn small" disabled={relief.length <= 1} onClick={() => { put(removed(relief, index)); setSelected(0); }}>Retirer cette bosse</button>
        </div>
        <details className="more">
          <summary>Position de la bosse, départ et pas</summary>
          {positions([bump.x, bump.y], ([x, y]) => put(moved(relief, index, x, y)), [BUMP_X, BUMP_Y])}
          {positions(walker, start, [START_X, START_Y])}
          {etaSlider}
        </details>
      </>
    );
  };

  const at = (point: Point) => gradient(relief, point[0], point[1]);
  const gHere = at(walker);
  const curve = curvature(relief, walker[0], walker[1]);

  return (
    <ThreeMoments to="/montagne-du-gradient" title="La montagne du gradient"
      lead="Le relief est la perte d’un modèle à deux paramètres, vue de dessus. Posez une bille, sculptez les sommets et les creux, et regardez la descente de gradient suivre la pente sous ses pieds, sans rien voir de plus loin."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={(next) => { setPart(next); rewind(); }} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={MOUNTAIN_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs, set) => <Challenged challenge={challenge} knobs={knobs} set={set} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("start") && (
                <>
                  <p className="hint">Cliquez sur la carte pour déplacer le départ, ou réglez-le ici.</p>
                  {positions(knobs.start, (start) => set({ start }), [START_X, START_Y])}
                </>
              )}
              {challenge.offers.includes("eta") && (
                <Slider question={ETA_Q} value={knobs.eta} output={fr(knobs.eta, 3)} min={challenge.etaRange.min} max={challenge.etaRange.max}
                  step={challenge.etaRange.step} ends={["petit pas", "grand pas"]} onChange={(eta) => set({ eta })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Le gradient pointe là où le sol monte le plus vite ; la descente fait le pas inverse : θ ← θ − η∇L(θ).",
            "Une pente nulle n’est pas un minimum : un sommet, un col et un creux ont tous un gradient nul. Seule la courbure les distingue.",
            "Sur un relief à plusieurs creux, le point de départ décide du creux où l’on arrive. La descente ne voit que la pente sous ses pieds.",
            "Le pas η se règle sur la courbure : trop grand pour un creux étroit, il en sort ; trop petit pour une pente douce, il n’arrive pas.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 5 (descente de gradient, pas d’apprentissage, perte non convexe, plusieurs minima locaux). Le relief en cloches, la carte vue de dessus, la boussole de la pente, la distinction sommet, col et creux par la courbure et les trois défis vont au-delà des diapositives. Calculs en JavaScript dans votre navigateur. Voir aussi{" "}
            <Link to="/descente-de-gradient">la descente de gradient</Link> · <Link to="/optimiseurs">les optimiseurs</Link> · <Link to="/retropropagation">la rétropropagation</Link> · <Link to="/reseau-de-neurones">le réseau de neurones</Link></>}>
          <section>
            <h2>L’idée en mots simples</h2>
            <p>Entraîner un modèle, c’est chercher les paramètres qui rendent sa perte la plus basse. Avec deux paramètres, la perte est un relief : chaque point de la carte est un choix de paramètres, et son altitude est l’erreur qui en résulte.</p>
            <p>La descente de gradient est une marche dans le brouillard. Elle ne voit pas le relief : elle sent seulement la pente sous ses pieds, et fait un pas dans la direction où le sol descend le plus. Puis elle recommence.</p>
          </section>
          <section>
            <h2>Le gradient, en direct</h2>
            <p>Le gradient est le vecteur des deux pentes, une par paramètre. Sur la bille de départ, en ({coord(walker[0])} ; {coord(walker[1])}) :</p>
            <div className="formula panel">
              <Term expr={<>∂z/∂θ₁</>} name="pente vers l’est" value={fr(gHere[0], 2)} color={SKY} />
              <span>,</span>
              <Term expr={<>∂z/∂θ₂</>} name="pente vers le nord" value={fr(gHere[1], 2)} color={AMBER} />
              <span>,</span>
              <Term expr={<>‖∇z‖</>} name="longueur : la raideur" value={fr(steepness(gHere), 2)} color={CORAL} />
            </div>
            <p>Le pas de la descente est −η fois ce vecteur : avec η = {fr(eta, 3)}, la bille avance de {fr(eta * gHere[0] * -1, 3)} vers l’est et de {fr(eta * gHere[1] * -1, 3)} vers le nord.</p>
            <p>La flèche de la carte dessine ce vecteur : sa longueur, son épaisseur et sa couleur disent la même chose, la raideur, pour qu’on la lise d’un coup d’œil.</p>
          </section>
          <section>
            <h2>Sommet, col, creux : la courbure</h2>
            <p>Là où le gradient s’annule, la descente s’arrête. Mais ce n’est pas toujours un minimum. Les dérivées secondes, qui disent comment la pente change, séparent les trois cas.</p>
            <div className="panel hand">
              <table aria-label="Sommet, col, creux">
                <thead><tr><th scope="col">Là où la pente est nulle</th><th scope="col">le sol</th><th scope="col">la descente</th></tr></thead>
                <tbody>
                  <tr><th scope="row">un sommet</th><td>redescend dans tous les sens</td><td>s’y croit arrivée, mais le moindre écart la fait partir</td></tr>
                  <tr><th scope="row">un col</th><td>monte d’un côté, descend de l’autre</td><td>s’y arrête si elle tombe pile dessus</td></tr>
                  <tr><th scope="row">un creux</th><td>remonte dans tous les sens</td><td>y reste : un minimum, local ou global</td></tr>
                </tbody>
              </table>
            </div>
            <p>Sur la bille de départ, la courbure vaut {fr(curve.xx, 1)} vers l’est, {fr(curve.yy, 1)} vers le nord, et {fr(curve.xy, 1)} en croisé.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Croire que la descente trouve le creux le plus profond. Elle trouve celui qui est en dessous d’elle : sur les deux vallées, deux départs voisins arrivent dans deux creux différents.</p>
            <p>Régler le pas une fois pour toutes. Un creux étroit demande un pas petit, un creux large peut en supporter un grand : la limite vient de la courbure, qui change d’un endroit à l’autre.</p>
            <p>Oublier que la carte n’a ici que deux paramètres. Un réseau en a des millions : on ne voit plus le relief, mais la descente fait la même chose. Les cols y sont bien plus nombreux que les creux.</p>
            <p>Ce qui n’est pas montré : l’élan (momentum) et Adam, qui lissent la marche. Ils sont sur la fiche des optimiseurs.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
