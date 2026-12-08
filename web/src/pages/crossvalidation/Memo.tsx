import type { JSX } from "react";
import { Link } from "react-router-dom";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of cross-validation, to revise from. */
export function CrossValidationMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("On découpe l’échantillon d’entraînement en K blocs : chacun sert une fois d’examen à un modèle ajusté sur les autres, et la note est la moyenne des K erreurs, avec son erreur type.",
        "You split the training sample into K folds: each serves once as the exam for a model fitted on the others, and the score is the average of the K errors, with its standard error.")}
      formula={<>CV = (1/K) Σ MSE<sub>k</sub> , SE = sd(MSE<sub>k</sub>) / √K</>}
      formulaNote={tr("MSE_k : l’erreur du modèle ajusté sans le bloc k, mesurée sur le bloc k. La règle d’une erreur type retient le degré le plus simple dont le score ne dépasse pas le meilleur de plus de SE.",
        "MSE_k: the error of the model fitted without fold k, measured on fold k. The one-standard-error rule keeps the simplest degree whose score is no more than SE above the best.")}
      use={[
        tr("Il faut choisir un réglage (degré, λ, profondeur) sans toucher au jeu de test.", "You must choose a setting (degree, λ, depth) without touching the test set."),
        tr("Les données sont peu nombreuses : un seul jeu de validation donnerait une note qui dépend trop des points tirés.", "The data are few: a single validation set would give a score that depends too much on the points drawn."),
      ]}
      pitfalls={[
        { name: tr("Choisir avec l’erreur d’entraînement", "Choosing with the training error"), text: tr("Elle baisse toujours quand le modèle s’assouplit : elle désigne le degré le plus souple, la validation croisée non.", "It always falls as the model gets more flexible: it points to the most flexible degree, cross-validation does not.") },
        { name: tr("Trop peu de blocs", "Too few folds"), text: tr("Avec 2 blocs, chaque modèle n’apprend que sur la moitié des données et la note dépend du mélange.", "With 2 folds, each model learns on only half of the data and the score depends on the shuffle.") },
        { name: tr("Mélanger une série temporelle", "Shuffling a time series"), text: tr("Chaque point est entouré de voisins connus : la note est trop belle. Des blocs contigus, ou une fenêtre qui grandit.", "Every point is surrounded by known neighbors: the score is too good. Contiguous folds, or a growing window.") },
        { name: tr("Y piocher le jeu de test", "Dipping into the test set"), text: tr(<>Le test reste à part et ne sert qu’à la fin : voir <Link to="/train-test">train / test</Link>.</>, <>The test set stays apart and is used only at the end: see <Link to="/train-test">train / test</Link>.</>) },
      ]}
      know={[
        tr("Un bloc par point s’appelle « leave-one-out » : la note est très stable, mais il faut ajuster autant de modèles que de points.", "One fold per point is called “leave-one-out”: the score is very stable, but you have to fit as many models as there are points."),
      ]}
      see={[
        { to: "/train-test", name: tr("Train / test", "Train / test") },
        { to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") },
        { to: "/ridge", name: tr("Ridge (L2)", "Ridge (L2)") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séances 1 et 3. Données simulées, calculs en JavaScript dans votre navigateur.", "Source: Introduction to Machine Learning, sessions 1 and 3. Simulated data, computed in JavaScript in your browser.")} />
  );
}
