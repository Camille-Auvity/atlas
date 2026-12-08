import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { CellImages, DigitMatrix, FourCells, type Direction } from "../../components/lab/confusionTables";
import { Choice, Slider } from "../../components/lab/Controls";
import { COURSE_AUDIT, COURSE_MATRIX, columnShare, groups, recallOf, rowShare, smallSample, type Place, type View } from "../../lib/demos/confusion";
import { countsAt, rates } from "../../lib/demos/roc";
import { useDigitReading } from "../../lib/digitReadingStore";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { cellReading, directionReading, groupReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { ANSWERED, BOTH, DIRECTIONS, grouped, KNOWS, OFTEN, OPENING, percent, REFUSE, SHOWN, two, VIEWS, WAY, WRITTEN } from "./settings";
import { SquaresLegend, TwoGroups, Waiting } from "./views";

const SAMPLE = smallSample();
const at = (threshold: number) => countsAt(SAMPLE, threshold);
const gap = (a: { men: number; women: number }) => Math.abs(a.men - a.women);

/** The lesson of the confusion matrix: two ways to read four cells, a threshold that fools accuracy, ten classes, two groups. */
export function ConfusionLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const { digits, failed } = useDigitReading();
  const [threshold, setThreshold] = useState(OPENING.threshold);
  const [direction, setDirection] = useState<Direction>(OPENING.direction);
  const [place, setPlace] = useState<Place>(OPENING.place);
  const [view, setView] = useState<View>(OPENING.view);
  const [common, setCommon] = useState(OPENING.common);
  const [knows, setKnows] = useState(OPENING.knows);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated clients and the digits, not written down.
  const opening = at(OPENING.threshold);
  const refusedAtOpening = opening.tp + opening.fp;
  const rightPrecision = opening.precision < 0.6 ? 1 : opening.precision > 0.8 ? 2 : 0;
  const rightBaseline = opening.baseline > opening.accuracy ? 2 : opening.baseline < opening.accuracy ? 0 : 1;
  const low = at(0.1);

  const worst = useMemo(() => {
    if (!digits) return null;
    const recalls = digits.matrix.map((_, k) => recallOf(digits.matrix, k) ?? 0);
    const ranked = recalls.map((r, k) => [r, k] as const).sort((x, y) => x[0] - y[0]);
    const digit = ranked[0][1];
    const mistaken = digits.matrix[digit].map((v, k) => [v, k] as const).filter(([, k]) => k !== digit).sort((x, y) => y[0] - x[0])[0][1];
    const best = ranked[ranked.length - 1][1];
    const middle = ranked[Math.floor(ranked.length / 2)][1];
    return { digit, mistaken, best, middle, recalls, options: [digit, best, middle].sort((x, y) => x - y) };
  }, [digits]);

  const pair = groups(knows);
  const first = groups(OPENING.knows);
  const openA = countsAt(first.a, OPENING.common);
  const openB = countsAt(first.b, OPENING.common);
  const rightGroup = openA.falsePositiveRate > openB.falsePositiveRate + 0.02 ? 0 : openB.falsePositiveRate > openA.falsePositiveRate + 0.02 ? 1 : 2;
  const a = countsAt(pair.a, common);
  const b = countsAt(pair.b, common);

  const here = at(threshold);
  const course = rates(COURSE_MATRIX);
  const [withSex, withoutSex] = COURSE_AUDIT;
  const refused = here.tp + here.fp;
  const precision = refused ? percent(here.precision) : tr("non définie", "undefined");

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("rappel, en ligne", "recall, by row")} <b>{percent(here.recall)}</b></span>
          <span>{tr("précision, en colonne", "precision, by column")} <b>{precision}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("exactitude", "accuracy")} <b>{percent(here.accuracy)}</b></span>
          <span>{tr("sans jamais refuser", "never refusing")} <b>{percent(here.baseline)}</b></span>
          <span>{tr("défauts détectés", "defaults caught")} <b>{percent(here.recall)}</b></span>
        </div>
      );
    }
    if (active === 2) {
      if (!digits) return null;
      return (
        <div className="lesson-readout">
          <span>{tr(`rappel du ${place.truth}`, `recall of the ${place.truth}`)} <b>{percent(recallOf(digits.matrix, place.truth) ?? 0)}</b></span>
          <span>{tr("images dans la case", "images in the cell")} <b>{digits.matrix[place.truth][place.answered]}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("bons clients refusés, A", "good clients refused, A")} <b>{percent(a.falsePositiveRate)}</b></span>
        <span>{tr("bons clients refusés, B", "good clients refused, B")} <b>{percent(b.falsePositiveRate)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active <= 1 && (
        <>
          <FourCells counts={here} direction={active === 0 ? direction : "total"} />
          <SquaresLegend />
        </>
      )}
      {active === 2 && (digits
        ? (
          <>
            <DigitMatrix matrix={digits.matrix} view={view} selected={place} onSelect={setPlace} label={tr("La matrice des dix chiffres", "The ten-digit matrix")} />
            <CellImages examples={digits.cell(place.truth, place.answered)} means={digits.means} place={place} />
          </>
        )
        : <Waiting failed={failed} />)}
      {active >= 3 && (
        <TwoGroups a={a} b={b} captions={[tr(`Groupe A : ${percent((a.tp + a.fn) / (a.tp + a.fn + a.fp + a.tn))} de défauts`, `Group A: ${percent((a.tp + a.fn) / (a.tp + a.fn + a.fp + a.tn))} defaults`), tr(`Groupe B : ${percent((b.tp + b.fn) / (b.tp + b.fn + b.fp + b.tn))} de défauts`, `Group B: ${percent((b.tp + b.fn) / (b.tp + b.fn + b.fp + b.tn))} defaults`)]} />
      )}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Quatre cases, deux lectures", "Four cells, two readings")}
          keep={guessed.read ? tr("la même matrice répond à deux questions : en ligne, parmi ce qui s’est passé, combien est détecté (rappel) ; en colonne, parmi les réponses, combien est justifié (précision). Dites toujours dans quel sens vous la lisez.", "the same matrix answers two questions: by row, of what happened, how much is caught (recall); by column, of the answers, how many are justified (precision). Always say which way you are reading it.") : undefined}>
          <p>{tr(`${SAMPLE.length} clients simulés, un carré chacun. Chacun a deux étiquettes : ce qui s’est vraiment passé, défaut ou non, et la réponse du modèle, refusé ou accepté.`, `${SAMPLE.length} simulated clients, one square each. Each has two labels: what really happened, default or not, and the model’s answer, refused or accepted.`)}</p>
          <Quiz question={tr(`Au seuil ${two(OPENING.threshold)}, ${opening.tp} des ${opening.tp + opening.fn} défauts sont refusés : un rappel de ${percent(opening.recall)}. Parmi les ${refusedAtOpening} clients refusés, quelle part a vraiment fait défaut ?`, `At threshold ${two(OPENING.threshold)}, ${opening.tp} of the ${opening.tp + opening.fn} defaults are refused: a recall of ${percent(opening.recall)}. Of the ${refusedAtOpening} clients refused, what share really defaulted?`)}
            options={[tr(`la même part : ${percent(opening.recall)}`, `the same share: ${percent(opening.recall)}`), tr("moins de 60 %", "less than 60%"), tr("plus de 80 %", "more than 80%")]}
            right={rightPrecision}
            onAnswer={() => { guess("read"); setDirection("column"); }}
            why={tr(`${opening.tp} sur ${refusedAtOpening}, soit ${percent(opening.precision)} : c’est la précision, lue en colonne. Le rappel et la précision partent du même nombre, ${opening.tp}, divisé par deux totaux différents.`, `${opening.tp} out of ${refusedAtOpening}, which is ${percent(opening.precision)}: this is precision, read by column. Recall and precision start from the same number, ${opening.tp}, divided by two different totals.`)} />
          <Do>
            <Slider question={REFUSE} value={threshold} output={two(threshold)} min={0.02} max={0.98} step={0.01} ends={OFTEN} onChange={setThreshold} />
            <Choice question={WAY} value={direction} options={DIRECTIONS} onChange={setDirection} />
          </Do>
          <See>{directionReading(direction, here)}</See>
        </Step>

        <Step title={tr("Le seuil change tout, l’exactitude trompe", "The threshold changes everything, accuracy misleads")}
          keep={guessed.baseline ? tr("une exactitude se compare à celle d’un modèle qui ne refuse jamais : un modèle utile peut avoir une exactitude plus basse, parce qu’il accepte de se tromper sur des bons clients pour détecter des défauts.", "an accuracy is compared with that of a model that never refuses: a useful model can have lower accuracy, because it accepts being wrong about good clients in order to catch defaults.") : undefined}>
          <p>{tr(`Ici ${opening.tp + opening.fn} clients sur ${SAMPLE.length} font défaut. Refuser personne donne donc une bonne réponse pour tous les autres.`, `Here ${opening.tp + opening.fn} clients out of ${SAMPLE.length} default. Refusing nobody is therefore right for all the others.`)}</p>
          <Quiz question={tr(`Au seuil ${two(OPENING.threshold)}, le modèle donne ${percent(opening.accuracy)} de bonnes réponses. Un modèle qui ne refuse jamais personne en donnerait…`, `At threshold ${two(OPENING.threshold)}, the model gives ${percent(opening.accuracy)} right answers. A model that never refuses anyone would give…`)}
            options={[tr("moins", "fewer"), tr("autant", "as many"), tr("davantage", "more")]}
            right={rightBaseline}
            onAnswer={() => { guess("baseline"); setThreshold(0.1); }}
            why={tr(`${percent(opening.baseline)}, soit davantage : le modèle se trompe sur ${opening.fp + opening.fn} clients, la réponse « jamais » sur ${opening.tp + opening.fn}. Au seuil 0,1, il détecte ${percent(low.recall)} des défauts avec ${percent(low.accuracy)} d’exactitude.`, `${percent(opening.baseline)}, which is more: the model is wrong about ${opening.fp + opening.fn} clients, the “never” answer about ${opening.tp + opening.fn}. At threshold 0.1, it catches ${percent(low.recall)} of the defaults with ${percent(low.accuracy)} accuracy.`)} />
          <Do>
            <Slider question={REFUSE} value={threshold} output={two(threshold)} min={0.02} max={0.98} step={0.01} ends={OFTEN} onChange={setThreshold} />
          </Do>
          <See>{tr(`Au seuil ${two(threshold)} : ${here.tp} défauts détectés sur ${here.tp + here.fn} (${percent(here.recall)}), ${here.fp} bons clients refusés, exactitude ${percent(here.accuracy)} contre ${percent(here.baseline)} en ne refusant jamais.`,
            `At threshold ${two(threshold)}: ${here.tp} of ${here.tp + here.fn} defaults caught (${percent(here.recall)}), ${here.fp} good clients refused, accuracy ${percent(here.accuracy)} against ${percent(here.baseline)} never refusing.`)}</See>
        </Step>

        <Step title={tr("Dix chiffres, cent cases", "Ten digits, a hundred cells")}
          keep={guessed.digits ? tr("avec plus de deux classes, la matrice dit quel chiffre est pris pour quel autre : une erreur isolée dans une case est plus utile à lire qu’un total de bonnes réponses.", "with more than two classes, the matrix says which digit is taken for which other: a single error in a cell is more useful to read than a total of right answers.") : undefined}>
          <p>{tr("Un modèle simple lit 1 000 chiffres jamais vus : il compare chaque image à l’image moyenne de chaque chiffre. La diagonale compte les bonnes lectures, le reste les confusions.", "A simple model reads 1,000 digits it has never seen: it compares each image with the average image of each digit. The diagonal counts the right readings, the rest the confusions.")}</p>
          {digits && worst ? (
            <>
              <Quiz question={tr("Quel chiffre ce modèle lit-il le moins bien, c’est-à-dire avec le rappel le plus bas ?", "Which digit does this model read least well, that is with the lowest recall?")}
                options={worst.options.map((d) => tr(`le ${d}`, `the ${d}`))}
                right={worst.options.indexOf(worst.digit)}
                onAnswer={() => { guess("digits"); setPlace({ truth: worst.digit, answered: worst.mistaken }); }}
                why={tr(`Le ${worst.digit} : ${percent(worst.recalls[worst.digit])} de rappel, et ${digits.matrix[worst.digit][worst.mistaken]} de ses images sont prises pour des ${worst.mistaken}. Le mieux lu est le ${worst.best}, à ${percent(worst.recalls[worst.best])}.`, `The ${worst.digit}: ${percent(worst.recalls[worst.digit])} recall, and ${digits.matrix[worst.digit][worst.mistaken]} of its images are taken for ${worst.mistaken}s. The best read is the ${worst.best}, at ${percent(worst.recalls[worst.best])}.`)} />
              <Do>
                <Slider question={WRITTEN} value={place.truth} min={0} max={9} onChange={(truth) => setPlace({ ...place, truth })} />
                <Slider question={ANSWERED} value={place.answered} min={0} max={9} onChange={(answered) => setPlace({ ...place, answered })} />
                <Choice question={SHOWN} value={view} options={VIEWS} onChange={setView} />
              </Do>
              <See>{cellReading({ truth: place.truth, answered: place.answered, count: digits.matrix[place.truth][place.answered], row: rowShare(digits.matrix, place.truth, place.answered) ?? 0, column: columnShare(digits.matrix, place.truth, place.answered) ?? 0 })}</See>
            </>
          ) : <Waiting failed={failed} />}
        </Step>

        <Step title={tr("Un seuil, deux groupes", "One threshold, two groups")}
          keep={guessed.groups ? tr("un seuil commun ne donne pas les mêmes erreurs à tous : la matrice se lit groupe par groupe, et l’on choisit en connaissance de cause quel critère égaliser.", "a common threshold does not give everyone the same errors: the matrix is read group by group, and you choose knowingly which criterion to equalize.") : undefined}>
          <p>{tr("Deux groupes de clients, dont l’un fait deux fois plus souvent défaut, sont jugés par le même modèle au même seuil. Refuser un bon client est une erreur que paie le client.", "Two groups of clients, one of which defaults twice as often, are judged by the same model at the same threshold. Refusing a good client is an error the client pays for.")}</p>
          <Quiz question={tr(`Au seuil ${two(OPENING.common)} pour tous, quel groupe voit le plus de ses bons clients refusés à tort ?`, `At threshold ${two(OPENING.common)} for everyone, which group sees more of its good clients wrongly refused?`)}
            options={[tr("le groupe A, qui fait le plus souvent défaut", "group A, which defaults more often"), tr("le groupe B", "group B"), tr("autant l’un que l’autre", "as many in either")]}
            right={rightGroup}
            onAnswer={() => guess("groups")}
            why={tr(`Le groupe A : ${percent(openA.falsePositiveRate)} de ses bons clients sont refusés, contre ${percent(openB.falsePositiveRate)} dans le groupe B. Le modèle est le même, le seuil aussi.`, `Group A: ${percent(openA.falsePositiveRate)} of its good clients are refused, against ${percent(openB.falsePositiveRate)} in group B. The model is the same, and so is the threshold.`)} />
          <Do>
            <Slider question={BOTH} value={common} output={two(common)} min={0.02} max={0.6} step={0.01} ends={OFTEN} onChange={setCommon} />
            <Choice question={KNOWS} value={knows} options={[[true, tr("il le connaît", "it knows it")], [false, tr("il ne le voit pas", "it does not see it")]]} onChange={setKnows} />
          </Do>
          <See>{groupReading({ falsePositive: a.falsePositiveRate, falseNegative: 1 - a.recall }, { falsePositive: b.falsePositiveRate, falseNegative: 1 - b.recall })}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr(`Un script affiche la matrice ${grouped(COURSE_MATRIX.tn)}, ${grouped(COURSE_MATRIX.fp)} / ${grouped(COURSE_MATRIX.fn)}, ${grouped(COURSE_MATRIX.tp)} dans l’ordre de scikit-learn. Que compte la case en bas à droite ?`, `A script prints the matrix ${grouped(COURSE_MATRIX.tn)}, ${grouped(COURSE_MATRIX.fp)} / ${grouped(COURSE_MATRIX.fn)}, ${grouped(COURSE_MATRIX.tp)} in scikit-learn’s order. What does the bottom right cell count?`),
          options: [tr("Les vrais positifs", "The true positives"), tr("Les vrais négatifs", "The true negatives")], right: 0,
          why: tr(`scikit-learn range les classes dans l’ordre 0 puis 1 : en haut à gauche, les vrais négatifs (${grouped(COURSE_MATRIX.tn)}), en bas à droite, les vrais positifs (${grouped(COURSE_MATRIX.tp)}). Une lecture à l’envers inverserait rappel et taux de faux positifs : vérifiez un total que vous connaissez.`, `scikit-learn orders the classes 0 then 1: top left, the true negatives (${grouped(COURSE_MATRIX.tn)}), bottom right, the true positives (${grouped(COURSE_MATRIX.tp)}). Reading it upside down would swap recall and false positive rate: check a total you know.`),
        },
        {
          question: tr(`Le réseau du cours a ${percent(course.accuracy)} d’exactitude, contre ${percent(course.baseline)} pour « personne n’est refusé ». Est-il bon ?`, `The course’s network has ${percent(course.accuracy)} accuracy, against ${percent(course.baseline)} for “nobody is refused”. Is it good?`),
          options: [tr("Oui : il fait mieux que la réponse sans modèle", "Yes: it does better than the answer without a model"), tr("On ne sait pas : il laisse passer des défauts que l’exactitude ne montre pas", "We cannot tell: it lets defaults through that accuracy does not show")], right: 1,
          why: tr(`Il ne détecte que ${percent(course.recall)} des défauts : ${grouped(COURSE_MATRIX.fn)} passent sur ${grouped(COURSE_MATRIX.tp + COURSE_MATRIX.fn)}. Seul le rappel le dit.`, `It catches only ${percent(course.recall)} of the defaults: ${grouped(COURSE_MATRIX.fn)} get through out of ${grouped(COURSE_MATRIX.tp + COURSE_MATRIX.fn)}. Only recall says so.`),
        },
        {
          question: tr("On retire le sexe des variables du modèle de crédit. Les écarts d’erreur entre hommes et femmes disparaissent-ils ?", "Sex is removed from the credit model’s variables. Do the error gaps between men and women disappear?"),
          options: [tr("Oui : le modèle ne le connaît plus", "Yes: the model no longer knows it"), tr("Non : ils se réduisent, d’autres variables en tiennent lieu", "No: they narrow, other variables stand in for it")], right: 1,
          why: tr(`Sur les défauts acceptés, l’écart passe de ${num(gap(withSex.falseNegative), 1)} à ${num(gap(withoutSex.falseNegative), 1)} points : réduit, pas annulé. Les prédictions bougent à peine (corrélation 0,998).`, `On defaults accepted, the gap goes from ${num(gap(withSex.falseNegative), 1)} to ${num(gap(withoutSex.falseNegative), 1)} points: reduced, not closed. The predictions barely move (correlation 0.998).`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("La matrice de confusion croise ce qui s’est passé, en ligne, et ce que le modèle a répondu, en colonne. Les bonnes réponses sont sur la diagonale.", "The confusion matrix crosses what happened, in rows, with what the model answered, in columns. The right answers are on the diagonal.")}</li>
          <li>{tr("Lue en ligne, elle donne le rappel ; en colonne, la précision. Dites toujours dans quel sens vous la lisez.", "Read by row, it gives recall; by column, precision. Always say which way you are reading it.")}</li>
          <li>{tr("L’ordre des lignes et des colonnes change d’un outil à l’autre : vérifiez un total que vous connaissez avant d’interpréter une case.", "The order of rows and columns changes from one tool to another: check a total you know before interpreting a cell.")}</li>
          <li>{tr("L’exactitude ne dit ni quelle classe est mal lue, ni qui supporte les erreurs : comparez les lignes, puis les groupes.", "Accuracy says neither which class is misread nor who bears the errors: compare the rows, then the groups.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("Les formules en direct, les matrices du cours, dix classes, l’audit par groupe et les pièges", "The formulas live, the course matrices, ten classes, the audit by group, and the pitfalls")}</summary>
          <Deeper threshold={threshold} at={here} size={SAMPLE.length} digits={digits} failed={failed} />
        </details>
      </div>
    </>
  );
}
