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
import { fr } from "../lib/format";
import { bellReading, mapReading, unfoldReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "bell", name: "Qui est voisin de qui" }, { id: "unfold", name: "La carte se déplie" }, { id: "versus", name: "Face à la PCA" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  bell: "Chaque point donne un poids aux autres, selon une cloche centrée sur lui. La perplexité dit combien de voisins comptent. Touchez un point du plan.",
  unfold: "Cinq groupes décrits par dix variables. La carte part au hasard, puis chaque point est attiré par ses voisins et repoussé par les autres.",
  versus: "Les mêmes observations, aplaties de deux façons. La PCA garde les directions les plus étalées ; t-SNE garde les voisins.",
};
const SHAPE_OPTIONS: [Shape, string][] = [["ten", "Dix groupes"], ["ball", "Boule creuse"], ["chain", "Groupes alignés"]];
const SHAPE_NOTES: Record<Shape, string> = {
  ten: "Dix groupes décrits par dix variables.",
  ball: "Trois variables : une boule de points au centre d’une sphère creuse.",
  chain: "Cinq groupes décrits par dix variables, alignés dans l’ordre de leurs numéros.",
};

const percent = (v: number) => `${fr(v * 100, 0)} %`;
const tenth = (v: number) => `${fr(v * 100, 1)} %`;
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

const PERPLEXITY = "Quelle perplexité demander ?";
const STOP = "Combien d’itérations laisser tourner ?";
const DRAW = "Quel tirage de départ ?";

function Origins(): JSX.Element {
  return <p className="muted small-text">Une couleur par groupe d’origine, que t-SNE ne connaît pas. La carte n’a ni axes ni unités : elle est recadrée à sa taille.</p>;
}

