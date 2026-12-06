import { repaired, type Challenge } from "../challenge";
import { money, num, percentOf } from "../format";
import { tr } from "../i18n";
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

/** An amount in thousands of euros, written as the language writes it: `45 k€` or `€45k`. */
export const euros = (v: number): string => tr(`${num(v, 0)} k€`, `${money(num(v, 0))}k`);
const percent = (v: number) => percentOf(v, 0);

/** The neighborhoods are identified by their French names (they are keys of the demo); the reader sees these. The English names keep the same alphabetical order. */
const HOODS: Record<string, string> = {
  "Bord de mer": "Beachfront", Campagne: "Countryside", Centre: "Downtown", Gare: "Rail station", Île: "River island", Université: "University",
};
/** A neighborhood, named for the reader. */
export const hood = (name: string): string => tr(name, HOODS[name] ?? name);

const SCHEME_WORDS: Record<Scheme, string> = {
  codes: tr("un seul nombre par quartier", "one number per neighborhood"),
  onehot: tr("une colonne par quartier", "one column per neighborhood"),
  drop: tr("une colonne de moins et une constante", "one column fewer and an intercept"),
  trap: tr("toutes les colonnes et une constante", "all the columns and an intercept"),
};

const order: EncodingChallenge = {
  id: "order",
  name: tr("Un ordre inventé", "An invented order"),
  goal: tr(`Faites tomber l’erreur sous ${euros(ORDER_TARGET)} sur 600 ventes nouvelles.`, `Bring the error under ${euros(ORDER_TARGET)} on 600 new sales.`),
  broken: BASE,
  story: () => {
    const t = trial("codes", "alphabetical");
    return tr(`Les quartiers sont numérotés de 0 à 5, dans l’ordre alphabétique : « Bord de mer » vaut 0, « Université » vaut 5. Le modèle croit donc qu’un quartier en vaut un autre plus un, et trace une droite sur ces numéros. Il se trompe de ${euros(t.test)} en moyenne, quand le hasard seul coûte ${euros(NOISE)}.`,
      `The neighborhoods are numbered 0 to 5, in alphabetical order: “${hood("Bord de mer")}” is 0, “${hood("Université")}” is 5. The model therefore believes each neighborhood is worth the one before plus one, and draws a line on these numbers. It is off by ${euros(t.test)} on average, when chance alone costs ${euros(NOISE)}.`);
  },
  judge: (k) => {
    const t = trial(k.scheme, k.order);
    const met = t.test < ORDER_TARGET;
    const byPrice = k.scheme === "codes" && k.order === "price";
    const notYet = k.scheme !== "codes" ? tr(`avec ${SCHEME_WORDS[k.scheme]}, l’erreur reste de ${euros(t.test)}.`, `with ${SCHEME_WORDS[k.scheme]}, the error stays at ${euros(t.test)}.`)
      : tr(`avec ${SCHEME_WORDS.codes}, rangés ${k.order === "alphabetical" ? "par ordre alphabétique" : "au hasard"}, la droite ne peut pas suivre des prix qui montent et descendent d’un numéro à l’autre.`,
        `with ${SCHEME_WORDS.codes}, ordered ${k.order === "alphabetical" ? "alphabetically" : "at random"}, a line cannot follow prices that rise and fall from one number to the next.`);
    return {
      measure: [tr("Erreur sur 600 ventes nouvelles", "Error on 600 new sales"), euros(t.test)],
      figures: [[tr("Le hasard seul", "Chance alone"), euros(NOISE)], [tr("Colonnes écrites", "Columns written"), String(t.columns)], [tr("Colonnes indépendantes", "Independent columns"), String(t.rank)]],
      repaired: met,
      status: repaired(met,
        byPrice ? tr("les codes suivent maintenant l’ordre des prix, donc une droite peut les suivre. Mais cet ordre a été choisi d’après le prix à prédire : il fallait déjà le connaître, et il changera avec d’autres ventes.",
          "the codes now follow the order of the prices, so a line can follow them. But this order was chosen from the price to predict: you had to know it already, and it will change with other sales.")
          : tr(`avec ${SCHEME_WORDS[k.scheme]}, chaque quartier a son propre prix, sans ordre imposé : l’erreur tombe à ${euros(t.test)}, tout près du hasard.`,
            `with ${SCHEME_WORDS[k.scheme]}, each neighborhood has its own price, with no imposed order: the error falls to ${euros(t.test)}, right next to chance.`),
        notYet),
    };
  },
};

