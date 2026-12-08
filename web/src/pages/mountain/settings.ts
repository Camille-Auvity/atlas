import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { PRESETS, type Point, type Relief } from "../../lib/demos/mountain";

export const PARTS = [
  { id: "feel", name: tr("Sentir la pente", "Feel the slope") },
  { id: "walk", name: tr("Descendre", "Walk down") },
  { id: "sculpt", name: tr("Sculpter le relief", "Sculpt the terrain") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  feel: tr("Déplacez la bille sur la carte. La flèche montre où le sol monte : plus elle est longue, épaisse et vive, plus la pente est raide.",
    "Move the ball on the map. The arrow shows where the ground rises: the longer, thicker and brighter it is, the steeper the slope."),
  walk: tr("Appuyez sur Lecture : à chaque pas, la bille part à l’opposé de la flèche. Changez de départ, puis de pas, et regardez où elle s’arrête.",
    "Press Play: at each step, the ball moves opposite the arrow. Change the start, then the step, and watch where it stops."),
  sculpt: tr("Déplacez les poignées, ou réglez la bosse choisie. Puis regardez si la descente trouve encore le point le plus bas.",
    "Move the handles, or adjust the chosen bump. Then see whether the descent still finds the lowest point."),
};

export const STEPS = 80;
export const PERIOD = 110;
export const OPENING = { preset: PRESETS[0].id, walker: [0.35, 0.5] as Point, eta: 0.03 };
export const ETA = { min: 0.002, max: 0.06, step: 0.001 };
/** A start on the other side of the ridge of the two valleys; a step that fits the narrow valley, one that fits the wide one. */
export const OTHER_SIDE: Point = [0.7, 0.45];
export const NARROW_ETA = 0.004;
export const WIDE_ETA = 0.05;

export const POSITION_X = tr("Position est–ouest (θ₁)", "East–west position (θ₁)");
export const POSITION_Y = tr("Position sud–nord (θ₂)", "South–north position (θ₂)");
export const ETA_Q = tr("Quel pas de descente η ?", "Which descent step η?");
export const RELIEF_Q = tr("Quel relief ?", "Which terrain?");
export const BUMP_Q = tr("Quelle bosse ?", "Which bump?");
export const HEIGHT_Q = tr("Hauteur de la bosse (négative : un creux)", "Height of the bump (negative: a hollow)");
export const WIDTH_Q = tr("Largeur de la bosse", "Width of the bump");
export const BUMP_X = tr("Bosse : est–ouest", "Bump: east–west");
export const BUMP_Y = tr("Bosse : sud–nord", "Bump: south–north");
export const START_X = tr("Départ : est–ouest (θ₁)", "Start: east–west (θ₁)");
export const START_Y = tr("Départ : sud–nord (θ₂)", "Start: south–north (θ₂)");
export const STEP_ENDS: [string, string] = [tr("petit pas", "small step"), tr("grand pas", "large step")];
/** A point written as the page writes pairs. */
export const pair = (a: number, b: number) => tr(`(${num(a, 2)} ; ${num(b, 2)})`, `(${num(a, 2)}, ${num(b, 2)})`);

export const presetOf = (id: string) => PRESETS.find((p) => p.id === id)!;
export const bumpName = (relief: Relief, i: number) => `${relief[i].height < 0 ? tr("Creux", "Hollow") : tr("Sommet", "Peak")} ${i + 1}`;
export const coord = (v: number) => num(v, 2);
