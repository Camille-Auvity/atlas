import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { EXTREME, RISE } from "../../lib/challenges/scaling";
import { batch, column, EXTREMES, K, methods, nearestError, SIZES, TYPICAL, UNITS, type Source, type Unit, type Writing } from "../../lib/demos/scaling";
import { tr } from "../../lib/i18n";
import { arrivalReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { BOTH_COLUMNS, euros, FAR, METHODS, OPENING, percent, shown, SIZE, SOURCE_OPTIONS, STANDARD, UNIT, UNIT_OPTIONS, WHOSE, WRITINGS, WRITTEN_AS, YES_NO } from "./settings";
import { Arrivals, Incomes, Sensitivity } from "./views";

const FIRST = SIZES.length - 1;
const MILLIONS: Unit = 1_000_000;

/** The lesson of feature scaling: write the columns in one measure, one client who crushes the rest, who minds the unit, whose numbers. */
export function ScalingLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [writing, setWriting] = useState<Writing>(OPENING.writing);
  const [extreme, setExtreme] = useState(OPENING.extreme);
  const [unit, setUnit] = useState<Unit>(OPENING.unit);
  const [standard, setStandard] = useState(OPENING.standard);
  const [size, setSize] = useState(OPENING.size);
  const [source, setSource] = useState<Source>(OPENING.source);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  const far = EXTREMES[extreme];
  const n = SIZES[size];

  // Every answer below is read from the simulated clients, not written down.
  const raw = nearestError("raw", 0);
  const standardized = nearestError("zscore", 0);
  const drop = standardized - raw;
  const rightWriting = drop < -0.03 ? 0 : drop <= 0.03 ? 1 : 2;

  const before = column("minmax", 0).share;
  const after = column("minmax", EXTREME).share;
  const rightFar = after / before >= 0.8 ? 0 : after / before >= 0.1 ? 1 : 2;

  const inEuros = methods(1, false);
  const inMillions = methods(MILLIONS, false);
  const moves = METHODS.map(([method]) => Math.abs(inMillions.errors[method] - inEuros.errors[method]));
  const rightMethod = moves.indexOf(Math.max(...moves));
  const sameStandardized = UNITS.every((u) => METHODS.every(([method]) => methods(u, true).errors[method] === methods(1, true).errors[method]));

  const ordinary = batch(0, SIZES[FIRST], "train").announced;
  const ownBatch = batch(RISE, SIZES[FIRST], "own");
  const trainBatch = batch(RISE, SIZES[FIRST], "train");
  const rightBatch = ownBatch.announced > ordinary + 0.05 ? 0 : ownBatch.announced < ordinary - 0.05 ? 2 : 1;

  const written = column(writing, 0);
  const crushed = column(writing, far);
  const found = methods(unit, standard);
  const reference = methods(unit, true);
  const arriving = useMemo(() => batch(RISE, n, source), [n, source]);

  const live = column("zscore", 0);
  const unitName = UNIT_OPTIONS.find(([u]) => u === unit)![1];

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr(`un revenu de ${euros(TYPICAL)} s’écrit`, `an income of ${euros(TYPICAL)} is written`)} <b>{shown(written.typical, writing)}</b></span>
          <span>{tr(`erreur des ${K} voisins`, `error of the ${K} neighbors`)} <b>{percent(nearestError(writing, 0))}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("place des 9 clients sur 10 du milieu", "room taken by the middle 9 clients in 10")} <b>{percent(crushed.share)}</b></span>
          <span>{tr(`erreur des ${K} voisins`, `error of the ${K} neighbors`)} <b>{percent(nearestError(writing, far))}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("voisins", "neighbors")} <b>{percent(found.errors.knn)}</b></span>
          <span>ridge <b>{percent(found.errors.ridge)}</b></span>
          <span>{tr("droite sans pénalité", "line without a penalty")} <b>{percent(found.errors.ols)}</b></span>
          <span>{tr("arbre", "tree")} <b>{percent(found.errors.tree)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("annoncé", "announced")} <b>{percent(arriving.announced)}</b></span>
        <span>{tr("risque réel", "real risk")} <b>{percent(arriving.real)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Incomes writing={writing} extreme={0} />}
      {active === 1 && <Incomes writing={writing} extreme={far} />}
      {active === 2 && <Sensitivity unit={unit} standard={standard} />}
      {active >= 3 && <Arrivals rise={RISE} n={n} source={source} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Un revenu en euros, un taux entre 0 et 1", "An income in euros, a ratio between 0 and 1")}
          keep={guessed.write ? tr("une méthode qui mesure des distances lit des nombres, pas des unités : en euros, le revenu écrase le taux d’endettement ; en écarts-types, les deux colonnes pèsent pareil.", "a method that measures distances reads numbers, not units: in euros, income crushes the debt ratio; in standard deviations, both columns weigh the same.") : undefined}>
          <p>{tr(`Un revenu se compte en dizaines de milliers d’euros, un taux d’endettement tient entre 0 et 1. Pour trouver les ${K} clients les plus proches, la méthode additionne des écarts : celui du revenu domine tout.`,
            `An income runs to tens of thousands of euros, a debt ratio fits between 0 and 1. To find the ${K} closest clients, the method adds up gaps: the income’s dominates everything.`)}</p>
          <Quiz question={tr(`On réécrit les deux colonnes en écarts-types autour de leur moyenne. L’erreur des ${K} plus proches voisins, qui est de ${percent(raw)} avec les colonnes telles quelles, va…`, `Both columns are rewritten in standard deviations around their mean. The error of the ${K} nearest neighbors, which is ${percent(raw)} with the columns as they are, will…`)}
            options={[tr("baisser nettement", "drop clearly"), tr("rester à peu près la même", "stay about the same"), tr("monter", "rise")]}
            right={rightWriting}
            onAnswer={() => { guess("write"); setWriting("zscore"); }}
            why={tr(`Elle passe à ${percent(standardized)} : chaque colonne compte pour une part égale dans la distance.`, `It goes to ${percent(standardized)}: each column counts for an equal share of the distance.`)} />
          <Do>
            <Choice question={BOTH_COLUMNS} value={writing} options={WRITINGS} onChange={setWriting} />
          </Do>
          <See>{tr(`Écrits ${WRITTEN_AS[writing]}, un revenu de ${euros(TYPICAL)} devient ${shown(written.typical, writing)}. Les ${K} plus proches voisins se trompent sur ${percent(nearestError(writing, 0))} des clients de test${writing === "raw" ? "." : `, contre ${percent(raw)} avec les colonnes telles quelles.`}`,
            `Written ${WRITTEN_AS[writing]}, an income of ${euros(TYPICAL)} becomes ${shown(written.typical, writing)}. The ${K} nearest neighbors are wrong on ${percent(nearestError(writing, 0))} of the test clients${writing === "raw" ? "." : `, against ${percent(raw)} with the columns as they are.`}`)}</See>
        </Step>

        <Step title={tr("Un client écrase tous les autres", "One client crushes all the others")}
          keep={guessed.far ? tr("centrer-réduire change les nombres, pas la forme de la colonne : un client hors norme le reste. Une erreur de saisie se corrige ; une vraie valeur se garde, éventuellement rognée.", "standardizing changes the numbers, not the shape of the column: an outlier client stays one. A typing error is corrected; a true value is kept, possibly clipped.") : undefined}>
          <Quiz question={tr(`Un client déclare ${euros(EXTREME)} de revenu et rejoint l’entraînement. Les colonnes sont ramenées entre 0 et 1. Les 9 clients sur 10 du milieu occupaient ${percent(before)} de l’axe ; ils en occuperont…`, `A client reports an income of ${euros(EXTREME)} and joins the training set. The columns are scaled between 0 and 1. The middle 9 clients in 10 used to take ${percent(before)} of the axis; they will take…`)}
            options={[tr("à peu près autant", "about as much"), tr("à peu près la moitié moins", "about half as much"), tr("presque plus rien", "next to nothing")]}
            right={rightFar}
            onAnswer={() => { guess("far"); setWriting("minmax"); setExtreme(EXTREMES.length - 1); }}
            why={tr(`Ils passent de ${percent(before)} à ${percent(after)} : le maximum est celui du client hors norme, et tous les autres tiennent au tout début de l’axe.`, `They go from ${percent(before)} to ${percent(after)}: the maximum is the outlier client’s, and all the others fit at the very start of the axis.`)} />
          <Do>
            <Slider question={FAR} value={extreme} output={far ? euros(far) : tr("aucun", "none")} min={0} max={EXTREMES.length - 1} ends={[tr("aucun", "none"), tr("dix millions", "ten million")]} onChange={setExtreme} />
            <Choice question={BOTH_COLUMNS} value={writing} options={WRITINGS} onChange={setWriting} />
          </Do>
          <See>{far === 0
            ? tr(`Sans client hors norme, les 9 clients sur 10 du milieu occupent ${percent(crushed.share)} de l’axe. Ajoutez-en un.`, `Without an outlier client, the middle 9 clients in 10 take ${percent(crushed.share)} of the axis. Add one.`)
            : tr(`Avec un client à ${euros(far)}, ${writing === "clipped" ? "rogné au repère des 99 %, " : ""}les 9 clients sur 10 du milieu occupent ${percent(crushed.share)} de l’axe ; les ${K} plus proches voisins se trompent sur ${percent(nearestError(writing, far))} des clients de test, contre ${percent(nearestError(writing, 0))} sans lui.`,
              `With a client at ${euros(far)}, ${writing === "clipped" ? "clipped at the 99% mark, " : ""}the middle 9 clients in 10 take ${percent(crushed.share)} of the axis; the ${K} nearest neighbors are wrong on ${percent(nearestError(writing, far))} of the test clients, against ${percent(nearestError(writing, 0))} without them.`)}</See>
        </Step>

        <Step title={tr("Qui est sensible à l’unité ?", "Who minds the unit?")}
          keep={guessed.who ? tr("voisins, k-means, ACP, ridge, lasso et réseaux dépendent de l’unité ; moindres carrés et arbres, non. Standardiser retire l’unité de l’équation.", "neighbors, k-means, PCA, ridge, lasso and networks depend on the unit; least squares and trees do not. Standardizing takes the unit out of the equation.") : undefined}>
          <p>{tr(`Quatre méthodes apprennent à prévoir un défaut à partir du revenu et du taux d’endettement. On change seulement l’unité du revenu : euros, milliers, millions.`, `Four methods learn to predict a default from income and debt ratio. Only the unit of income changes: euros, thousands, millions.`)}</p>
          <Quiz question={tr("On écrit le revenu en millions d’euros au lieu d’euros, sans rien standardiser. Quelle méthode voit son erreur changer le plus ?", "Income is written in millions of euros instead of euros, without standardizing. Which method sees its error change the most?")}
            options={METHODS.map(([, name]) => name)}
            right={rightMethod}
            onAnswer={() => { guess("who"); setUnit(MILLIONS); setStandard(false); }}
            why={tr(`Voisins : de ${percent(inEuros.errors.knn)} à ${percent(inMillions.errors.knn)} ; ridge : de ${percent(inEuros.errors.ridge)} à ${percent(inMillions.errors.ridge)} ; droite sans pénalité : de ${percent(inEuros.errors.ols)} à ${percent(inMillions.errors.ols)} ; arbre : de ${percent(inEuros.errors.tree)} à ${percent(inMillions.errors.tree)}. Un changement d’unité ne devrait rien changer, et pourtant.`,
              `Neighbors: from ${percent(inEuros.errors.knn)} to ${percent(inMillions.errors.knn)}; ridge: from ${percent(inEuros.errors.ridge)} to ${percent(inMillions.errors.ridge)}; line without a penalty: from ${percent(inEuros.errors.ols)} to ${percent(inMillions.errors.ols)}; tree: from ${percent(inEuros.errors.tree)} to ${percent(inMillions.errors.tree)}. A change of unit should change nothing, and yet.`)} />
          <Do>
            <Choice question={UNIT} value={unit} options={UNIT_OPTIONS} onChange={setUnit} />
            <Choice question={STANDARD} value={standard} options={YES_NO} onChange={setStandard} />
          </Do>
          <See>{tr(`Revenu en ${unitName}${standard ? ", colonnes standardisées" : ""} : voisins ${percent(found.errors.knn)}, ridge ${percent(found.errors.ridge)}, droite sans pénalité ${percent(found.errors.ols)}, arbre ${percent(found.errors.tree)}.`,
            `Income in ${unitName}${standard ? ", standardized columns" : ""}: neighbors ${percent(found.errors.knn)}, ridge ${percent(found.errors.ridge)}, line without a penalty ${percent(found.errors.ols)}, tree ${percent(found.errors.tree)}.`)}
            {standard && sameStandardized && tr(" Ce sont les mêmes nombres dans les trois unités : l’unité n’a plus d’effet.", " These are the same numbers in all three units: the unit no longer matters.")}
            {!standard && found.errors.knn - reference.errors.knn > 0.03 && tr(` Standardisées, les voisins se trompent sur ${percent(reference.errors.knn)}.`, ` Standardized, the neighbors are wrong on ${percent(reference.errors.knn)}.`)}</See>
        </Step>

        <Step title={tr("Écrire les nouveaux clients", "Writing the new clients")}
          keep={guessed.new ? tr("les nombres de l’entraînement font partie du modèle : un nouveau client s’écrit avec eux, même arrivé seul. Avec les siens, il devient un client ordinaire.", "the training numbers are part of the model: a new client is written with them, even when it arrives alone. With its own, it becomes an ordinary client.") : undefined}>
          <p>{tr(`Le modèle a appris sur des colonnes standardisées. Des clients arrivent, tous plus endettés de ${Math.round(RISE * 100)} points : avec quels nombres faut-il les écrire ?`, `The model has learned on standardized columns. Clients arrive, all more indebted by ${Math.round(RISE * 100)} points: which numbers should you write them with?`)}</p>
          <Quiz question={tr(`${SIZES[FIRST]} nouveaux clients arrivent ensemble, plus endettés de ${Math.round(RISE * 100)} points. On les écrit avec leur propre moyenne et leur propre écart-type. Le modèle leur annonce, par rapport à ${percent(ordinary)} pour des clients ordinaires, des défauts…`, `${SIZES[FIRST]} new clients arrive together, more indebted by ${Math.round(RISE * 100)} points. They are written with their own mean and standard deviation. Compared with ${percent(ordinary)} for ordinary clients, the model announces defaults…`)}
            options={[tr("bien plus nombreux", "far more numerous"), tr("à peu près aussi nombreux", "about as numerous"), tr("moins nombreux", "fewer")]}
            right={rightBatch}
            onAnswer={() => { guess("new"); setSource("own"); setSize(FIRST); }}
            why={tr(`Le modèle annonce ${percent(ownBatch.announced)}, alors que le risque réel est de ${percent(ownBatch.real)}. Écrits avec les nombres de l’entraînement, ils recevraient ${percent(trainBatch.announced)}.`, `The model announces ${percent(ownBatch.announced)}, whereas the real risk is ${percent(ownBatch.real)}. Written with the training numbers, they would get ${percent(trainBatch.announced)}.`)} />
          <Do>
            <Choice question={WHOSE} value={source} options={SOURCE_OPTIONS} onChange={setSource} />
            <Slider question={SIZE} value={size} output={String(n)} min={0} max={SIZES.length - 1} ends={[tr("un seul", "just one"), String(SIZES[SIZES.length - 1])]} onChange={setSize} />
          </Do>
          <See>{tr(`${n === 1 ? "Le client reçoit" : "Le lot reçoit"} ${percent(arriving.announced)} de risque annoncé, pour un risque réel de ${percent(arriving.real)}. `, `${n === 1 ? "The client gets" : "The batch gets"} ${percent(arriving.announced)} announced risk, for a real risk of ${percent(arriving.real)}. `)}
            {arrivalReading({ source, n, rise: RISE, announced: arriving.announced, real: arriving.real })}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr(`Le modèle a appris avec une moyenne de revenu de ${euros(live.column.shift)} et un écart-type de ${euros(live.column.scale)}. Un client arrive seul, à ${euros(TYPICAL)}. Avec quels nombres l’écrire ?`, `The model learned with a mean income of ${euros(live.column.shift)} and a standard deviation of ${euros(live.column.scale)}. A client arrives alone, at ${euros(TYPICAL)}. Which numbers should it be written with?`),
          options: [tr("Les siens : il est seul, il n’a que lui", "Its own: it is alone, it has nothing else"), tr("Ceux de l’entraînement", "Those of the training set")], right: 1,
          why: tr(`Seul, un client est sa propre moyenne : il s’écrirait 0 quel que soit son revenu. Avec les nombres de l’entraînement, il s’écrit ${shown(live.typical, "zscore")}.`, `Alone, a client is its own average: it would be written 0 whatever its income. With the training numbers, it is written ${shown(live.typical, "zscore")}.`),
        },
        {
          question: tr(`Un arbre de décision se trompe sur ${percent(inEuros.errors.tree)} des clients de test avec le revenu en euros. Faut-il standardiser avant de l’entraîner ?`, `A decision tree is wrong on ${percent(inEuros.errors.tree)} of the test clients with income in euros. Should you standardize before training it?`),
          options: [tr("Oui, toujours", "Yes, always"), tr("Non : il ne regarde que l’ordre des valeurs", "No: it looks only at the order of the values")], right: 1,
          why: tr(`En millions d’euros, il se trompe sur ${percent(inMillions.errors.tree)} : le même chiffre. Seul l’ordre des revenus compte pour lui.`, `In millions of euros, it is wrong on ${percent(inMillions.errors.tree)}: the same figure. Only the order of the incomes matters to it.`),
        },
        {
          question: tr("Vous calculez la moyenne et l’écart-type sur toutes les lignes, puis vous coupez en entraînement et test. Qu’est-ce qui cloche ?", "You compute the mean and standard deviation on all rows, then split into training and test. What is wrong?"),
          options: [tr("Rien : c’est plus économe", "Nothing: it is more economical"), tr("Le test a servi à les calculer : il est déjà entré dans le modèle", "The test set was used to compute them: it has already entered the model")], right: 1,
          why: tr("Les nombres de la mise à l’échelle font partie du modèle. Ils s’estiment sur l’entraînement seul, puis s’appliquent tels quels au test.", "The scaling numbers are part of the model. They are estimated on the training set alone, then applied as they are to the test set."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Mettre à l’échelle, c’est écrire une colonne dans une autre mesure : la standardisation retire la moyenne et divise par l’écart-type.", "Scaling means writing a column in another measure: standardization subtracts the mean and divides by the standard deviation.")}</li>
          <li>{tr("Nécessaire quand la méthode compte des distances ou pèse la taille des coefficients : voisins, SVM, k-means, ACP, ridge, lasso, réseaux. Sans effet sur les prédictions des moindres carrés et des arbres.", "Needed when the method counts distances or weighs the size of coefficients: neighbors, SVM, k-means, PCA, ridge, lasso, networks. No effect on the predictions of least squares and trees.")}</li>
          <li>{tr("La moyenne, l’écart-type et les repères de rognage font partie du modèle : estimés sur l’entraînement, appliqués tels quels ensuite.", "The mean, the standard deviation and the clipping marks are part of the model: estimated on the training set, then applied as they are.")}</li>
          <li>{tr("Centrer-réduire ne change pas la forme d’une colonne : un client hors norme le reste. Il se traite à part.", "Standardizing does not change the shape of a column: an outlier client stays one. Deal with it separately.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("La formule en direct, les écritures, qui y est sensible, et les pièges", "The formula live, the ways of writing, who is sensitive, and the pitfalls")}</summary>
          <Deeper extreme={far} />
        </details>
      </div>
    </>
  );
}
