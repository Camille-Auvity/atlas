import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

const SOURCE = tr("Source : Introduction to Machine Learning, séance 3. Données simulées (une relation sinusoïdale bruitée, quatorze points, un polynôme de degré 9), calculs en JavaScript dans votre navigateur.",
  "Source: Introduction to Machine Learning, session 3. Simulated data (a noisy sine relationship, fourteen points, a degree-9 polynomial), computed in JavaScript in your browser.");

/** The memo of Ridge (L2), to revise from. */
export function RidgeMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Ridge ajoute à l’erreur la somme des carrés des coefficients, multipliée par λ : les coefficients se resserrent vers zéro, sans jamais s’annuler.", "Ridge adds to the error the sum of the squared coefficients, multiplied by λ: the coefficients tighten toward zero, without ever reaching it.")}
      formula={tr(<>β̂ = argmin ‖y − Xβ‖² + λ‖β‖²</>, <>β̂ = argmin ‖y − Xβ‖² + λ‖β‖²</>)}
      formulaNote={tr("Il existe une solution fermée, β̂ = (XᵀX + λI)⁻¹ Xᵀy : λ = 0 redonne les moindres carrés. Les variables sont standardisées avant le calcul.", "There is a closed-form solution, β̂ = (XᵀX + λI)⁻¹ Xᵀy: λ = 0 gives back least squares. The features are standardized before the calculation.")}
      use={[
        tr("Calmer un modèle souple qui épouse le bruit : un peu de biais contre beaucoup moins de variance.", "Calm a flexible model that fits the noise: a little bias for much less variance."),
        tr("Garder toutes les variables quand on les croit toutes utiles, même corrélées.", "Keep all the features when you believe them all useful, even correlated."),
      ]}
      pitfalls={[
        { name: tr("Croire que Ridge sélectionne", "Believing Ridge selects"), text: tr("Aucun coefficient ne tombe à zéro, même à λ très fort : il faut LASSO pour cela.", "No coefficient drops to zero, even at a very strong λ: LASSO is needed for that.") },
        { name: tr("Oublier de standardiser", "Forgetting to standardize"), text: tr("La pénalité dépend de l’échelle des variables : sans standardisation, elle frappe surtout celles dont l’unité est petite.", "The penalty depends on the scale of the features: without standardization, it hits mostly those whose unit is small.") },
        { name: tr("Régler λ sur le test", "Setting λ on the test set"), text: tr("Le λ se choisit par validation croisée ; l’erreur du test ne se rapporte qu’une fois λ fixé.", "λ is chosen by cross-validation; the test error is reported only once λ is fixed.") },
        { name: tr("Un point aberrant", "An outlier"), text: tr("La pénalité ne répare pas une donnée fausse : aucun λ ne ramène l’erreur test à ce qu’elle serait sans lui.", "The penalty does not repair a wrong data point: no λ brings the test error back to what it would be without it.") },
      ]}
      know={[
        tr("Les λ de Ridge et d’Elastic Net ne sont pas sur la même échelle : l’erreur de Ridge n’est pas moyennée, celle d’Elastic Net l’est (facteur 1/2n).", "The λ of Ridge and of Elastic Net are not on the same scale: Ridge’s error is not averaged, Elastic Net’s is (factor 1/2n)."),
        tr("Voir Ridge et LASSO sur des données réelles, avec le moteur Python, à la page dédiée.", "See Ridge and LASSO on real data, with the Python engine, on the dedicated page."),
      ]}
      see={[
        { to: "/lasso", name: tr("LASSO (L1)", "LASSO (L1)") },
        { to: "/elastic-net", name: "Elastic Net" },
        { to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") },
        { to: "/ridge-lasso", name: tr("Ridge et LASSO, données réelles", "Ridge and LASSO, real data") },
      ]}
      source={SOURCE} />
  );
}

