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
import { fr } from "../lib/format";
import { boundaryReading, farReading, MODEL_NAMES, pairReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "shape", name: "La forme de chaque modèle" }, { id: "pair", name: "Deux modèles côte à côte" }, { id: "far", name: "Loin des données" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  shape: "Les mêmes 200 clients, six modèles. Choisissez la vraie règle qui les a produits, puis un modèle, et regardez la forme qu’il trace.",
  pair: "Deux modèles apprennent sur les mêmes clients. Leurs erreurs peuvent se ressembler : voyez si leurs réponses se ressemblent aussi.",
  far: "Arrêtez les clients d’entraînement avant le bord droit du carré, et regardez ce que le modèle y répond quand même.",
};

const WORLD = "Quelle est la vraie règle ?";
const MODEL = "Quel modèle apprend ?";
const FIRST = "Quel est le premier modèle ?";
const SECOND = "Quel est le second ?";
const LIMIT = "Jusqu’où vont les données ?";
const CURVE_Q = "Quelles colonnes donner à la régression ?";
const AXES_Q = "Quelles colonnes l’arbre regarde-t-il ?";
const DEPTH_Q = "Combien de questions de suite l’arbre peut-il poser ?";
const COLLECT_Q = `Combien de clients recueillir au-delà de x₁ = ${fr(BEND_EDGE, 2)} ?`;

const WORLD_NAMES: Record<World, string> = { diagonal: "une diagonale", disk: "un disque", blocks: "des blocs" };
const WORLD_OPTIONS: [World, string][] = WORLD_IDS.map((w) => [w, WORLD_NAMES[w]]);
const MODEL_OPTIONS: [Model, string][] = MODELS.map((m) => [m, MODEL_NAMES[m]]);
const CURVE_OPTIONS: [Curve, string][] = [["plain", "x₁ et x₂"], ["product", "avec leur produit"], ["squares", "avec leurs carrés"]];
const AXES_OPTIONS: [Axes, string][] = [["plain", "x₁ et x₂"], ["turned", "x₂ − x₁ et x₁ + x₂"]];
const COLLECT_OPTIONS: [number, string][] = COLLECTED.map((n) => [n, n ? String(n) : "aucun"]);

const SHAPES: Record<Model, [shape: string, course: string]> = {
  line: ["une droite", "séance 2"],
  knn: ["une ligne dentelée, sans forme imposée", "séance 1"],
  tree: ["des marches parallèles aux axes", "séance 4"],
  forest: ["des marches plus fines, moyennées", "séance 4"],
  kernel: ["une courbe lisse", "cité en séance 1"],
  net: ["des morceaux droits mis bout à bout (ReLU)", "séance 5"],
};

const OPENING = { world: "disk" as World, model: "tree" as Model, first: "forest" as Model, second: "kernel" as Model, limit: 2 };

const percent = (v: number) => `${fr(v * 100, 1)} %`;
const tests = (world: World) => testRows(world).length.toLocaleString("fr-FR");

