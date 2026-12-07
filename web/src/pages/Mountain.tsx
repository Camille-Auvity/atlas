import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { MountainView, type Show } from "../components/lab/MountainView";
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
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { groundReading, landingReading, reliefReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "feel", name: tr("Sentir la pente", "Feel the slope") },
  { id: "walk", name: tr("Descendre", "Walk down") },
  { id: "sculpt", name: tr("Sculpter le relief", "Sculpt the terrain") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  feel: tr("Déplacez la bille sur la carte. La flèche montre où le sol monte : plus elle est longue, épaisse et vive, plus la pente est raide.",
    "Move the ball on the map. The arrow shows where the ground rises: the longer, thicker and brighter it is, the steeper the slope."),
  walk: tr("Appuyez sur Lecture : à chaque pas, la bille part à l’opposé de la flèche. Changez de départ, puis de pas, et regardez où elle s’arrête.",
    "Press Play: at each step, the ball moves opposite the arrow. Change the start, then the step, and watch where it stops."),
  sculpt: tr("Déplacez les poignées, ou réglez la bosse choisie. Puis regardez si la descente trouve encore le point le plus bas.",
    "Move the handles, or adjust the chosen bump. Then see whether the descent still finds the lowest point."),
};

const STEPS = 80;
const PERIOD = 110;
const OPENING = { preset: PRESETS[0].id, walker: [0.35, 0.5] as Point, eta: 0.03 };
const ETA = { min: 0.002, max: 0.06, step: 0.001 };

const POSITION_X = tr("Position est–ouest (θ₁)", "East–west position (θ₁)");
const POSITION_Y = tr("Position sud–nord (θ₂)", "South–north position (θ₂)");
const ETA_Q = tr("Quel pas de descente η ?", "Which descent step η?");
const RELIEF_Q = tr("Quel relief ?", "Which terrain?");
const BUMP_Q = tr("Quelle bosse ?", "Which bump?");
const HEIGHT_Q = tr("Hauteur de la bosse (négative : un creux)", "Height of the bump (negative: a hollow)");
const WIDTH_Q = tr("Largeur de la bosse", "Width of the bump");
const BUMP_X = tr("Bosse : est–ouest", "Bump: east–west");
const BUMP_Y = tr("Bosse : sud–nord", "Bump: south–north");
const START_X = tr("Départ : est–ouest (θ₁)", "Start: east–west (θ₁)");
const START_Y = tr("Départ : sud–nord (θ₂)", "Start: south–north (θ₂)");
const STEP_ENDS: [string, string] = [tr("petit pas", "small step"), tr("grand pas", "large step")];
/** A point written as the page writes pairs. */
const pair = (a: number, b: number) => tr(`(${num(a, 2)} ; ${num(b, 2)})`, `(${num(a, 2)}, ${num(b, 2)})`);

const presetOf = (id: string) => PRESETS.find((p) => p.id === id)!;
const bumpName = (relief: Relief, i: number) => `${relief[i].height < 0 ? tr("Creux", "Hollow") : tr("Sommet", "Peak")} ${i + 1}`;
const coord = (v: number) => num(v, 2);

function Challenged({ challenge, knobs, set }: {
  challenge: MountainChallenge; knobs: { start: Point; eta: number }; set: (change: { start: Point }) => void;
}): JSX.Element {
  const walk = run(challenge.relief, knobs.start, knobs.eta, challenge.steps);
  const low = useMemo(() => lowest(challenge.relief).at, [challenge]);
  const [show, setShow] = useState<Show>("map");
  const from = pair(knobs.start[0], knobs.start[1]);
  return (
    <MountainView show={show} onShow={setShow} legend={{ bumps: true, path: true }}
      reliefLabel={tr(`Le relief en 3D et la descente de ${challenge.steps} pas depuis ${from}`, `The 3D terrain and the ${challenge.steps}-step descent from ${from}`)}
      map={{
        relief: challenge.relief, walker: knobs.start, here: walk.end, path: walk.path, low,
        label: tr(`Le relief et la descente de ${challenge.steps} pas depuis ${from}`, `The terrain and the ${challenge.steps}-step descent from ${from}`),
        onWalker: challenge.offers.includes("start") ? (start) => set({ start }) : undefined,
      }} />
  );
}