const HANDLING_WORDS: Record<Handling, string> = {
  zeros: tr("des zéros partout", "zeros everywhere"),
  reference: tr("le quartier de référence", "the reference neighborhood"),
  overall: tr("le prix moyen de tous", "the average price of all"),
};

const stranger: EncodingChallenge = {
  id: "stranger",
  name: tr("Un quartier jamais vu", "A neighborhood never seen"),
  goal: tr(`Faites tomber l’erreur sous ${euros(STRANGER_TARGET)} sur les ventes d’un quartier où le modèle n’a vu aucune vente.`,
    `Bring the error under ${euros(STRANGER_TARGET)} on the sales of a neighborhood where the model has seen no sale.`),
  broken: BASE,
  story: () => {
    const u = unseenTrial("zeros");
    return tr(`Aucune vente d’entraînement à « ${CATEGORIES[UNSEEN]} ». Le modèle écrit ce quartier avec des zéros partout et lui prédit ${euros(u.said)}, pour un prix réel d’environ ${euros(u.truth)} : il se trompe de ${euros(u.error)} en moyenne.`,
      `There is no training sale in “${hood(CATEGORIES[UNSEEN])}”. The model writes this neighborhood with zeros everywhere and predicts ${euros(u.said)} for it, for a true price of about ${euros(u.truth)}: it is off by ${euros(u.error)} on average.`);
  },
  judge: (k) => {
    const u = unseenTrial(k.handling);
    const met = u.error < STRANGER_TARGET;
    const notYet = k.handling === "zeros" ? tr("des zéros partout, c’est un prix de zéro : la colonne du quartier vaut 0 pour tout le monde, et rien d’autre n’est ajouté.",
      "zeros everywhere means a price of zero: the neighborhood’s column is 0 for everyone, and nothing else is added.")
      : tr("le quartier de référence a un prix qui lui est propre : le modèle en fait la réponse pour un quartier qu’il n’a jamais vu, sans que rien ne le justifie.",
        "the reference neighborhood has a price of its own: the model makes it the answer for a neighborhood it has never seen, with nothing to justify it.");
    return {
      measure: [tr(`Erreur sur ${CATEGORIES[UNSEEN]}`, `Error on ${hood(CATEGORIES[UNSEEN])}`), euros(u.error)],
      figures: [[tr("Prix prédit", "Predicted price"), euros(u.said)], [tr("Prix réel du quartier", "True price of the neighborhood"), euros(u.truth)], [tr("Réponse donnée", "Answer given"), HANDLING_WORDS[k.handling]]],
      repaired: met,
      status: repaired(met, tr(`sans rien savoir du quartier, la meilleure réponse est le prix moyen des autres : ${euros(u.said)}. Elle ne peut pas être exacte, mais elle n’est pas absurde.`,
        `knowing nothing about the neighborhood, the best answer is the average price of the others: ${euros(u.said)}. It cannot be exact, but it is not absurd.`), notYet),
    };
  },
};

const TARGET_WORDS: Record<TargetScheme, string> = {
  naive: tr("la moyenne de la commune, avec la vente elle-même dedans", "the town’s mean, with the sale itself in it"),
  folds: tr("la moyenne de la commune, calculée sur les autres parts des ventes", "the town’s mean, computed on the other folds of the sales"),
  smooth: tr("la moyenne de la commune, rapprochée de la moyenne générale", "the town’s mean, pulled toward the overall mean"),
};