function Shape({ world, model }: { world: World; model: Model }): JSX.Element {
  const run = fitted(world, model);
  return (
    <>
      <p className="hint">La vraie règle dessine {WORLD_NAMES[world]}, avec du hasard en plus. La couleur du fond est la réponse du modèle.</p>
      <BoundaryMap field={run.field} rows={run.rows} label={`Les ${CLIENTS} clients d’entraînement et la frontière : ${MODEL_NAMES[model]}`} />
      <BoundaryLegend />
      <div className="boundary-six" role="group" aria-label="Les six modèles sur les mêmes clients">
        {MODELS.map((m) => (
          <figure key={m} className={m === model ? "on" : undefined}>
            <BoundaryMap small field={fitted(world, m).field} rows={run.rows} label={`La frontière : ${MODEL_NAMES[m]}`} />
            <figcaption>{MODEL_NAMES[m]} · {percent(fitted(world, m).error)}{oneAnswer(fitted(world, m).field) ? " · aucune frontière" : ""}</figcaption>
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
      <p className="hint">{limit < 1 ? "À droite du trait, aucun client d’entraînement : le modèle répond quand même." : "Les clients d’entraînement couvrent tout le carré."}</p>
      <BoundaryMap field={run.field} rows={run.rows} label={`Les ${CLIENTS} clients d’entraînement et la frontière : ${MODEL_NAMES[model]}`}
        edge={limit < 1 ? { at: limit, name: "personne ici" } : undefined} />
      <BoundaryLegend zone={limit < 1 ? "limite des clients d’entraînement" : undefined} />
    </>
  );
}

function Challenged({ challenge, knobs }: { challenge: BoundaryChallenge; knobs: BoundaryKnobs }): JSX.Element {
  const found = challenge.id === "curve" ? curved(knobs.columns) : challenge.id === "stairs" ? stairs(knobs.axes, knobs.depth) : unseen(knobs.model, knobs.collected);
  const name = challenge.id === "curve" ? "régression logistique" : challenge.id === "stairs" ? "arbre" : MODEL_NAMES[knobs.model];
  return (
    <>
      <BoundaryMap field={found.field} rows={found.rows} label={`${found.rows.length} clients et la frontière : ${name}`}
        edge={challenge.id === "unseen" ? { at: BEND_EDGE, name: "zone nouvelle" } : undefined} />
      <BoundaryLegend zone={challenge.id === "unseen" ? "début de la zone nouvelle" : undefined} />
    </>
  );
}

export default function Boundaries(): JSX.Element {
  useDocumentTitle("Atlas — Frontières de décision");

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
        <ResultCard wide headline={[`Erreur sur ${tests(world)} clients de test`, percent(run.error)]}
          reading={boundaryReading({ model, error: run.error, best: bestError(world), train: run.train, alone: oneAnswer(run.field) })}
          figures={[
            [`Sur ses ${CLIENTS} clients d’entraînement`, percent(run.train)],
            ["La vraie règle, sur les mêmes tests", percent(bestError(world))],
          ]} />
      );
    }
    if (part === "pair") {
      const pair = compared(world, first, second);
      const names = [MODEL_NAMES[first], MODEL_NAMES[second]];
      return (
        <ResultCard wide headline={["Clients de test jugés différemment", percent(pair.apart)]}
          reading={pairReading({ a: first, b: second, ...pair })}
          figures={[
            [`Erreur, ${names[0]}`, percent(pair.errors[0])],
            ...(first === second ? [] : [[`Erreur, ${names[1]}`, percent(pair.errors[1])] as [string, string]]),
            ...(pair.clients ? [[`Quand ils diffèrent, a raison : ${names[0]}`, percent(pair.firstRight)] as [string, string]] : []),
          ]} />
      );
    }
    const run = fitted(world, model, limit);
    const best = bestBeyond(world, limit);
    return (
      <ResultCard wide headline={["Erreur là où il n’a vu personne", run.far === undefined ? "—" : percent(run.far)]}
        reading={farReading({ limit, far: run.far, best })}
        figures={[
          ["Erreur là où il a des clients", percent(run.near)],
          ["La vraie règle, là où il n’a vu personne", best === undefined ? "—" : percent(best)],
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
      {part === "far" && <Slider question={LIMIT} value={at} output={limit < 1 ? `x₁ = ${fr(limit, 1)}` : "partout"} min={0} max={LIMITS.length - 1} ends={[`jusqu’à ${fr(LIMITS[0], 1)}`, "partout"]} onChange={setAt} />}
    </>
  );

  const [b0, b1, b2] = fitted("diagonal", "line").line!;

  return (
    <ThreeMoments to="/frontieres-de-decision" title="Frontières de décision"
      lead="Six modèles apprennent les mêmes clients, et chacun découpe le plan avec les formes qu’il sait tracer. Comparez leurs frontières, leurs désaccords, et ce qu’ils affirment là où ils n’ont rien vu."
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
                  <Slider question={DEPTH_Q} value={knobs.depth} min={1} max={8} ends={["une", "huit"]} onChange={(next) => set({ depth: next })} />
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
          retain={[
            "La frontière de décision est la ligne où le modèle hésite : d’un côté il répond oui, de l’autre non.",
            "Sa forme vient du modèle et des colonnes : une droite, des marches, une courbe. Des carrés ou des différences ajoutés aux colonnes changent ce qu’il peut tracer.",
            "Deux modèles à la même erreur peuvent juger différemment plus d’une centaine de clients sur 2 000 : comparez aussi leurs réponses.",
            "Là où il n’y a aucune donnée, la frontière n’est qu’un prolongement de la forme du modèle. Seules des observations peuvent le corriger.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 1 (modèles paramétriques ou non, flexibilité), séance 2 (modèle linéaire dans ses paramètres, seuil de décision), séance 4 (rectangles, escalier, absence d’extrapolation), séance 5 (réseaux). Le SVM à noyau n’est que cité en séance 1. Les trois règles simulées, les comparaisons côte à côte, les colonnes tournées et les trois défis vont au-delà des diapositives. Calculs en JavaScript dans votre navigateur. Voir aussi{" "}
            <Link to="/regression-logistique">la régression logistique</Link> · <Link to="/k-plus-proches-voisins">les plus proches voisins</Link> · <Link to="/arbre-de-decision">l’arbre</Link> · <Link to="/foret-aleatoire">la forêt</Link> · <Link to="/svm">le SVM</Link> · <Link to="/reseau-de-neurones">le réseau de neurones</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Un classifieur découpe l’espace des variables : d’un côté il répond « défaut », de l’autre « remboursé ». La frontière est la ligne où il hésite, là où la probabilité qu’il estime atteint le seuil, ici 50 %.</p>
            <p>Il ne peut dessiner que ce que sa forme permet. Un modèle paramétrique fixe cette forme à l’avance ; un modèle non paramétrique la tire des données, et en demande beaucoup.</p>
          </section>
          <section>
            <h2>La frontière d’une droite, en direct</h2>
            <p>La régression logistique hésite quand β₀ + β₁x₁ + β₂x₂ = 0. Sur les clients rangés autour de la diagonale :</p>
            <div className="formula panel">
              <Term expr={<>β₀</>} name="la constante" value={fr(b0, 3)} color={AMBER} />
              <span>,</span>
              <Term expr={<>β₁</>} name="le poids de x₁" value={fr(b1, 3)} color={SKY} />
              <span>,</span>
              <Term expr={<>β₂</>} name="le poids de x₂" value={fr(b2, 3)} color={CORAL} />
            </div>
            <p>Soit la droite x₂ = {fr(-b0 / b2, 3)} + {fr(-b1 / b2, 3)} · x₁. La vraie frontière est x₂ = x₁.</p>
            <p>Linéaire dans ses paramètres, pas forcément dans les variables : la séance 2 permet les logarithmes, les carrés et les produits. La frontière est alors droite pour ces nouvelles colonnes, et courbe sur le plan d’origine.</p>
          </section>
          <section>
            <h2>Six modèles, six formes</h2>
            <div className="panel hand">
              <table aria-label="Six modèles, six formes">
                <thead><tr><th scope="col">Modèle</th><th scope="col">la forme qu’il trace</th><th scope="col">dans le cours</th></tr></thead>
                <tbody>{MODELS.map((m) => <tr key={m}><th scope="row">{MODEL_NAMES[m]}</th><td>{SHAPES[m][0]}</td><td>{SHAPES[m][1]}</td></tr>)}</tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>L’erreur de test, règle par règle</h2>
            <p>{CLIENTS} clients d’entraînement, {tests("disk")} de test, un seul tirage : avec un autre, des modèles proches peuvent changer de rang. Aucun n’est premier sur les trois règles.</p>
            <div className="panel hand">
              <table aria-label="L’erreur de test, règle par règle">
                <thead><tr><th scope="col">Modèle</th>{WORLD_IDS.map((w) => <th key={w} scope="col">{WORLD_NAMES[w]}</th>)}</tr></thead>
                <tbody>
                  {MODELS.map((m) => <tr key={m}><th scope="row">{MODEL_NAMES[m]}</th>{WORLD_IDS.map((w) => <td key={w}>{percent(fitted(w, m).error)}</td>)}</tr>)}
                  <tr><th scope="row">la vraie règle</th>{WORLD_IDS.map((w) => <td key={w}>{percent(bestError(w))}</td>)}</tr>
                </tbody>
              </table>
            </div>
            <p>La dernière ligne n’est pas nulle : les clients gardent une part de hasard qu’aucun modèle ne peut prévoir.</p>
            <p>Réglages : 15 voisins ; un arbre de profondeur 4 ; une forêt de 100 arbres ; un SVM à noyau gaussien ; un réseau de deux couches de 8 neurones.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Comparer les seules erreurs. Sur le disque, la forêt et le SVM ont la même, et jugent pourtant {compared("disk", "forest", "kernel").clients} clients différemment.</p>
            <p>Croire un modèle loin de ses données. La séance 4 le dit de l’arbre, qui répète sa dernière feuille ; en finance, c’est un régime de taux ou de volatilité jamais observé.</p>
            <p>Oublier le seuil. La frontière dessinée ici est à 50 %. Refuser dès 22 %, comme en séance 2, en trace une autre.</p>
            <p>Oublier les dimensions. Avec deux variables on voit la frontière. Avec cinquante, on ne la voit plus, et les « voisins » ne sont plus proches : la séance 1 parle de fléau de la dimension.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
