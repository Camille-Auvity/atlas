import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the support vector machine, to revise from. */
export function SvmMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Entre deux classes, la machine garde la frontière dont la bande vide, la marge, est la plus large. Seuls les clients qui la bordent, les vecteurs de support, la décident. Un noyau permet de la courber.",
        "Between two classes, the machine keeps the boundary whose empty strip, the margin, is the widest. Only the clients along its edge, the support vectors, decide it. A kernel lets it bend.")}
      formula={<>min ½‖w‖² + C Σ max(0, 1 − yᵢ f(xᵢ))</>}
      formulaNote={tr("La marge vaut 2 / ‖w‖ ; C est le prix d’une intrusion dans la marge ou du mauvais côté. Le score est f(x) = Σ αᵢ yᵢ K(xᵢ, x) + b, où seuls les vecteurs de support ont un α non nul. Noyau polynomial : (1 + x·z)² ; gaussien : exp(−γ‖x − z‖²).",
        "The margin is 2 / ‖w‖; C is the price of an intrusion into the margin or onto the wrong side. The score is f(x) = Σ αᵢ yᵢ K(xᵢ, x) + b, where only the support vectors have a nonzero α. Polynomial kernel: (1 + x·z)²; Gaussian: exp(−γ‖x − z‖²).")}
      use={[
        tr("Séparer deux classes avec une frontière nette, même quand il y a beaucoup de colonnes par rapport au nombre de cas.", "Separating two classes with a clean boundary, even when there are many columns compared with the number of cases."),
        tr("Courber la frontière avec un noyau sans écrire de colonnes en plus.", "Bending the boundary with a kernel without writing extra columns."),
      ]}
      pitfalls={[
        { name: tr("Un C trop haut", "A C too high"), text: tr("Aucune intrusion n’est tolérée : la bande se rétrécit pour contourner une étiquette fausse. Choisissez C par validation croisée.", "No intrusion is tolerated: the strip shrinks to get around a wrong label. Choose C by cross-validation.") },
        { name: tr("Un γ trop grand", "A γ too large"), text: tr("Le noyau gaussien ne voit pas plus loin que le bout de son nez : une île par client, excellente à l’entraînement, mauvaise ailleurs.", "The Gaussian kernel cannot see past the end of its nose: an island per client, excellent on training, poor elsewhere.") },
        { name: tr("Une classe rare", "A rare class"), text: tr("Sans poids, la machine peut ne jamais prédire la classe rare. Faites payer plus cher ses intrusions.", "Without weight, the machine may never predict the rare class. Make its intrusions cost more.") },
        { name: tr("Des colonnes non standardisées", "Columns not standardized"), text: tr("Le noyau compare des distances : standardisez les colonnes avant.", "The kernel compares distances: standardize the columns first.") },
      ]}
      know={[
        tr("Le score n’est pas une probabilité : il faut ajuster une seconde courbe, sur des données mises de côté, pour en obtenir une.", "The score is not a probability: you have to fit a second curve, on data set aside, to get one."),
        tr("Le calcul grossit au moins comme le carré du nombre de clients : lourd sur de très grands fichiers.", "The computation grows at least as the square of the number of clients: heavy on very large files."),
      ]}
      see={[
        { to: "/k-plus-proches-voisins", name: tr("k plus proches voisins", "k-nearest neighbors") },
        { to: "/mise-a-l-echelle", name: tr("Mise à l’échelle des variables", "Feature scaling") },
        { to: "/frontieres-de-decision", name: tr("Frontières de décision", "Decision boundaries") },
        { to: "/validation-croisee", name: tr("Validation croisée", "Cross-validation") },
      ]}
      source={tr("Au-delà des diapositives : Introduction to Machine Learning cite la machine à vecteurs de support (séance 1 : compromis entre flexibilité et interprétation, mise à l’échelle) sans lui consacrer de séance. Clients simulés, optimisation (SMO) en JavaScript dans votre navigateur.",
        "Beyond the slides: Introduction to Machine Learning mentions the support vector machine (session 1: trade-off between flexibility and interpretability, feature scaling) without giving it a session. Simulated clients, optimization (SMO) in JavaScript in your browser.")} />
  );
}
