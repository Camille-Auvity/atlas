import { repaired, type Challenge } from "../challenge";
import { fr } from "../format";
import {
  CATEGORIES, NOISE, targetEncoded, trial, UNSEEN, unseenTrial,
  type Handling, type Order, type Scheme, type TargetScheme,
} from "../demos/encoding";

// Three ways a written category goes wrong: numbers that invent an order, a neighbourhood
// nobody has sold in yet, and a mean price that contains the price it is meant to predict.

export type EncodingKnobs = { scheme: Scheme; order: Order; handling: Handling; target: TargetScheme; pull: number };
export type EncodingId = "order" | "stranger" | "leak";
export type EncodingChallenge = Challenge<EncodingKnobs> & { id: EncodingId };

export const BASE: EncodingKnobs = { scheme: "codes", order: "alphabetical", handling: "zeros", target: "naive", pull: 0 };

/** The error allowed on new sales, in thousands of euros: a fifth above the noise nobody can remove. */
export const ORDER_TARGET = Math.round(NOISE * 1.25);
/** The error allowed on sales of a neighbourhood the model has never seen. */
export const STRANGER_TARGET = 80;
/** The share of the constant answer's error that the honest feature must get under. */
export const LEAK_TARGET = 0.95;

const euros = (v: number) => `${fr(v, 0)} k€`;
const percent = (v: number) => `${fr(v * 100, 0)} %`;

const SCHEME_WORDS: Record<Scheme, string> = {
  codes: "un seul nombre par quartier",
  onehot: "une colonne par quartier",
  drop: "une colonne de moins et une constante",
  trap: "toutes les colonnes et une constante",
};

const order: EncodingChallenge = {
  id: "order",
  name: "Un ordre inventé",
  goal: `Faites tomber l’erreur sous ${euros(ORDER_TARGET)} sur 600 ventes nouvelles.`,
  broken: BASE,
  story: () => {
    const t = trial("codes", "alphabetical");
    return `Les quartiers sont numérotés de 0 à 5, dans l’ordre alphabétique : « Bord de mer » vaut 0, « Université » vaut 5. Le modèle croit donc qu’un quartier en vaut un autre plus un, et trace une droite sur ces numéros. Il se trompe de ${euros(t.test)} en moyenne, quand le hasard seul coûte ${euros(NOISE)}.`;
  },
  judge: (k) => {
    const t = trial(k.scheme, k.order);
    const met = t.test < ORDER_TARGET;
    const byPrice = k.scheme === "codes" && k.order === "price";
    const notYet = k.scheme !== "codes" ? `avec ${SCHEME_WORDS[k.scheme]}, l’erreur reste de ${euros(t.test)}.`
      : `avec ${SCHEME_WORDS.codes}, rangés ${k.order === "alphabetical" ? "par ordre alphabétique" : "au hasard"}, la droite ne peut pas suivre des prix qui montent et descendent d’un numéro à l’autre.`;
    return {
      measure: ["Erreur sur 600 ventes nouvelles", euros(t.test)],
      figures: [["Le hasard seul", euros(NOISE)], ["Colonnes écrites", String(t.columns)], ["Colonnes indépendantes", String(t.rank)]],
      repaired: met,
      status: repaired(met,
        byPrice ? "les codes suivent maintenant l’ordre des prix, donc une droite peut les suivre. Mais cet ordre a été choisi d’après le prix à prédire : il fallait déjà le connaître, et il changera avec d’autres ventes."
          : `avec ${SCHEME_WORDS[k.scheme]}, chaque quartier a son propre prix, sans ordre imposé : l’erreur tombe à ${euros(t.test)}, tout près du hasard.`,
        notYet),
    };
  },
};

const HANDLING_WORDS: Record<Handling, string> = {
  zeros: "des zéros partout",
  reference: "le quartier de référence",
  overall: "le prix moyen de tous",
};

