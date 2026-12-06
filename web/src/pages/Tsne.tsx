import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { AffinityPlane, MapPlot, TwinMaps } from "../components/lab/tsneCharts";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, GROUP_COLORS, MINT, SKY } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  EVERY, ITERATIONS, NEAR, OPENING, PLANE, SHAPES, TSNE_CHALLENGES, trialRun, unfoldRun, UNFOLD, versusRun,
  type Shape, type TsneChallenge, type TsneKnobs,
} from "../lib/challenges/tsne";
import { affinities, EXAGGERATED, squaredDistances } from "../lib/demos/tsne";
import { num, percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { bellReading, mapReading, unfoldReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "bell", name: tr("Qui est voisin de qui", "Who is whose neighbor") },
  { id: "unfold", name: tr("La carte se déplie", "The map unfolds") },
  { id: "versus", name: tr("Face à la PCA", "Versus PCA") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  bell: tr(
    "Chaque point donne un poids aux autres, selon une cloche centrée sur lui. La perplexité dit combien de voisins comptent. Touchez un point du plan.",
    "Each point gives the others a weight, following a bell centered on it. Perplexity says how many neighbors count. Touch a point of the plane.",
  ),
  unfold: tr(
    "Cinq groupes décrits par dix variables. La carte part au hasard, puis chaque point est attiré par ses voisins et repoussé par les autres.",
    "Five groups described by ten features. The map starts at random, then each point is pulled toward its neighbors and pushed away from the others.",
  ),
  versus: tr(
    "Les mêmes observations, aplaties de deux façons. La PCA garde les directions les plus étalées ; t-SNE garde les voisins.",
    "The same observations, flattened two ways. PCA keeps the most spread-out directions; t-SNE keeps the neighbors.",
  ),
};
const SHAPE_OPTIONS: [Shape, string][] = [["ten", tr("Dix groupes", "Ten groups")], ["ball", tr("Boule creuse", "Hollow ball")], ["chain", tr("Groupes alignés", "Aligned groups")]];
const SHAPE_NOTES: Record<Shape, string> = {
  ten: tr("Dix groupes décrits par dix variables.", "Ten groups described by ten features."),
  ball: tr("Trois variables : une boule de points au centre d’une sphère creuse.", "Three features: a ball of points at the center of a hollow sphere."),
  chain: tr("Cinq groupes décrits par dix variables, alignés dans l’ordre de leurs numéros.", "Five groups described by ten features, lined up in the order of their numbers."),
};

const percent = (v: number) => percentOf(v);
const tenth = (v: number) => percentOf(v, 1);
const groupColour = (truth: number[]) => (i: number) => GROUP_COLORS[truth[i] % GROUP_COLORS.length];

const PLANE_D2 = squaredDistances(PLANE.points);

/** The width of each point's bell at a perplexity, for the typical one to be told. */
function typicalWidth(perplexity: number): number {
  const widths = PLANE.points.map((_, i) => affinities(PLANE_D2, i, perplexity).sigma).sort((a, b) => a - b);
  return widths[Math.floor(widths.length / 2)];
}

/** How many neighbours, the heaviest first, make up nine tenths of the weights. */
function heard(weights: number[]): number {
  let sum = 0;
  return [...weights].sort((a, b) => b - a).findIndex((w) => (sum += w) >= 0.9) + 1;
}

/** Three neighbours on a line, weighed by hand in the course sheet with a bell of width 1. */
const HAND = [1, 2, 3];
const normed = (v: number[]) => v.map((x) => x / v.reduce((a, b) => a + b, 0));
const HAND_BELL = normed(HAND.map((d) => Math.exp(-(d * d) / 2)));
const HAND_MAP = normed(HAND.map((d) => 1 / (1 + d * d)));
const HAND_PERPLEXITY = 2 ** -HAND_BELL.reduce((t, p) => t + p * Math.log2(p), 0);

const PERPLEXITY = tr("Quelle perplexité demander ?", "Which perplexity to ask for?");
const STOP = tr("Combien d’itérations laisser tourner ?", "How many iterations to let run?");
const DRAW = tr("Quel tirage de départ ?", "Which starting draw?");

function Origins(): JSX.Element {
  return <p className="muted small-text">{tr("Une couleur par groupe d’origine, que t-SNE ne connaît pas. La carte n’a ni axes ni unités : elle est recadrée à sa taille.", "One color per original group, which t-SNE does not know. The map has no axes or units: it is rescaled to fit.")}</p>;
}

/** The map of a broken run. */
function Challenged({ challenge, knobs }: { challenge: TsneChallenge; knobs: TsneKnobs }): JSX.Element {
  const { cloud, map } = trialRun(challenge.id, knobs);
  return (
    <>
      <MapPlot map={map} colour={groupColour(cloud.truth)} groups={challenge.id === "order" ? cloud.truth : undefined} label={tr("La carte obtenue avec ces réglages", "The map obtained with these settings")} />
      <Origins />
      {challenge.id === "pieces" && <p className="muted small-text">{tr("Les paquets sont comptés sur la carte elle-même, par DBSCAN.", "The clumps are counted on the map itself, by DBSCAN.")}</p>}
      {challenge.id === "order" && <p className="muted small-text">{tr("Au départ, les groupes 1 à 5 sont alignés dans cet ordre, à égale distance.", "At the start, groups 1 to 5 are lined up in that order, at equal distances.")}</p>}
    </>
  );
}

export default function Tsne(): JSX.Element {
  useDocumentTitle("Atlas — t-SNE");

  const [part, setPart] = useState<Part>("bell");
  const [looked, setLooked] = useState(OPENING.point);
  const [bell, setBell] = useState(OPENING.bell);
  const [unfold, setUnfold] = useState(OPENING.unfold);
  const [shape, setShape] = useState<Shape>("ten");
  const [versus, setVersus] = useState(OPENING.versus);
  const [broken, setBroken] = useState(() => untouched(TSNE_CHALLENGES));

  const { p: weights, sigma } = affinities(PLANE_D2, looked, bell);
  const heaviest = Math.max(...weights);

  const last = ITERATIONS / EVERY + 1;
  const player = useStepper(last, last, 120);
  const step = (player.step - 1) * EVERY;

  const result = () => {
    if (part === "bell") {
      const typical = typicalWidth(bell);
      return (
        <ResultCard wide headline={[tr("Largeur de sa cloche (σ)", "Width of its bell (σ)"), num(sigma, 3)]} reading={bellReading({ sigma, typical, perplexity: bell })}
          figures={[
            [tr("Poids de son plus proche voisin", "Weight of its nearest neighbor"), percent(heaviest)],
            [tr("Voisins qui font 90 % du poids", "Neighbors making up 90% of the weight"), String(heard(weights))],
            [tr("Largeur typique", "Typical width"), num(typical, 3)],
          ]} />
      );
    }
    if (part === "unfold") {
      const frame = unfoldRun(unfold).frames[player.step - 1];
      return (
        <ResultCard wide headline={[tr("Écart restant (KL)", "Remaining gap (KL)"), num(frame.kl, 2)]} reading={unfoldReading({ step, last: ITERATIONS, early: EXAGGERATED })}
          figures={[[tr("Itération", "Iteration"), String(step)], [tr(`Voisins gardés (sur ${NEAR})`, `Neighbors kept (out of ${NEAR})`), percent(frame.kept)]]} />
      );
    }
    const run = versusRun(shape, versus);
    const orders: [string, string][] = run.order ? [[tr("Ordre des groupes, t-SNE", "Group order, t-SNE"), num(run.order.tsne, 2)], [tr("Ordre des groupes, PCA", "Group order, PCA"), num(run.order.pca, 2)]] : [];
    return (
      <ResultCard wide headline={[tr("Voisins gardés par t-SNE", "Neighbors kept by t-SNE"), percent(run.kept.tsne)]} reading={mapReading({ shape, order: run.order?.tsne ?? null })}
        figures={[[tr("Gardés par la PCA", "Kept by PCA"), percent(run.kept.pca)], ...orders]} />
    );
  };

  const chart = () => {
    if (part === "bell") {
      return (
        <>
          <AffinityPlane points={PLANE.points} weights={weights} at={looked} sigma={sigma} onSelect={setLooked}
            label={tr("Les observations, selon le poids que leur donne le point regardé", "The observations, by the weight the point being looked at gives them")} />
          <p className="muted small-text">{tr("En encre (la couleur du texte), le point regardé ; le cercle s’étend à deux largeurs de sa cloche (2σ). Plus un voisin est gros, plus il pèse.", "In ink (the text color), the point being looked at; the circle extends to two widths of its bell (2σ). The bigger a neighbor, the more it weighs.")}</p>
        </>
      );
    }
    if (part === "unfold") {
      return (
        <>
          <MapPlot map={unfoldRun(unfold).frames[player.step - 1].points} colour={groupColour(UNFOLD.truth)} label={tr("La carte en train de se déplier", "The map unfolding")} />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`${step} sur ${ITERATIONS}`, `${step} of ${ITERATIONS}`)} />
          <Origins />
        </>
      );
    }
    const run = versusRun(shape, versus);
    return (
      <>
        <TwinMaps maps={[{ title: "t-SNE", map: run.tsne }, { title: tr("PCA, deux premières composantes", "PCA, first two components"), map: run.pca }]} colour={groupColour(run.cloud.truth)}
          groups={shape === "chain" ? SHAPES.chain.truth : undefined} label={tr("Les mêmes observations sur la carte de t-SNE et sur celle de la PCA", "The same observations on the t-SNE map and on the PCA map")} />
        <p className="muted small-text">{SHAPE_NOTES[shape]}</p>
        <Origins />
      </>
    );
  };

  return (
    <ThreeMoments to="/t-sne" title="t-SNE"
      lead={tr("Dessiner sur une feuille des observations à dix variables, en tâchant de garder chacune auprès de ses voisines. Le reste, la carte ne le promet pas.", "Drawing observations with ten features on a sheet of paper, trying to keep each one next to its neighbors. The rest, the map does not promise.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "bell" ? (
            <>
              <Slider question={tr("Quel point regarder ?", "Which point to look at?")} value={looked + 1} min={1} max={PLANE.points.length} onChange={(n) => setLooked(n - 1)} />
              <Slider question={tr("Combien de voisins un point doit-il écouter (perplexité) ?", "How many neighbors should a point listen to (perplexity)?")} value={bell} min={2} max={30} ends={[tr("quelques-uns", "a few"), tr("beaucoup", "many")]} onChange={setBell} />
            </>
          ) : part === "unfold" ? (
            <Slider question={tr("Combien de voisins écoute chaque point de la carte (perplexité) ?", "How many neighbors does each point of the map listen to (perplexity)?")} value={unfold} min={2} max={50} ends={[tr("quelques-uns", "a few"), tr("beaucoup", "many")]} onChange={setUnfold} />
          ) : (
            <>
              <Choice question={tr("Quelles observations aplatir ?", "Which observations to flatten?")} value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
              <Slider question={tr("Quelle perplexité essayer face à la PCA ?", "Which perplexity to try against PCA?")} value={versus} min={2} max={50} ends={[tr("voisinage étroit", "narrow neighborhood"), tr("voisinage large", "wide neighborhood")]} onChange={setVersus} />
            </>
          )}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={TSNE_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("perplexity") && (
                <Slider question={PERPLEXITY} value={knobs.perplexity} min={2} max={50} ends={[tr("quelques voisins", "a few neighbors"), tr("beaucoup", "many")]} onChange={(next) => set({ perplexity: next })} />
              )}
              {challenge.offers.includes("iterations") && (
                <Slider question={STOP} value={knobs.iterations} min={EVERY} max={ITERATIONS} step={EVERY} ends={[tr("très tôt", "very early"), tr("jusqu’au bout", "to the end")]} onChange={(next) => set({ iterations: next })} />
              )}
              {challenge.offers.includes("seed") && (
                <Slider question={DRAW} value={knobs.seed} min={1} max={6} ends={[tr("premier", "first"), tr("sixième", "sixth")]} onChange={(next) => set({ seed: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "t-SNE dessine une carte où les voisins restent voisins ; il ne cherche pas à garder les grandes distances.",
            "La perplexité règle le nombre de voisins qui comptent : trop faible, les groupes se brisent ; plus forte, la disposition d’ensemble tient mieux.",
            "La descente doit aller assez loin : les groupes ne se déplient qu’une fois l’exagération levée.",
            "Ni la taille des groupes, ni l’espace qui les sépare, ni les axes ne se lisent sans précaution.",
          ], [
            "t-SNE draws a map where neighbors stay neighbors; it does not try to keep large distances.",
            "Perplexity sets how many neighbors count: too low, and the groups break up; higher, and the overall layout holds up better.",
            "The descent has to go far enough: the groups only unfold once the exaggeration is lifted.",
            "Neither the size of the groups, nor the space between them, nor the axes can be read without care.",
          ])}
          source={tr(<>Au-delà des diapositives : la séance 6 d’Introduction to Machine Learning traite la PCA et les autoencodeurs, pas t-SNE. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/acp">Voir aussi la PCA</Link></>,
          <>Beyond the slides: session 6 of Introduction to Machine Learning covers PCA and autoencoders, not t-SNE. Simulated data, computed in JavaScript in your browser.{" "}
            <Link to="/acp">See also PCA</Link></>)}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Placer des invités sur un plan de table : impossible de respecter toutes les distances, alors on veille à ce que chacun soit assis près de ses proches.", "Seating guests at a dinner table: it is impossible to respect every distance, so you make sure each one sits near their friends.")}</p>
            <p>{tr("La PCA projette les observations sur les directions les plus étalées. t-SNE déplace des points sur une feuille jusqu’à ce que les voisinages y ressemblent à ceux du départ.", "PCA projects the observations onto the most spread-out directions. t-SNE moves points around on a sheet until the neighborhoods there look like those at the start.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>p<sub>j|i</sub> ∝ exp(−‖x<sub>i</sub> − x<sub>j</sub>‖² / 2σ<sub>i</sub>²)</>} name={tr("le poids donné à un voisin au départ", "the weight given to a neighbor at the start")} value={`σ = ${num(sigma, 3)}`} color={MINT} />
              <span>,</span>
              <Term expr={<>q<sub>ij</sub> ∝ (1 + ‖y<sub>i</sub> − y<sub>j</sub>‖²)<sup>−1</sup></>} name={tr("le poids lu sur la carte", "the weight read on the map")} value={tr("courbe de Student", "Student curve")} color={AMBER} />
              <span>,</span>
              <Term expr={<>KL = Σ p<sub>ij</sub> log(p<sub>ij</sub> / q<sub>ij</sub>)</>} name={tr("l’écart que la carte réduit", "the gap the map reduces")} value={tr(`perplexité ${bell}`, `perplexity ${bell}`)} color={SKY} />
            </div>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr("Un point a trois voisins, aux distances 1, 2 et 3. Avec une cloche de largeur σ = 1, chacun reçoit exp(−d² / 2), puis les poids sont ramenés à un total de 100 %. Sur la carte, la même opération part de 1 / (1 + d²).", "A point has three neighbors, at distances 1, 2 and 3. With a bell of width σ = 1, each gets exp(−d² / 2), then the weights are scaled to a total of 100%. On the map, the same operation starts from 1 / (1 + d²).")}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Le calcul à la main", "The calculation by hand")}>
                <thead><tr><th scope="col">{tr("voisin", "neighbor")}</th><th scope="col">distance</th><th scope="col">{tr("poids au départ", "weight at the start")}</th><th scope="col">{tr("poids sur la carte", "weight on the map")}</th></tr></thead>
                <tbody>
                  {HAND.map((d, i) => <tr key={d}><th scope="row">{"ABC"[i]}</th><td>{d}</td><td>{tenth(HAND_BELL[i])}</td><td>{tenth(HAND_MAP[i])}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>{tr(`Ces poids de départ ont une perplexité de ${num(HAND_PERPLEXITY, 2)} : à peine deux voisins comptent. La courbe de la carte tombe moins vite : un voisin lointain doit y être placé bien plus loin pour peser aussi peu.`, `These starting weights have a perplexity of ${num(HAND_PERPLEXITY, 2)}: barely two neighbors count. The curve of the map falls off more slowly: a distant neighbor has to be placed much farther away there to weigh as little.`)}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("Un groupe serré et un groupe étalé peuvent occuper la même place sur la carte, puisque chaque cloche s’adapte à son entourage. L’espace vide entre deux groupes ne dit pas à quel point ils diffèrent.", "A tight group and a spread-out group can take up the same room on the map, since each bell adapts to its surroundings. The empty space between two groups does not say how different they are.")}</p>
            <p>{tr("t-SNE ne fournit pas de formule : pour placer une nouvelle observation, il faut recalculer la carte. Essayez plusieurs perplexités et plusieurs tirages avant de croire un dessin.", "t-SNE provides no formula: to place a new observation, you have to recompute the map. Try several perplexities and several draws before trusting a picture.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
