import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of boosting, to revise from. */
export function BoostingMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Le boosting additionne de petits arbres, l’un après l’autre : chaque nouvel arbre apprend ce qui manque encore. Il réduit le biais, quand la forêt réduit la variance.",
        "Boosting adds up small trees, one after another: each new tree learns what is still missing. It reduces bias, where a forest reduces variance.")}
      formula={<>F(x) ← F(x) + η f(x)</>}
      formulaNote={tr("f est le petit arbre appris sur les restes, η la part qu’on en garde. AdaBoost augmente le poids des points ratés ; une souche d’erreur pondérée e vote avec la force α = ½ ln((1 − e) / e). XGBoost rétrécit les feuilles avec λ et refuse les coupes dont le gain ne dépasse pas γ.",
        "f is the small tree learned on the residuals, η the share kept of it. AdaBoost raises the weight of the missed points; a stump with weighted error e votes with strength α = ½ ln((1 − e) / e). XGBoost shrinks the leaves with λ and refuses the splits whose gain does not exceed γ.")}
      use={[
        tr("Des données tabulaires où l’on veut la meilleure précision : le gradient boosting y est souvent le modèle à battre.", "Tabular data where you want the best accuracy: gradient boosting is often the model to beat."),
        tr("Partir de modèles très simples, des souches ou des arbres de quelques questions, et laisser les corrections s’empiler.", "Start from very simple models, stumps or trees of a few questions, and let the corrections pile up."),
      ]}
      pitfalls={[
        { name: tr("Trop d’arbres", "Too many trees"), text: tr("Contrairement à la forêt, un boosting surapprend quand on ajoute des arbres : les derniers n’apprennent que le bruit. On règle leur nombre par validation.", "Unlike a forest, a boosting model overfits when trees are added: the last ones only learn the noise. Set their number by validation.") },
        { name: tr("Un grand pas et de grands arbres", "A big step and big trees"), text: tr("Avec η = 1 et des arbres de 3 questions, la première correction est la meilleure puis tout se dégrade. Préférez un petit η et plus d’arbres.", "With η = 1 and trees of 3 questions, the first correction is the best and everything goes downhill. Prefer a small η and more trees.") },
        { name: tr("Des étiquettes fausses", "Wrong labels"), text: tr("AdaBoost leur donne de plus en plus de poids et finit par apprendre les erreurs d’étiquette. Arrêtez-vous plus tôt.", "AdaBoost gives them more and more weight and ends up learning the label errors. Stop earlier.") },
        { name: tr("Des coupes pour rien", "Splits for nothing"), text: tr("Sans retouche, la plupart des coupes d’arbres profonds ne suivent que le bruit : refusez celles qui rapportent peu (γ) et rétrécissez les feuilles (λ).", "Left alone, most splits of deep trees only follow the noise: refuse those that gain little (γ) and shrink the leaves (λ).") },
      ]}
      know={[
        tr("Les arbres se calculent à la suite, chacun dépend du précédent : on ne peut pas les entraîner tous en parallèle, comme ceux d’une forêt.", "The trees are computed in a row, each depends on the previous one: they cannot all be trained in parallel, like those of a forest."),
        tr("Comme tout modèle fait d’arbres, un boosting ne prolonge aucune tendance au-delà des données vues.", "Like any model made of trees, boosting extends no trend beyond the data it has seen."),
      ]}
      see={[
        { to: "/foret-aleatoire", name: tr("Forêt aléatoire", "Random forest") },
        { to: "/bagging", name: tr("Bagging", "Bagging") },
        { to: "/arbre-de-decision", name: tr("Arbre de décision", "Decision tree") },
        { to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") },
      ]}
      source={tr("Au-delà des diapositives : la séance 4 d’Introduction to Machine Learning s’arrête à la forêt aléatoire. Références : Freund et Schapire (1997) pour AdaBoost, Friedman (2001) pour le gradient boosting, Chen et Guestrin (2016) pour XGBoost. Points simulés, calculs en JavaScript dans votre navigateur.",
        "Beyond the slides: session 4 of Introduction to Machine Learning stops at the random forest. References: Freund and Schapire (1997) for AdaBoost, Friedman (2001) for gradient boosting, Chen and Guestrin (2016) for XGBoost. Simulated points, computed in JavaScript in your browser.")} />
  );
}
