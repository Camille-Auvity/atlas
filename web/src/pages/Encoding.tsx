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
import { BASE, ENCODING_CHALLENGES, type EncodingChallenge, type EncodingKnobs } from "../lib/challenges/encoding";
import {
  CATEGORIES, DRAWS, HANDLINGS, MEANS, NOISE, RARE, rareEstimates, SALES, targetEncoded, trial, UNSEEN, unseenTrial,
  type Handling, type Order, type Scheme, type TargetScheme,
} from "../lib/demos/encoding";
import { fr } from "../lib/format";
import { columnsReading, encodingReading, leakReading, rareReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "codes", name: "Des codes ou des colonnes" }, { id: "columns", name: "Les colonnes, une à une" },
  { id: "rare", name: "Les quartiers rares" }, { id: "name", name: "Quand le nom est presque unique" },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  codes: "Des ventes de logements dans six quartiers, dont le prix ne dépend que du quartier. Écrivez le quartier en un nombre, ou en une colonne chacun, et voyez ce que le modèle peut en dire.",
  columns: "Une colonne par quartier, avec ou sans constante. Voyez ce que chaque écriture donne au modèle, et ce qui change quand toutes les colonnes y sont.",
  rare: "Le prix d’un quartier où l’on a vendu très peu. Tirez trente fois d’autres ventes, et voyez à quel point l’estimation change.",
  name: "Cent vingt communes, deux ou trois ventes chacune. Écrire la commune par son prix moyen : à quelle condition cela donne-t-il une vraie information ?",
};

const SCHEME_Q = "Comment écrire le quartier ?";
const ORDER_Q = "Dans quel ordre numéroter les quartiers ?";
const COLUMNS_Q = "Quelles colonnes écrire ?";
const MOVE_Q = "De combien déplacer la constante ?";
const SALES_Q = "Combien de ventes dans ce quartier ?";
const PULL_Q = "Rapprocher de la moyenne comme avec combien de ventes ?";
const TARGET_Q = "Avec quelle moyenne écrire la commune ?";
const HANDLING_Q = "Avec quoi écrire un quartier jamais vu ?";

const CODE_SCHEMES: [Scheme, string][] = [["codes", "un nombre par quartier"], ["onehot", "une colonne par quartier"]];
const ALL_SCHEMES: [Scheme, string][] = [["codes", "un nombre par quartier"], ["onehot", "une colonne par quartier"], ["drop", "une colonne de moins et une constante"], ["trap", "toutes les colonnes et une constante"]];
const COLUMN_SCHEMES: [Scheme, string][] = ALL_SCHEMES.slice(1);
const ORDER_OPTIONS: [Order, string][] = [["alphabetical", "alphabétique"], ["price", "du moins cher au plus cher"], ["shuffled", "au hasard"]];
const HANDLING_OPTIONS: [Handling, string][] = [["zeros", "des zéros partout"], ["reference", "le quartier de référence"], ["overall", "le prix moyen de tous"]];
const TARGET_OPTIONS: [TargetScheme, string][] = [["naive", "avec la vente dedans"], ["folds", "sur les autres parts des ventes"], ["smooth", "rapprochée de la moyenne générale"]];

const OPENING = { scheme: BASE.scheme, order: BASE.order, columns: "drop" as Scheme, move: 0, sales: 3, pull: 0, target: BASE.target, pullTarget: 0 };

const k = (v: number) => `${fr(v, 0)} k€`;
const percent = (v: number) => `${fr(v * 100, 0)} %`;

function Prices({ scheme, order }: { scheme: Scheme; order: Order }): JSX.Element {
  const result = trial(scheme, order);
  return (
    <>
      <p className="hint">
        {scheme === "codes"
          ? "Chaque quartier est écrit par un nombre, sous son nom : le modèle trace une droite sur ces nombres. Points : les ventes d’entraînement."
          : "Chaque quartier a sa colonne : le modèle peut donner à chacun son prix. Points : les ventes d’entraînement."}
      </p>
      <NeighbourhoodPrices result={result} scheme={scheme} order={order} label="Les prix des ventes de chaque quartier, et ce que le modèle en dit" />
      <Legend entries={[[SKY, "ventes d’entraînement"], [MINT, "prix moyen réel du quartier"], [CORAL, "ce que dit le modèle"]]} />
    </>
  );
}

