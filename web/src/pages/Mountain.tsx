import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { MountainView, type Show } from "../components/lab/MountainView";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { MOUNTAIN_CHALLENGES } from "../lib/challenges/mountain";
import {
  added, altitude, gradient, heading, lowest, MAX_BUMPS, moved, removed, reshaped, run, spotAt, steepness,
  type Point, type Relief,
} from "../lib/demos/mountain";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { groundReading, landingReading, reliefReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { MountainLesson } from "./mountain/Lesson";
import { MountainMemo } from "./mountain/Memo";
import {
  ASK, BUMP_Q, BUMP_X, BUMP_Y, bumpName, HEIGHT_Q, OPENING, PARTS, type Part, PERIOD, presetOf, START_X, START_Y, STEPS, WIDTH_Q,
} from "./mountain/settings";
import { Challenged, Eta, Positions, Presets } from "./mountain/views";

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

  const etaSlider = <Eta eta={eta} onChange={(v) => { setEta(v); rewind(); }} />;
  const presets = <Presets id={presetId} onChoose={choose} />;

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
    if (part === "feel") return <>{presets}<Positions point={walker} onChange={start} /></>;
    if (part === "walk") {
      return (
        <>
          {etaSlider}
          {presets}
          <details className="more"><summary>{tr("Changer le départ", "Change the start")}</summary><Positions point={walker} onChange={start} names={[START_X, START_Y]} /></details>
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
          <Positions point={[bump.x, bump.y]} onChange={([x, y]) => put(moved(relief, index, x, y))} names={[BUMP_X, BUMP_Y]} />
          <Positions point={walker} onChange={start} names={[START_X, START_Y]} />
          {etaSlider}
        </details>
      </>
    );
  };

  return (
    <FicheLayers to="/montagne-du-gradient" title={tr("La montagne du gradient", "The gradient mountain")} minutes={18}
      lead={tr("Le relief est la perte d’un modèle à deux paramètres, vue de dessus. Posez une bille, sculptez les sommets et les creux, et regardez la descente de gradient suivre la pente sous ses pieds, sans rien voir de plus loin.",
        "The terrain is the loss of a model with two parameters, seen from above. Place a ball, sculpt the peaks and hollows, and watch gradient descent follow the slope under its feet, seeing nothing farther away.")}
      goals={[
        tr("lire la pente sous la bille, et voir pourquoi la descente fait le pas inverse du gradient ;", "read the slope under the ball, and see why the descent takes the step opposite the gradient;"),
        tr("comprendre qu’une pente nulle n’est pas un minimum, et que le départ décide du creux atteint ;", "understand that a zero slope is not a minimum, and that the start decides which hollow is reached;"),
        tr("régler le pas η d’après la courbure : trop grand pour un creux étroit, trop petit pour une pente douce.", "set the step η from the curvature: too large for a narrow hollow, too small for a gentle slope."),
      ]}
      needs={[{ to: "/descente-de-gradient", name: tr("Descente de gradient", "Gradient descent") }]}
      lesson={(go) => <MountainLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={(next) => { setPart(next); rewind(); }} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={MOUNTAIN_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs, set) => <Challenged challenge={challenge} knobs={knobs} set={set} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("start") && (
                <>
                  <p className="hint">{tr("Cliquez sur la carte pour déplacer le départ, ou réglez-le ici.", "Click on the map to move the start, or set it here.")}</p>
                  <Positions point={knobs.start} onChange={(start) => set({ start })} names={[START_X, START_Y]} />
                </>
              )}
              {challenge.offers.includes("eta") && <Eta eta={knobs.eta} onChange={(next) => set({ eta: next })} range={challenge.etaRange} />}
            </>
          )} />
      )}
      memo={() => <MountainMemo />} />
  );
}
