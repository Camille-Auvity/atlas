import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { AffinityPlane, MapPlot, TwinMaps } from "../components/lab/tsneCharts";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import {
  EVERY, ITERATIONS, NEAR, OPENING, PLANE, SHAPES, TSNE_CHALLENGES, trialRun, unfoldRun, UNFOLD, versusRun,
  type Shape, type TsneChallenge, type TsneKnobs,
} from "../lib/challenges/tsne";
import { affinities, EXAGGERATED } from "../lib/demos/tsne";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { bellReading, mapReading, unfoldReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { TsneLesson } from "./tsne/Lesson";
import { TsneMemo } from "./tsne/Memo";
import { groupColour, heard, percent, PLANE_D2, typicalWidth } from "./tsne/settings";
import { Origins } from "./tsne/views";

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

const PERPLEXITY = tr("Quelle perplexité demander ?", "Which perplexity to ask for?");
const STOP = tr("Combien d’itérations laisser tourner ?", "How many iterations to let run?");
const DRAW = tr("Quel tirage de départ ?", "Which starting draw?");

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
    <FicheLayers to="/t-sne" title="t-SNE" minutes={20}
      lead={tr("Dessiner sur une feuille des observations à dix variables, en tâchant de garder chacune auprès de ses voisines. Le reste, la carte ne le promet pas.", "Drawing observations with ten features on a sheet of paper, trying to keep each one next to its neighbors. The rest, the map does not promise.")}
      goals={[
        tr("dire ce que fait la perplexité : combien de voisins comptent pour chaque point ;", "say what perplexity does: how many neighbors count for each point;"),
        tr("expliquer pourquoi la carte doit se déplier jusqu’au bout, et ce qu’elle garde mieux que la PCA ;", "explain why the map has to unfold all the way, and what it keeps better than PCA;"),
        tr("savoir ce qu’on ne lit pas sur une carte : tailles, distances entre groupes, axes.", "know what you cannot read on a map: sizes, distances between groups, axes."),
      ]}
      needs={[{ to: "/acp", name: tr("Analyse en composantes (PCA)", "Principal component analysis (PCA)") }]}
      lesson={(go) => <TsneLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()}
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
      challenges={() => (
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
      memo={() => <TsneMemo />} />
  );
}
