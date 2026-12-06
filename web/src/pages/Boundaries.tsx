import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { BoundaryLegend, BoundaryMap, PairMap } from "../components/lab/boundaryCharts";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, SKY } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { BOUNDARY_CHALLENGES, type BoundaryChallenge, type BoundaryKnobs } from "../lib/challenges/boundaries";
import type { World } from "../lib/demos/cart";
import {
  BEND_EDGE, bestBeyond, bestError, CLIENTS, COLLECTED, compared, curved, fitted, LIMITS, MODELS, oneAnswer, stairs, testRows, unseen, WORLD_IDS,
  type Axes, type Curve, type Model,
} from "../lib/demos/boundaries";
import { num, percentOf } from "../lib/format";
import { boundaryReading, farReading, MODEL_NAMES, pairReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LOCALE, tr } from "../lib/i18n";

const PARTS = [
  { id: "shape", name: tr("La forme de chaque modèle", "The shape of each model") },
  { id: "pair", name: tr("Deux modèles côte à côte", "Two models side by side") },
  { id: "far", name: tr("Loin des données", "Far from the data") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  shape: tr("Les mêmes 200 clients, six modèles. Choisissez la vraie règle qui les a produits, puis un modèle, et regardez la forme qu’il trace.", "The same 200 clients, six models. Pick the true rule that produced them, then a model, and look at the shape it draws."),
  pair: tr("Deux modèles apprennent sur les mêmes clients. Leurs erreurs peuvent se ressembler : voyez si leurs réponses se ressemblent aussi.", "Two models learn from the same clients. Their errors may look alike: see whether their answers look alike too."),
  far: tr("Arrêtez les clients d’entraînement avant le bord droit du carré, et regardez ce que le modèle y répond quand même.", "Stop the training clients before the right edge of the square, and see what the model answers there anyway."),
};

const WORLD = tr("Quelle est la vraie règle ?", "What is the true rule?");
const MODEL = tr("Quel modèle apprend ?", "Which model learns?");
const FIRST = tr("Quel est le premier modèle ?", "What is the first model?");
const SECOND = tr("Quel est le second ?", "What is the second?");
const LIMIT = tr("Jusqu’où vont les données ?", "How far do the data go?");
const CURVE_Q = tr("Quelles colonnes donner à la régression ?", "Which columns should the regression get?");
const AXES_Q = tr("Quelles colonnes l’arbre regarde-t-il ?", "Which columns does the tree look at?");
const DEPTH_Q = tr("Combien de questions de suite l’arbre peut-il poser ?", "How many questions in a row can the tree ask?");
const COLLECT_Q = tr(`Combien de clients recueillir au-delà de x₁ = ${num(BEND_EDGE, 2)} ?`, `How many clients to collect beyond x₁ = ${num(BEND_EDGE, 2)}?`);

const WORLD_NAMES: Record<World, string> = { diagonal: tr("une diagonale", "a diagonal"), disk: tr("un disque", "a disk"), blocks: tr("des blocs", "blocks") };
const WORLD_OPTIONS: [World, string][] = WORLD_IDS.map((w) => [w, WORLD_NAMES[w]]);
const MODEL_OPTIONS: [Model, string][] = MODELS.map((m) => [m, MODEL_NAMES[m]]);
const CURVE_OPTIONS: [Curve, string][] = [["plain", tr("x₁ et x₂", "x₁ and x₂")], ["product", tr("avec leur produit", "with their product")], ["squares", tr("avec leurs carrés", "with their squares")]];
const AXES_OPTIONS: [Axes, string][] = [["plain", tr("x₁ et x₂", "x₁ and x₂")], ["turned", tr("x₂ − x₁ et x₁ + x₂", "x₂ − x₁ and x₁ + x₂")]];
const COLLECT_OPTIONS: [number, string][] = COLLECTED.map((n) => [n, n ? String(n) : tr("aucun", "none")]);

const SHAPES: Record<Model, [shape: string, course: string]> = {
  line: [tr("une droite", "a straight line"), tr("séance 2", "session 2")],
  knn: [tr("une ligne dentelée, sans forme imposée", "a jagged line, with no imposed shape"), tr("séance 1", "session 1")],
  tree: [tr("des marches parallèles aux axes", "steps parallel to the axes"), tr("séance 4", "session 4")],
  forest: [tr("des marches plus fines, moyennées", "finer steps, averaged"), tr("séance 4", "session 4")],
  kernel: [tr("une courbe lisse", "a smooth curve"), tr("cité en séance 1", "mentioned in session 1")],
  net: [tr("des morceaux droits mis bout à bout (ReLU)", "straight pieces laid end to end (ReLU)"), tr("séance 5", "session 5")],
};

const OPENING = { world: "disk" as World, model: "tree" as Model, first: "forest" as Model, second: "kernel" as Model, limit: 2 };

const percent = (v: number) => percentOf(v, 1);
const tests = (world: World) => testRows(world).length.toLocaleString(LOCALE);

function Shape({ world, model }: { world: World; model: Model }): JSX.Element {
  const run = fitted(world, model);
  return (
    <>
      <p className="hint">{tr(<>La vraie règle dessine {WORLD_NAMES[world]}, avec du hasard en plus. La couleur du fond est la réponse du modèle.</>, <>The true rule draws {WORLD_NAMES[world]}, with some randomness on top. The background color is the model’s answer.</>)}</p>
      <BoundaryMap field={run.field} rows={run.rows} label={tr(`Les ${CLIENTS} clients d’entraînement et la frontière : ${MODEL_NAMES[model]}`, `The ${CLIENTS} training clients and the boundary: ${MODEL_NAMES[model]}`)} />
      <BoundaryLegend />
      <div className="boundary-six" role="group" aria-label={tr("Les six modèles sur les mêmes clients", "The six models on the same clients")}>
        {MODELS.map((m) => (
          <figure key={m} className={m === model ? "on" : undefined}>
            <BoundaryMap small field={fitted(world, m).field} rows={run.rows} label={tr(`La frontière : ${MODEL_NAMES[m]}`, `The boundary: ${MODEL_NAMES[m]}`)} />
            <figcaption>{MODEL_NAMES[m]} · {percent(fitted(world, m).error)}{oneAnswer(fitted(world, m).field) ? tr(" · aucune frontière", " · no boundary") : ""}</figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}

function Far({ world, model, limit }: { world: World; model: Model; limit: number }): JSX.Element {
  const run = fitted(world, model, limit);
  return (
    <>
      <p className="hint">{limit < 1 ? tr("À droite du trait, aucun client d’entraînement : le modèle répond quand même.", "To the right of the line, no training client: the model answers anyway.") : tr("Les clients d’entraînement couvrent tout le carré.", "The training clients cover the whole square.")}</p>
      <BoundaryMap field={run.field} rows={run.rows} label={tr(`Les ${CLIENTS} clients d’entraînement et la frontière : ${MODEL_NAMES[model]}`, `The ${CLIENTS} training clients and the boundary: ${MODEL_NAMES[model]}`)}
        edge={limit < 1 ? { at: limit, name: tr("personne ici", "nobody here") } : undefined} />
      <BoundaryLegend zone={limit < 1 ? tr("limite des clients d’entraînement", "edge of the training clients") : undefined} />
    </>
  );
}

function Challenged({ challenge, knobs }: { challenge: BoundaryChallenge; knobs: BoundaryKnobs }): JSX.Element {
  const found = challenge.id === "curve" ? curved(knobs.columns) : challenge.id === "stairs" ? stairs(knobs.axes, knobs.depth) : unseen(knobs.model, knobs.collected);
  const name = challenge.id === "curve" ? tr("régression logistique", "logistic regression") : challenge.id === "stairs" ? tr("arbre", "tree") : MODEL_NAMES[knobs.model];
  return (
    <>
      <BoundaryMap field={found.field} rows={found.rows} label={tr(`${found.rows.length} clients et la frontière : ${name}`, `${found.rows.length} clients and the boundary: ${name}`)}
        edge={challenge.id === "unseen" ? { at: BEND_EDGE, name: tr("zone nouvelle", "new zone") } : undefined} />
      <BoundaryLegend zone={challenge.id === "unseen" ? tr("début de la zone nouvelle", "start of the new zone") : undefined} />
    </>
  );
}

export default function Boundaries(): JSX.Element {
  useDocumentTitle(tr("Atlas — Frontières de décision", "Atlas — Decision boundaries"));

  const [part, setPart] = useState<Part>("shape");
  const [world, setWorld] = useState<World>(OPENING.world);
  const [model, setModel] = useState<Model>(OPENING.model);
  const [first, setFirst] = useState<Model>(OPENING.first);
  const [second, setSecond] = useState<Model>(OPENING.second);
  const [at, setAt] = useState(OPENING.limit);
  const [broken, setBroken] = useState(() => untouched(BOUNDARY_CHALLENGES));

  const limit = LIMITS[at];

  const result = () => {
    if (part === "shape") {
      const run = fitted(world, model);
      return (
        <ResultCard wide headline={[tr(`Erreur sur ${tests(world)} clients de test`, `Error on ${tests(world)} test clients`), percent(run.error)]}
          reading={boundaryReading({ model, error: run.error, best: bestError(world), train: run.train, alone: oneAnswer(run.field) })}
          figures={[
            [tr(`Sur ses ${CLIENTS} clients d’entraînement`, `On its ${CLIENTS} training clients`), percent(run.train)],
            [tr("La vraie règle, sur les mêmes tests", "The true rule, on the same tests"), percent(bestError(world))],
          ]} />
      );
    }
    if (part === "pair") {
      const pair = compared(world, first, second);
      const names = [MODEL_NAMES[first], MODEL_NAMES[second]];
      return (
        <ResultCard wide headline={[tr("Clients de test jugés différemment", "Test clients judged differently"), percent(pair.apart)]}
          reading={pairReading({ a: first, b: second, ...pair })}
          figures={[
            [tr(`Erreur, ${names[0]}`, `Error, ${names[0]}`), percent(pair.errors[0])],
            ...(first === second ? [] : [[tr(`Erreur, ${names[1]}`, `Error, ${names[1]}`), percent(pair.errors[1])] as [string, string]]),
            ...(pair.clients ? [[tr(`Quand ils diffèrent, a raison : ${names[0]}`, `When they differ, right: ${names[0]}`), percent(pair.firstRight)] as [string, string]] : []),
          ]} />
      );
    }
    const run = fitted(world, model, limit);
    const best = bestBeyond(world, limit);
    return (
      <ResultCard wide headline={[tr("Erreur là où il n’a vu personne", "Error where it has seen nobody"), run.far === undefined ? "—" : percent(run.far)]}
        reading={farReading({ limit, far: run.far, best })}
        figures={[
          [tr("Erreur là où il a des clients", "Error where it has clients"), percent(run.near)],
          [tr("La vraie règle, là où il n’a vu personne", "The true rule, where it has seen nobody"), best === undefined ? "—" : percent(best)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "shape") return <Shape world={world} model={model} />;
    if (part === "far") return <Far world={world} model={model} limit={limit} />;
    return <PairMap first={fitted(world, first).field} second={fitted(world, second).field} rows={fitted(world, first).rows}
      names={[MODEL_NAMES[first], MODEL_NAMES[second]]} />;
  };

  const controls = () => (
    <>
      <Choice question={WORLD} value={world} options={WORLD_OPTIONS} onChange={setWorld} />
      {part === "pair" ? (
        <>
          <Choice question={FIRST} value={first} options={MODEL_OPTIONS} onChange={setFirst} />
          <Choice question={SECOND} value={second} options={MODEL_OPTIONS} onChange={setSecond} />
        </>
      ) : <Choice question={MODEL} value={model} options={MODEL_OPTIONS} onChange={setModel} />}
      {part === "far" && <Slider question={LIMIT} value={at} output={limit < 1 ? `x₁ = ${num(limit, 1)}` : tr("partout", "everywhere")} min={0} max={LIMITS.length - 1} ends={[tr(`jusqu’à ${num(LIMITS[0], 1)}`, `up to ${num(LIMITS[0], 1)}`), tr("partout", "everywhere")]} onChange={setAt} />}
    </>
  );

  const [b0, b1, b2] = fitted("diagonal", "line").line!;

  return (
    <ThreeMoments to="/frontieres-de-decision" title={tr("Frontières de décision", "Decision boundaries")}
      lead={tr("Six modèles apprennent les mêmes clients, et chacun découpe le plan avec les formes qu’il sait tracer. Comparez leurs frontières, leurs désaccords, et ce qu’ils affirment là où ils n’ont rien vu.", "Six models learn from the same clients, and each cuts the plane with the shapes it knows how to draw. Compare their boundaries, their disagreements, and what they claim where they have seen nothing.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={BOUNDARY_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            if (challenge.id === "curve") return <Choice question={CURVE_Q} value={knobs.columns} options={CURVE_OPTIONS} onChange={(next) => set({ columns: next })} />;
            if (challenge.id === "stairs") {
              return (
                <>
                  <Slider question={DEPTH_Q} value={knobs.depth} min={1} max={8} ends={[tr("une", "one"), tr("huit", "eight")]} onChange={(next) => set({ depth: next })} />
                  <Choice question={AXES_Q} value={knobs.axes} options={AXES_OPTIONS} onChange={(next) => set({ axes: next })} />
                </>
              );
            }
            return (
              <>
                <Choice question={MODEL} value={knobs.model} options={MODEL_OPTIONS} onChange={(next) => set({ model: next })} />
                <Choice question={COLLECT_Q} value={knobs.collected} options={COLLECT_OPTIONS} onChange={(next) => set({ collected: next })} />
              </>
            );
          }} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "La frontière de décision est la ligne où le modèle hésite : d’un côté il répond oui, de l’autre non.",
            "Sa forme vient du modèle et des colonnes : une droite, des marches, une courbe. Des carrés ou des différences ajoutés aux colonnes changent ce qu’il peut tracer.",
            "Deux modèles à la même erreur peuvent juger différemment plus d’une centaine de clients sur 2 000 : comparez aussi leurs réponses.",
            "Là où il n’y a aucune donnée, la frontière n’est qu’un prolongement de la forme du modèle. Seules des observations peuvent le corriger.",
          ], [
            "The decision boundary is the line where the model hesitates: on one side it answers yes, on the other no.",
            "Its shape comes from the model and the columns: a straight line, steps, a curve. Squares or differences added to the columns change what it can draw.",
            "Two models with the same error can judge more than a hundred clients out of 2,000 differently: compare their answers too.",
            "Where there is no data, the boundary is only an extension of the model’s shape. Only observations can correct it.",
          ])}
          source={<>{tr("Source : Introduction to Machine Learning, séance 1 (modèles paramétriques ou non, flexibilité), séance 2 (modèle linéaire dans ses paramètres, seuil de décision), séance 4 (rectangles, escalier, absence d’extrapolation), séance 5 (réseaux). Le SVM à noyau n’est que cité en séance 1. Les trois règles simulées, les comparaisons côte à côte, les colonnes tournées et les trois défis vont au-delà des diapositives. Calculs en JavaScript dans votre navigateur. Voir aussi",
            "Source: Introduction to Machine Learning, session 1 (parametric or not, flexibility), session 2 (model linear in its parameters, decision threshold), session 4 (rectangles, staircase, no extrapolation), session 5 (networks). The kernel SVM is only mentioned in session 1. The three simulated rules, the side-by-side comparisons, the turned columns and the three challenges go beyond the slides. Computed in JavaScript in your browser. See also")}{" "}
            <Link to="/regression-logistique">{tr("la régression logistique", "logistic regression")}</Link> · <Link to="/k-plus-proches-voisins">{tr("les plus proches voisins", "k-nearest neighbors")}</Link> · <Link to="/arbre-de-decision">{tr("l’arbre", "the tree")}</Link> · <Link to="/foret-aleatoire">{tr("la forêt", "the forest")}</Link> · <Link to="/svm">{tr("le SVM", "the SVM")}</Link> · <Link to="/reseau-de-neurones">{tr("le réseau de neurones", "the neural network")}</Link></>}>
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
        </CourseSheet>
      )} />
  );
}
