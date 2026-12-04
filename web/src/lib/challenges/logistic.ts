import { repaired, type Challenge } from "../challenge";
import { confusion, linearProbability, logLikelihood, newtonPath, probability, rareSample, recessionSample, separableSample, type Logit, type Obs } from "../demos/logit";
import { fr } from "../format";

// The broken models of the logistic regression fiche, each on the data its fiche opens with.

export const SAMPLE = { seed: 1, n: 80 };
export const MAX_STEPS = 25;
const FLAT: Logit = { b0: 0, b1: 0 };
const REACH = 10; // a slope this large means the search has run away
const CATCH = 0.7;
const FALSE_ALARMS = 0.15;
const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;

export type LogitKnobs = { curve: boolean; lambda: number; threshold: number };
export type LogitId = "straight" | "separable" | "rare";
export type LogitChallenge = Challenge<LogitKnobs> & { id: LogitId; offers: (keyof LogitKnobs)[] };
const BASE: LogitKnobs = { curve: false, lambda: 0, threshold: 0.5 };

const recession = recessionSample(SAMPLE.seed, SAMPLE.n);
const separable = separableSample(3, 40);
const rare = rareSample(SAMPLE.seed, SAMPLE.n);

/** The estimate the unpenalised search reaches, or runs away towards. */
const fitted = (obs: Obs[], steps = MAX_STEPS) => {
  const path = newtonPath(obs, FLAT, steps);
  return path[path.length - 1];
};

/** Maximum likelihood with a penalty λ·β₁²/2 on the slope: the same idea as ridge. */
export function penalizedFit(obs: Obs[], lambda: number, steps = MAX_STEPS): Logit {
  if (lambda === 0) return fitted(obs, steps);
  const objective = (m: Logit) => logLikelihood(obs, m) - (lambda * m.b1 ** 2) / 2;
  let m = FLAT;
  for (let i = 0; i < steps; i++) {
    let g0 = 0, g1 = -lambda * m.b1, h00 = 1e-9, h01 = 0, h11 = 1e-9 + lambda;
    for (const o of obs) {
      const p = probability(m, o.s);
      const w = p * (1 - p);
      g0 += o.y - p;
      g1 += (o.y - p) * o.s;
      h00 += w;
      h01 += w * o.s;
      h11 += w * o.s * o.s;
    }
    const det = h00 * h11 - h01 * h01;
    let d0 = (h11 * g0 - h01 * g1) / det;
    let d1 = (h00 * g1 - h01 * g0) / det;
    const length = Math.hypot(d0, d1);
    if (length > 3) { d0 *= 3 / length; d1 *= 3 / length; }
    const before = objective(m);
    for (let t = 1; t > 1e-6; t /= 2) {
      const next = { b0: m.b0 + t * d0, b1: m.b1 + t * d1 };
      if (objective(next) >= before) { m = next; break; }
    }
  }
  return m;
}

/** What a challenge draws: the months, the fitted curve, and the straight line when it is the model on trial. */
export function logitRun(id: LogitId, k: LogitKnobs): { obs: Obs[]; model: Logit; straight: { a: number; b: number } | null; truth: boolean } {
  if (id === "straight") return { obs: recession, model: fitted(recession), straight: k.curve ? null : linearProbability(recession), truth: true };
  if (id === "separable") return { obs: separable, model: penalizedFit(separable, k.lambda), straight: null, truth: false };
  return { obs: rare, model: fitted(rare), straight: null, truth: false };
}

export const LOGIT_CHALLENGES: LogitChallenge[] = [
  {
    id: "straight", name: "Une droite à la place du S", offers: ["curve"], broken: BASE,
    goal: "Ne laissez aucun mois avec une probabilité hors de l’intervalle [0 ; 1].",
    story: () => {
      const line = linearProbability(recession);
      return `La droite des moindres carrés sur les 0/1 sort de l’intervalle [0 ; 1] pour ${line.outside} mois sur ${recession.length}, jusqu’à ${fr(line.lowest)}. Une probabilité négative n’a aucun sens.`;
    },
    judge: (k) => {
      const outside = k.curve ? 0 : linearProbability(recession).outside;
      const met = outside === 0;
      return {
        measure: ["Mois avec une probabilité hors de [0 ; 1]", String(outside)],
        figures: [["Mois", String(recession.length)], ["Modèle", k.curve ? "courbe en S" : "droite"]],
        repaired: met,
        status: repaired(met, "la courbe en S reste toujours entre 0 et 1.", `${outside} mois reçoivent une probabilité impossible.`),
      };
    },
  },
  {
    id: "separable", name: "Séparation parfaite", offers: ["lambda"], broken: BASE,
    goal: `Obtenez une estimation qui ne s’emballe pas : β₁ sous ${REACH} en valeur absolue après ${MAX_STEPS} itérations.`,
    story: () => {
      const [short, long] = [fitted(separable, 10), fitted(separable)];
      return `Un seul écart de taux sépare parfaitement les deux issues. Après 10 itérations β₁ vaut ${fr(short.b1, 1)}, après ${MAX_STEPS} il vaut ${fr(long.b1, 1)} et la vraisemblance monte encore : il n’existe pas d’estimation finie.`;
    },
    judge: (k) => {
      const m = penalizedFit(separable, k.lambda);
      const met = Math.abs(m.b1) < REACH;
      return {
        measure: [`β₁ après ${MAX_STEPS} itérations`, fr(m.b1, 1)],
        figures: [["Pénalité λ", fr(k.lambda, 2)], ["β₀", fr(m.b0, 1)]],
        repaired: met,
        status: repaired(met, "la pénalité sur la pente donne une estimation finie, comme en ridge.",
          k.lambda === 0 ? "sans pénalité, β₁ continue de croître à chaque itération." : "β₁ reste très grand : la pénalité est trop faible."),
      };
    },
  },
  {
    id: "rare", name: "Un événement rare", offers: ["threshold"], broken: BASE,
    goal: `Détectez au moins ${percent(CATCH, 0)} des récessions avec au plus ${percent(FALSE_ALARMS, 0)} de fausses alertes.`,
    story: () => {
      const at = confusion(rare, fitted(rare), 0.5);
      return `${at.caught + at.missed} récessions sur ${rare.length} mois. Au seuil 0,5 le modèle en détecte ${at.caught} et affiche pourtant ${percent(at.accuracy)} d’exactitude. Répondre « jamais de récession » obtient ${percent(at.baseline)}.`;
    },
    judge: (k) => {
      const at = confusion(rare, fitted(rare), k.threshold);
      const caught = 1 - at.falseNegativeRate;
      const met = caught >= CATCH && at.falsePositiveRate <= FALSE_ALARMS;
      return {
        measure: ["Récessions détectées", percent(caught, 0)],
        figures: [["Fausses alertes", percent(at.falsePositiveRate)], ["Exactitude", percent(at.accuracy)]],
        repaired: met,
        status: repaired(met, "le seuil est assez bas pour voir les récessions, assez haut pour ne pas alerter sans cesse.",
          caught < CATCH ? `seulement ${percent(caught, 0)} des récessions sont détectées : le seuil est trop haut.` : `${percent(at.falsePositiveRate)} de fausses alertes : le seuil est trop bas.`),
      };
    },
  },
];
