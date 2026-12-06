import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { DesignTable, NeighbourhoodPrices, RareStrip } from "../components/lab/encodingCharts";
import { Legend } from "../components/lab/lossCharts";
import { PairBars } from "../components/lab/PairBars";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, SKY } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { BASE, ENCODING_CHALLENGES, euros, hood, type EncodingChallenge, type EncodingKnobs } from "../lib/challenges/encoding";
import {
  CATEGORIES, DRAWS, HANDLINGS, MEANS, NOISE, RARE, rareEstimates, SALES, targetEncoded, trial, UNSEEN, unseenTrial,
  type Handling, type Order, type Scheme, type TargetScheme,
} from "../lib/demos/encoding";
import { percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { columnsReading, encodingReading, leakReading, rareReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "codes", name: tr("Des codes ou des colonnes", "Codes or columns") }, { id: "columns", name: tr("Les colonnes, une à une", "The columns, one by one") },
  { id: "rare", name: tr("Les quartiers rares", "Rare neighborhoods") }, { id: "name", name: tr("Quand le nom est presque unique", "When the name is almost unique") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  codes: tr("Des ventes de logements dans six quartiers, dont le prix ne dépend que du quartier. Écrivez le quartier en un nombre, ou en une colonne chacun, et voyez ce que le modèle peut en dire.",
    "Home sales in six neighborhoods, where the price depends only on the neighborhood. Write the neighborhood as one number, or as one column each, and see what the model can say about it."),
  columns: tr("Une colonne par quartier, avec ou sans constante. Voyez ce que chaque écriture donne au modèle, et ce qui change quand toutes les colonnes y sont.",
    "One column per neighborhood, with or without an intercept. See what each way of writing gives the model, and what changes when all the columns are in."),
  rare: tr("Le prix d’un quartier où l’on a vendu très peu. Tirez trente fois d’autres ventes, et voyez à quel point l’estimation change.",
    "The price of a neighborhood where very few sales were made. Draw other sales thirty times, and see how much the estimate changes."),
  name: tr("Cent vingt communes, deux ou trois ventes chacune. Écrire la commune par son prix moyen : à quelle condition cela donne-t-il une vraie information ?",
    "One hundred twenty towns, two or three sales each. Writing the town by its mean price: under what condition does that give real information?"),
};

const SCHEME_Q = tr("Comment écrire le quartier ?", "How to write the neighborhood?");
const ORDER_Q = tr("Dans quel ordre numéroter les quartiers ?", "In what order to number the neighborhoods?");
const COLUMNS_Q = tr("Quelles colonnes écrire ?", "Which columns to write?");
const MOVE_Q = tr("De combien déplacer la constante ?", "By how much to shift the intercept?");
const SALES_Q = tr("Combien de ventes dans ce quartier ?", "How many sales in this neighborhood?");
const PULL_Q = tr("Rapprocher de la moyenne comme avec combien de ventes ?", "Pull toward the mean as if with how many sales?");
const TARGET_Q = tr("Avec quelle moyenne écrire la commune ?", "With which mean to write the town?");
const HANDLING_Q = tr("Avec quoi écrire un quartier jamais vu ?", "What to write a never-seen neighborhood with?");
const NOT_AT_ALL: [string, string] = [tr("pas du tout", "not at all"), tr("vingt", "twenty")];

const CODE_SCHEMES: [Scheme, string][] = [["codes", tr("un nombre par quartier", "one number per neighborhood")], ["onehot", tr("une colonne par quartier", "one column per neighborhood")]];
const ALL_SCHEMES: [Scheme, string][] = [
  ...CODE_SCHEMES, ["drop", tr("une colonne de moins et une constante", "one column fewer and an intercept")], ["trap", tr("toutes les colonnes et une constante", "all the columns and an intercept")],
];
const COLUMN_SCHEMES: [Scheme, string][] = ALL_SCHEMES.slice(1);
const ORDER_OPTIONS: [Order, string][] = [
  ["alphabetical", tr("alphabétique", "alphabetical")], ["price", tr("du moins cher au plus cher", "cheapest to most expensive")], ["shuffled", tr("au hasard", "at random")],
];
const HANDLING_OPTIONS: [Handling, string][] = [
  ["zeros", tr("des zéros partout", "zeros everywhere")], ["reference", tr("le quartier de référence", "the reference neighborhood")], ["overall", tr("le prix moyen de tous", "the average price of all")],
];
const TARGET_OPTIONS: [TargetScheme, string][] = [
  ["naive", tr("avec la vente dedans", "with the sale in it")], ["folds", tr("sur les autres parts des ventes", "on the other folds of the sales")],
  ["smooth", tr("rapprochée de la moyenne générale", "pulled toward the overall mean")],
];

const OPENING = { scheme: BASE.scheme, order: BASE.order, columns: "drop" as Scheme, move: 0, sales: 3, pull: 0, target: BASE.target, pullTarget: 0 };

const k = euros;
const percent = (v: number) => percentOf(v, 0);

function Prices({ scheme, order }: { scheme: Scheme; order: Order }): JSX.Element {
  const result = trial(scheme, order);
  return (
    <>
      <p className="hint">
        {scheme === "codes"
          ? tr("Chaque quartier est écrit par un nombre, sous son nom : le modèle trace une droite sur ces nombres. Points : les ventes d’entraînement.",
            "Each neighborhood is written as a number, under its name: the model draws a line on these numbers. Dots: the training sales.")
          : tr("Chaque quartier a sa colonne : le modèle peut donner à chacun son prix. Points : les ventes d’entraînement.",
            "Each neighborhood has its own column: the model can give each its own price. Dots: the training sales.")}
      </p>
      <NeighbourhoodPrices result={result} scheme={scheme} order={order} label={tr("Les prix des ventes de chaque quartier, et ce que le modèle en dit", "The sale prices of each neighborhood, and what the model says about them")} />
      <Legend entries={[[SKY, tr("ventes d’entraînement", "training sales")], [MINT, tr("prix moyen réel du quartier", "true mean price of the neighborhood")], [CORAL, tr("ce que dit le modèle", "what the model says")]]} />
    </>
  );
}

function Unseen({ handling }: { handling: Handling }): JSX.Element {
  const found = unseenTrial(handling);
  return (
    <>
      <p className="hint">{tr(`« ${CATEGORIES[UNSEEN]} » n’a aucune vente d’entraînement : le modèle la lit avec ce qu’il sait des autres. Barres : le prix qu’il annonce, puis le prix réel.`,
        `“${hood(CATEGORIES[UNSEEN])}” has no training sale: the model reads it with what it knows of the others. Bars: the price it announces, then the true price.`)}</p>
      <PairBars label={tr(`Le prix annoncé pour ${CATEGORIES[UNSEEN]}, puis le prix réel`, `The price announced for ${hood(CATEGORIES[UNSEEN])}, then the true price`)}
        names={[tr("annoncé", "announced"), tr("réel", "true")]} most={700}
        rows={[[hood(CATEGORIES[UNSEEN]), found.said, found.truth]]} format={k} />
    </>
  );
}

function Leak({ target, pull }: { target: TargetScheme; pull: number }): JSX.Element {
  const found = targetEncoded(target, pull);
  return (
    <>
      <p className="hint">{tr(`Erreur sur ${SALES.test.length} ventes nouvelles et sur les ${SALES.train.length} d’entraînement. Plus la barre est courte, mieux c’est.`,
        `Error on ${SALES.test.length} new sales and on the ${SALES.train.length} training ones. The shorter the bar, the better.`)}</p>
      <PairBars label={tr("L’erreur du modèle et celle d’une réponse constante", "The model’s error and that of a constant answer")} names={[tr("modèle", "model"), tr("constante", "constant")]} most={70}
        rows={[[tr("sur les ventes d’entraînement", "on the training sales"), found.train, found.baseline], [tr("sur des ventes nouvelles", "on new sales"), found.test, found.baseline]]} format={k} />
    </>
  );
}

function Challenged({ challenge, knobs }: { challenge: EncodingChallenge; knobs: EncodingKnobs }): JSX.Element {
  if (challenge.id === "order") return <Prices scheme={knobs.scheme} order={knobs.order} />;
  if (challenge.id === "stranger") return <Unseen handling={knobs.handling} />;
  return <Leak target={knobs.target} pull={knobs.pull} />;
}

export default function Encoding(): JSX.Element {
  useDocumentTitle(tr("Atlas — Encodage des variables catégorielles", "Atlas — Categorical encoding"));

  const [part, setPart] = useState<Part>("codes");
  const [scheme, setScheme] = useState<Scheme>(OPENING.scheme);
  const [order, setOrder] = useState<Order>(OPENING.order);
  const [columns, setColumns] = useState<Scheme>(OPENING.columns);
  const [move, setMove] = useState(OPENING.move);
  const [sales, setSales] = useState(OPENING.sales);
  const [pull, setPull] = useState(OPENING.pull);
  const [target, setTarget] = useState<TargetScheme>(OPENING.target);
  const [pullTarget, setPullTarget] = useState(OPENING.pullTarget);
  const [broken, setBroken] = useState(() => untouched(ENCODING_CHALLENGES));

  const result = () => {
    if (part === "codes") {
      const t = trial(scheme, order);
      return (
        <ResultCard wide headline={[tr("Erreur sur 600 ventes nouvelles", "Error on 600 new sales"), k(t.test)]}
          reading={encodingReading({ scheme, order, test: t.test, noise: NOISE })}
          figures={[[tr("Le hasard seul", "Chance alone"), k(NOISE)], [tr("Erreur sur les ventes d’entraînement", "Error on the training sales"), k(t.train)], [tr("Colonnes écrites", "Columns written"), String(t.columns)]]} />
      );
    }
    if (part === "columns") {
      const t = trial(columns, order);
      return (
        <ResultCard wide headline={[tr("Colonnes indépendantes", "Independent columns"), tr(`${t.rank} sur ${t.columns}`, `${t.rank} of ${t.columns}`)]}
          reading={columnsReading({ scheme: columns, rank: t.rank, columns: t.columns })}
          figures={[[tr("Erreur sur 600 ventes nouvelles", "Error on 600 new sales"), k(t.test)], [tr("Prix donné à « Centre »", `Price given to “${hood("Centre")}”`), k(t.predicted[2])]]} />
      );
    }
    if (part === "rare") {
      const r = rareEstimates(sales, pull);
      return (
        <ResultCard wide headline={[tr("Écart d’un tirage à l’autre", "Spread from one draw to the next"), k(r.spread)]}
          reading={rareReading({ n: sales, pull, bias: r.bias, spread: r.spread })}
          figures={[[tr("Prix réel du quartier", "True price of the neighborhood"), k(r.truth)], [tr("Estimation moyenne des trente tirages", "Average estimate of the thirty draws"), k(r.truth + r.bias)],
            [tr("Erreur d’une estimation, au total", "Error of one estimate, overall"), k(r.rmse)]]} />
      );
    }
    const e = targetEncoded(target, pullTarget);
    return (
      <ResultCard wide headline={[tr("Erreur sur des ventes nouvelles", "Error on new sales"), k(e.test)]}
        reading={leakReading({ scheme: target, train: e.train, test: e.test, baseline: e.baseline })}
        figures={[[tr("Erreur sur les ventes d’entraînement", "Error on the training sales"), k(e.train)], [tr("Réponse constante", "Constant answer"), k(e.baseline)],
          [tr("Part de la réponse constante", "Share of the constant answer"), percent(e.test / e.baseline)]]} />
    );
  };

  const chart = () => {
    if (part === "codes") return <Prices scheme={scheme} order={order} />;
    if (part === "columns") {
      const t = trial(columns, order);
      return (
        <>
          <p className="hint">{tr("Les six quartiers tels que le modèle les reçoit : une ligne par quartier, une colonne par nombre, puis les coefficients qu’il a trouvés.", "The six neighborhoods as the model receives them: one row per neighborhood, one column per number, then the coefficients it found.")}</p>
          <DesignTable result={t} scheme={columns} order={order} move={move} label={tr("Les colonnes de chaque quartier et les coefficients ajustés", "The columns of each neighborhood and the fitted coefficients")} />
        </>
      );
    }
    if (part === "rare") {
      const r = rareEstimates(sales, pull);
      return (
        <>
          <p className="hint">{tr(`Chaque point est l’estimation du prix de « ${CATEGORIES[RARE]} » faite sur d’autres ventes : ${DRAWS} tirages. Trait vert : le prix réel. Triangle : la moyenne des tirages.`,
            `Each dot is the estimate of the price of “${hood(CATEGORIES[RARE])}” made on other sales: ${DRAWS} draws. Green line: the true price. Triangle: the mean of the draws.`)}</p>
          <RareStrip estimates={r.estimates} label={tr(`Les ${DRAWS} estimations du prix de ${CATEGORIES[RARE]}, autour de son prix réel`, `The ${DRAWS} estimates of the price of ${hood(CATEGORIES[RARE])}, around its true price`)} />
        </>
      );
    }
    return <Leak target={target} pull={pullTarget} />;
  };

  const controls = () => {
    if (part === "codes") {
      return (
        <>
          <Choice question={SCHEME_Q} value={scheme} options={CODE_SCHEMES} onChange={setScheme} />
          {scheme === "codes" && <Choice question={ORDER_Q} value={order} options={ORDER_OPTIONS} onChange={setOrder} />}
        </>
      );
    }
    if (part === "columns") {
      return (
        <>
          <Choice question={COLUMNS_Q} value={columns} options={COLUMN_SCHEMES} onChange={setColumns} />
          {columns === "trap" && <Slider question={MOVE_Q} value={move} output={k(move)} min={0} max={200} step={20} ends={[tr("rien", "nothing"), k(200)]} onChange={setMove} />}
        </>
      );
    }
    if (part === "rare") {
      return (
        <>
          <Slider question={SALES_Q} value={sales} output={String(sales)} min={1} max={40} ends={[tr("une seule", "only one"), tr("quarante", "forty")]} onChange={setSales} />
          <Slider question={PULL_Q} value={pull} output={String(pull)} min={0} max={20} ends={NOT_AT_ALL} onChange={setPull} />
        </>
      );
    }
    return (
      <>
        <Choice question={TARGET_Q} value={target} options={TARGET_OPTIONS} onChange={setTarget} />
        {target !== "naive" && <Slider question={PULL_Q} value={pullTarget} output={String(pullTarget)} min={0} max={20} ends={NOT_AT_ALL} onChange={setPullTarget} />}
      </>
    );
  };

  const onehot = trial("onehot");
  const drop = trial("drop");
  const centre = CATEGORIES.indexOf("Centre");

  return (
    <ThreeMoments to="/encodage-categories" title={tr("Encodage des variables catégorielles", "Categorical encoding")}
      lead={tr("Un modèle ne lit que des nombres. Écrivez un quartier en un nombre ou en colonnes, voyez ce que chaque écriture lui permet de dire, et ce qui casse avec un quartier jamais vu ou presque unique.",
        "A model reads only numbers. Write a neighborhood as a number or as columns, see what each way of writing lets it say, and what breaks with a neighborhood never seen or almost unique.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={ENCODING_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            if (challenge.id === "order") {
              return (
                <>
                  <Choice question={SCHEME_Q} value={knobs.scheme} options={ALL_SCHEMES} onChange={(next) => set({ scheme: next })} />
                  {knobs.scheme === "codes" && <Choice question={ORDER_Q} value={knobs.order} options={ORDER_OPTIONS} onChange={(next) => set({ order: next })} />}
                </>
              );
            }
            if (challenge.id === "stranger") return <Choice question={HANDLING_Q} value={knobs.handling} options={HANDLING_OPTIONS} onChange={(next) => set({ handling: next })} />;
            return (
              <>
                <Choice question={TARGET_Q} value={knobs.target} options={TARGET_OPTIONS} onChange={(next) => set({ target: next })} />
                {knobs.target !== "naive" && <Slider question={PULL_Q} value={knobs.pull} output={String(knobs.pull)} min={0} max={20} ends={NOT_AT_ALL} onChange={(next) => set({ pull: next })} />}
              </>
            );
          }} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "Un modèle ne lit que des nombres : une catégorie s’écrit en nombres, et la façon de l’écrire décide de ce que le modèle peut dire.",
            "Numéroter les catégories (0, 1, 2…) leur invente un ordre et des écarts, sauf quand la catégorie est vraiment ordonnée (taille S, M, L). Sinon, une colonne par catégorie : une seule vaut 1.",
            "Avec une constante, une colonne par catégorie de trop répète la constante : on laisse de côté une catégorie, la référence. Les prédictions ne changent pas ; ce sont les coefficients qui perdent leur sens.",
            "Une catégorie jamais vue, une catégorie rare : prévoir leur place avant (une catégorie « autre », le prix moyen), et regrouper les rares plutôt que laisser une estimation tirée sur deux ventes.",
            "Écrire une catégorie par la moyenne de la cible exige de la calculer sans la ligne qu’elle décrit, sinon le modèle retrouve la réponse au lieu de l’apprendre.",
          ], [
            "A model reads only numbers: a category is written in numbers, and how you write it decides what the model can say.",
            "Numbering the categories (0, 1, 2…) invents an order and gaps for them, unless the category is truly ordered (size S, M, L). Otherwise, one column per category: exactly one is 1.",
            "With an intercept, one column per category is one too many and repeats the intercept: you leave one category out, the reference. The predictions do not change; it is the coefficients that lose their meaning.",
            "A category never seen, a rare category: plan for them ahead of time (an “other” category, the average price), and group the rare ones rather than leave an estimate drawn from two sales.",
            "Writing a category by the mean of the target requires computing it without the row it describes, otherwise the model finds the answer instead of learning it.",
          ])}
          source={tr(
            <>Source : Introduction to Machine Learning, séance 1 (étape 3b : un secteur à K valeurs devient K colonnes binaires ; une case vide est une catégorie « aucune »), séances 4 et 5 pour les catégories écrites en colonnes avant la régression logistique et le réseau. Les codes numérotés, le piège des variables indicatrices, le quartier jamais vu, le regroupement des rares, la moyenne de la cible et les trois défis vont au-delà des diapositives. Ventes simulées, calculs en JavaScript dans votre navigateur. Voir aussi{" "}
              <Link to="/mise-a-l-echelle">la mise à l’échelle</Link> · <Link to="/regression-logistique">la régression logistique</Link> · <Link to="/ridge">la régression ridge</Link></>,
            <>Source: Introduction to Machine Learning, session 1 (step 3b: a sector with K values becomes K binary columns; an empty cell is a “none” category), sessions 4 and 5 for the categories written as columns before logistic regression and the network. The numbered codes, the dummy variable trap, the never-seen neighborhood, the grouping of the rare ones, the target mean and the three challenges go beyond the slides. Simulated sales, computed in JavaScript in your browser. See also{" "}
              <Link to="/mise-a-l-echelle">feature scaling</Link> · <Link to="/regression-logistique">logistic regression</Link> · <Link to="/ridge">ridge regression</Link></>)}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("« Centre », « Gare », « Île » ne sont pas des nombres. Pour qu’un modèle les lise, il faut les écrire en nombres, et chaque écriture dit au modèle quelque chose de différent.",
              `“${hood("Centre")}”, “${hood("Gare")}”, “${hood("Île")}” are not numbers. For a model to read them, they have to be written as numbers, and each way of writing tells the model something different.`)}</p>
            <p>{tr("Un numéro par quartier lui dit que « Gare » (3) est plus que « Centre » (2), et de la même distance que « Île » est de « Gare ». Une colonne par quartier ne lui dit rien de tel : chaque quartier a son propre prix, sans ordre.",
              `A number per neighborhood tells it that “${hood("Gare")}” (3) is more than “${hood("Centre")}” (2), by the same distance as “${hood("Île")}” is from “${hood("Gare")}”. A column per neighborhood tells it nothing of the kind: each neighborhood has its own price, with no order.`)}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <p>{tr(`Avec une colonne par quartier, le prix donné à « Centre » est son coefficient. Avec une constante et une colonne de moins, c’est la constante plus son coefficient, la constante étant le prix du quartier laissé de côté (« ${CATEGORIES[0]} »).`,
              `With one column per neighborhood, the price given to “${hood("Centre")}” is its coefficient. With an intercept and one column fewer, it is the intercept plus its coefficient, the intercept being the price of the neighborhood left out (“${hood(CATEGORIES[0])}”).`)}</p>
            <div className="formula panel">
              <Term expr={tr(<>β<sub>Centre</sub></>, <>β<sub>{hood("Centre")}</sub></>)} name={tr("le coefficient, une colonne par quartier", "the coefficient, one column per neighborhood")} value={k(onehot.beta[centre])} color={CORAL} />
              <span>=</span>
              <Term expr={<>β<sub>0</sub></>} name={tr("la constante, quartier laissé de côté", "the intercept, neighborhood left out")} value={k(drop.beta[0])} color={SKY} />
              <span>+</span>
              <Term expr={tr(<>β<sub>Centre</sub></>, <>β<sub>{hood("Centre")}</sub></>)} name={tr("l’écart avec ce quartier", "the gap from that neighborhood")} value={k(drop.beta[centre])} color={AMBER} />
              <span>=</span>
              <Term expr={<>ŷ</>} name={tr("le prix donné à « Centre »", `the price given to “${hood("Centre")}”`)} value={k(drop.beta[0] + drop.beta[centre])} color={MINT} />
            </div>
          </section>
          <section>
            <h2>{tr("Plusieurs écritures", "Several ways of writing")}</h2>
            <p>{tr(`Les mêmes ventes d’entraînement, le même modèle de droite, six quartiers écrits de six façons. L’erreur est mesurée sur 600 ventes nouvelles ; le hasard seul en coûte ${k(NOISE)}.`,
              `The same training sales, the same line model, six neighborhoods written six ways. The error is measured on 600 new sales; chance alone costs ${k(NOISE)}.`)}</p>
            <div className="panel hand">
              <table aria-label={tr("L’erreur selon l’écriture du quartier", "The error by way of writing the neighborhood")}>
                <thead>
                  <tr>
                    <th scope="col">{tr("Écriture", "Way of writing")}</th><th scope="col">{tr("colonnes", "columns")}</th>
                    <th scope="col">{tr("indépendantes", "independent")}</th><th scope="col">{tr("erreur", "error")}</th>
                  </tr>
                </thead>
                <tbody>
                  {([
                    [tr("un nombre, ordre alphabétique", "one number, alphabetical order"), "codes", "alphabetical"],
                    [tr("un nombre, ordre au hasard", "one number, random order"), "codes", "shuffled"],
                    [tr("un nombre, du moins cher au plus cher", "one number, cheapest to most expensive"), "codes", "price"],
                    [tr("une colonne par quartier", "one column per neighborhood"), "onehot", "alphabetical"],
                    [tr("une colonne de moins et une constante", "one column fewer and an intercept"), "drop", "alphabetical"],
                    [tr("toutes les colonnes et une constante", "all the columns and an intercept"), "trap", "alphabetical"],
                  ] as const).map(([name, s, o]) => {
                    const t = trial(s, o);
                    return <tr key={name}><th scope="row">{name}</th><td>{t.columns}</td><td>{t.rank}</td><td>{k(t.test)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            <p>{tr(`Les prix réels moyens des quartiers sont ${CATEGORIES.map((name, i) => `${name} ${k(MEANS[i])}`).join(", ")} : ils ne montent pas avec l’ordre alphabétique, et une droite sur les numéros ne peut pas les suivre. Rangés du moins cher au plus cher, les numéros les suivent presque, au prix d’avoir utilisé les prix à prédire pour choisir l’ordre.`,
              `The true mean prices of the neighborhoods are ${CATEGORIES.map((name, i) => `${hood(name)} ${k(MEANS[i])}`).join(", ")}: they do not rise with the alphabetical order, and a line on the numbers cannot follow them. Ordered from cheapest to most expensive, the numbers almost follow them, at the cost of having used the prices to predict in order to choose the order.`)}</p>
          </section>
          <section>
            <h2>{tr("Un quartier jamais vu", "A neighborhood never seen")}</h2>
            <p>{tr(`Quand le quartier « ${CATEGORIES[UNSEEN]} » n’a aucune vente d’entraînement, il faut décider à l’avance ce que le modèle répond.`,
              `When the neighborhood “${hood(CATEGORIES[UNSEEN])}” has no training sale, you have to decide in advance what the model answers.`)}</p>
            <div className="panel hand">
              <table aria-label={tr("Ce que le modèle répond pour un quartier jamais vu", "What the model answers for a neighborhood never seen")}>
                <thead><tr><th scope="col">{tr("Réponse", "Answer")}</th><th scope="col">{tr("prix annoncé", "price announced")}</th><th scope="col">{tr("erreur", "error")}</th></tr></thead>
                <tbody>
                  {HANDLINGS.map((h) => {
                    const u = unseenTrial(h);
                    return <tr key={h}><th scope="row">{HANDLING_OPTIONS.find(([id]) => id === h)![1]}</th><td>{k(u.said)}</td><td>{k(u.error)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            <p>{tr("Des zéros partout valent un prix de zéro. Le quartier de référence donne le prix d’un quartier qui n’a rien à voir. Le prix moyen est une réponse que l’on peut défendre : elle se trompe, mais sans absurdité.",
              "Zeros everywhere amount to a price of zero. The reference neighborhood gives the price of a neighborhood that has nothing to do with it. The average price is an answer you can defend: it is wrong, but not absurd.")}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("Le piège des variables indicatrices. Toutes les colonnes et une constante : les colonnes s’additionnent en la constante, il y a une infinité de coefficients pour les mêmes prix, et aucun n’a de sens pris seul. On retire une colonne, ou la constante.",
              "The dummy variable trap. All the columns and an intercept: the columns add up to the intercept, there are infinitely many coefficients for the same prices, and none makes sense taken alone. You drop one column, or the intercept.")}</p>
            <p>{tr("Un ordre qu’on invente. Numéroter ne convient qu’à une catégorie ordonnée. Les méthodes à arbres s’en accommodent mieux, parce qu’elles coupent sur les valeurs sans supposer d’écarts réguliers.",
              "An order you invent. Numbering suits only an ordered category. Tree methods cope better, because they split on values without assuming regular gaps.")}</p>
            <p>{tr("Les catégories rares. Estimer le prix d’un quartier sur deux ventes donne un nombre qui change beaucoup d’un échantillon à l’autre. Le rapprocher de la moyenne générale le calme, au prix d’un biais ; regrouper les rares dans « autre » est plus simple encore.",
              "Rare categories. Estimating a neighborhood’s price from two sales gives a number that changes a lot from one sample to another. Pulling it toward the overall mean calms it, at the cost of some bias; grouping the rare ones into “other” is simpler still.")}</p>
            <p>{tr("La moyenne de la cible. Écrire chaque commune par le prix moyen de ses ventes semble donner une colonne très informative ; si la vente est dans sa propre moyenne, le modèle y retrouve la réponse. On calcule la moyenne sans la vente (par parts), ou on la rapproche de la moyenne générale.",
              "The target mean. Writing each town by the mean price of its sales seems to give a very informative column; if the sale is in its own mean, the model finds the answer there. You compute the mean without the sale (by folds), or pull it toward the overall mean.")}</p>
            <p>{tr("L’écriture est apprise sur l’entraînement, comme la mise à l’échelle : les colonnes, les moyennes et les quartiers connus font partie du modèle.",
              "The way of writing is learned on the training set, like feature scaling: the columns, the means and the known neighborhoods are part of the model.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
