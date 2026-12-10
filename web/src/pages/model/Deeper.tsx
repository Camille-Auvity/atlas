import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, SKY, MINT } from "../../components/lab/view";
import { FAMILY_NAMES, INPUT_NAMES, percent, perM2 } from "../../lib/challenges/model";
import { bestLine, DEGREES, knobs as knobCount, NOISE, trainHomes, trial, view } from "../../lib/demos/model";
import { euros } from "../../lib/format";
import { tr } from "../../lib/i18n";

/** What lies beyond the lesson: the formula live, the families side by side, parameters against settings, what a rule is worth. */
export function Deeper(): JSX.Element {
  const found = bestLine(view(trainHomes()));
  const at = 60;
  const fitted = trial(1);
  return (
    <div className="explain course">
    <section>
      <h2>{tr("La formule, en direct", "The formula, live")}</h2>
      <p>{tr(`La droite ajustée aux 14 logements, et ce qu’elle répond pour un logement de ${at} m².`, `The line fitted to the 14 apartments, and what it answers for a ${at} m² apartment.`)}</p>
      <div className="formula panel">
        <Term expr={<>a</>} name={tr("la pente, trouvée", "the slope, found")} value={perM2(found.slope)} color={CORAL} />
        <span>×</span>
        <Term expr={<>x</>} name={tr("la surface", "the area")} value={`${at} m²`} color={SKY} />
        <span>+</span>
        <Term expr={<>b</>} name={tr("le départ, trouvé", "the intercept, found")} value={euros(found.start)} color={AMBER} />
        <span>=</span>
        <Term expr={<>ŷ</>} name={tr("le loyer annoncé", "the rent announced")} value={euros(found.slope * at + found.start)} color={MINT} />
      </div>
    </section>
    <section>
      <h2>{tr("Plusieurs familles de règles", "Several families of rules")}</h2>
      <p>{tr(`Les mêmes 14 logements, quatre familles de règles, leurs boutons trouvés par l’ordinateur. L’erreur est mesurée sur ces 14 logements, puis sur 300 logements nouveaux ; le hasard seul en coûte ${euros(NOISE)}.`,
        `The same 14 apartments, four families of rules, their knobs found by the computer. The error is measured on these 14 apartments, then on 300 new apartments; chance alone costs ${euros(NOISE)}.`)}</p>
      <div className="panel hand">
        <table aria-label={tr("L’erreur de chaque famille de règles", "The error of each family of rules")}>
          <thead><tr><th scope="col">{tr("Famille", "Family")}</th><th scope="col">{tr("boutons", "knobs")}</th><th scope="col">{tr("sur les 14 vus", "on the 14 seen")}</th><th scope="col">{tr("sur 300 nouveaux", "on 300 new")}</th></tr></thead>
          <tbody>
            {DEGREES.map((d) => {
              const t = trial(d);
              return <tr key={d}><th scope="row">{FAMILY_NAMES[d]}</th><td>{knobCount(d)}</td><td>{euros(t.train)}</td><td>{euros(t.fresh)}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
      <p>{tr(`Plus la famille a de boutons, plus l’erreur sur les logements vus baisse : elle ne peut que baisser, puisque chaque famille contient les précédentes. Sur des logements nouveaux, elle baisse puis remonte : à huit boutons, la courbe suit le hasard des 14 loyers, et se trompe de ${euros(trial(7).fresh)} contre ${euros(fitted.fresh)} pour la droite.`,
        `The more knobs a family has, the lower the error on the apartments seen: it can only go down, since each family contains the previous ones. On new apartments, it goes down then back up: at eight knobs, the curve follows the chance of the 14 rents, and is off by ${euros(trial(7).fresh)} against ${euros(fitted.fresh)} for the line.`)}</p>
    </section>
    <section>
      <h2>{tr("Ce que l’on règle, et ce que l’ordinateur trouve", "What you set, and what the computer finds")}</h2>
      <div className="panel hand">
        <table className="words" aria-label={tr("Paramètres et réglages", "Parameters and settings")}>
          <thead><tr><th scope="col">{tr("Quoi", "What")}</th><th scope="col">{tr("ici", "here")}</th><th scope="col">{tr("qui le fixe", "who sets it")}</th><th scope="col">{tr("comment", "how")}</th></tr></thead>
          <tbody>
            <tr><th scope="row">{tr("Un paramètre", "A parameter")}</th><td>{tr("la pente, le départ", "the slope, the intercept")}</td><td>{tr("l’ordinateur", "the computer")}</td><td>{tr("en rendant l’erreur petite sur les cas connus", "by making the error small on the known cases")}</td></tr>
            <tr><th scope="row">{tr("Un réglage (hyperparamètre)", "A setting (hyperparameter)")}</th><td>{tr("la famille, le nombre de boutons", "the family, the number of knobs")}</td><td>{tr("vous, avant", "you, beforehand")}</td><td>{tr("en comparant sur des cas nouveaux", "by comparing on new cases")}</td></tr>
          </tbody>
        </table>
      </div>
      <p>{tr("Les mêmes mots reviennent dans toute la suite : la pénalité de ridge, la profondeur d’un arbre, le nombre de voisins sont des réglages ; les coefficients, les seuils de coupure, les poids d’un réseau sont des paramètres.",
        "The same words come back all the way through: the ridge penalty, the depth of a tree, the number of neighbors are settings; the coefficients, the split thresholds, the weights of a network are parameters.")}</p>
    </section>
    <section>
      <h2>{tr("Ce que vaut une règle", "What a rule is worth")}</h2>
      <p>{tr("La réponse la plus simple ne regarde rien : elle donne toujours le loyer moyen des logements vus. Une règle est utile si elle fait mieux sur des logements nouveaux.",
        "The simplest answer looks at nothing: it always gives the average rent of the apartments seen. A rule is useful if it does better on new apartments.")}</p>
      <div className="panel hand">
        <table aria-label={tr("Une règle face à la réponse la plus simple", "A rule against the simplest answer")}>
          <thead><tr><th scope="col">{tr("Règle", "Rule")}</th><th scope="col">{tr("regarde", "looks at")}</th><th scope="col">{tr("sur 300 nouveaux", "on 300 new")}</th><th scope="col">{tr("part de la réponse simple", "share of the simple answer")}</th></tr></thead>
          <tbody>
            {([[1, "size"], [7, "size"], [1, "street"], [7, "street"]] as const).map(([d, i]) => {
              const t = trial(d, i);
              return <tr key={`${d}${i}`}><th scope="row">{FAMILY_NAMES[d]}</th><td>{INPUT_NAMES[i]}</td><td>{euros(t.fresh)}</td><td>{percent(t.fresh / t.baseline)}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
      <p>{tr("Avec la surface, la droite enlève plus de la moitié de l’erreur. Avec le numéro de la rue, elle n’enlève rien ; et la courbe à huit boutons, qui s’accroche au hasard des 14 loyers, fait plus de deux fois pire que la moyenne.",
        "With the area, the line removes more than half of the error. With the street number, it removes nothing; and the eight-knob curve, which clings to the chance of the 14 rents, does more than twice as badly as the average.")}</p>
    </section>
    </div>
  );
}
