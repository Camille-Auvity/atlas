import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT } from "../../components/lab/view";
import { marginRun, round } from "../../lib/challenges/svm";
import { decision } from "../../lib/demos/svm";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

/** What lies beyond the lesson: the idea in plain words, the formulas live, the score of the reader's client by hand, and the pitfalls. */
export function Deeper({ client, fault, price }: { client: [number, number]; fault: 0 | 1; price: number }): JSX.Element {
  const margin = marginRun(client, fault);
  const w = margin.model.w!;
  const score = decision(margin.model, client);

  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Beaucoup de droites séparent deux groupes. La machine préfère celle qui passe au plus loin des deux : autour d’elle, une bande vide, la marge. Plus elle est large, moins un client nouveau risque de basculer pour un détail.", "Many lines separate two groups. The machine prefers the one that passes farthest from both: around it, an empty strip, the margin. The wider it is, the less a new client risks flipping over a detail.")}</p>
        <p>{tr("Quand les groupes se mêlent, des clients entrent dans la marge ou passent du mauvais côté. Chacun paie, et C dit combien.", "When the groups mix, some clients enter the margin or end up on the wrong side. Each one pays, and C says how much.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>min ½‖w‖² + C Σ max(0, 1 − yᵢ f(xᵢ))</>} name={tr("le prix d’une intrusion, réglé dans la deuxième étape", "the price of an intrusion, set in the second step")} value={`C = ${round(price)}`} color={AMBER} />
          <span>,</span>
          <Term expr={<>{tr("marge = 2 / ‖w‖", "margin = 2 / ‖w‖")}</>} name={tr("la largeur obtenue dans la première étape", "the width obtained in the first step")} value={num(margin.width, 3)} color={MINT} />
          <span>,</span>
          <Term expr={<>f(x) = Σ αᵢ yᵢ K(xᵢ, x) + b</>} name={tr("le score, où seuls les vecteurs de support ont un α non nul", "the score, where only the support vectors have a nonzero α")} value={num(score, 2)} color={CORAL} />
        </div>
        <p>{tr("yᵢ vaut 1 pour un défaut et −1 sinon. Le noyau K remplace le produit scalaire : (1 + x·z)² pour le polynôme, exp(−γ‖x − z‖²) pour le gaussien. C’est l’astuce du noyau : comparer les clients comme s’ils avaient bien plus de colonnes, sans jamais les écrire.", "yᵢ is 1 for a default and −1 otherwise. The kernel K replaces the dot product: (1 + x·z)² for the polynomial, exp(−γ‖x − z‖²) for the Gaussian. That is the kernel trick: comparing clients as if they had many more columns, without ever writing them out.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr("Pour une droite, le score est un poids par colonne, plus une constante. Le client est celui placé dans la première étape.", "For a line, the score is one weight per column, plus a constant. The client is the one placed in the first step.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Le score à la main", "The score by hand")}>
            <thead><tr><th scope="col">{tr("terme", "term")}</th><th scope="col">{tr("poids", "weight")}</th><th scope="col">{tr("valeur", "value")}</th><th scope="col">{tr("produit", "product")}</th></tr></thead>
            <tbody>
              {w.map((weight, j) => <tr key={j}><th scope="row">{j === 0 ? "x₁" : "x₂"}</th><td>{num(weight, 3)}</td><td>{num(client[j], 2)}</td><td>{num(weight * client[j], 3)}</td></tr>)}
              <tr><th scope="row">{tr("constante", "constant")}</th><td /><td /><td>{num(margin.model.b, 3)}</td></tr>
              <tr><th scope="row">{tr("score", "score")}</th><td /><td /><td>{num(score, 3)}</td></tr>
            </tbody>
          </table>
        </div>
        <p>{tr(<>Score positif : côté « défaut ». Ici il vaut {num(score, 2)}, et la marge mesure 2 / ‖w‖ = {num(margin.width, 3)}.</>, <>Positive score: “default” side. Here it is {num(score, 2)}, and the margin measures 2 / ‖w‖ = {num(margin.width, 3)}.</>)}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr("Le score n’est pas une probabilité : pour en obtenir une, il faut ajuster une seconde courbe par-dessus, sur des données mises de côté. Quand une classe est rare, faites payer plus cher ses intrusions, sinon la machine peut ne jamais la prédire.", "The score is not a probability: to get one, you have to fit a second curve on top, on data set aside. When a class is rare, make its intrusions cost more, otherwise the machine may never predict it.")}</p>
        <p>{tr("Les distances comptent : standardisez les colonnes. Et le calcul grossit au moins comme le carré du nombre de clients, ce qui devient lourd sur de très grands fichiers.", "Distances matter: standardize the columns. And the computation grows at least as the square of the number of clients, which gets heavy on very large files.")}</p>
      </section>
    </div>
  );
}