const leak: EncodingChallenge = {
  id: "leak",
  name: tr("La moyenne qui triche", "The mean that cheats"),
  goal: tr(`Faites passer l’erreur sur des ventes nouvelles sous ${percent(LEAK_TARGET)} de celle d’un modèle qui répondrait toujours le prix moyen.`,
    `Bring the error on new sales under ${percent(LEAK_TARGET)} of that of a model that would always answer the mean price.`),
  broken: BASE,
  story: () => {
    const e = targetEncoded("naive", 0);
    return tr(`Chaque vente est écrite avec le prix moyen de sa commune, vente comprise. Sur les ventes d’entraînement, l’erreur tombe à ${euros(e.train)}, bien sous les ${euros(e.baseline)} d’une réponse constante. Sur des ventes nouvelles, elle remonte à ${euros(e.test)} : presque rien n’a été appris.`,
      `Each sale is written with the mean price of its town, the sale included. On the training sales, the error falls to ${euros(e.train)}, well under the ${euros(e.baseline)} of a constant answer. On new sales, it climbs back to ${euros(e.test)}: almost nothing has been learned.`);
  },
  judge: (k) => {
    const e = targetEncoded(k.target, k.pull);
    const share = e.test / e.baseline;
    const met = share < LEAK_TARGET;
    const notYet = k.target === "naive" ? tr("la moyenne de la commune contient le prix de la vente qu’elle décrit : le modèle l’y retrouve, et croit tenir une information. Sur des ventes nouvelles, il n’y a plus rien à retrouver.",
      "the town’s mean contains the price of the sale it describes: the model finds it there, and thinks it holds information. On new sales, there is nothing left to find.")
      : k.target === "smooth" ? tr(`rapprochée de la moyenne générale de ${num(k.pull, 0)} ventes, la moyenne contient encore la vente elle-même : le trou entre l’entraînement et le test se réduit, sans disparaître.`,
        `pulled toward the overall mean by ${num(k.pull, 0)} sales, the mean still contains the sale itself: the gap between training and test narrows, without disappearing.`)
      : tr("la moyenne vient des autres parts, mais le modèle n’en tire presque rien de plus que la réponse constante.",
        "the mean comes from the other folds, but the model gets hardly anything more out of it than from the constant answer.");
    return {
      measure: [tr("Erreur sur des ventes nouvelles", "Error on new sales"), euros(e.test)],
      figures: [[tr("Erreur sur les ventes d’entraînement", "Error on the training sales"), euros(e.train)], [tr("Réponse constante", "Constant answer"), euros(e.baseline)],
        [tr("Part de la réponse constante", "Share of the constant answer"), percent(share)]],
      repaired: met,
      status: repaired(met, k.target === "folds"
        ? tr(`${TARGET_WORDS.folds} : la vente n’est plus dans sa propre moyenne, l’erreur à l’entraînement (${euros(e.train)}) est proche de celle sur des ventes nouvelles (${euros(e.test)}), et le modèle n’apprend que ce que la commune dit vraiment du prix.`,
          `${TARGET_WORDS.folds}: the sale is no longer in its own mean, the training error (${euros(e.train)}) is close to the error on new sales (${euros(e.test)}), and the model learns only what the town really says about the price.`)
        : tr(`${TARGET_WORDS[k.target]} : avec ${num(k.pull, 0)} ventes de rappel, la vente pèse moins dans sa propre moyenne. Il reste un trou entre l’entraînement (${euros(e.train)}) et le test (${euros(e.test)}), moins grand qu’avec la moyenne seule.`,
          `${TARGET_WORDS[k.target]}: with ${num(k.pull, 0)} sales’ worth of pull, the sale weighs less in its own mean. A gap remains between training (${euros(e.train)}) and test (${euros(e.test)}), smaller than with the mean alone.`), notYet),
    };
  },
};

export const ENCODING_CHALLENGES: EncodingChallenge[] = [order, stranger, leak];
