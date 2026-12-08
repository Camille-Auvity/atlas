import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { MapPlot, TwinMaps } from "../../components/lab/tsneCharts";
import { GraphPlane } from "../../components/lab/umapCharts";
import { useStepper } from "../../components/lab/useStepper";
import { NEAR, PLANE, SHAPES, UNFOLD, type Shape } from "../../lib/challenges/tsne";
import { duelRun, EPOCHS, EVERY, graphOf, layoutRun, OPENING, PERPLEXITY } from "../../lib/challenges/umap";
import { fitCurve } from "../../lib/demos/umap";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { duelReading, graphReading, layoutReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { FEW_MANY, groupColour, NARROW_WIDE, NEIGHBOURS, NONE_WIDE, percent } from "./settings";
import { Origins } from "./views";

const LAST = EPOCHS / EVERY + 1;
/** The number of neighbours that holds the chain of groups in its order. */
const WIDE = 80;
const FEW = 3;

/** The lesson of UMAP: a graph of neighbors, a map that lays itself out, the match with t-SNE, and what is not kept. */
export function UmapLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [looked, setLooked] = useState(OPENING.point);
  const [reach, setReach] = useState(OPENING.graph);
  const [neighbours, setNeighbours] = useState(OPENING.neighbours);
  const [minDist, setMinDist] = useState(OPENING.minDist);
  const [shape, setShape] = useState<Shape>("ten");
  const [duel, setDuel] = useState(OPENING.duel);
  const [chained, setChained] = useState(OPENING.duel);
  const [tried, setTried] = useState(false);
  const player = useStepper(1, LAST, 180);
  const epoch = (player.step - 1) * EVERY;

  const graph = graphOf(reach);
  const scale = graph.scales[looked];
  const curve = fitCurve(minDist);

  // The questions are answered from the runs on screen.
  const sparse = graphOf(FEW);
  const piecesRight = sparse.pieces === 1 ? 0 : sparse.pieces === 2 ? 1 : 2;
  const whole = graphOf(OPENING.graph);
  const laid = layoutRun(OPENING.neighbours, OPENING.minDist);
  const frame = layoutRun(neighbours, minDist).frames[player.step - 1];
  const start = laid.frames[0].kept;
  const end = laid.frames[LAST - 1].kept;
  const keptRight = end >= 0.85 ? 3 : end >= 0.5 ? 2 : end >= 0.15 ? 1 : 0;
  const ten = duelRun("ten", OPENING.duel);
  const better = Math.abs(ten.kept.umap - ten.kept.tsne) < 0.02 ? 2 : ten.kept.umap > ten.kept.tsne ? 0 : 1;
  const narrow = duelRun("chain", OPENING.duel);
  const wide = duelRun("chain", WIDE);
  const orderRight = !narrow.order ? 0 : narrow.order.umap >= 0.85 ? 0 : narrow.order.umap >= 0.5 ? 1 : 2;
  const run = duelRun(shape, duel);
  const line = duelRun("chain", chained);

  const stage = (active: number) => {
    if (active === 0) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("morceaux du graphe", "pieces of the graph")} <b>{graph.pieces}</b></span>
            <span>{tr("liens", "links")} <b>{graph.links.length}</b></span>
            <span>ρ <b>{num(scale.rho, 3)}</b> · σ <b>{num(scale.sigma, 3)}</b></span>
          </div>
          <div className="panel">
            <GraphPlane points={PLANE.points} links={graph.links} piece={graph.piece} at={looked} onSelect={setLooked}
              label={tr("Le graphe des voisins, chaque lien d’autant plus marqué qu’il est fort", "The neighbor graph, each link drawn bolder the stronger it is")} />
          </div>
          <p className="muted small-text">{tr("En encre (la couleur du texte), le point regardé et ses liens. Une couleur par morceau du graphe. Le point lui-même compte parmi ses voisins.", "In ink (the text color), the point being looked at and its links. One color per piece of the graph. The point itself counts among its neighbors.")}</p>
        </>
      );
    }
    if (active === 1) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("itération", "iteration")} <b>{epoch}</b> / {EPOCHS}</span>
            <span>{tr(`voisins gardés (sur ${NEAR})`, `neighbors kept (out of ${NEAR})`)} <b>{percent(frame.kept)}</b></span>
          </div>
          <div className="panel">
            <MapPlot map={frame.points} colour={groupColour(UNFOLD.truth)} label={tr("La carte en train de se disposer", "The map laying itself out")} />
          </div>
          <Origins />
        </>
      );
    }
    const shown = active === 2 ? run : line;
    const chainShown = active >= 3;
    return (
      <>
        <div className="lesson-readout">
          <span>{tr("voisins gardés par UMAP", "neighbors kept by UMAP")} <b>{percent(shown.kept.umap)}</b></span>
          <span>{tr("gardés par t-SNE", "kept by t-SNE")} <b>{percent(shown.kept.tsne)}</b></span>
          {shown.order && <span>{tr("ordre des groupes", "order of the groups")} <b>UMAP {num(shown.order.umap, 2)}</b> · <b>t-SNE {num(shown.order.tsne, 2)}</b></span>}
        </div>
        <div className="panel">
          <TwinMaps maps={[{ title: "UMAP", map: shown.umap }, { title: tr(`t-SNE, perplexité ${PERPLEXITY}`, `t-SNE, perplexity ${PERPLEXITY}`), map: shown.tsne }]} colour={groupColour(shown.cloud.truth)}
            groups={chainShown ? SHAPES.chain.truth : undefined} label={tr("Les mêmes observations sur la carte d’UMAP et sur celle de t-SNE", "The same observations on the UMAP map and on the t-SNE map")} />
        </div>
        <Origins />
      </>
    );
  };

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Le graphe des voisins", "The neighbor graph")}
          keep={tr("UMAP commence par relier chaque point à ses voisins, d’un lien d’autant plus faible qu’ils sont loin ; le plus proche compte toujours pour 1.", "UMAP starts by linking each point to its neighbors, with a link that is weaker the farther they are; the nearest always counts for 1.")}>
          <p>{tr("Avant de dessiner, on note qui est proche de qui. Chaque point choisit ses voisins, et se compte lui-même parmi eux. Le plus proche fixe la distance ρ, la largeur σ règle la vitesse à laquelle le poids décroît ensuite.", "Before drawing, you note who is close to whom. Each point picks its neighbors, and counts itself among them. The nearest fixes the distance ρ, the width σ sets how fast the weight falls off after it.")}</p>
          <Quiz question={tr(`Avec seulement ${FEW} voisins par point au lieu de ${OPENING.graph}, le graphe tient…`, `With only ${FEW} neighbors per point instead of ${OPENING.graph}, the graph holds…`)}
            options={[tr("d’un seul morceau", "in one piece"), tr("en deux morceaux", "in two pieces"), tr("en plus de deux morceaux", "in more than two pieces")]}
            right={piecesRight}
            onAnswer={() => setReach(FEW)}
            why={tr(`Avec ${OPENING.graph} voisins, ${whole.pieces} morceau${whole.pieces > 1 ? "x" : ""} et ${whole.links.length} liens ; avec ${FEW}, ${sparse.pieces} morceau${sparse.pieces > 1 ? "x" : ""} et ${sparse.links.length} liens : rien ne relie plus les morceaux entre eux.`,
              `With ${OPENING.graph} neighbors, ${whole.pieces} piece${whole.pieces > 1 ? "s" : ""} and ${whole.links.length} links; with ${FEW}, ${sparse.pieces} piece${sparse.pieces > 1 ? "s" : ""} and ${sparse.links.length} links: nothing connects the pieces to each other any more.`)} />
          <Do>
            <Slider question={tr("Quel point regarder ?", "Which point should you look at?")} value={looked + 1} min={1} max={PLANE.points.length} onChange={(n) => setLooked(n - 1)} />
            <Slider question={tr("Combien de voisins compter pour chaque point ?", "How many neighbors should be counted for each point?")} value={reach} min={3} max={30} ends={FEW_MANY} onChange={setReach} />
          </Do>
          <See>{graphReading({ pieces: graph.pieces })}{tr(` ${graph.links.length} liens ; pour ce point, ρ = ${num(scale.rho, 3)} et σ = ${num(scale.sigma, 3)}.`, ` ${graph.links.length} links; for this point, ρ = ${num(scale.rho, 3)} and σ = ${num(scale.sigma, 3)}.`)}</See>
        </Step>

        <Step title={tr("La carte se dispose", "The map lays itself out")}
          keep={tried ? tr("la carte cherche des positions où les points liés se retrouvent proches ; chaque lien tire ses deux extrémités, et quelques points pris au hasard sont repoussés.", "the map looks for positions where linked points end up close; each link pulls its two ends together, and a few randomly picked points are pushed away.") : undefined}>
          <p>{tr("Cinq groupes décrits par dix variables. Le départ n’est pas un tirage au hasard : il vient du graphe lui-même. Puis les liens tirent leurs extrémités et le pas de la mise à jour diminue jusqu’à zéro.", "Five groups described by ten features. The start is not a random draw: it comes from the graph itself. Then the links pull their ends together and the update step shrinks down to zero.")}</p>
          <Quiz question={tr(`Une fois la carte posée (${EPOCHS} itérations), parmi les ${NEAR} plus proches voisins de chaque point d’origine, combien le sont encore sur la carte ?`, `Once the map has settled (${EPOCHS} iterations), out of the ${NEAR} nearest original neighbors of each point, how many still are on the map?`)}
            options={[tr("à peu près autant qu’au hasard", "about as many as by chance"), tr("moins de la moitié", "less than half"), tr("plus de la moitié, pas tous", "more than half, but not all"), tr("presque tous", "nearly all")]}
            right={keptRight}
            onAnswer={() => { setTried(true); player.end(); }}
            why={tr(`Au départ, ${percent(start)} ; au bout de ${EPOCHS} itérations, ${percent(end)}.`, `At the start, ${percent(start)}; after ${EPOCHS} iterations, ${percent(end)}.`)} />
          <Do>
            <div className="row">
              <button type="button" className="btn primary" disabled={player.step >= LAST} onClick={() => { setTried(true); player.go(player.step + 1); }}>{tr("Itération suivante", "Next iteration")}</button>
              <button type="button" className="btn" onClick={() => { setTried(true); player.toggle(); }}>{player.running ? tr("Pause", "Pause") : tr("Lecture", "Play")}</button>
              <button type="button" className="btn" onClick={() => player.go(1)}>{tr("Recommencer", "Start again")}</button>
            </div>
            <Slider question={NEIGHBOURS} value={neighbours} min={3} max={50} ends={FEW_MANY} onChange={setNeighbours} />
            <Slider question={tr("Quelle distance minimale laisser sur la carte ?", "What minimum distance should be left on the map?")} value={minDist} output={num(minDist, 2)} min={0} max={0.95} step={0.05} ends={NONE_WIDE} onChange={setMinDist} />
          </Do>
          <See>{layoutReading({ epoch, last: EPOCHS })}{tr(` ${percent(frame.kept)} des voisins gardés ; courbe lue sur la carte : a = ${num(curve.a, 2)}, b = ${num(curve.b, 2)}.`, ` ${percent(frame.kept)} of the neighbors kept; curve read on the map: a = ${num(curve.a, 2)}, b = ${num(curve.b, 2)}.`)}</See>
        </Step>

        <Step title={tr("Face à t-SNE", "Against t-SNE")}
          keep={tr("UMAP et t-SNE regardent tous deux les voisins : aucune carte ne gagne à tous les coups, essayez les deux.", "UMAP and t-SNE both look at the neighbors: neither map wins every time, try both.")}>
          <p>{tr("Les mêmes observations, aplaties par les deux méthodes. On regarde la part des voisins qui restent voisins.", "The same observations, flattened by both methods. You look at the share of neighbors that stay neighbors.")}</p>
          <Quiz question={tr(`Dix groupes décrits par dix variables, ${OPENING.duel} voisins pour UMAP. Laquelle des deux cartes garde le plus de voisins ?`, `Ten groups described by ten features, ${OPENING.duel} neighbors for UMAP. Which of the two maps keeps the most neighbors?`)}
            options={[tr("UMAP", "UMAP"), tr("t-SNE", "t-SNE"), tr("autant l’une que l’autre", "as many as each other")]}
            right={better}
            onAnswer={() => { setShape("ten"); setDuel(OPENING.duel); }}
            why={tr(`UMAP garde ${percent(ten.kept.umap)} des voisins, t-SNE ${percent(ten.kept.tsne)} : on lit souvent qu’UMAP fait mieux, ce n’est pas acquis sur ces données.`, `UMAP keeps ${percent(ten.kept.umap)} of the neighbors, t-SNE ${percent(ten.kept.tsne)}: you often read that UMAP does better, that is not a given on these data.`)} />
          <Do>
            <Choice question={tr("Quelles observations aplatir ?", "Which observations should be flattened?")} value={shape} options={[["ten", tr("Dix groupes", "Ten groups")], ["ball", tr("Boule creuse", "Hollow ball")]]} onChange={setShape} />
            <Slider question={tr("Combien de voisins relier face à t-SNE ?", "How many neighbors should be linked against t-SNE?")} value={duel} min={5} max={100} step={5} ends={NARROW_WIDE} onChange={setDuel} />
          </Do>
          <See>{duelReading({ shape, kept: run.kept, order: run.order?.umap ?? null })}{tr(` UMAP garde ${percent(run.kept.umap)} des voisins, t-SNE ${percent(run.kept.tsne)}.`, ` UMAP keeps ${percent(run.kept.umap)} of the neighbors, t-SNE ${percent(run.kept.tsne)}.`)}</See>
        </Step>

        <Step title={tr("Ce que la carte ne garde pas", "What the map does not keep")}
          keep={tr("l’ordre des groupes dépend du nombre de voisins et du tirage ; on ne lit sur la carte ni la taille des paquets, ni l’espace entre eux, ni les axes.", "the order of the groups depends on the number of neighbors and on the draw; you read on the map neither the size of the clumps, nor the space between them, nor the axes.")}>
          <p>{tr("Cinq groupes alignés dans l’ordre de leurs numéros, à égale distance. Une carte qui verrait loin les rangerait dans cet ordre ; une carte qui ne regarde que les voisins proches, non.", "Five groups lined up in the order of their numbers, at equal distances. A map that saw far would line them up in that order; a map that only looks at near neighbors would not.")}</p>
          <Quiz question={tr(`Avec ${OPENING.duel} voisins, l’ordre des distances entre ces groupes alignés est, sur la carte d’UMAP…`, `With ${OPENING.duel} neighbors, the order of the distances between these lined-up groups is, on the UMAP map…`)}
            options={[tr("à peu près intact", "about intact"), tr("à moitié gardé", "half kept"), tr("presque perdu", "nearly lost")]}
            right={orderRight}
            onAnswer={() => setChained(OPENING.duel)}
            why={narrow.order && wide.order ? tr(`L’ordre des distances vaut ${num(narrow.order.umap, 2)} avec ${OPENING.duel} voisins, et ${num(wide.order.umap, 2)} avec ${WIDE} : plus de voisins, c’est voir plus loin. t-SNE, à perplexité ${PERPLEXITY}, est à ${num(narrow.order.tsne, 2)}.`,
              `The order of the distances is ${num(narrow.order.umap, 2)} with ${OPENING.duel} neighbors, and ${num(wide.order.umap, 2)} with ${WIDE}: more neighbors means seeing farther. t-SNE, at perplexity ${PERPLEXITY}, is at ${num(narrow.order.tsne, 2)}.`) : ""} />
          <Do>
            <Slider question={tr("Combien de voisins relier face à t-SNE ?", "How many neighbors should be linked against t-SNE?")} value={chained} min={5} max={100} step={5} ends={NARROW_WIDE} onChange={setChained} />
          </Do>
          <See>{line.order && duelReading({ shape: "chain", kept: line.kept, order: line.order.umap })}{line.order && tr(` Ordre : UMAP ${num(line.order.umap, 2)}, t-SNE ${num(line.order.tsne, 2)}. Un seul tirage par réglage : cet ordre peut beaucoup changer de l’un à l’autre.`, ` Order: UMAP ${num(line.order.umap, 2)}, t-SNE ${num(line.order.tsne, 2)}. Only one draw per setting: that order can change a lot from one to the next.`)}</See>
        </Step>

        <Step title={tr("Et si on casse les réglages ?", "And if you break the settings?")}>
          <p>{tr("L’atelier laisse jouer avec le nombre de voisins et la distance minimale, et les défis cassent la carte : des morceaux qui n’existent pas, des paquets tassés, des groupes mal rangés.", "The workshop lets you play with the number of neighbors and the minimum distance, and the challenges break the map: pieces that do not exist, packed clumps, groups out of order.")}</p>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Chaque point du graphe compte pour 1 son plus proche voisin. Pourquoi ?", "Each point of the graph counts its nearest neighbor for 1. Why?"),
          options: [tr("Pour traiter de la même façon les zones serrées et les zones vides", "To treat crowded and empty areas the same way"), tr("Pour que les groupes aient la même taille", "So that the groups are the same size")], right: 0,
          why: tr("Les distances sont mesurées à partir du plus proche voisin : un point isolé et un point d’une zone dense restent reliés à quelqu’un.", "Distances are measured from the nearest neighbor: an isolated point and a point in a dense area both stay linked to someone."),
        },
        {
          question: tr("La distance minimale passe de 0,1 à zéro. Que devient le dessin ?", "The minimum distance goes from 0.1 to zero. What becomes of the drawing?"),
          options: [tr("Les points s’écartent", "The points spread apart"), tr("Les points se tassent en paquets serrés", "The points pack into tight clumps")], right: 1,
          why: tr("Elle ne change que la courbe a, b lue sur la carte : à zéro, rien n’empêche les points d’un groupe de se superposer.", "It only changes the curve a, b read on the map: at zero, nothing stops the points of a group from piling up."),
        },
        {
          question: tr("UMAP garde-t-il toujours l’ordre des groupes mieux que t-SNE ?", "Does UMAP always keep the order of the groups better than t-SNE?"),
          options: [tr("Oui, c’est sa force", "Yes, that is its strength"), tr("Non : cela dépend du nombre de voisins et du tirage", "No: it depends on the number of neighbors and on the draw")], right: 1,
          why: tr("Avec un voisinage étroit, la chaîne perd son ordre ; avec un voisinage large, UMAP le retrouve. Un seul tirage par réglage ne suffit pas à conclure.", "With a narrow neighborhood, the chain loses its order; with a wide one, UMAP recovers it. A single draw per setting is not enough to conclude."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("UMAP relie chaque point à ses voisins, puis cherche une carte où les points liés se retrouvent proches.", "UMAP links each point to its neighbors, then looks for a map where the linked points end up close.")}</li>
          <li>{tr("Le nombre de voisins règle jusqu’où chaque point voit : trop faible, le graphe tombe en morceaux ; la distance minimale règle surtout le dessin.", "The number of neighbors sets how far each point sees: too few and the graph falls into pieces; the minimum distance mostly sets the look of the drawing.")}</li>
          <li>{tr("Ni la taille des paquets, ni l’espace qui les sépare, ni les axes ne se lisent : essayez plusieurs réglages et tirages avant de croire un dessin.", "Neither the size of the clumps, nor the space between them, nor the axes can be read: try several settings and draws before trusting a picture.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct et le calcul à la main", "The idea in plain words, the formula live and the calculation by hand")}</summary>
          <Deeper scale={scale} links={graph.links.length} curve={curve} duel={OPENING.duel} />
        </details>
      </div>
    </>
  );
}
