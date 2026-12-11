import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of NMF and factor analysis, to revise from. */
export function NmfMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("NMF écrit une table de nombres positifs (images, comptages, fréquences) comme le produit de deux tables positives : chaque ligne est une somme, jamais une différence, de quelques parties. Les parties se lisent, ce que les composantes de PCA, de tous signes, ne permettent pas.",
        "NMF writes a table of positive numbers (images, counts, frequencies) as the product of two positive tables: each row is a sum, never a difference, of a few parts. The parts can be read, which the components of PCA, of both signs, do not allow.")}
      formula={<>V ≈ W H, {tr("avec", "with")} W ≥ 0, H ≥ 0</>}
      formulaNote={tr("V est la table (n lignes, p colonnes), H contient les r parties (une par ligne), W la part de chaque partie dans chaque ligne. On minimise ‖V − WH‖². Les mises à jour de Lee et Seung, H ← H ⊙ (WᵀV) / (WᵀWH) puis W ← W ⊙ (VHᵀ) / (WHHᵀ), multiplient par un rapport positif : rien ne devient négatif, et l’erreur ne remonte jamais.",
        "V is the table (n rows, p columns), H holds the r parts (one per row), W the share of each part in each row. We minimise ‖V − WH‖². The updates of Lee and Seung, H ← H ⊙ (WᵀV) / (WᵀWH) then W ← W ⊙ (VHᵀ) / (WHHᵀ), multiply by a positive ratio: nothing becomes negative, and the error never rises.")}
      use={[
        tr("Des images, des textes (fréquences de mots), des spectres : tout ce qui est fait de quantités positives qui s’additionnent, où l’on veut des parties que l’on peut nommer (des traits, des thèmes).", "Images, texts (word frequencies), spectra: anything made of positive quantities that add up, where you want parts you can name (strokes, topics)."),
        tr("Quand l’interprétation compte plus que la reconstruction : PCA reconstruit un peu mieux, mais ses composantes se compensent.", "When interpretation matters more than reconstruction: PCA rebuilds a little better, but its components cancel each other out."),
      ]}
      pitfalls={[
        { name: tr("Trop peu de composantes", "Too few components"), text: tr("Chaque composante doit mêler plusieurs parties : on lit un mélange, pas une partie.", "Each component has to mix several parts: you read a mixture, not a part.") },
        { name: tr("Trop de composantes", "Too many components"), text: tr("Certaines se partagent une même partie, en copie ou en morceau : l’erreur baisse à peine et la lecture se brouille.", "Some share a same part, as a copy or a fragment: the error hardly goes down and the reading gets blurred.") },
        { name: tr("Un calcul arrêté trop tôt", "A computation stopped too early"), text: tr("Les composantes sont encore des taches. On suit l’erreur et l’on s’arrête quand elle ne baisse plus.", "The components are still blotches. Follow the error and stop when it no longer goes down.") },
        { name: tr("Des valeurs négatives", "Negative values"), text: tr("NMF ne s’applique qu’à des données positives. Des rendements, des variations, des écarts à une moyenne : PCA, ou l’analyse de facteurs.", "NMF applies only to positive data. Returns, changes, gaps from a mean: PCA, or factor analysis.") },
      ]}
      know={[
        tr("La solution n’est pas unique en général, et dépend du départ au hasard : on relance plusieurs fois et l’on garde l’erreur la plus basse. Sur des parties bien séparées, comme ici, tous les départs s’accordent.", "The solution is not unique in general, and depends on the random start: run it several times and keep the lowest error. On well separated parts, as here, all the starts agree."),
        tr("L’analyse de facteurs suppose, au lieu de parties, des facteurs cachés qui expliquent ce que les variables ont en commun, et un bruit propre à chaque variable. Elle sépare ce bruit, que PCA laisse dans les composantes.", "Factor analysis supposes, instead of parts, hidden factors that explain what the variables have in common, and noise specific to each variable. It separates this noise, which PCA leaves in the components."),
        tr("Les facteurs ne sont définis qu’à une rotation près : on en choisit une qui rend les charges lisibles.", "The factors are defined only up to a rotation: one is chosen that makes the loadings readable."),
      ]}
      see={[
        { to: "/acp", name: "PCA" },
        { to: "/autoencodeur", name: tr("Autoencodeur", "Autoencoder") },
        { to: "/k-means", name: "k-means" },
        { to: "/clustering-spectral", name: tr("Clustering spectral", "Spectral clustering") },
      ]}
      source={tr("Sources : Lee et Seung, « Learning the parts of objects by non-negative matrix factorization », Nature, 1999, et « Algorithms for non-negative matrix factorization », 2001 ; Spearman, 1904 (analyse de facteurs). Images simulées, calculs en JavaScript dans votre navigateur.",
        "Sources: Lee and Seung, “Learning the parts of objects by non-negative matrix factorization”, Nature, 1999, and “Algorithms for non-negative matrix factorization”, 2001; Spearman, 1904 (factor analysis). Simulated images, computed in JavaScript in your browser.")} />
  );
}