/** The map of a broken run. */
function Challenged({ challenge, knobs }: { challenge: TsneChallenge; knobs: TsneKnobs }): JSX.Element {
  const { cloud, map } = trialRun(challenge.id, knobs);
  return (
    <>
      <MapPlot map={map} colour={groupColour(cloud.truth)} groups={challenge.id === "order" ? cloud.truth : undefined} label="La carte obtenue avec ces réglages" />
      <Origins />
      {challenge.id === "pieces" && <p className="muted small-text">Les paquets sont comptés sur la carte elle-même, par DBSCAN.</p>}
      {challenge.id === "order" && <p className="muted small-text">Au départ, les groupes 1 à 5 sont alignés dans cet ordre, à égale distance.</p>}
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
        <ResultCard wide headline={["Largeur de sa cloche (σ)", fr(sigma, 3)]} reading={bellReading({ sigma, typical, perplexity: bell })}
          figures={[["Poids de son plus proche voisin", percent(heaviest)], ["Voisins qui font 90 % du poids", String(heard(weights))], ["Largeur typique", fr(typical, 3)]]} />
      );
    }
    if (part === "unfold") {
      const frame = unfoldRun(unfold).frames[player.step - 1];
      return (
        <ResultCard wide headline={["Écart restant (KL)", fr(frame.kl, 2)]} reading={unfoldReading({ step, last: ITERATIONS, early: EXAGGERATED })}
          figures={[["Itération", String(step)], [`Voisins gardés (sur ${NEAR})`, percent(frame.kept)]]} />
      );
    }
    const run = versusRun(shape, versus);
    const orders: [string, string][] = run.order ? [["Ordre des groupes, t-SNE", fr(run.order.tsne, 2)], ["Ordre des groupes, PCA", fr(run.order.pca, 2)]] : [];
    return (
      <ResultCard wide headline={["Voisins gardés par t-SNE", percent(run.kept.tsne)]} reading={mapReading({ shape, order: run.order?.tsne ?? null })}
        figures={[["Gardés par la PCA", percent(run.kept.pca)], ...orders]} />
    );
  };

  const chart = () => {
    if (part === "bell") {
      return (
        <>
          <AffinityPlane points={PLANE.points} weights={weights} at={looked} sigma={sigma} onSelect={setLooked}
            label="Les observations, selon le poids que leur donne le point regardé" />
          <p className="muted small-text">En encre (la couleur du texte), le point regardé ; le cercle s’étend à deux largeurs de sa cloche (2σ). Plus un voisin est gros, plus il pèse.</p>
        </>
      );
    }
    if (part === "unfold") {
      return (
        <>
          <MapPlot map={unfoldRun(unfold).frames[player.step - 1].points} colour={groupColour(UNFOLD.truth)} label="La carte en train de se déplier" />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={`${step} sur ${ITERATIONS}`} />
          <Origins />
        </>
      );
    }
    const run = versusRun(shape, versus);
    return (
      <>
        <TwinMaps maps={[{ title: "t-SNE", map: run.tsne }, { title: "PCA, deux premières composantes", map: run.pca }]} colour={groupColour(run.cloud.truth)}
          groups={shape === "chain" ? SHAPES.chain.truth : undefined} label="Les mêmes observations sur la carte de t-SNE et sur celle de la PCA" />
        <p className="muted small-text">{SHAPE_NOTES[shape]}</p>
        <Origins />
      </>
    );
  };

  return (
    <ThreeMoments to="/t-sne" title="t-SNE"
      lead="Dessiner sur une feuille des observations à dix variables, en tâchant de garder chacune auprès de ses voisines. Le reste, la carte ne le promet pas."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "bell" ? (
            <>
              <Slider question="Quel point regarder ?" value={looked + 1} min={1} max={PLANE.points.length} onChange={(n) => setLooked(n - 1)} />
              <Slider question="Combien de voisins un point doit-il écouter (perplexité) ?" value={bell} min={2} max={30} ends={["quelques-uns", "beaucoup"]} onChange={setBell} />
            </>
          ) : part === "unfold" ? (
            <Slider question="Combien de voisins écoute chaque point de la carte (perplexité) ?" value={unfold} min={2} max={50} ends={["quelques-uns", "beaucoup"]} onChange={setUnfold} />
          ) : (
            <>
              <Choice question="Quelles observations aplatir ?" value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
              <Slider question="Quelle perplexité essayer face à la PCA ?" value={versus} min={2} max={50} ends={["voisinage étroit", "voisinage large"]} onChange={setVersus} />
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
                <Slider question={PERPLEXITY} value={knobs.perplexity} min={2} max={50} ends={["quelques voisins", "beaucoup"]} onChange={(next) => set({ perplexity: next })} />
              )}
              {challenge.offers.includes("iterations") && (
                <Slider question={STOP} value={knobs.iterations} min={EVERY} max={ITERATIONS} step={EVERY} ends={["très tôt", "jusqu’au bout"]} onChange={(next) => set({ iterations: next })} />
              )}
              {challenge.offers.includes("seed") && (
                <Slider question={DRAW} value={knobs.seed} min={1} max={6} ends={["premier", "sixième"]} onChange={(next) => set({ seed: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "t-SNE dessine une carte où les voisins restent voisins ; il ne cherche pas à garder les grandes distances.",
            "La perplexité règle le nombre de voisins qui comptent : trop faible, les groupes se brisent ; plus forte, la disposition d’ensemble tient mieux.",
            "La descente doit aller assez loin : les groupes ne se déplient qu’une fois l’exagération levée.",
            "Ni la taille des groupes, ni l’espace qui les sépare, ni les axes ne se lisent sans précaution.",
          ]}
          source={<>Au-delà des diapositives : la séance 6 d’Introduction to Machine Learning traite la PCA et les autoencodeurs, pas t-SNE. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/acp">Voir aussi la PCA</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Placer des invités sur un plan de table : impossible de respecter toutes les distances, alors on veille à ce que chacun soit assis près de ses proches.</p>
            <p>La PCA projette les observations sur les directions les plus étalées. t-SNE déplace des points sur une feuille jusqu’à ce que les voisinages y ressemblent à ceux du départ.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>p<sub>j|i</sub> ∝ exp(−‖x<sub>i</sub> − x<sub>j</sub>‖² / 2σ<sub>i</sub>²)</>} name="le poids donné à un voisin au départ" value={`σ = ${fr(sigma, 3)}`} color={MINT} />
              <span>,</span>
              <Term expr={<>q<sub>ij</sub> ∝ (1 + ‖y<sub>i</sub> − y<sub>j</sub>‖²)<sup>−1</sup></>} name="le poids lu sur la carte" value="courbe de Student" color={AMBER} />
              <span>,</span>
              <Term expr={<>KL = Σ p<sub>ij</sub> log(p<sub>ij</sub> / q<sub>ij</sub>)</>} name="l’écart que la carte réduit" value={`perplexité ${bell}`} color={SKY} />
            </div>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Un point a trois voisins, aux distances 1, 2 et 3. Avec une cloche de largeur σ = 1, chacun reçoit exp(−d² / 2), puis les poids sont ramenés à un total de 100 %. Sur la carte, la même opération part de 1 / (1 + d²).</p>
            <div className="panel hand">
              <table className="fit" aria-label="Le calcul à la main">
                <thead><tr><th scope="col">voisin</th><th scope="col">distance</th><th scope="col">poids au départ</th><th scope="col">poids sur la carte</th></tr></thead>
                <tbody>
                  {HAND.map((d, i) => <tr key={d}><th scope="row">{"ABC"[i]}</th><td>{d}</td><td>{tenth(HAND_BELL[i])}</td><td>{tenth(HAND_MAP[i])}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>Ces poids de départ ont une perplexité de {fr(HAND_PERPLEXITY, 2)} : à peine deux voisins comptent. La courbe de la carte tombe moins vite : un voisin lointain doit y être placé bien plus loin pour peser aussi peu.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Un groupe serré et un groupe étalé peuvent occuper la même place sur la carte, puisque chaque cloche s’adapte à son entourage. L’espace vide entre deux groupes ne dit pas à quel point ils diffèrent.</p>
            <p>t-SNE ne fournit pas de formule : pour placer une nouvelle observation, il faut recalculer la carte. Essayez plusieurs perplexités et plusieurs tirages avant de croire un dessin.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
