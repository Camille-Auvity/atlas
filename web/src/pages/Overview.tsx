import { useDocumentTitle } from "../lib/useDocumentTitle";

export default function Overview() {
  useDocumentTitle("Atlas");

  return (
    <section className="overview-page">
      <h1>Atlas</h1>
      <p>
        Atlas est un dictionnaire vivant des modèles et méthodes de machine learning. Chaque fiche
        se manipule plutôt que se lit : déplacez un paramètre ou changez de jeu de données et
        observez l'effet en direct sur un vrai calcul, jamais une animation préenregistrée.
      </p>
      <p>Choisissez une fiche dans le menu pour commencer.</p>
    </section>
  );
}