function Unseen({ handling }: { handling: Handling }): JSX.Element {
  const found = unseenTrial(handling);
  return (
    <>
      <p className="hint">{`« ${CATEGORIES[UNSEEN]} » n’a aucune vente d’entraînement : le modèle la lit avec ce qu’il sait des autres. Barres : le prix qu’il annonce, puis le prix réel.`}</p>
      <PairBars label={`Le prix annoncé pour ${CATEGORIES[UNSEEN]}, puis le prix réel`} names={["annoncé", "réel"]} most={700}
        rows={[[CATEGORIES[UNSEEN], found.said, found.truth]]} format={k} />
    </>
  );
}

function Leak({ target, pull }: { target: TargetScheme; pull: number }): JSX.Element {
  const found = targetEncoded(target, pull);
  return (
    <>
      <p className="hint">{`Erreur sur ${SALES.test.length} ventes nouvelles et sur les ${SALES.train.length} d’entraînement. Plus la barre est courte, mieux c’est.`}</p>
      <PairBars label="L’erreur du modèle et celle d’une réponse constante" names={["modèle", "constante"]} most={70}
        rows={[["sur les ventes d’entraînement", found.train, found.baseline], ["sur des ventes nouvelles", found.test, found.baseline]]} format={k} />
    </>
  );
}

function Challenged({ challenge, knobs }: { challenge: EncodingChallenge; knobs: EncodingKnobs }): JSX.Element {
  if (challenge.id === "order") return <Prices scheme={knobs.scheme} order={knobs.order} />;
  if (challenge.id === "stranger") return <Unseen handling={knobs.handling} />;
  return <Leak target={knobs.target} pull={knobs.pull} />;
}

