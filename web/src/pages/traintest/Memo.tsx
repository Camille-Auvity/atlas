import type { JSX } from "react";
import { Link } from "react-router-dom";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of train / test, to revise from. */
export function TrainTestMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un modèle se juge sur des points qu’il n’a jamais vus : on en met de côté avant tout calcul, et leur erreur estime ce qu’il fera sur du neuf.",
        "A model is judged on points it has never seen: you set some aside before any calculation, and their error estimates what it will do on new data.")}
      formula={<>(1/m) Σ (y<sub>j</sub> − f̂(x<sub>j</sub>))<sup>2</sup></>}
      formulaNote={tr("Moyenne, sur les m points mis de côté, du carré de l’écart entre la valeur observée y et la prédiction f̂(x). Son erreur type vaut l’écart type des pertes divisé par √m.",
        "Average, over the m points set aside, of the squared gap between the observed value y and the prediction f̂(x). Its standard error is the standard deviation of the losses divided by √m.")}
      use={[
        tr("Il faut une note honnête pour un modèle, avant de le mettre en service.", "You need an honest score for a model, before putting it into service."),
        tr("Il faut comparer deux modèles : on les compare sur les mêmes points mis de côté.", "You need to compare two models: you compare them on the same points set aside."),
      ]}
      pitfalls={[
        { name: tr("Tester sur l’entraînement", "Testing on the training set"), text: tr("Le modèle a été choisi pour rendre cette erreur petite : elle est optimiste, et d’autant plus que le modèle est souple.", "The model was chosen to make this error small: it is optimistic, and all the more so the more flexible the model.") },
        { name: tr("Se servir du test pour choisir", "Using the test set to choose"), text: tr(<>Comparer des degrés ou des réglages sur le test, c’est le consommer : il faut un troisième bloc, ou la <Link to="/validation-croisee">validation croisée</Link>.</>, <>Comparing degrees or settings on the test set uses it up: you need a third block, or <Link to="/validation-croisee">cross-validation</Link>.</>) },
        { name: tr("Trop peu de points de test", "Too few test points"), text: tr("La note change beaucoup d’un tirage à l’autre : la mesure elle-même est instable.", "The score changes a lot from one draw to the next: the measurement itself is unstable.") },
        { name: tr("Découper une série au hasard", "Splitting a series at random"), text: tr("Le modèle interpole entre des dates voisines. Sur une série temporelle, le test vient après l’entraînement.", "The model interpolates between neighboring dates. On a time series, the test comes after the training.") },
      ]}
      know={[
        tr("Le test doit venir de la même loi que l’entraînement, et ses points être indépendants entre eux.", "The test set must come from the same distribution as the training set, and its points be independent of one another."),
      ]}
      see={[
        { to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") },
        { to: "/validation-croisee", name: tr("Validation croisée", "Cross-validation") },
        { to: "/pipeline", name: tr("Le pipeline ML complet", "The full ML pipeline") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 1. Les défis, le découpage dans le temps et l’instabilité de la mesure vont au-delà des diapositives. Données simulées, calculs en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 1. The challenges, the split in time and the instability of the measurement go beyond the slides. Simulated data, computed in JavaScript in your browser.")} />
  );
}