/** The memo of LASSO (L1), to revise from. */
export function LassoMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("LASSO pénalise la somme des valeurs absolues des coefficients : certains tombent exactement à zéro, le modèle garde moins de variables.", "LASSO penalizes the sum of the absolute values of the coefficients: some drop to exactly zero, the model keeps fewer features.")}
      formula={tr(<>β̂ = argmin (1/2n) ‖y − Xβ‖² + λ‖β‖₁</>, <>β̂ = argmin (1/2n) ‖y − Xβ‖² + λ‖β‖₁</>)}
      formulaNote={tr("La valeur absolue a un coin en zéro : pas de solution fermée, on avance un coefficient à la fois par seuillage doux, S(z ; λ) = signe(z) · max(|z| − λ, 0).", "The absolute value has a corner at zero: no closed form, the solution goes one coefficient at a time by soft thresholding, S(z; λ) = sign(z) · max(|z| − λ, 0).")}
      use={[
        tr("Choisir des variables parmi beaucoup, quand on pense que peu comptent.", "Choose features among many, when you think few matter."),
        tr("Obtenir un modèle plus simple à expliquer et à entretenir.", "Get a model that is simpler to explain and to maintain."),
      ]}
      pitfalls={[
        { name: tr("Prendre la sélection pour une cause", "Taking the selection for a cause"), text: tr("Les variables gardées ne sont pas « les causes » : sur un autre échantillon, la sélection peut changer.", "The features that are kept are not “the causes”: on another sample, the selection can change.") },
        { name: tr("Un λ trop fort", "A λ too strong"), text: tr("Tous les coefficients tombent à zéro : le modèle prédit la moyenne quel que soit x.", "All the coefficients drop to zero: the model predicts the mean whatever x is.") },
        { name: tr("Des variables très corrélées", "Highly correlated features"), text: tr("LASSO en garde une au hasard et écarte les autres : Elastic Net s’y prête mieux.", "LASSO keeps one at random and drops the others: Elastic Net suits this better.") },
        { name: tr("Régler λ sur le test", "Setting λ on the test set"), text: tr("Le λ se choisit par validation croisée, comme pour Ridge.", "λ is chosen by cross-validation, as for Ridge.") },
      ]}
      know={[
        tr("À λ = 0, LASSO redonne les moindres carrés ; à λ assez grand, tous les coefficients sont nuls.", "At λ = 0, LASSO gives back least squares; at a large enough λ, all the coefficients are zero."),
        tr("Sa zone autorisée est un losange : le contact avec les ellipses d’erreur tombe souvent sur un coin, donc sur un axe.", "Its allowed region is a diamond: contact with the error ellipses often lands on a corner, hence on an axis."),
      ]}
      see={[
        { to: "/ridge", name: tr("Ridge (L2)", "Ridge (L2)") },
        { to: "/elastic-net", name: "Elastic Net" },
        { to: "/validation-croisee", name: tr("Validation croisée", "Cross-validation") },
        { to: "/ridge-lasso", name: tr("Ridge et LASSO, données réelles", "Ridge and LASSO, real data") },
      ]}
      source={SOURCE} />
  );
}

/** The memo of Elastic Net, to revise from. */
export function ElasticMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Elastic Net additionne une pénalité L1 et une pénalité L2 ; α règle le mélange, de Ridge (α = 0) à LASSO (α = 1).", "Elastic Net adds an L1 penalty and an L2 penalty; α sets the mix, from Ridge (α = 0) to LASSO (α = 1).")}
      formula={tr(<>β̂ = argmin (1/2n) ‖y − Xβ‖² + λ (α‖β‖₁ + (1−α)/2 ‖β‖²)</>, <>β̂ = argmin (1/2n) ‖y − Xβ‖² + λ (α‖β‖₁ + (1−α)/2 ‖β‖²)</>)}
      formulaNote={tr("Le calcul avance un coefficient à la fois : seuillage doux par λα, puis division par 1 + λ(1−α).", "The computation goes one coefficient at a time: soft thresholding by λα, then division by 1 + λ(1−α).")}
      use={[
        tr("Sélectionner des variables quand beaucoup sont corrélées : la part L2 tend à les garder ensemble.", "Select features when many are correlated: the L2 part tends to keep them together."),
        tr("Choisir entre Ridge et LASSO par les données plutôt que d’avance.", "Choose between Ridge and LASSO from the data rather than in advance."),
      ]}
      pitfalls={[
        { name: tr("Croire qu’un mélange gagne d’avance", "Believing a mix wins in advance"), text: tr("Selon les données, Ridge, LASSO ou un mélange est le meilleur : λ et α se choisissent ensemble, par validation croisée.", "Depending on the data, Ridge, LASSO or a mix is best: λ and α are chosen together, by cross-validation.") },
        { name: tr("Comparer les λ de deux méthodes", "Comparing the λ of two methods"), text: tr("Le λ de Ridge n’est pas sur la même échelle que celui d’Elastic Net.", "Ridge’s λ is not on the same scale as Elastic Net’s.") },
        { name: tr("Un λ trop fort", "A λ too strong"), text: tr("Dès que α > 0, tous les coefficients peuvent tomber à zéro.", "As soon as α > 0, all the coefficients can drop to zero.") },
        { name: tr("Prendre la sélection pour une cause", "Taking the selection for a cause"), text: tr("Les variables gardées ne sont pas « les causes ».", "The features that are kept are not “the causes”.") },
      ]}
      know={[
        tr("À α = 1 on retrouve LASSO, à α = 0 Ridge ; entre les deux la zone autorisée passe du losange au cercle, à coins arrondis.", "At α = 1 you get LASSO back, at α = 0 Ridge; in between the allowed region goes from the diamond to the circle, with rounded corners."),
        tr("La solution est unique dès que α < 1 ; avec LASSO seul, elle peut ne pas l’être si les variables sont très corrélées.", "The solution is unique as soon as α < 1; with LASSO alone, it may not be when the features are strongly correlated."),
      ]}
      see={[
        { to: "/ridge", name: tr("Ridge (L2)", "Ridge (L2)") },
        { to: "/lasso", name: tr("LASSO (L1)", "LASSO (L1)") },
        { to: "/validation-croisee", name: tr("Validation croisée", "Cross-validation") },
      ]}
      source={SOURCE} />
  );
}
