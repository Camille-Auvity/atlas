import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the perceptron, to revise from. */
export function PerceptronMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Le perceptron est une droite qu’on corrige à chaque erreur, et rien d’autre : l’ancêtre des neurones d’un réseau. Il ne regarde que la réponse, juste ou fausse.",
        "The perceptron is a line corrected at every mistake, and nothing else: the ancestor of a network’s neurons. It only looks at the answer, right or wrong.")}
      formula={<>{tr("si", "if")} y (w · x + b) ≤ 0 : w ← w + y x, b ← b + y</>}
      formulaNote={tr("La réponse est ŷ = signe(w · x + b), y la classe, +1 ou −1. Si une droite sépare les classes, le perceptron en trouve une en au plus (R / γ)² corrections (Novikoff), γ étant la marge la plus large. S’il n’y en a aucune, il ne s’arrête jamais.",
        "The answer is ŷ = sign(w · x + b), y the class, +1 or −1. If a line separates the classes, the perceptron finds one in at most (R / γ)² corrections (Novikoff), γ being the widest margin. If there is none, it never stops.")}
      use={[
        tr("Comprendre le neurone d’un réseau : une somme pondérée, suivie d’un seuil.", "Understanding a network’s neuron: a weighted sum, followed by a threshold."),
        tr("Séparer deux classes qu’une droite sépare, sans calcul de probabilité.", "Separating two classes that a line separates, with no probability calculation."),
      ]}
      pitfalls={[
        { name: tr("Classes qui se mêlent", "Overlapping classes"), text: tr("Aucune droite ne sépare : il ne s’arrête jamais. Gardez la meilleure droite rencontrée, ou la moyenne.", "No line separates: it never stops. Keep the best line met, or the average.") },
        { name: tr("La première droite qui convient", "The first line that works"), text: tr("Elle dépend de l’ordre de visite et peut frôler les points ; exiger une marge la rend plus sûre.", "It depends on the visiting order and can graze the points; demanding a margin makes it safer.") },
        { name: tr("Le ou exclusif", "The exclusive or"), text: tr("Une droite seule ne le sépare pas : il faut lui fournir la bonne variable, ou un réseau à couches cachées.", "A lone line cannot separate it: you have to supply the right feature, or use a network with hidden layers.") },
        { name: tr("Changer le pas", "Changing the step"), text: tr("En partant de poids nuls, la taille du pas ne change rien à la droite.", "Starting from weights of zero, the size of the step changes nothing about the line.") },
      ]}
      know={[
        tr("La machine à vecteurs de support garde l’idée d’une droite, mais cherche la plus large marge au lieu de la première qui sépare.", "The support vector machine keeps the idea of a line, but looks for the widest margin instead of the first one that separates."),
        tr("Remplacer le seuil par une fonction douce, et la correction par une descente de gradient, donne le neurone d’un réseau.", "Replacing the threshold with a smooth function, and the correction with a gradient descent, gives a network’s neuron."),
      ]}
      see={[
        { to: "/neurone", name: tr("Un neurone seul", "A single neuron") },
        { to: "/reseau-de-neurones", name: tr("Réseau de neurones", "Neural network") },
        { to: "/svm", name: tr("Vecteurs de support (SVM)", "Support vector machines") },
        { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") },
      ]}
      source={tr("Au-delà des diapositives : la séance 5 d’Introduction to Machine Learning présente le neurone, une somme pondérée puis une activation, mais pas la règle du perceptron (Rosenblatt, 1958 ; plafond de Novikoff, 1962). Données simulées, calculs en JavaScript dans votre navigateur.",
        "Beyond the slides: session 5 of Introduction to Machine Learning presents the neuron, a weighted sum then an activation, but not the perceptron rule (Rosenblatt, 1958; Novikoff ceiling, 1962). Simulated data, computed in JavaScript in your browser.")} />
  );
}