export default function Encoding(): JSX.Element {
  useDocumentTitle("Atlas — Encodage des variables catégorielles");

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
        <ResultCard wide headline={["Erreur sur 600 ventes nouvelles", k(t.test)]}
          reading={encodingReading({ scheme, order, test: t.test, noise: NOISE })}
          figures={[["Le hasard seul", k(NOISE)], ["Erreur sur les ventes d’entraînement", k(t.train)], ["Colonnes écrites", String(t.columns)]]} />
      );
    }
    if (part === "columns") {
      const t = trial(columns, order);
      return (
        <ResultCard wide headline={["Colonnes indépendantes", `${t.rank} sur ${t.columns}`]}
          reading={columnsReading({ scheme: columns, rank: t.rank, columns: t.columns })}
          figures={[["Erreur sur 600 ventes nouvelles", k(t.test)], ["Prix donné à « Centre »", k(t.predicted[2])]]} />
      );
    }
    if (part === "rare") {
      const r = rareEstimates(sales, pull);
      return (
        <ResultCard wide headline={["Écart d’un tirage à l’autre", k(r.spread)]}
          reading={rareReading({ n: sales, pull, bias: r.bias, spread: r.spread })}
          figures={[["Prix réel du quartier", k(r.truth)], ["Estimation moyenne des trente tirages", k(r.truth + r.bias)], ["Erreur d’une estimation, au total", k(r.rmse)]]} />
      );
    }
    const e = targetEncoded(target, pullTarget);
    return (
      <ResultCard wide headline={["Erreur sur des ventes nouvelles", k(e.test)]}
        reading={leakReading({ scheme: target, train: e.train, test: e.test, baseline: e.baseline })}
        figures={[["Erreur sur les ventes d’entraînement", k(e.train)], ["Réponse constante", k(e.baseline)], ["Part de la réponse constante", percent(e.test / e.baseline)]]} />
    );
  };

  const chart = () => {
    if (part === "codes") return <Prices scheme={scheme} order={order} />;
    if (part === "columns") {
      const t = trial(columns, order);
      return (
        <>
          <p className="hint">Les six quartiers tels que le modèle les reçoit : une ligne par quartier, une colonne par nombre, puis les coefficients qu’il a trouvés.</p>
          <DesignTable result={t} scheme={columns} order={order} move={move} label="Les colonnes de chaque quartier et les coefficients ajustés" />
        </>
      );
    }
    if (part === "rare") {
      const r = rareEstimates(sales, pull);
      return (
        <>
          <p className="hint">{`Chaque point est l’estimation du prix de « ${CATEGORIES[RARE]} » faite sur d’autres ventes : ${DRAWS} tirages. Trait vert : le prix réel. Triangle : la moyenne des tirages.`}</p>
          <RareStrip estimates={r.estimates} label={`Les ${DRAWS} estimations du prix de ${CATEGORIES[RARE]}, autour de son prix réel`} />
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
          {columns === "trap" && <Slider question={MOVE_Q} value={move} output={k(move)} min={0} max={200} step={20} ends={["rien", "200 k€"]} onChange={setMove} />}
        </>
      );
    }
    if (part === "rare") {
      return (
        <>
          <Slider question={SALES_Q} value={sales} output={String(sales)} min={1} max={40} ends={["une seule", "quarante"]} onChange={setSales} />
          <Slider question={PULL_Q} value={pull} output={String(pull)} min={0} max={20} ends={["pas du tout", "vingt"]} onChange={setPull} />
        </>
      );
    }
    return (
      <>
        <Choice question={TARGET_Q} value={target} options={TARGET_OPTIONS} onChange={setTarget} />
        {target !== "naive" && <Slider question={PULL_Q} value={pullTarget} output={String(pullTarget)} min={0} max={20} ends={["pas du tout", "vingt"]} onChange={setPullTarget} />}
      </>
    );
  };

  const onehot = trial("onehot");
  const drop = trial("drop");
  const centre = CATEGORIES.indexOf("Centre");

  return (
    <ThreeMoments to="/encodage-categories" title="Encodage des variables catégorielles"
      lead="Un modèle ne lit que des nombres. Écrivez un quartier en un nombre ou en colonnes, voyez ce que chaque écriture lui permet de dire, et ce qui casse avec un quartier jamais vu ou presque unique."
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
                {knobs.target !== "naive" && <Slider question={PULL_Q} value={knobs.pull} output={String(knobs.pull)} min={0} max={20} ends={["pas du tout", "vingt"]} onChange={(next) => set({ pull: next })} />}
              </>
            );
          }} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Un modèle ne lit que des nombres : une catégorie s’écrit en nombres, et la façon de l’écrire décide de ce que le modèle peut dire.",
            "Numéroter les catégories (0, 1, 2…) leur invente un ordre et des écarts, sauf quand la catégorie est vraiment ordonnée (taille S, M, L). Sinon, une colonne par catégorie : une seule vaut 1.",
            "Avec une constante, une colonne par catégorie de trop répète la constante : on laisse de côté une catégorie, la référence. Les prédictions ne changent pas ; ce sont les coefficients qui perdent leur sens.",
            "Une catégorie jamais vue, une catégorie rare : prévoir leur place avant (une catégorie « autre », le prix moyen), et regrouper les rares plutôt que laisser une estimation tirée sur deux ventes.",
            "Écrire une catégorie par la moyenne de la cible exige de la calculer sans la ligne qu’elle décrit, sinon le modèle retrouve la réponse au lieu de l’apprendre.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 1 (étape 3b : un secteur à K valeurs devient K colonnes binaires ; une case vide est une catégorie « aucune »), séances 4 et 5 pour les catégories écrites en colonnes avant la régression logistique et le réseau. Les codes numérotés, le piège des variables indicatrices, le quartier jamais vu, le regroupement des rares, la moyenne de la cible et les trois défis vont au-delà des diapositives. Ventes simulées, calculs en JavaScript dans votre navigateur. Voir aussi{" "}
            <Link to="/mise-a-l-echelle">la mise à l’échelle</Link> · <Link to="/regression-logistique">la régression logistique</Link> · <Link to="/ridge">la régression ridge</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>« Centre », « Gare », « Île » ne sont pas des nombres. Pour qu’un modèle les lise, il faut les écrire en nombres, et chaque écriture dit au modèle quelque chose de différent.</p>
            <p>Un numéro par quartier lui dit que « Gare » (3) est plus que « Centre » (2), et de la même distance que « Île » est de « Gare ». Une colonne par quartier ne lui dit rien de tel : chaque quartier a son propre prix, sans ordre.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <p>Avec une colonne par quartier, le prix donné à « Centre » est son coefficient. Avec une constante et une colonne de moins, c’est la constante plus son coefficient, la constante étant le prix du quartier laissé de côté (« {CATEGORIES[0]} »).</p>
            <div className="formula panel">
              <Term expr={<>β<sub>Centre</sub></>} name="le coefficient, une colonne par quartier" value={k(onehot.beta[centre])} color={CORAL} />
              <span>=</span>
              <Term expr={<>β<sub>0</sub></>} name="la constante, quartier laissé de côté" value={k(drop.beta[0])} color={SKY} />
              <span>+</span>
              <Term expr={<>β<sub>Centre</sub></>} name="l’écart avec ce quartier" value={k(drop.beta[centre])} color={AMBER} />
              <span>=</span>
              <Term expr={<>ŷ</>} name="le prix donné à « Centre »" value={k(drop.beta[0] + drop.beta[centre])} color={MINT} />
            </div>
          </section>
          <section>
            <h2>Plusieurs écritures</h2>
            <p>Les mêmes ventes d’entraînement, le même modèle de droite, six quartiers écrits de six façons. L’erreur est mesurée sur 600 ventes nouvelles ; le hasard seul en coûte {k(NOISE)}.</p>
            <div className="panel hand">
              <table aria-label="L’erreur selon l’écriture du quartier">
                <thead><tr><th scope="col">Écriture</th><th scope="col">colonnes</th><th scope="col">indépendantes</th><th scope="col">erreur</th></tr></thead>
                <tbody>
                  {([
                    ["un nombre, ordre alphabétique", "codes", "alphabetical"], ["un nombre, ordre au hasard", "codes", "shuffled"], ["un nombre, du moins cher au plus cher", "codes", "price"],
                    ["une colonne par quartier", "onehot", "alphabetical"], ["une colonne de moins et une constante", "drop", "alphabetical"], ["toutes les colonnes et une constante", "trap", "alphabetical"],
                  ] as const).map(([name, s, o]) => {
                    const t = trial(s, o);
                    return <tr key={name}><th scope="row">{name}</th><td>{t.columns}</td><td>{t.rank}</td><td>{k(t.test)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            <p>Les prix réels moyens des quartiers sont {CATEGORIES.map((name, i) => `${name} ${k(MEANS[i])}`).join(", ")} : ils ne montent pas avec l’ordre alphabétique, et une droite sur les numéros ne peut pas les suivre. Rangés du moins cher au plus cher, les numéros les suivent presque, au prix d’avoir utilisé les prix à prédire pour choisir l’ordre.</p>
          </section>
          <section>
            <h2>Un quartier jamais vu</h2>
            <p>Quand le quartier « {CATEGORIES[UNSEEN]} » n’a aucune vente d’entraînement, il faut décider à l’avance ce que le modèle répond.</p>
            <div className="panel hand">
              <table aria-label="Ce que le modèle répond pour un quartier jamais vu">
                <thead><tr><th scope="col">Réponse</th><th scope="col">prix annoncé</th><th scope="col">erreur</th></tr></thead>
                <tbody>
                  {HANDLINGS.map((h) => {
                    const u = unseenTrial(h);
                    return <tr key={h}><th scope="row">{HANDLING_OPTIONS.find(([id]) => id === h)![1]}</th><td>{k(u.said)}</td><td>{k(u.error)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            <p>Des zéros partout valent un prix de zéro. Le quartier de référence donne le prix d’un quartier qui n’a rien à voir. Le prix moyen est une réponse que l’on peut défendre : elle se trompe, mais sans absurdité.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Le piège des variables indicatrices. Toutes les colonnes et une constante : les colonnes s’additionnent en la constante, il y a une infinité de coefficients pour les mêmes prix, et aucun n’a de sens pris seul. On retire une colonne, ou la constante.</p>
            <p>Un ordre qu’on invente. Numéroter ne convient qu’à une catégorie ordonnée. Les méthodes à arbres s’en accommodent mieux, parce qu’elles coupent sur les valeurs sans supposer d’écarts réguliers.</p>
            <p>Les catégories rares. Estimer le prix d’un quartier sur deux ventes donne un nombre qui change beaucoup d’un échantillon à l’autre. Le rapprocher de la moyenne générale le calme, au prix d’un biais ; regrouper les rares dans « autre » est plus simple encore.</p>
            <p>La moyenne de la cible. Écrire chaque commune par le prix moyen de ses ventes semble donner une colonne très informative ; si la vente est dans sa propre moyenne, le modèle y retrouve la réponse. On calcule la moyenne sans la vente (par parts), ou on la rapproche de la moyenne générale.</p>
            <p>L’écriture est apprise sur l’entraînement, comme la mise à l’échelle : les colonnes, les moyennes et les quartiers connus font partie du modèle.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
