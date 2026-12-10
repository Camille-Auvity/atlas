import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of discriminant analysis, to revise from. */
export function DiscriminantMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("L’analyse discriminante suppose que chaque classe est un nuage gaussien (une moyenne, une covariance) et donne chaque point à la classe où il est le plus probable. LDA partage une covariance : frontière droite. QDA en estime une par classe : frontière courbe.",
        "Discriminant analysis assumes each class is a Gaussian cloud (a mean, a covariance) and gives each point to the class where it is most probable. LDA shares one covariance: a straight boundary. QDA estimates one per class: a curved boundary.")}
      formula={<>δ<sub>k</sub>(x) = ln π<sub>k</sub> − ½ ln |Σ<sub>k</sub>| − ½ (x − μ<sub>k</sub>)ᵀ Σ<sub>k</sub>⁻¹ (x − μ<sub>k</sub>)</>}
      formulaNote={tr("π : probabilité a priori de la classe ; μ : son centre ; Σ : sa covariance. On répond la classe de plus grand δ. En LDA, Σ est la même pour toutes (la covariance groupée) et le terme en déterminant s’annule.",
        "π: prior probability of the class; μ: its centre; Σ: its covariance. The class with the largest δ is answered. In LDA, Σ is the same for all (the pooled covariance) and the determinant term cancels.")}
      use={[
        tr("Classer avec peu de données quand les classes sont à peu près gaussiennes : l’estimation est directe, sans itération.", "Classify with little data when the classes are roughly Gaussian: the estimation is direct, with no iteration."),
        tr("Projeter sur les directions qui séparent le mieux les classes : LDA est aussi une réduction de dimension supervisée.", "Project onto the directions that best separate the classes: LDA is also a supervised dimension reduction."),
        tr("Servir de point de comparaison simple avant la régression logistique ou un modèle plus souple.", "Serve as a simple point of comparison before logistic regression or a more flexible model."),
      ]}
      pitfalls={[
        { name: tr("Trop de covariances pour trop peu de points", "Too many covariances for too few points"), text: tr("QDA estime une covariance par classe : en dimension d, d (d + 1) / 2 nombres chacune. Avec peu de points, elle devient singulière ou instable, et LDA (ou une covariance régularisée) fait mieux.", "QDA estimates one covariance per class: in dimension d, d (d + 1) / 2 numbers each. With few points, it becomes singular or unstable, and LDA (or a regularized covariance) does better.") },
        { name: tr("Des nuages qui ne sont pas gaussiens", "Clouds that are not Gaussian"), text: tr("Une variable binaire, un nuage en croissant ou des valeurs extrêmes : l’hypothèse gaussienne est fausse, et la frontière avec elle. La régression logistique ou un arbre, qui n’en supposent pas, tiennent mieux.", "A binary variable, a crescent-shaped cloud or extreme values: the Gaussian assumption is false, and so is the boundary. Logistic regression or a tree, which assume none, hold up better.") },
        { name: tr("Régler les probabilités a priori à 50 / 50", "Setting the priors to 50 / 50"), text: tr("Sur des classes déséquilibrées, cela déplace la frontière vers la classe fréquente et fait déborder la rare. Estimez-les sur les données, ou choisissez-les selon le coût de chaque erreur.", "On unbalanced classes, this moves the boundary toward the frequent class and makes the rare one spill over. Estimate them from the data, or choose them by the cost of each error.") },
      ]}
      know={[
        tr("Avec peu de points, comparez LDA et QDA sur des points tenus de côté : la souplesse de QDA ne se paie que quand les formes diffèrent vraiment.", "With few points, compare LDA and QDA on held-out points: the flexibility of QDA only pays when the shapes really differ."),
        tr("L’erreur seule ne dit pas tout sur une classe rare : regardez aussi la part de cette classe qui est reconnue.", "The error alone does not tell everything about a rare class: look also at the share of that class that is recognized."),
      ]}
      see={[
        { to: "/bayes-naif", name: tr("Bayes naïf", "Naive Bayes") },
        { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") },
        { to: "/acp", name: tr("Analyse en composantes (PCA)", "Principal component analysis (PCA)") },
      ]}
      source={tr("Source : Fisher, « The Use of Multiple Measurements in Taxonomic Problems », 1936 ; Hastie, Tibshirani et Friedman, The Elements of Statistical Learning, chap. 4. Données simulées, calculs en JavaScript dans votre navigateur.",
        "Source: Fisher, “The Use of Multiple Measurements in Taxonomic Problems”, 1936; Hastie, Tibshirani and Friedman, The Elements of Statistical Learning, ch. 4. Simulated data, computed in JavaScript in your browser.")} />
  );
}
