import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the principal components, to revise from. */
export function PcaMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("L’ACP cherche la direction où les données varient le plus (PC1), puis la meilleure direction perpendiculaire (PC2), et ainsi de suite : on résume beaucoup de variables qui bougent ensemble par quelques scores.",
        "PCA looks for the direction where the data vary the most (PC1), then the best perpendicular direction (PC2), and so on: you sum up many variables that move together with a few scores.")}
      formula={<>Var(φ<sup>⊤</sup>x) = φ<sup>⊤</sup>Σ φ ≤ λ<sub>1</sub></>}
      formulaNote={tr("La variance des projections sur une direction φ (somme des carrés des poids égale à 1) ne dépasse jamais la plus grande valeur propre λ₁ de la covariance Σ : c’est PC1.", "The variance of the projections onto a direction φ (weights whose squares sum to 1) never exceeds the largest eigenvalue λ₁ of the covariance Σ: that is PC1.")}
      use={[
        tr("Beaucoup de variables bougent ensemble et répètent la même information (une courbe de taux, des industries).", "Many variables move together and repeat the same information (a yield curve, industries)."),
        tr("On veut résumer, visualiser ou débruiter sans cible à prédire.", "You want to summarize, visualize or denoise with no target to predict."),
        tr("On veut lire des facteurs : sur les taux, le niveau, la pente, la courbure.", "You want to read factors: on rates, the level, the slope, the curvature."),
      ]}
      pitfalls={[
        { name: tr("Des unités mélangées", "Mixed units"), text: tr("Le taux à 2 ans en % et le 10 ans en pb : PC1 se couche sur la variable aux grands nombres. Standardisez d’abord.", "The 2-year rate in % and the 10-year in bp: PC1 lies down along the variable with large numbers. Standardize first.") },
        { name: tr("Un mois de crise", "A crisis month"), text: tr("Un seul point extrême déplace PC2 et fait baisser la part de PC1 : regardez les points avant de lire les composantes.", "A single extreme point shifts PC2 and pulls the PC1 share down: look at the points before reading the components.") },
        { name: tr("Une seule composante", "A single component"), text: tr("Elle manque la pente et la courbure : gardez assez de composantes pour la part de variance voulue, avant que les barres deviennent plates.", "It misses the slope and the curvature: keep enough components for the wanted share of variance, before the bars go flat.") },
        { name: tr("Des niveaux au lieu des variations", "Levels instead of changes"), text: tr("PC1 suit alors le passage du temps, pas un mouvement de la courbe.", "PC1 then follows the passing of time, not a movement of the curve.") },
        { name: tr("Des poids d’une autre époque", "Weights from another era"), text: tr("Les poids appartiennent à une époque : réestimez-les quand la structure des mouvements change.", "The weights belong to an era: re-estimate them when the structure of the movements changes.") },
      ]}
      know={[
        tr("Il n’y a pas de cible, donc pas d’erreur de test pour choisir le nombre de composantes : c’est un jugement.", "There is no target, so no test error to choose the number of components: it is a judgment call."),
        tr("Sur les taux américains du cours, PC1 porte 89,0 % de la variance, PC2 7,6 %, PC3 2,2 %.", "On the course’s US rates, PC1 carries 89.0% of the variance, PC2 7.6%, PC3 2.2%."),
      ]}
      see={[
        { to: "/mise-a-l-echelle", name: tr("Mise à l’échelle", "Feature scaling") },
        { to: "/k-means", name: "k-means" },
        { to: "/t-sne", name: "t-SNE" },
        { to: "/autoencodeur", name: tr("Autoencodeur", "Autoencoder") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 6. Taux simulés pour ressembler à ceux du cours, calculs en JavaScript dans votre navigateur.", "Source: Introduction to Machine Learning, session 6. Rates simulated to look like those of the course, computed in JavaScript in your browser.")} />
  );
}
