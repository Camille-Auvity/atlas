import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, SKY } from "../../components/lab/view";
import { bestError, CLIENTS, compared, fitted, MODELS, WORLD_IDS } from "../../lib/demos/boundaries";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { MODEL_NAMES } from "../../lib/readings";
import { percent, SHAPES, tests, WORLD_NAMES } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the boundary of a line in figures, the six shapes, every error and the pitfalls. */
export function Deeper(): JSX.Element {
  const [b0, b1, b2] = fitted("diagonal", "line").line!;

  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Un classifieur découpe l’espace des variables : d’un côté il répond « défaut », de l’autre « remboursé ». La frontière est la ligne où il hésite, là où la probabilité qu’il estime atteint le seuil, ici 50 %.",
          "A classifier cuts up the space of features: on one side it answers “default”, on the other “repaid”. The boundary is the line where it hesitates, where the probability it estimates reaches the threshold, here 50%.")}</p>
        <p>{tr("Il ne peut dessiner que ce que sa forme permet. Un modèle paramétrique fixe cette forme à l’avance ; un modèle non paramétrique la tire des données, et en demande beaucoup.",
          "It can only draw what its shape allows. A parametric model fixes that shape in advance; a nonparametric model draws it from the data, and needs a lot of it.")}</p>
      </section>
      <section>
        <h2>{tr("La frontière d’une droite, en direct", "The boundary of a line, live")}</h2>
        <p>{tr("La régression logistique hésite quand β₀ + β₁x₁ + β₂x₂ = 0. Sur les clients rangés autour de la diagonale :", "Logistic regression hesitates when β₀ + β₁x₁ + β₂x₂ = 0. On the clients lined up around the diagonal:")}</p>
        <div className="formula panel">
          <Term expr={<>β₀</>} name={tr("la constante", "the constant")} value={num(b0, 3)} color={AMBER} />
          <span>,</span>
          <Term expr={<>β₁</>} name={tr("le poids de x₁", "the weight of x₁")} value={num(b1, 3)} color={SKY} />
          <span>,</span>
          <Term expr={<>β₂</>} name={tr("le poids de x₂", "the weight of x₂")} value={num(b2, 3)} color={CORAL} />
        </div>
        <p>{tr(<>Soit la droite x₂ = {num(-b0 / b2, 3)} + {num(-b1 / b2, 3)} · x₁. La vraie frontière est x₂ = x₁.</>, <>That is the line x₂ = {num(-b0 / b2, 3)} + {num(-b1 / b2, 3)} · x₁. The true boundary is x₂ = x₁.</>)}</p>
        <p>{tr("Linéaire dans ses paramètres, pas forcément dans les variables : la séance 2 permet les logarithmes, les carrés et les produits. La frontière est alors droite pour ces nouvelles colonnes, et courbe sur le plan d’origine.",
          "Linear in its parameters, not necessarily in the features: session 2 allows logarithms, squares and products. The boundary is then straight for these new columns, and curved on the original plane.")}</p>
      </section>
      <section>
        <h2>{tr("Six modèles, six formes", "Six models, six shapes")}</h2>
        <div className="panel hand">
          <table aria-label={tr("Six modèles, six formes", "Six models, six shapes")}>
            <thead><tr><th scope="col">{tr("Modèle", "Model")}</th><th scope="col">{tr("la forme qu’il trace", "the shape it draws")}</th><th scope="col">{tr("dans le cours", "in the course")}</th></tr></thead>
            <tbody>{MODELS.map((m) => <tr key={m}><th scope="row">{MODEL_NAMES[m]}</th><td>{SHAPES[m][0]}</td><td>{SHAPES[m][1]}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("L’erreur de test, règle par règle", "The test error, rule by rule")}</h2>
        <p>{tr(<>{CLIENTS} clients d’entraînement, {tests("disk")} de test, un seul tirage : avec un autre, des modèles proches peuvent changer de rang. Aucun n’est premier sur les trois règles.</>,
          <>{CLIENTS} training clients, {tests("disk")} test clients, a single draw: with another, close models can swap ranks. None is first on all three rules.</>)}</p>
        <div className="panel hand">
          <table aria-label={tr("L’erreur de test, règle par règle", "The test error, rule by rule")}>
            <thead><tr><th scope="col">{tr("Modèle", "Model")}</th>{WORLD_IDS.map((w) => <th key={w} scope="col">{WORLD_NAMES[w]}</th>)}</tr></thead>
            <tbody>
              {MODELS.map((m) => <tr key={m}><th scope="row">{MODEL_NAMES[m]}</th>{WORLD_IDS.map((w) => <td key={w}>{percent(fitted(w, m).error)}</td>)}</tr>)}
              <tr><th scope="row">{tr("la vraie règle", "the true rule")}</th>{WORLD_IDS.map((w) => <td key={w}>{percent(bestError(w))}</td>)}</tr>
            </tbody>
          </table>
        </div>
        <p>{tr("La dernière ligne n’est pas nulle : les clients gardent une part de hasard qu’aucun modèle ne peut prévoir.", "The last row is not zero: the clients keep a share of chance that no model can predict.")}</p>
        <p>{tr("Réglages : 15 voisins ; un arbre de profondeur 4 ; une forêt de 100 arbres ; un SVM à noyau gaussien ; un réseau de deux couches de 8 neurones.", "Settings: 15 neighbors; a tree of depth 4; a forest of 100 trees; an SVM with a Gaussian kernel; a network of two layers of 8 neurons.")}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr(<>Comparer les seules erreurs. Sur le disque, la forêt et le SVM ont la même, et jugent pourtant {compared("disk", "forest", "kernel").clients} clients différemment.</>,
          <>Comparing errors alone. On the disk, the forest and the SVM have the same one, and yet judge {compared("disk", "forest", "kernel").clients} clients differently.</>)}</p>
        <p>{tr("Croire un modèle loin de ses données. La séance 4 le dit de l’arbre, qui répète sa dernière feuille ; en finance, c’est un régime de taux ou de volatilité jamais observé.",
          "Trusting a model far from its data. Session 4 says it of the tree, which repeats its last leaf; in finance, it is a rate or volatility regime never observed.")}</p>
        <p>{tr("Oublier le seuil. La frontière dessinée ici est à 50 %. Refuser dès 22 %, comme en séance 2, en trace une autre.", "Forgetting the threshold. The boundary drawn here is at 50%. Refusing from 22%, as in session 2, draws another one.")}</p>
        <p>{tr("Oublier les dimensions. Avec deux variables on voit la frontière. Avec cinquante, on ne la voit plus, et les « voisins » ne sont plus proches : la séance 1 parle de fléau de la dimension.",
          "Forgetting the dimensions. With two features you can see the boundary. With fifty, you no longer can, and the “neighbors” are no longer close: session 1 speaks of the curse of dimensionality.")}</p>
      </section>
    </div>
  );
}