const stranger: EncodingChallenge = {
  id: "stranger",
  name: "Un quartier jamais vu",
  goal: `Faites tomber l’erreur sous ${euros(STRANGER_TARGET)} sur les ventes d’un quartier où le modèle n’a vu aucune vente.`,
  broken: BASE,
  story: () => {
    const u = unseenTrial("zeros");
    return `Aucune vente d’entraînement à « ${CATEGORIES[UNSEEN]} ». Le modèle écrit ce quartier avec des zéros partout et lui prédit ${euros(u.said)}, pour un prix réel d’environ ${euros(u.truth)} : il se trompe de ${euros(u.error)} en moyenne.`;
  },
  judge: (k) => {
    const u = unseenTrial(k.handling);
    const met = u.error < STRANGER_TARGET;
    const notYet = k.handling === "zeros" ? "des zéros partout, c’est un prix de zéro : la colonne du quartier vaut 0 pour tout le monde, et rien d’autre n’est ajouté."
      : "le quartier de référence a un prix qui lui est propre : le modèle en fait la réponse pour un quartier qu’il n’a jamais vu, sans que rien ne le justifie.";
    return {
      measure: [`Erreur sur ${CATEGORIES[UNSEEN]}`, euros(u.error)],
      figures: [["Prix prédit", euros(u.said)], ["Prix réel du quartier", euros(u.truth)], ["Réponse donnée", HANDLING_WORDS[k.handling]]],
      repaired: met,
      status: repaired(met, `sans rien savoir du quartier, la meilleure réponse est le prix moyen des autres : ${euros(u.said)}. Elle ne peut pas être exacte, mais elle n’est pas absurde.`, notYet),
    };
  },
};

const TARGET_WORDS: Record<TargetScheme, string> = {
  naive: "la moyenne de la commune, avec la vente elle-même dedans",
  folds: "la moyenne de la commune, calculée sur les autres parts des ventes",
  smooth: "la moyenne de la commune, rapprochée de la moyenne générale",
};

const leak: EncodingChallenge = {
  id: "leak",
  name: "La moyenne qui triche",
  goal: `Faites passer l’erreur sur des ventes nouvelles sous ${percent(LEAK_TARGET)} de celle d’un modèle qui répondrait toujours le prix moyen.`,
  broken: BASE,
  story: () => {
    const e = targetEncoded("naive", 0);
    return `Chaque vente est écrite avec le prix moyen de sa commune, vente comprise. Sur les ventes d’entraînement, l’erreur tombe à ${euros(e.train)}, bien sous les ${euros(e.baseline)} d’une réponse constante. Sur des ventes nouvelles, elle remonte à ${euros(e.test)} : presque rien n’a été appris.`;
  },
  judge: (k) => {
    const e = targetEncoded(k.target, k.pull);
    const share = e.test / e.baseline;
    const met = share < LEAK_TARGET;
    const notYet = k.target === "naive" ? "la moyenne de la commune contient le prix de la vente qu’elle décrit : le modèle l’y retrouve, et croit tenir une information. Sur des ventes nouvelles, il n’y a plus rien à retrouver."
      : k.target === "smooth" ? `rapprochée de la moyenne générale de ${fr(k.pull, 0)} ventes, la moyenne contient encore la vente elle-même : le trou entre l’entraînement et le test se réduit, sans disparaître.`
      : "la moyenne vient des autres parts, mais le modèle n’en tire presque rien de plus que la réponse constante.";
    return {
      measure: ["Erreur sur des ventes nouvelles", euros(e.test)],
      figures: [["Erreur sur les ventes d’entraînement", euros(e.train)], ["Réponse constante", euros(e.baseline)], ["Part de la réponse constante", percent(share)]],
      repaired: met,
      status: repaired(met, k.target === "folds"
        ? `${TARGET_WORDS.folds} : la vente n’est plus dans sa propre moyenne, l’erreur à l’entraînement (${euros(e.train)}) est proche de celle sur des ventes nouvelles (${euros(e.test)}), et le modèle n’apprend que ce que la commune dit vraiment du prix.`
        : `${TARGET_WORDS[k.target]} : avec ${fr(k.pull, 0)} ventes de rappel, la vente pèse moins dans sa propre moyenne. Il reste un trou entre l’entraînement (${euros(e.train)}) et le test (${euros(e.test)}), moins grand qu’avec la moyenne seule.`, notYet),
    };
  },
};

export const ENCODING_CHALLENGES: EncodingChallenge[] = [order, stranger, leak];