export default function Mountain(): JSX.Element {
  useDocumentTitle(tr("Atlas — La montagne du gradient", "Atlas — The gradient mountain"));

  const [part, setPart] = useState<Part>("feel");
  const [show, setShow] = useState<Show>("map");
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
  const etaSlider = <Slider question={ETA_Q} value={eta} output={num(eta, 3)} min={ETA.min} max={ETA.max} step={ETA.step}
    ends={STEP_ENDS} onChange={(v) => { setEta(v); rewind(); }} />;
  const presets = <Choice question={RELIEF_Q} value={presetId} options={PRESETS.map((p): [string, string] => [p.id, p.name])} onChange={choose} />;

  const result = () => {
    if (part === "feel") {
      return (
        <ResultCard wide headline={[tr("Altitude ici", "Altitude here"), num(altitude(relief, here[0], here[1]), 2)]} reading={groundReading({ steep, up, down, spot })}
          figures={[[tr("Pente (longueur du gradient)", "Slope (length of the gradient)"), num(steep, 2)], [tr("Le sol monte vers", "The ground rises toward"), up], [tr("Angle, depuis l’est", "Angle, from the east"), `${num(heading(g).degrees, 0)}${tr(" °", "°")}`]]} />
      );
    }
    if (part === "walk") {
      return (
        <ResultCard wide headline={[tr(`Altitude après ${frame} pas`, `Altitude after ${frame} ${frame === 1 ? "step" : "steps"}`), num(altitude(relief, here[0], here[1]), 2)]}
          reading={landingReading({ steps: frame, altitude: altitude(relief, here[0], here[1]), floor: floor.altitude, slope: steep, edge: touched, spot })}
          figures={[[tr("Pente ici", "Slope here"), num(steep, 2)], [tr("Pas de descente η", "Descent step η"), num(eta, 3)], [tr("Point le plus bas du relief", "Lowest point of the terrain"), num(floor.altitude, 2)]]} />
      );
    }
    return (
      <ResultCard wide headline={[tr("Point le plus bas du relief", "Lowest point of the terrain"), num(floor.altitude, 2)]}
        reading={reliefReading({ summits, basins, floor: floor.altitude, altitude: walk.altitude })}
        figures={[[tr("Où la descente s’arrête", "Where the descent stops"), num(walk.altitude, 2)], [tr("Bosses sur la carte", "Bumps on the map"), tr(`${relief.length} sur ${MAX_BUMPS}`, `${relief.length} of ${MAX_BUMPS}`)]]} />
    );
  };

  const altitudes = `${tr("Altitude des bosses : ", "Altitude of the bumps: ")}${relief.map((b, i) => `${bumpName(relief, i)} ${num(b.height, 2)}`).join(" · ")}.`;
  const hint = () => {
    if (show === "relief") {
      const sliders = part === "sculpt" ? tr("les curseurs pour sculpter", "the sliders to sculpt") : tr("les curseurs pour poser la bille", "the sliders to place the ball");
      const rest = tr(`Le relief en 3D est à regarder : tournez-le, inclinez-le, et utilisez ${sliders}, ou revenez à la carte pour agir du doigt.`,
        `The 3D terrain is for looking: turn it, tilt it, and use ${sliders}, or go back to the map to act with your finger.`);
      return part === "sculpt" ? `${altitudes} ${rest}` : rest;
    }
    return part === "sculpt" ? altitudes : tr("Cliquez sur la carte pour poser la bille, ou faites-la glisser.", "Click on the map to place the ball, or drag it.");
  };

  const chart = () => (
    <>
      <p className="hint">{hint()}</p>
      <MountainView show={show} onShow={setShow} legend={{ bumps: part === "sculpt", path: part !== "feel" }}
        reliefLabel={part === "feel" ? tr("Le relief en 3D, la bille et la flèche de la pente", "The 3D terrain, the ball and the slope arrow") : tr("Le relief en 3D et la descente de la bille", "The 3D terrain and the ball’s descent")}
        map={{
          relief, label: part === "feel" ? tr("Le relief vu de dessus, la bille et la flèche de la pente", "The terrain seen from above, the ball and the slope arrow") : tr("Le relief vu de dessus et la descente de la bille", "The terrain seen from above and the ball’s descent"),
          walker, onWalker: start, here: part === "feel" ? undefined : here, path: part === "feel" ? undefined : walk.path.slice(0, frame + 1),
          low: part === "sculpt" ? floor.at : undefined,
          bumps: part === "sculpt" ? { selected: index, onSelect: setSelected, onMove: (i, x, y) => put(moved(relief, i, x, y)) } : undefined,
        }} />
      {part === "walk" && (
        <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
          onReset={rewind} speed={stepper.speed} onSpeed={stepper.setSpeed} label={tr(`pas ${frame} sur ${STEPS}`, `step ${frame} of ${STEPS}`)} />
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
          <details className="more"><summary>{tr("Changer le départ", "Change the start")}</summary>{positions(walker, start, [START_X, START_Y])}</details>
        </>
      );
    }
    return (
      <>
        {presets}
        <Choice question={BUMP_Q} value={index} options={relief.map((_, i): [number, string] => [i, bumpName(relief, i)])} onChange={setSelected} />
        <Slider question={HEIGHT_Q} value={bump.height} output={num(bump.height, 2)} min={-1.2} max={1.2} step={0.05} onChange={(height) => put(reshaped(relief, index, { height }))} />
        <Slider question={WIDTH_Q} value={bump.width} output={num(bump.width, 2)} min={0.05} max={0.3} step={0.01} onChange={(width) => put(reshaped(relief, index, { width }))} />
        <div className="row">
          <button type="button" className="btn small" disabled={relief.length >= MAX_BUMPS} onClick={() => { put(added(relief, "sommet", 0.5, 0.5)); setSelected(relief.length); }}>{tr("Ajouter un sommet", "Add a peak")}</button>
          <button type="button" className="btn small" disabled={relief.length >= MAX_BUMPS} onClick={() => { put(added(relief, "creux", 0.5, 0.5)); setSelected(relief.length); }}>{tr("Ajouter un creux", "Add a hollow")}</button>
          <button type="button" className="btn small" disabled={relief.length <= 1} onClick={() => { put(removed(relief, index)); setSelected(0); }}>{tr("Retirer cette bosse", "Remove this bump")}</button>
        </div>
        <details className="more">
          <summary>{tr("Position de la bosse, départ et pas", "Bump position, start and step")}</summary>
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
    <ThreeMoments to="/montagne-du-gradient" title={tr("La montagne du gradient", "The gradient mountain")}
      lead={tr("Le relief est la perte d’un modèle à deux paramètres, vue de dessus. Posez une bille, sculptez les sommets et les creux, et regardez la descente de gradient suivre la pente sous ses pieds, sans rien voir de plus loin.",
        "The terrain is the loss of a model with two parameters, seen from above. Place a ball, sculpt the peaks and hollows, and watch gradient descent follow the slope under its feet, seeing nothing farther away.")}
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
                  <p className="hint">{tr("Cliquez sur la carte pour déplacer le départ, ou réglez-le ici.", "Click on the map to move the start, or set it here.")}</p>
                  {positions(knobs.start, (start) => set({ start }), [START_X, START_Y])}
                </>
              )}
              {challenge.offers.includes("eta") && (
                <Slider question={ETA_Q} value={knobs.eta} output={num(knobs.eta, 3)} min={challenge.etaRange.min} max={challenge.etaRange.max}
                  step={challenge.etaRange.step} ends={STEP_ENDS} onChange={(eta) => set({ eta })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "Le gradient pointe là où le sol monte le plus vite ; la descente fait le pas inverse : θ ← θ − η∇L(θ).",
            "Une pente nulle n’est pas un minimum : un sommet, un col et un creux ont tous un gradient nul. Seule la courbure les distingue.",
            "Sur un relief à plusieurs creux, le point de départ décide du creux où l’on arrive. La descente ne voit que la pente sous ses pieds.",
            "Le pas η se règle sur la courbure : trop grand pour un creux étroit, il en sort ; trop petit pour une pente douce, il n’arrive pas.",
          ], [
            "The gradient points where the ground rises fastest; the descent takes the opposite step: θ ← θ − η∇L(θ).",
            "A zero slope is not a minimum: a peak, a saddle and a hollow all have a zero gradient. Only the curvature tells them apart.",
            "On terrain with several hollows, the starting point decides which hollow you end up in. The descent only sees the slope under its feet.",
            "The step η is set by the curvature: too large for a narrow hollow, and it jumps out; too small for a gentle slope, and it never arrives.",
          ])}
          source={<>{tr("Source : Introduction to Machine Learning, séance 5 (descente de gradient, pas d’apprentissage, perte non convexe, plusieurs minima locaux). Le relief en cloches, la carte vue de dessus, la boussole de la pente, la distinction sommet, col et creux par la courbure et les trois défis vont au-delà des diapositives. Calculs en JavaScript dans votre navigateur. Voir aussi",
            "Source: Introduction to Machine Learning, session 5 (gradient descent, learning rate, non-convex loss, several local minima). The bell-shaped terrain, the map seen from above, the slope compass, the distinction between peak, saddle and hollow by curvature, and the three challenges go beyond the slides. Computed in JavaScript in your browser. See also")}{" "}
            <Link to="/descente-de-gradient">{tr("la descente de gradient", "gradient descent")}</Link> · <Link to="/optimiseurs">{tr("les optimiseurs", "the optimizers")}</Link> · <Link to="/retropropagation">{tr("la rétropropagation", "backpropagation")}</Link> · <Link to="/reseau-de-neurones">{tr("le réseau de neurones", "the neural network")}</Link></>}>
          <section>
            <h2>{tr("L’idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Entraîner un modèle, c’est chercher les paramètres qui rendent sa perte la plus basse. Avec deux paramètres, la perte est un relief : chaque point de la carte est un choix de paramètres, et son altitude est l’erreur qui en résulte.",
              "Training a model means looking for the parameters that make its loss as low as possible. With two parameters, the loss is a terrain: each point of the map is a choice of parameters, and its altitude is the error that results.")}</p>
            <p>{tr("La descente de gradient est une marche dans le brouillard. Elle ne voit pas le relief : elle sent seulement la pente sous ses pieds, et fait un pas dans la direction où le sol descend le plus. Puis elle recommence.",
              "Gradient descent is a walk in the fog. It cannot see the terrain: it only feels the slope under its feet, and takes a step in the direction where the ground goes down the most. Then it starts again.")}</p>
          </section>
          <section>
            <h2>{tr("Le gradient, en direct", "The gradient, live")}</h2>
            <p>{tr(`Le gradient est le vecteur des deux pentes, une par paramètre. Sur la bille de départ, en ${pair(walker[0], walker[1])} :`, `The gradient is the vector of the two slopes, one per parameter. At the starting ball, at ${pair(walker[0], walker[1])}:`)}</p>
            <div className="formula panel">
              <Term expr={<>∂z/∂θ₁</>} name={tr("pente vers l’est", "slope toward the east")} value={num(gHere[0], 2)} color={SKY} />
              <span>,</span>
              <Term expr={<>∂z/∂θ₂</>} name={tr("pente vers le nord", "slope toward the north")} value={num(gHere[1], 2)} color={AMBER} />
              <span>,</span>
              <Term expr={<>‖∇z‖</>} name={tr("longueur : la raideur", "length: the steepness")} value={num(steepness(gHere), 2)} color={CORAL} />
            </div>
            <p>{tr(`Le pas de la descente est −η fois ce vecteur : avec η = ${num(eta, 3)}, la bille avance de ${num(eta * gHere[0] * -1, 3)} vers l’est et de ${num(eta * gHere[1] * -1, 3)} vers le nord.`,
              `The descent step is −η times this vector: with η = ${num(eta, 3)}, the ball moves ${num(eta * gHere[0] * -1, 3)} toward the east and ${num(eta * gHere[1] * -1, 3)} toward the north.`)}</p>
            <p>{tr("La flèche de la carte dessine ce vecteur : sa longueur, son épaisseur et sa couleur disent la même chose, la raideur, pour qu’on la lise d’un coup d’œil.",
              "The arrow on the map draws this vector: its length, thickness and color all say the same thing, the steepness, so it can be read at a glance.")}</p>
          </section>
          <section>
            <h2>{tr("Sommet, col, creux : la courbure", "Peak, saddle, hollow: the curvature")}</h2>
            <p>{tr("Là où le gradient s’annule, la descente s’arrête. Mais ce n’est pas toujours un minimum. Les dérivées secondes, qui disent comment la pente change, séparent les trois cas.",
              "Where the gradient vanishes, the descent stops. But that is not always a minimum. The second derivatives, which tell how the slope changes, separate the three cases.")}</p>
            <div className="panel hand">
              <table aria-label={tr("Sommet, col, creux", "Peak, saddle, hollow")}>
                <thead><tr><th scope="col">{tr("Là où la pente est nulle", "Where the slope is zero")}</th><th scope="col">{tr("le sol", "the ground")}</th><th scope="col">{tr("la descente", "the descent")}</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("un sommet", "a peak")}</th><td>{tr("redescend dans tous les sens", "falls away in every direction")}</td><td>{tr("s’y croit arrivée, mais le moindre écart la fait partir", "thinks it has arrived, but the slightest nudge sends it away")}</td></tr>
                  <tr><th scope="row">{tr("un col", "a saddle")}</th><td>{tr("monte d’un côté, descend de l’autre", "rises on one side, falls on the other")}</td><td>{tr("s’y arrête si elle tombe pile dessus", "stops there if it lands right on it")}</td></tr>
                  <tr><th scope="row">{tr("un creux", "a hollow")}</th><td>{tr("remonte dans tous les sens", "rises again in every direction")}</td><td>{tr("y reste : un minimum, local ou global", "stays there: a minimum, local or global")}</td></tr>
                </tbody>
              </table>
            </div>
            <p>{tr(`Sur la bille de départ, la courbure vaut ${num(curve.xx, 1)} vers l’est, ${num(curve.yy, 1)} vers le nord, et ${num(curve.xy, 1)} en croisé.`,
              `At the starting ball, the curvature is ${num(curve.xx, 1)} toward the east, ${num(curve.yy, 1)} toward the north, and ${num(curve.xy, 1)} crosswise.`)}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "The pitfalls")}</h2>
            <p>{tr("Croire que la descente trouve le creux le plus profond. Elle trouve celui qui est en dessous d’elle : sur les deux vallées, deux départs voisins arrivent dans deux creux différents.",
              "Believing that the descent finds the deepest hollow. It finds the one below it: on the two valleys, two neighboring starts end up in two different hollows.")}</p>
            <p>{tr("Régler le pas une fois pour toutes. Un creux étroit demande un pas petit, un creux large peut en supporter un grand : la limite vient de la courbure, qui change d’un endroit à l’autre.",
              "Setting the step once and for all. A narrow hollow needs a small step, a wide hollow can take a large one: the limit comes from the curvature, which changes from place to place.")}</p>
            <p>{tr("Oublier que la carte n’a ici que deux paramètres. Un réseau en a des millions : on ne voit plus le relief, mais la descente fait la même chose. Les cols y sont bien plus nombreux que les creux.",
              "Forgetting that the map has only two parameters here. A network has millions: you can no longer see the terrain, but the descent does the same thing. Saddles there are far more numerous than hollows.")}</p>
            <p>{tr("Ce qui n’est pas montré : l’élan (momentum) et Adam, qui lissent la marche. Ils sont sur la fiche des optimiseurs.",
              "What is not shown: momentum and Adam, which smooth the walk. They are in the optimizers entry.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
