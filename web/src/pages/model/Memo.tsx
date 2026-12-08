import type { JSX } from "react";
import { Link } from "react-router-dom";
import { MemoSheet } from "../../components/fiche/Memo";
import { range } from "../../lib/challenges/model";
import { tr } from "../../lib/i18n";

/** The memo of "what is a model", to revise from. */
export function ModelMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un modèle est une règle à boutons qui transforme ce que l’on sait en une réponse ; on règle les boutons pour qu’elle colle à des cas connus.",
        "A model is a rule with knobs that turns what you know into an answer; you set the knobs so that it fits known cases.")}
      formula={<>ŷ = a × x + b</>}
      formulaNote={tr("x : ce que l’on sait (la surface). a, b : les boutons, ou paramètres. ŷ : la réponse annoncée (le loyer).", "x: what you know (the area). a, b: the knobs, or parameters. ŷ: the answer given (the rent).")}
      use={[
        tr("Il faut répondre pour un cas jamais vu, à partir de cas connus.", "You must answer for a case never seen, from known cases."),
        tr("Il faut comparer des règles : la famille et le nombre de boutons sont des réglages à choisir.", "You must compare rules: the family and the number of knobs are settings to choose."),
      ]}
      pitfalls={[
        { name: tr("Juger sur les cas appris", "Judging on the cases learned"), text: tr(<>Avec assez de boutons, l’erreur sur eux tombe presque à zéro et ne dit rien du prochain cas. Voir <Link to="/train-test">train / test</Link>.</>, <>With enough knobs, the error on them falls almost to zero and says nothing about the next case. See <Link to="/train-test">train / test</Link>.</>) },
        { name: tr("Croire que plus de boutons, c’est plus de vérité", "Believing more knobs mean more truth"), text: tr(<>Un bouton de plus donne de la liberté, pas de l’information. Voir <Link to="/biais-variance">biais et variance</Link>.</>, <>One more knob gives freedom, not information. See <Link to="/biais-variance">bias and variance</Link>.</>) },
        { name: tr("Interroger loin de ce qui a été vu", "Asking far from what was seen"), text: tr(`Les surfaces vues vont de ${range} : au-delà, la règle prolonge sans garantie, et d’autant plus que la courbe est souple.`, `The areas seen run from ${range}: beyond that, the rule extends with no guarantee, and more so the more flexible the curve.`) },
        { name: tr("Oublier la réponse la plus simple", "Forgetting the simplest answer"), text: tr("Une erreur ne veut rien dire seule : elle compte face à celle de la moyenne.", "An error means nothing on its own: it counts against that of the average.") },
      ]}
      know={[
        tr("Paramètre : trouvé par l’ordinateur (pente, coefficient, poids). Réglage : choisi avant (famille, profondeur, nombre de voisins).", "Parameter: found by the computer (slope, coefficient, weight). Setting: chosen beforehand (family, depth, number of neighbors)."),
      ]}
      see={[
        { to: "/train-test", name: tr("Train / test", "Train / test") },
        { to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") },
        { to: "/fonctions-de-perte", name: tr("Fonctions de perte", "Loss functions") },
        { to: "/regression-lineaire", name: tr("Régression linéaire", "Linear regression") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séances 1 et 2. Les boutons réglés à la main, la carte des erreurs, la prédiction loin des cas vus, la réponse la plus simple comme point de comparaison et les défis vont au-delà des diapositives. Loyers simulés, calculs en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, sessions 1 and 2. The hand-set knobs, the error map, prediction far from the cases seen, the simplest answer as a point of comparison and the challenges go beyond the slides. Simulated rents, calculations in JavaScript in your browser.")} />
  );
}
