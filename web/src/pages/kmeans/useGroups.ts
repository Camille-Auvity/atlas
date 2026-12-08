import { useMemo, useState } from "react";
import { useStepper } from "../../components/lab/useStepper";
import { bestStart, CORNER, percent, RUNS, SHAPES, type Shape } from "../../lib/challenges/kmeans";
import { agreement, best, lloyd, manyStarts, randomStart, roundGroups, type Cloud, type Pt, type Run } from "../../lib/demos/kmeans";
import { tr } from "../../lib/i18n";

const END = Number.MAX_SAFE_INTEGER;

/** What the reader has set: the cloud, the start of the centers, how many groups. */
export type Steps = { shape: Shape; cloud: Cloud; start: Pt[]; k: number; seed: number };
export const fresh = (): Steps => ({ shape: "round", cloud: roundGroups(3), start: CORNER, k: 3, seed: 1 });

/**
 * The algorithm run on a cloud, from a start, and played half-step by half-step. `opening` is the half-step shown at first and
 * after each change: 1 is the start, the end is where it stops.
 */
export function useGroups(opening: number = END) {
  const [s, setS] = useState<Steps>(fresh);
  const points = s.cloud.points;
  const run = useMemo(() => lloyd(points, s.start), [points, s.start]);
  const starts = useMemo(() => manyStarts(points, s.k, RUNS), [points, s.k]);
  const top = useMemo(() => best(starts), [starts]);
  const stepper = useStepper(opening, run.frames.length, 800);
  const frame = run.frames[stepper.step - 1];
  const trails = frame.centres.map((_, c) => run.frames.slice(0, stepper.step).map((f) => f.centres[c]));

  const rewind = () => (opening === END ? stepper.end() : stepper.go(opening));
  const change = (next: Partial<Steps>) => {
    stepper.stop();
    setS((old) => ({ ...old, ...next }));
    rewind();
  };
  const reshape = (shape: Shape) => {
    const cloud = SHAPES[shape].make(3);
    const n = SHAPES[shape].k;
    change({ shape, cloud, k: n, start: shape === "round" ? CORNER : bestStart(cloud.points, n).start });
  };
  return { s, setS, points, run, starts, top, stepper, frame, centres: frame.centres, trails, change, reshape, rewind, finished: stepper.step >= run.frames.length };
}

export type Groups = ReturnType<typeof useGroups>;

/** What the shape does to the groups found from the start shown. */
export function shapeReading(s: Steps, run: Run): string {
  const size = (g: number) => run.labels.filter((l) => l === g).length;
  const last = run.labels[run.labels.length - 1];
  const good = percent(agreement(run.labels, s.cloud.truth));
  if (s.shape === "long") return tr(
    `Deux bandes allongées : ${good} des points sont bien classés. La frontière passe à mi-chemin des centres et coupe les bandes en travers.`,
    `Two elongated bands: ${good} of the points are correctly classified. The boundary runs halfway between the centers and cuts the bands across.`,
  );
  if (s.shape === "unequal") return tr(
    `15 points serrés à côté de 150 points étalés : le groupe du petit amas reçoit ${size(last)} points. La frontière à mi-chemin des centres mord sur le grand groupe.`,
    `15 tight points next to 150 spread-out points: the small cluster’s group receives ${size(last)} points. The boundary halfway between the centers bites into the large group.`,
  );
  return tr(
    `Une seule observation lointaine prend un centre pour elle (groupe de ${size(last)}) : ${good} des points sont bien classés, les deux vrais groupes sont fusionnés.`,
    `A single distant observation takes a center for itself (group of ${size(last)}): ${good} of the points are correctly classified, and the two true groups are merged.`,
  );
}

export { randomStart };
