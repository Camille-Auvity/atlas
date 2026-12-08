import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of softmax, to revise from. */
export function SoftmaxMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un score par classe, puis une règle qui en fait des probabilités positives se partageant 100 %. C’est la régression logistique, quand il y a plus de deux réponses.",
        "One score per class, then a rule that turns them into positive probabilities sharing 100%. It is logistic regression, when there are more than two answers.")}
      formula={<>pₖ = exp(zₖ / T) / Σ exp(z<sub>j</sub> / T)</>}
      formulaNote={tr("zₖ = wₖ · x + bₖ est le score de la classe k, T la température (1 par défaut). On apprend les poids en abaissant l’entropie croisée : la moyenne de −ln p(vraie classe).",
        "zₖ = wₖ · x + bₖ is the score of class k, T the temperature (1 by default). The weights are learned by lowering the cross-entropy: the average of −ln p(true class).")}
      use={[
        tr("Prédire une classe parmi plus de deux, qui s’excluent, avec une probabilité pour chacune.", "Predicting one class among more than two, which exclude each other, with a probability for each."),
        tr("Régler l’assurance d’un modèle sans changer son classement, avec la température.", "Setting a model’s confidence without changing its ranking, with the temperature."),
      ]}
      pitfalls={[
        { name: tr("Des certitudes de façade", "Certainty for show"), text: tr("Un modèle appris sur peu de cas annonce des probabilités extrêmes et se trompe. Vérifiez-les sur des données mises de côté.", "A model trained on few cases announces extreme probabilities and gets it wrong. Check them on held-out data.") },
        { name: tr("Une classe rare", "A rare class"), text: tr("Coincée entre deux autres, elle ne gagne presque jamais. Regardez ce qui est retrouvé classe par classe, et comptez ses clients plus fort.", "Caught between two others, it almost never wins. Look at what is found class by class, and count its clients more heavily.") },
        { name: tr("Répondre à tout prix", "Answering at any cost"), text: tr("Softmax partage toujours 100 %, même pour un cas inconnu. Prévoyez un seuil sous lequel un humain décide.", "Softmax always shares 100%, even for an unknown case. Set a threshold below which a human decides.") },
      ]}
      know={[
        tr("Avec deux classes, softmax est exactement la régression logistique, appliquée à l’écart entre les deux scores.", "With two classes, softmax is exactly logistic regression, applied to the gap between the two scores."),
        tr("Si les classes ne s’excluent pas, il faut des réponses séparées, une par classe, et non softmax.", "If the classes do not exclude each other, separate answers are needed, one per class, not softmax."),
      ]}
      see={[
        { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") },
        { to: "/frontieres-de-decision", name: tr("Frontières de décision", "Decision boundaries") },
        { to: "/fonctions-de-perte", name: tr("Fonctions de perte", "Loss functions") },
        { to: "/matrice-de-confusion", name: tr("Matrice de confusion", "Confusion matrix") },
      ]}
      source={tr("Au-delà des diapositives : Introduction to Machine Learning traite la régression logistique à deux classes (séance 2), pas softmax ni les problèmes à trois classes ou plus. Clients simulés, apprentissage par descente de gradient en JavaScript dans votre navigateur.",
        "Beyond the slides: Introduction to Machine Learning covers two-class logistic regression (session 2), not softmax or problems with three or more classes. Simulated clients, training by gradient descent in JavaScript in your browser.")} />
  );
}
