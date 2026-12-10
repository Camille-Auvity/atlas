import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { SKY, TEXT } from "../../components/lab/view";
import type { evaluate } from "../../lib/challenges/foundations";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { dmath } from "../../lib/dmath";

/** What lies beyond the lesson: the formula of the test error live, and the calculation redone by hand on the points set aside. */
export function Deeper({ now }: { now: ReturnType<typeof evaluate> }): JSX.Element {
  const m = now.test.length;
  const shown = now.test.slice(0, 4);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>(1/m) Σ (y<sub>j</sub> − f̂(x<sub>j</sub>))<sup>2</sup></>} name={tr(`erreur test, m = ${m}`, `test error, m = ${m}`)} value={num(now.testError)} color="var(--amber)" />
          <span>=</span>
          <Term expr={<>R̂<sub>n</sub>(f̂)</>} name={tr("erreur entraînement", "training error")} value={num(now.trainError)} color={SKY} />
          <span>+</span>
          <Term expr={tr("écart", "generalization")} name={tr("de généralisation", "gap")} value={num(now.gap)} color={TEXT} />
        </div>
        <p className="muted small-text">
          {tr(<>L’erreur test est une moyenne sur m points : son erreur type vaut l’écart type des pertes divisé par √m, ici {num(now.se)}. Peu de points de test, mesure floue.</>,
            <>The test error is an average over m points: its standard error is the standard deviation of the losses divided by √m, here {num(now.se)}. Few test points, a blurry measurement.</>)}
        </p>
      </section>
      <section>
        <h2>{tr("Les trois conditions pour que la note compte", "Three conditions for the score to count")}</h2>
        <p>{tr("Les points mis de côté estiment ce que le modèle fera sur du neuf à trois conditions : ils viennent de la même loi que les autres, ils sont indépendants, et rien d’eux n’a servi à construire le modèle.",
          "The points set aside estimate what the model will do on new data under three conditions: they come from the same distribution as the others, they are independent, and nothing from them was used to build the model.")}</p>
        <p>{tr("Si l’on s’en sert pour choisir le degré, ils deviennent un jeu de validation : il faut alors un troisième bloc, touché une seule fois à la fin. Avec une série temporelle, le test doit venir après l’entraînement.",
          "If you use them to choose the degree, they become a validation set: you then need a third block, touched only once at the end. With a time series, the test must come after the training.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("Voici les points mis de côté de la leçon. Pour chacun, on soustrait la prédiction à la valeur observée, puis on met au carré.", "Here are the points set aside in the lesson. For each one, you subtract the prediction from the observed value, then square it.")}</p>
        <div className="panel hand">
          <table>
            <thead><tr><th scope="col">x</th><th scope="col">{tr("y observé", "observed y")}</th><th scope="col">f̂(x)</th><th scope="col">(y − f̂(x))²</th></tr></thead>
            <tbody>
              {shown.map((p, i) => (
                <tr key={i}><td>{num(p.x, 2)}</td><td>{num(p.y, 2)}</td><td>{num(now.f(p.x), 2)}</td><td>{num(dmath.pow(p.y - now.f(p.x), 2))}</td></tr>
              ))}
              {m > shown.length && <tr><td colSpan={4}>{tr(`… et ${m - shown.length} autres points, calculés de la même façon`, `… and ${m - shown.length} more points, computed the same way`)}</td></tr>}
              <tr><th scope="row" colSpan={3}>{tr(`Somme des ${m} carrés, divisée par ${m}`, `Sum of the ${m} squares, divided by ${m}`)}</th><td>{num(now.testError * m)} / {m} = {num(now.testError)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
