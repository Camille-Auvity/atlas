import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { hood } from "../../lib/challenges/encoding";
import { CATEGORIES, DRAWS, NOISE, RARE, rareEstimates, SALES, targetEncoded, trial, unseenTrial, type Order, type Scheme, type TargetScheme } from "../../lib/demos/encoding";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { columnsReading, encodingReading, leakReading, rareReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import {
  CODE_SCHEMES, COLUMN_SCHEMES, COLUMNS_Q, k, MOVE_Q, NOT_AT_ALL, OPENING, ORDER_OPTIONS, ORDER_Q, percent, PULL_Q, SALES_Q, SCHEME_Q, TARGET_OPTIONS, TARGET_Q,
} from "./settings";
import { Design, Leak, Prices, Rare } from "./views";

const FEW = 3;
const MANY = 40;

/** The lesson of categorical encoding: a number or a column, the column too many, the rare neighborhood, and a name that is nearly unique. */
export function EncodingLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [scheme, setScheme] = useState<Scheme>(OPENING.scheme);
  const [order, setOrder] = useState<Order>(OPENING.order);
  const [columns, setColumns] = useState<Scheme>(OPENING.columns);
  const [move, setMove] = useState(OPENING.move);
  const [sales, setSales] = useState(MANY);
  const [pull, setPull] = useState(OPENING.pull);
  const [target, setTarget] = useState<TargetScheme>(OPENING.target);
  const [pullTarget, setPullTarget] = useState(OPENING.pullTarget);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated sales, not written down.
  const numbered = trial("codes", "alphabetical");
  const lined = trial("onehot");
  const rightCodes = lined.test / numbered.test > 0.8 ? 0 : lined.test / numbered.test > 0.45 ? 1 : 2;

  const dropped = trial("drop");
  const trapped = trial("trap");
  const rightTrap = Math.abs(trapped.test - dropped.test) < 0.5 ? 1 : trapped.test > dropped.test ? 0 : 2;

  const few = rareEstimates(FEW, 0);
  const many = rareEstimates(MANY, 0);
  const wider = few.spread / many.spread;
  const rightRare = wider < 1.5 ? 0 : wider < 3 ? 1 : 2;

  const naive = targetEncoded("naive", 0);
  const folds = targetEncoded("folds", 0);
  const rightLeak = naive.test <= 1.2 * naive.train ? 0 : naive.test / naive.baseline > 0.95 ? 2 : 1;

  const first = trial(scheme, order);
  const second = trial(columns, order);
  const rare = rareEstimates(sales, pull);
  const encoded = targetEncoded(target, pullTarget);
  const byPrice = trial("codes", "price");
  const zeros = unseenTrial("zeros");
  const overall = unseenTrial("overall");
  const unseen = CATEGORIES[5];

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("erreur sur 600 ventes nouvelles", "error on 600 new sales")} <b>{k(first.test)}</b></span>
          <span>{tr("le hasard seul", "chance alone")} <b>{k(NOISE)}</b></span>
          <span>{tr("colonnes écrites", "columns written")} <b>{first.columns}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("colonnes", "columns")} <b>{second.columns}</b></span>
          <span>{tr("indépendantes", "independent")} <b>{second.rank}</b></span>
          <span>{tr("erreur sur 600 ventes nouvelles", "error on 600 new sales")} <b>{k(second.test)}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("écart d’un tirage à l’autre", "spread from one draw to the next")} <b>{k(rare.spread)}</b></span>
          <span>{tr("erreur d’une estimation", "error of one estimate")} <b>{k(rare.rmse)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("sur l’entraînement", "on training")} <b>{k(encoded.train)}</b></span>
        <span>{tr("sur des ventes nouvelles", "on new sales")} <b>{k(encoded.test)}</b></span>
        <span>{tr("réponse constante", "constant answer")} <b>{k(encoded.baseline)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Prices scheme={scheme} order={order} />}
      {active === 1 && <Design scheme={columns} order={order} move={move} />}
      {active === 2 && <Rare sales={sales} pull={pull} />}
      {active >= 3 && <Leak target={target} pull={pullTarget} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Un nombre ou une colonne par quartier", "A number or a column per neighborhood")}
          keep={guessed.codes ? tr("numéroter les catégories leur invente un ordre et des écarts ; une colonne par catégorie laisse le modèle donner à chacune son propre prix.", "numbering the categories invents an order and gaps for them; one column per category lets the model give each its own price.") : undefined}>
          <p>{tr(`Des ventes dans six quartiers : le prix ne dépend que du quartier, et le hasard seul coûte ${k(NOISE)}. « Bord de mer » devient 0, « Campagne » 1, et ainsi de suite jusqu’à « Université », 5 : le modèle trace une droite sur ces numéros.`,
            `Sales in six neighborhoods: the price depends only on the neighborhood, and chance alone costs ${k(NOISE)}. “${hood("Bord de mer")}” becomes 0, “${hood("Campagne")}” 1, and so on up to “${hood("Université")}”, 5: the model draws a line on these numbers.`)}</p>
          <Quiz question={tr(`Avec ces numéros, l’erreur sur 600 ventes nouvelles est de ${k(numbered.test)}. Avec une colonne par quartier, elle sera…`, `With these numbers, the error on 600 new sales is ${k(numbered.test)}. With one column per neighborhood, it will be…`)}
            options={[tr("à peu près la même", "about the same"), tr("à peu près divisée par deux", "about halved"), tr(`au niveau du hasard seul (${k(NOISE)})`, `at the level of chance alone (${k(NOISE)})`)]}
            right={rightCodes}
            onAnswer={() => { guess("codes"); setScheme("onehot"); }}
            why={tr(`Elle tombe à ${k(lined.test)} : chaque quartier a son propre prix, et il ne reste que le hasard.`, `It falls to ${k(lined.test)}: each neighborhood has its own price, and only chance is left.`)} />
          <Do>
            <Choice question={SCHEME_Q} value={scheme} options={CODE_SCHEMES} onChange={setScheme} />
            {scheme === "codes" && <Choice question={ORDER_Q} value={order} options={ORDER_OPTIONS} onChange={setOrder} />}
          </Do>
          <See>{encodingReading({ scheme, order, test: first.test, noise: NOISE })}</See>
        </Step>

        <Step title={tr("Une colonne de trop", "One column too many")}
          keep={guessed.trap ? tr("avec une constante, une colonne par catégorie de trop répète la constante : on laisse de côté une catégorie, la référence. Les prédictions ne changent pas ; ce sont les coefficients qui perdent leur sens.", "with an intercept, one column per category is one too many and repeats the intercept: you leave one category out, the reference. The predictions do not change; it is the coefficients that lose their meaning.") : undefined}>
          <p>{tr("Pour que le modèle ait une constante, on ajoute une colonne de 1. Et si l’on garde aussi une colonne par quartier ?", "To give the model an intercept, a column of 1s is added. What if you also keep one column per neighborhood?")}</p>
          <Quiz question={tr(`Avec une constante et toutes les colonnes, l’erreur sur 600 ventes nouvelles, qui est de ${k(dropped.test)} avec une colonne de moins, sera…`, `With an intercept and all the columns, the error on 600 new sales, which is ${k(dropped.test)} with one column fewer, will be…`)}
            options={[tr("plus haute", "higher"), tr("la même", "the same"), tr("plus basse", "lower")]}
            right={rightTrap}
            onAnswer={() => { guess("trap"); setColumns("trap"); }}
            why={tr(`Elle reste à ${k(trapped.test)} : les sept colonnes n’en disent que ${trapped.rank} indépendantes, et les prédictions sont les mêmes. C’est la constante et les coefficients qui deviennent arbitraires.`, `It stays at ${k(trapped.test)}: the ${trapped.columns} columns say only ${trapped.rank} independent things, and the predictions are the same. It is the intercept and the coefficients that become arbitrary.`)} />
          <Do>
            <Choice question={COLUMNS_Q} value={columns} options={COLUMN_SCHEMES} onChange={setColumns} />
            {columns === "trap" && <Slider question={MOVE_Q} value={move} output={k(move)} min={0} max={200} step={20} ends={[tr("rien", "nothing"), k(200)]} onChange={setMove} />}
          </Do>
          <See>{columnsReading({ scheme: columns, rank: second.rank, columns: second.columns })}</See>
        </Step>

        <Step title={tr("Un quartier où l’on a peu vendu", "A neighborhood with few sales")}
          keep={guessed.rare ? tr("une catégorie rare donne une estimation qui change beaucoup d’un échantillon à l’autre : la rapprocher de la moyenne générale la calme, au prix d’un biais ; regrouper les rares est plus simple encore.", "a rare category gives an estimate that changes a lot from one sample to the next: pulling it toward the overall mean calms it, at the cost of some bias; grouping the rare ones is simpler still.") : undefined}>
          <p>{tr(`Le prix d’un quartier s’estime par la moyenne de ses ventes. On tire ${DRAWS} fois d’autres ventes, et l’on regarde de combien l’estimation change d’un tirage à l’autre.`, `A neighborhood’s price is estimated by the mean of its sales. Other sales are drawn ${DRAWS} times, and you see how much the estimate changes from one draw to the next.`)}</p>
          <Quiz question={tr(`Avec ${MANY} ventes dans « ${CATEGORIES[RARE]} », l’estimation varie de ${k(many.spread)} d’un tirage à l’autre. Avec seulement ${FEW} ventes, elle variera…`, `With ${MANY} sales in “${hood(CATEGORIES[RARE])}”, the estimate varies by ${k(many.spread)} from one draw to the next. With only ${FEW} sales, it will vary…`)}
            options={[tr("à peu près autant", "about as much"), tr("environ deux fois plus", "about twice as much"), tr("plus de trois fois plus", "more than three times as much")]}
            right={rightRare}
            onAnswer={() => { guess("rare"); setSales(FEW); }}
            why={tr(`Elle varie de ${k(few.spread)}, soit ${num(wider, 1)} fois plus : l’écart d’une moyenne diminue avec la racine du nombre de ventes.`, `It varies by ${k(few.spread)}, that is ${num(wider, 1)} times as much: the spread of a mean shrinks with the square root of the number of sales.`)} />
          <Do>
            <Slider question={SALES_Q} value={sales} output={String(sales)} min={1} max={40} ends={[tr("une seule", "only one"), tr("quarante", "forty")]} onChange={setSales} />
            <Slider question={PULL_Q} value={pull} output={String(pull)} min={0} max={20} ends={NOT_AT_ALL} onChange={setPull} />
          </Do>
          <See>{rareReading({ n: sales, pull, bias: rare.bias, spread: rare.spread })}</See>
        </Step>

        <Step title={tr("Quand le nom est presque unique", "When the name is almost unique")}
          keep={guessed.leak ? tr("écrire une catégorie par la moyenne de la cible exige de la calculer sans la ligne qu’elle décrit, sinon le modèle retrouve la réponse au lieu de l’apprendre.", "writing a category by the mean of the target requires computing it without the row it describes, otherwise the model finds the answer instead of learning it.") : undefined}>
          <p>{tr(`Cent vingt communes, deux ou trois ventes chacune. On écrit chaque commune par le prix moyen de ses ventes : une seule colonne, très informative en apparence.`, `One hundred twenty towns, two or three sales each. Each town is written by the mean price of its sales: a single column, very informative in appearance.`)}</p>
          <Quiz question={tr(`Chaque commune est écrite par la moyenne de ses ventes, la vente comprise. Sur les ${SALES.train.length} ventes d’entraînement, l’erreur est de ${k(naive.train)}. Sur ${SALES.test.length} ventes nouvelles, elle sera…`, `Each town is written by the mean of its sales, the sale included. On the ${SALES.train.length} training sales, the error is ${k(naive.train)}. On ${SALES.test.length} new sales, it will be…`)}
            options={[tr("aussi basse", "as low"), tr("plus haute, mais bien meilleure qu’une réponse constante", "higher, but far better than a constant answer"), tr("à peine meilleure qu’une réponse constante", "barely better than a constant answer")]}
            right={rightLeak}
            onAnswer={() => { guess("leak"); setTarget("naive"); }}
            why={tr(`Elle monte à ${k(naive.test)}, contre ${k(naive.baseline)} pour une réponse constante : la moyenne contenait la vente elle-même, et le modèle y a retrouvé la réponse. Calculée sur les autres parts, elle donne ${k(folds.test)}.`, `It climbs to ${k(naive.test)}, against ${k(naive.baseline)} for a constant answer: the mean contained the sale itself, and the model found the answer there. Computed on the other folds, it gives ${k(folds.test)}.`)} />
          <Do>
            <Choice question={TARGET_Q} value={target} options={TARGET_OPTIONS} onChange={setTarget} />
            {target !== "naive" && <Slider question={PULL_Q} value={pullTarget} output={String(pullTarget)} min={0} max={20} ends={NOT_AT_ALL} onChange={setPullTarget} />}
          </Do>
          <See>{leakReading({ scheme: target, train: encoded.train, test: encoded.test, baseline: encoded.baseline })} {tr(`C’est ${percent(encoded.test / encoded.baseline)} de l’erreur de la réponse constante.`, `That is ${percent(encoded.test / encoded.baseline)} of the error of the constant answer.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr(`Des numéros rangés du moins cher au plus cher donnent ${k(byPrice.test)} d’erreur, presque autant qu’une colonne par quartier (${k(lined.test)}). Y a-t-il quelque chose à redire ?`, `Numbers ordered from cheapest to most expensive give an error of ${k(byPrice.test)}, almost as much as one column per neighborhood (${k(lined.test)}). Is anything wrong?`),
          options: [tr("Non : c’est aussi bon", "No: it is just as good"), tr("Oui : l’ordre a été choisi avec les prix à prédire", "Yes: the order was chosen using the prices to predict")], right: 1,
          why: tr("Pour ranger du moins cher au plus cher, il a fallu connaître les prix. Avec un nouveau quartier, on ne peut plus les ranger : l’ordre fait partie de ce que le modèle devrait apprendre.", "To order from cheapest to most expensive, the prices had to be known. With a new neighborhood, you can no longer order them: the order is part of what the model should learn."),
        },
        {
          question: tr(`Un quartier arrive, « ${unseen} », sans aucune vente d’entraînement. Quelle réponse est défendable ?`, `A neighborhood arrives, “${hood(unseen)}”, with no training sale. Which answer is defensible?`),
          options: [tr("Des zéros partout", "Zeros everywhere"), tr("Le prix moyen de tous les quartiers", "The average price of all neighborhoods")], right: 1,
          why: tr(`Des zéros annoncent un prix de ${k(zeros.said)} et se trompent de ${k(zeros.error)} ; le prix moyen annonce ${k(overall.said)} et se trompe de ${k(overall.error)} : faux, mais sans absurdité.`, `Zeros announce a price of ${k(zeros.said)} and are off by ${k(zeros.error)}; the average price announces ${k(overall.said)} and is off by ${k(overall.error)}: wrong, but not absurd.`),
        },
        {
          question: tr("Une taille de vêtement, S, M ou L : une colonne par taille, ou des numéros 0, 1, 2 ?", "A clothing size, S, M or L: one column per size, or numbers 0, 1, 2?"),
          options: [tr("Une colonne par taille", "One column per size"), tr("Des numéros : l’ordre existe vraiment", "Numbers: the order really exists")], right: 1,
          why: tr("Numéroter n’invente un ordre que lorsque la catégorie n’en a pas : S est bien avant M, avant L. Pour des quartiers, il n’y en a aucun.", "Numbering invents an order only when the category has none: S really is before M, before L. For neighborhoods, there is none."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Un modèle ne lit que des nombres : une catégorie s’écrit en nombres, et la façon de l’écrire décide de ce que le modèle peut dire.", "A model reads only numbers: a category is written in numbers, and how you write it decides what the model can say.")}</li>
          <li>{tr("Numéroter les catégories (0, 1, 2…) leur invente un ordre et des écarts, sauf quand la catégorie est vraiment ordonnée (taille S, M, L). Sinon, une colonne par catégorie : une seule vaut 1.", "Numbering the categories (0, 1, 2…) invents an order and gaps for them, unless the category is truly ordered (size S, M, L). Otherwise, one column per category: exactly one is 1.")}</li>
          <li>{tr("Avec une constante, une colonne par catégorie de trop répète la constante : on laisse de côté une catégorie, la référence. Les prédictions ne changent pas ; ce sont les coefficients qui perdent leur sens.", "With an intercept, one column per category is one too many and repeats the intercept: you leave one category out, the reference. The predictions do not change; it is the coefficients that lose their meaning.")}</li>
          <li>{tr("Une catégorie jamais vue, une catégorie rare : prévoir leur place avant (une catégorie « autre », le prix moyen), et regrouper les rares plutôt que laisser une estimation tirée sur deux ventes.", "A category never seen, a rare category: plan for them ahead of time (an “other” category, the average price), and group the rare ones rather than leave an estimate drawn from two sales.")}</li>
          <li>{tr("Écrire une catégorie par la moyenne de la cible exige de la calculer sans la ligne qu’elle décrit, sinon le modèle retrouve la réponse au lieu de l’apprendre.", "Writing a category by the mean of the target requires computing it without the row it describes, otherwise the model finds the answer instead of learning it.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("La formule en direct, les six écritures, le quartier jamais vu, et les pièges", "The formula live, the six ways of writing, the neighborhood never seen, and the pitfalls")}</summary>
          <Deeper />
        </details>
      </div>
    </>
  );
}
