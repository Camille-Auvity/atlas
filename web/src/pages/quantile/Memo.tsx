import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of quantile regression, to revise from. */
export function QuantileMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("La régression quantile ajuste, non la moyenne de y, mais un quantile de y : la droite qui laisse une part τ des points sous elle. Elle ne se laisse pas tirer par les valeurs extrêmes et décrit la dispersion, pas seulement le centre.",
        "Quantile regression fits not the mean of y but a quantile of y: the line that leaves a share τ of the points under it. It is not pulled by extreme values and describes the spread, not only the centre.")}
      formula={<>ρ<sub>τ</sub>(u) = u (τ − 1<sub>u&lt;0</sub>), min<sub>a,b</sub> Σ ρ<sub>τ</sub>(y<sub>i</sub> − a − b x<sub>i</sub>)</>}
      formulaNote={tr("u : l’erreur y − ŷ ; τ : la part des points visée sous la droite. τ = 1/2 donne la médiane. La perte est faite de morceaux de droites : pas de formule fermée, on résout par programmation linéaire.",
        "u: the error y − ŷ; τ: the share of points aimed at under the line. τ = 1/2 gives the median. The loss is made of straight pieces: no closed formula, it is solved by linear programming.")}
      use={[
        tr("Prévoir un niveau de risque : la perte qu’on dépasse 1 jour sur 20 (valeur à risque), la demande qu’on atteint 9 fois sur 10.", "Predict a level of risk: the loss exceeded 1 day in 20 (value at risk), the demand reached 9 times out of 10."),
        tr("Donner une bande de prévision qui suit le bruit, quand il n’est pas le même partout (hétéroscédasticité).", "Give a prediction band that follows the noise, when it is not the same everywhere (heteroskedasticity)."),
        tr("Ajuster une droite robuste aux valeurs aberrantes : la médiane est la régression quantile à τ = 1/2.", "Fit a line that is robust to outliers: the median is quantile regression at τ = 1/2."),
      ]}
      pitfalls={[
        { name: tr("Les droites se croisent", "Lines that cross"), text: tr("Chaque quantile est ajusté seul : avec peu de points ou des quantiles extrêmes, un quantile plus haut peut passer sous un plus bas, ce qui n’a pas de sens. Plus de données, des quantiles moins extrêmes, ou un ajustement joint.", "Each quantile is fitted alone: with few points or extreme quantiles, a higher quantile can fall under a lower one, which makes no sense. More data, less extreme quantiles, or a joint fit.") },
        { name: tr("Quantiles extrêmes, peu de points", "Extreme quantiles, few points"), text: tr("À τ = 0,99, une droite s’appuie sur une poignée de points : sa pente tremble d’un échantillon à l’autre. Il faut des centaines de points pour la rendre stable.", "At τ = 0.99, a line rests on a handful of points: its slope shakes from one sample to the next. It takes hundreds of points to make it stable.") },
        { name: tr("Croire que la bande est un intervalle de confiance", "Taking the band for a confidence interval"), text: tr("Deux quantiles de y décrivent où tombent les points ; ils ne disent pas à quel point la droite elle-même est précise. Pour cela, il faut un bootstrap ou des erreurs types dédiées.", "Two quantiles of y describe where the points fall; they do not say how precise the line itself is. For that, a bootstrap or dedicated standard errors are needed.") },
      ]}
      know={[
        tr("Une droite à τ laisse environ une part τ des points sous elle : on le vérifie, sur des points neufs, avec la part effectivement dessous.", "A τ line leaves about a share τ of the points under it: check it, on fresh points, with the share actually under it."),
        tr("La droite passe au moins par deux points : sa position ne bouge pas tant qu’aucun point ne change de côté.", "The line goes through at least two points: its position does not move until a point changes side."),
      ]}
      see={[
        { to: "/regression-lineaire", name: tr("Régression linéaire", "Linear regression") },
        { to: "/fonctions-de-perte", name: tr("Fonctions de perte", "Loss functions") },
        { to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") },
      ]}
      source={tr("Source : Koenker et Bassett, « Regression Quantiles », Econometrica, 1978 ; Koenker, Quantile Regression, 2005. Données simulées, calculs en JavaScript dans votre navigateur.", "Source: Koenker and Bassett, “Regression Quantiles”, Econometrica, 1978; Koenker, Quantile Regression, 2005. Simulated data, computed in JavaScript in your browser.")} />
  );
}
