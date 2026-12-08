import { useMemo, useState, type JSX } from "react";
import { Choice, Slider } from "../../components/lab/Controls";
import { MountainView, type Show } from "../../components/lab/MountainView";
import type { MountainChallenge } from "../../lib/challenges/mountain";
import { lowest, PRESETS, run, type Point, type Relief } from "../../lib/demos/mountain";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { coord, ETA, ETA_Q, pair, POSITION_X, POSITION_Y, RELIEF_Q, STEP_ENDS } from "./settings";

/** The two sliders of a point of the map. */
export function Positions({ point, onChange, names = [POSITION_X, POSITION_Y] }: { point: Point; onChange: (next: Point) => void; names?: [string, string] }): JSX.Element {
  return (
    <>
      <Slider question={names[0]} value={point[0]} output={coord(point[0])} min={0} max={1} step={0.01} onChange={(v) => onChange([v, point[1]])} />
      <Slider question={names[1]} value={point[1]} output={coord(point[1])} min={0} max={1} step={0.01} onChange={(v) => onChange([point[0], v])} />
    </>
  );
}

/** The slider of the descent step. */
export function Eta({ eta, onChange, range = ETA }: { eta: number; onChange: (next: number) => void; range?: { min: number; max: number; step: number } }): JSX.Element {
  return <Slider question={ETA_Q} value={eta} output={num(eta, 3)} min={range.min} max={range.max} step={range.step} ends={STEP_ENDS} onChange={onChange} />;
}

export function Presets({ id, onChoose }: { id: string | null; onChoose: (next: string) => void }): JSX.Element {
  return <Choice question={RELIEF_Q} value={id} options={PRESETS.map((p): [string, string] => [p.id, p.name])} onChange={onChoose} />;
}

/** The ground of a challenge, and the descent walked on it with the settings. */
export function Challenged({ challenge, knobs, set }: {
  challenge: MountainChallenge; knobs: { start: Point; eta: number }; set?: (change: { start: Point }) => void;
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
        onWalker: challenge.offers.includes("start") && set ? (start) => set({ start }) : undefined,
      }} />
  );
}

/** A relief seen from above or in 3D, with the ball and, once the descent is walked, its path so far. */
export function Ground({ relief, walker, onWalker, here, path, feel = false }: {
  relief: Relief; walker: Point; onWalker: (next: Point) => void; here?: Point; path?: Point[]; feel?: boolean;
}): JSX.Element {
  const [show, setShow] = useState<Show>("map");
  return (
    <MountainView show={show} onShow={setShow} legend={{ path: !feel }}
      reliefLabel={feel ? tr("Le relief en 3D, la bille et la flèche de la pente", "The 3D terrain, the ball and the slope arrow") : tr("Le relief en 3D et la descente de la bille", "The 3D terrain and the ball’s descent")}
      map={{
        relief, walker, onWalker, here: feel ? undefined : here, path: feel ? undefined : path,
        label: feel ? tr("Le relief vu de dessus, la bille et la flèche de la pente", "The terrain seen from above, the ball and the slope arrow") : tr("Le relief vu de dessus et la descente de la bille", "The terrain seen from above and the ball’s descent"),
      }} />
  );
}
