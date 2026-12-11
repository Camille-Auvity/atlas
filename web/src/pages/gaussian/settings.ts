import { AMPLITUDES, LENGTHS, NOISES, SEEN } from "../../lib/challenges/gaussian";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const PARTS = [
  { id: "seen", name: tr("Des points vus", "Points seen") },
  { id: "settings", name: tr("Les trois réglages", "The three settings") },
  { id: "choose", name: tr("Les choisir", "Choosing them") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  seen: tr("Avant tout point, le modèle ne sait rien, et le dit. Ajoutez des points un à un : l’incertitude tombe sur eux, reste haute dans le trou, et revient à son niveau de départ au-delà des données.", "Before any point, the model knows nothing, and says so. Add points one at a time: the uncertainty falls on them, stays high in the gap, and returns to its starting level beyond the data."),
  settings: tr("La portée, l’amplitude et le bruit supposé : trois réglages, trois façons de casser la courbe ou sa bande. Cherchez celui qui tient les deux.", "The reach, the amplitude and the noise assumed: three settings, three ways to break the curve or its band. Look for the one that holds both."),
  choose: tr("La vraisemblance des points mesure, sans point de validation, si un couple (portée, bruit) leur convient. Comparez-la à ce que valent les couples sur de nouveaux points.", "The evidence of the points measures, without any validation point, whether a pair (reach, noise) suits them. Compare it with what the pairs are worth on new points."),
};

export const SEEN_Q = tr("Combien de points a-t-on vus ?", "How many points have been seen?");
export const REACH_Q = tr("Quelle portée (ℓ) ?", "Which reach (ℓ)?");
export const AMPLITUDE_Q = tr("Quelle amplitude (σ) ?", "Which amplitude (σ)?");
export const NOISE_Q = tr("Quel bruit supposé ?", "Which noise assumed?");
export const WHERE_Q = tr("Où regarder ?", "Where to look?");

export const REACH_ENDS: [string, string] = tr(["courte", "longue"], ["short", "long"]);
export const AMPLITUDE_ENDS: [string, string] = tr(["faible", "forte"], ["weak", "strong"]);
export const NOISE_ENDS: [string, string] = tr(["nul", "fort"], ["none", "strong"]);

export const REACH_OPTIONS: [number, string][] = [0.2, 0.4, 0.8, 1.6].map((v) => [v, num(v, 1)]);
export const NOISE_OPTIONS: [number, string][] = [0.01, 0.05, 0.1, 0.2].map((v) => [v, num(v, 2)]);
export const SEEN_OPTIONS: [number, string][] = [0, 1, 4, 16].map((v) => [v, String(v)]);
export const WHERE_OPTIONS: [string, string][] = [["seen", tr("sur un point vu", "on a point seen")], ["gap", tr("dans le trou", "in the gap")], ["beyond", tr("au-delà des points", "beyond the points")]];

export const SCALES = { LENGTHS, NOISES, AMPLITUDES, SEEN };
export const percent = (v: number, digits = 0) => percentOf(v, digits);
