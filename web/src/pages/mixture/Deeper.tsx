import { useMemo, type JSX } from "react";
import { Term } from "../../components/lab/Term";
import { GROUP_COLORS, MINT } from "../../components/lab/view";
import { choicesOf } from "../../lib/challenges/mixture";
import { chosen, COVARIANCES, parameters, SHAPES, softAgainstHard, type Shape } from "../../lib/demos/mixture";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { share } from "./settings";

/** What lies beyond the lesson: the idea, the two formulas with live numbers, the shapes and the counts, the traps. */
export function Deeper({ doubt }: { doubt: { parts: { j: number; value: number }[]; total: number } }): JSX.Element {
  const table = useMemo(() => (Object.keys(SHAPES) as Shape[]).map((s) => {
    const cloud = SHAPES[s].make(3);
    const by = COVARIANCES.map((kind) => softAgainstHard(cloud, SHAPES[s].k, kind));
    return { shape: s, kmeans: by[0].kmeans, kinds: by.map((b) => b.mixture) };
  }), []);
  const choices = choicesOf();
  const [first, second, third] = doubt.parts;
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("k-means range chaque point dans un groupe, sans nuance, avec des groupes ronds. Un mélange gaussien garde la nuance : un point entre deux groupes reçoit une part de chacun, et chaque groupe a sa taille, sa forme et son poids.", "k-means puts each point in one group, with no nuance, and with round groups. A Gaussian mixture keeps the nuance: a point between two groups gets a share of each, and each group has its own size, shape and weight.")}</p>
        <p>{tr("On ne connaît ni les groupes ni les parts, et pour trouver l’un il faut l’autre. EM s’en sort en alternant : des parts avec les groupes du moment, puis des groupes avec les parts du moment.", "We know neither the groups nor the shares, and to find one you need the other. EM gets out of it by alternating: shares from the current groups, then groups from the current shares.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p>{tr("Étape E : la part d’une composante dans un point est son poids fois sa densité en ce point, divisés par la somme sur toutes les composantes. Pour le point le plus douteux du meilleur ajustement à trois composantes :", "E step: a component’s share in a point is its weight times its density at that point, divided by the sum over all components. For the most doubtful point of the best three-component fit:")}</p>
        <div className="formula panel">
          <Term expr={<>π<sub>{first.j + 1}</sub> 𝒩(x)</>} name={tr(`poids × densité, composante ${first.j + 1}`, `weight × density, component ${first.j + 1}`)} value={num(first.value, 2)} color={GROUP_COLORS[first.j]} />
          <span>,</span>
          <Term expr={<>π<sub>{second.j + 1}</sub> 𝒩(x)</>} name={tr(`poids × densité, composante ${second.j + 1}`, `weight × density, component ${second.j + 1}`)} value={num(second.value, 2)} color={GROUP_COLORS[second.j]} />
          <span>,</span>
          <Term expr={<>π<sub>{third.j + 1}</sub> 𝒩(x)</>} name={tr(`poids × densité, composante ${third.j + 1}`, `weight × density, component ${third.j + 1}`)} value={num(third.value, 2)} color={GROUP_COLORS[third.j]} />
          <span>⇒</span>
          <Term expr={<>r<sub>{first.j + 1}</sub></>} name={tr(`sa part dans la composante ${first.j + 1}`, `its share in component ${first.j + 1}`)} value={share(first.value / doubt.total)} color={MINT} />
        </div>
        <p>{tr(<>Étape M : avec les parts r<sub>ik</sub> comme poids, la composante k reprend N<sub>k</sub> = Σ<sub>i</sub> r<sub>ik</sub> points, un poids N<sub>k</sub> / n, pour centre la moyenne des points pesés par leurs parts, et pour covariance leur dispersion pesée de la même façon.</>, <>M step: with the shares r<sub>ik</sub> as weights, component k takes over N<sub>k</sub> = Σ<sub>i</sub> r<sub>ik</sub> points, a weight N<sub>k</sub> / n, as its center the mean of the points weighted by their shares, and as its covariance their spread weighted the same way.</>)}</p>
      </section>
      <section>
        <h2>{tr("Plusieurs formes de composantes", "Several shapes of components")}</h2>
        <p>{tr("Part des points rangés dans leur vrai groupe, de k-means et d’un mélange dont les composantes sont rondes (une variance), droites (une variance par axe) ou libres (une covariance complète). Le meilleur de dix départs pour chacun.", "Share of points placed in their true group, by k-means and by a mixture whose components are round (one variance), straight (one variance per axis) or free (a full covariance). The best of ten starts for each.")}</p>
        <div className="panel hand">
          <table aria-label={tr("Part des points bien rangés selon la forme des composantes", "Share of points placed right by shape of components")}>
            <thead><tr><th scope="col">{tr("Nuages", "Clouds")}</th><th scope="col">k-means</th><th scope="col">{tr("ronde", "round")}</th><th scope="col">{tr("droite", "straight")}</th><th scope="col">{tr("libre", "free")}</th></tr></thead>
            <tbody>
              {table.map((row) => <tr key={row.shape}><th scope="row">{SHAPES[row.shape].name}</th><td>{share(row.kmeans)}</td>{row.kinds.map((v, i) => <td key={i}>{share(v)}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
        <p>{tr("Une composante libre compte 3 paramètres de forme, une droite 2, une ronde 1 : plus de liberté suit plus de formes, au prix de plus de paramètres à estimer.", "A free component has 3 shape parameters, a straight one 2, a round one 1: more freedom follows more shapes, at the price of more parameters to estimate.")}</p>
      </section>
      <section>
        <h2>{tr("Combien de composantes", "How many components")}</h2>
        <div className="panel hand">
          <table aria-label={tr("La log-vraisemblance et BIC selon le nombre de composantes", "The log-likelihood and BIC by number of components")}>
            <thead><tr><th scope="col">{tr("Composantes", "Components")}</th><th scope="col">{tr("paramètres", "parameters")}</th><th scope="col">{tr("log-vraisemblance", "log-likelihood")}</th><th scope="col">BIC</th></tr></thead>
            <tbody>
              {choices.map((c) => <tr key={c.k}><th scope="row">{c.k}</th><td>{parameters(c.k, "full")}</td><td>{num(c.loglik, 1)}</td><td>{num(c.bic, 0)}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p>{tr(<>BIC vaut −2 fois la log-vraisemblance, plus le nombre de paramètres fois le logarithme du nombre de points. Le plus bas gagne : ici, {chosen(choices)} composantes, soit le vrai nombre de groupes.</>, <>BIC equals −2 times the log-likelihood, plus the number of parameters times the logarithm of the number of points. The lowest wins: here, {chosen(choices)} components, the true number of groups.</>)}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "The traps")}</h2>
        <p>{tr("Le sommet le plus proche. EM ne cesse de monter, mais vers le sommet le plus proche de son départ. Plusieurs départs, ou un départ donné par k-means, et on garde le meilleur.", "The nearest peak. EM keeps climbing, but toward the peak nearest its start. Try several starts, or a start given by k-means, and keep the best.")}</p>
        <p>{tr("La vraisemblance seule. Elle monte avec le nombre de composantes et finirait par une composante par point. Il faut un critère qui pèse les paramètres, ou une validation.", "The likelihood alone. It rises with the number of components and would end with one component per point. You need a criterion that weighs the parameters, or a validation.")}</p>
        <p>{tr("La composante sur un point. Sa variance tombe à zéro, sa densité devient infinie : un plancher sous les variances, ajouté à chacune, l’empêche. Trop haut, il gonfle les vrais groupes.", "The component on a point. Its variance falls to zero, its density becomes infinite: a floor under the variances, added to each, prevents it. Too high, and it inflates the real groups.")}</p>
        <p>{tr("Des composantes sans nom. Les composantes 1, 2 et 3 d’un départ ne sont pas celles d’un autre : seules comptent les formes, pas les numéros.", "Nameless components. Components 1, 2 and 3 of one start are not those of another: only the shapes count, not the numbers.")}</p>
        <p>{tr("Des groupes qui ne sont pas gaussiens. Une composante ronde ou ellipse décrit mal un croissant ou un anneau : le mélange en met plusieurs pour le suivre, et le nombre de composantes ne dit plus le nombre de groupes.", "Groups that are not Gaussian. A round or elliptical component describes a crescent or a ring poorly: the mixture uses several to follow it, and the number of components no longer tells the number of groups.")}</p>
      </section>
    </div>
  );
}
