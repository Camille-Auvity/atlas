import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { AffinityPlane, MapPlot, TwinMaps } from "../../components/lab/tsneCharts";
import { useStepper } from "../../components/lab/useStepper";
import {
  BROKEN, EVERY, ITERATIONS, NEAR, OPENING, PLANE, trialRun, unfoldRun, UNFOLD, versusRun, type Shape,
} from "../../lib/challenges/tsne";
import { affinities, EXAGGERATED } from "../../lib/demos/tsne";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { bellReading, mapReading, unfoldReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { groupColour, heard, percent, PLANE_D2, typicalWidth } from "./settings";
import { Origins } from "./views";

const LAST = ITERATIONS / EVERY + 1;
const FAR = 30;

/** The lesson of t-SNE: who is whose neighbor, a map that unfolds, what it keeps against PCA, and what it does not say. */
export function TsneLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [looked, setLooked] = useState(OPENING.point);
  const [bell, setBell] = useState(OPENING.bell);
  const [shape, setShape] = useState<Shape>("ten");
  const [versus, setVersus] = useState(OPENING.versus);
  const [lined, setLined] = useState({ perplexity: BROKEN.order.perplexity, seed: BROKEN.order.seed });
  const [tried, setTried] = useState(false);
  const player = useStepper(1, LAST, 120);
  const step = (player.step - 1) * EVERY;

  const { p: weights, sigma } = affinities(PLANE_D2, looked, bell);
  const heaviest = Math.max(...weights);
  const typical = typicalWidth(bell);

  // The questions are answered from the runs on screen.
  const narrow = affinities(PLANE_D2, OPENING.point, OPENING.bell);
  const wide = affinities(PLANE_D2, OPENING.point, FAR);
  const widens = wide.sigma > narrow.sigma * 1.05 ? 0 : wide.sigma < narrow.sigma / 1.05 ? 1 : 2;
  const folding = unfoldRun(OPENING.unfold);
  const frame = folding.frames[player.step - 1];
  const start = folding.frames[0].kept;
  const end = folding.frames[LAST - 1].kept;
  const chance = NEAR / (UNFOLD.points.length - 1);
  const keptRight = end >= 0.85 ? 3 : end >= 0.5 ? 2 : end >= 0.15 ? 1 : 0;
  const ten = versusRun("ten", OPENING.versus);
  const better = Math.abs(ten.kept.tsne - ten.kept.pca) < 0.02 ? 2 : ten.kept.tsne > ten.kept.pca ? 0 : 1;
  // Five groups in a line: a map where the order is lost (the opening setting), and one where it holds.
  const lost = trialRun("order", BROKEN.order);
  const held = trialRun("order", { ...BROKEN.order, perplexity: OPENING.versus, seed: 1 });
  const orderRight = lost.order >= 0.9 ? 0 : lost.order >= 0.5 ? 1 : 2;
  const lineUp = trialRun("order", { perplexity: lined.perplexity, iterations: ITERATIONS, seed: lined.seed });
  const run = versusRun(shape, versus);

  const stage = (active: number) => {
    if (active === 0) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("largeur de la cloche", "width of the bell")} <b>σ = {num(sigma, 3)}</b></span>
            <span>{tr("poids du plus proche", "weight of the nearest")} <b>{percent(heaviest)}</b></span>
            <span>{tr("voisins qui font 90 %", "neighbors making 90%")} <b>{heard(weights)}</b></span>
          </div>
          <div className="panel">
            <AffinityPlane points={PLANE.points} weights={weights} at={looked} sigma={sigma} onSelect={setLooked}
              label={tr("Les observations, selon le poids que leur donne le point regardé", "The observations, by the weight the point being looked at gives them")} />
          </div>
          <p className="muted small-text">{tr("En encre (la couleur du texte), le point regardé ; le cercle s’étend à deux largeurs de sa cloche (2σ). Plus un voisin est gros, plus il pèse.", "In ink (the text color), the point being looked at; the circle extends to two widths of its bell (2σ). The bigger a neighbor, the more it weighs.")}</p>
        </>
      );
    }
    if (active === 1) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("itération", "iteration")} <b>{step}</b> / {ITERATIONS}</span>
            <span>{tr("écart restant (KL)", "remaining gap (KL)")} <b>{num(frame.kl, 2)}</b></span>
            <span>{tr(`voisins gardés (sur ${NEAR})`, `neighbors kept (out of ${NEAR})`)} <b>{percent(frame.kept)}</b></span>
          </div>
          <div className="panel">
            <MapPlot map={frame.points} colour={groupColour(UNFOLD.truth)} label={tr("La carte en train de se déplier", "The map unfolding")} />
          </div>
          <Origins />
        </>
      );
    }
    if (active >= 3) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("ordre entre les groupes", "order between the groups")} <b>{num(lineUp.order, 2)}</b></span>
            <span>{tr(`voisins gardés (sur ${NEAR})`, `neighbors kept (out of ${NEAR})`)} <b>{percent(lineUp.kept)}</b></span>
          </div>
          <div className="panel">
            <MapPlot map={lineUp.map} colour={groupColour(lineUp.cloud.truth)} groups={lineUp.cloud.truth} label={tr("La carte obtenue avec ces réglages", "The map obtained with these settings")} />
          </div>
          <p className="muted small-text">{tr("Au départ, les groupes 1 à 5 sont alignés dans cet ordre, à égale distance. Une couleur par groupe.", "At the start, groups 1 to 5 are lined up in that order, at equal distances. One color per group.")}</p>
        </>
      );
    }
    return (
      <>
        <div className="lesson-readout">
          <span>{tr("voisins gardés par t-SNE", "neighbors kept by t-SNE")} <b>{percent(run.kept.tsne)}</b></span>
          <span>{tr("gardés par la PCA", "kept by PCA")} <b>{percent(run.kept.pca)}</b></span>
          {run.order && <span>{tr("ordre des groupes", "group order")} <b>t-SNE {num(run.order.tsne, 2)}</b> · <b>PCA {num(run.order.pca, 2)}</b></span>}
        </div>
        <div className="panel">
          <TwinMaps maps={[{ title: "t-SNE", map: run.tsne }, { title: tr("PCA, deux premières composantes", "PCA, first two components"), map: run.pca }]} colour={groupColour(run.cloud.truth)}
            label={tr("Les mêmes observations sur la carte de t-SNE et sur celle de la PCA", "The same observations on the t-SNE map and on the PCA map")} />
        </div>
        <Origins />
      </>
    );
  };

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Qui est voisin de qui", "Who is whose neighbor")}
          keep={tr("chaque point donne un poids à tous les autres, selon une cloche centrée sur lui : la perplexité dit combien de voisins comptent.", "each point gives a weight to all the others, following a bell centered on it: perplexity says how many neighbors count.")}>
          <p>{tr("On ne peut pas dessiner dix variables. Alors on mesure, dans l’espace d’origine, qui est proche de qui : chaque point regarde les autres à travers une cloche, et donne un gros poids à ses voisins proches, presque rien aux lointains.", "You cannot draw ten features. So you measure, in the original space, who is close to whom: each point looks at the others through a bell, and gives a large weight to its near neighbors, almost nothing to the far ones.")}</p>
          <Quiz question={tr(`On passe la perplexité de ${OPENING.bell} à ${FAR}. La cloche du point ${OPENING.point + 1} devient…`, `You raise the perplexity from ${OPENING.bell} to ${FAR}. The bell of point ${OPENING.point + 1} becomes…`)}
            options={[tr("plus large", "wider"), tr("plus étroite", "narrower"), tr("la même", "the same")]}
            right={widens}
            onAnswer={() => { setLooked(OPENING.point); setBell(FAR); }}
            why={tr(`Sa largeur σ passe de ${num(narrow.sigma, 3)} à ${num(wide.sigma, 3)} : demander plus de voisins oblige la cloche à s’élargir pour les atteindre, et ${heard(narrow.p)} puis ${heard(wide.p)} voisins font 90 % du poids.`,
              `Its width σ goes from ${num(narrow.sigma, 3)} to ${num(wide.sigma, 3)}: asking for more neighbors forces the bell to widen to reach them, and ${heard(narrow.p)} then ${heard(wide.p)} neighbors make up 90% of the weight.`)} />
          <Do>
            <Slider question={tr("Quel point regarder ?", "Which point to look at?")} value={looked + 1} min={1} max={PLANE.points.length} onChange={(n) => setLooked(n - 1)} />
            <Slider question={tr("Combien de voisins un point doit-il écouter (perplexité) ?", "How many neighbors should a point listen to (perplexity)?")} value={bell} min={2} max={30} ends={[tr("quelques-uns", "a few"), tr("beaucoup", "many")]} onChange={setBell} />
          </Do>
          <See>{bellReading({ sigma, typical, perplexity: bell })}{tr(` Son plus proche voisin pèse ${percent(heaviest)}, et ${heard(weights)} voisins font 90 % du poids.`, ` Its nearest neighbor weighs ${percent(heaviest)}, and ${heard(weights)} neighbors make up 90% of the weight.`)}</See>
        </Step>

        <Step title={tr("Une carte qui se déplie", "A map that unfolds")}
          keep={tried ? tr("la carte part au hasard ; chaque point est attiré par ses voisins et repoussé par les autres, jusqu’à ce que les voisinages de la carte ressemblent à ceux du départ.", "the map starts at random; each point is pulled toward its neighbors and pushed away from the others, until the neighborhoods of the map look like those at the start.") : undefined}>
          <p>{tr("Cinq groupes décrits par dix variables. On pose les points au hasard sur une feuille, puis on les déplace : attirés par leurs voisins d’origine, repoussés par tous les autres.", "Five groups described by ten features. You place the points at random on a sheet, then move them: pulled toward their original neighbors, pushed away from all the others.")}</p>
          <Quiz question={tr(`Une fois la carte dépliée (${ITERATIONS} itérations), parmi les ${NEAR} plus proches voisins de chaque point d’origine, combien le sont encore sur la carte ?`, `Once the map has unfolded (${ITERATIONS} iterations), out of the ${NEAR} nearest original neighbors of each point, how many still are on the map?`)}
            options={[tr("à peu près autant qu’au hasard", "about as many as by chance"), tr("moins de la moitié", "less than half"), tr("plus de la moitié, pas tous", "more than half, but not all"), tr("presque tous", "nearly all")]}
            right={keptRight}
            onAnswer={() => { setTried(true); player.end(); }}
            why={tr(`Au départ, ${percent(start)} : le hasard donne ${percent(chance)}. Au bout de ${ITERATIONS} itérations, ${percent(end)}.`, `At the start, ${percent(start)}: chance gives ${percent(chance)}. After ${ITERATIONS} iterations, ${percent(end)}.`)} />
          <Do>
            <div className="row">
              <button type="button" className="btn primary" disabled={player.step >= LAST} onClick={() => { setTried(true); player.go(player.step + 1); }}>{tr("Itération suivante", "Next iteration")}</button>
              <button type="button" className="btn" onClick={() => { setTried(true); player.toggle(); }}>{player.running ? tr("Pause", "Pause") : tr("Lecture", "Play")}</button>
              <button type="button" className="btn" onClick={() => player.go(1)}>{tr("Recommencer", "Start again")}</button>
            </div>
          </Do>
          <See>{unfoldReading({ step, last: ITERATIONS, early: EXAGGERATED })}{tr(` Écart restant ${num(frame.kl, 2)} ; ${percent(frame.kept)} des voisins gardés.`, ` Remaining gap ${num(frame.kl, 2)}; ${percent(frame.kept)} of the neighbors kept.`)}</See>
        </Step>

        <Step title={tr("Face à la PCA", "Versus PCA")}
          keep={tr("la PCA garde les directions les plus étalées ; t-SNE garde les voisins, quitte à déformer le reste.", "PCA keeps the most spread-out directions; t-SNE keeps the neighbors, at the cost of distorting the rest.")}>
          <p>{tr("Les mêmes observations, aplaties de deux façons : t-SNE à gauche, la PCA à droite. On regarde la part des voisins qui restent voisins.", "The same observations, flattened two ways: t-SNE on the left, PCA on the right. You look at the share of neighbors that stay neighbors.")}</p>
          <Quiz question={tr(`Dix groupes décrits par dix variables, perplexité ${OPENING.versus}. Laquelle des deux cartes garde le plus de voisins ?`, `Ten groups described by ten features, perplexity ${OPENING.versus}. Which of the two maps keeps the most neighbors?`)}
            options={[tr("t-SNE", "t-SNE"), tr("la PCA", "PCA"), tr("autant l’une que l’autre", "as many as each other")]}
            right={better}
            onAnswer={() => { setShape("ten"); setVersus(OPENING.versus); }}
            why={tr(`t-SNE garde ${percent(ten.kept.tsne)} des voisins, la PCA ${percent(ten.kept.pca)} : à dix groupes, deux directions ne peuvent pas porter tous les voisinages.`, `t-SNE keeps ${percent(ten.kept.tsne)} of the neighbors, PCA ${percent(ten.kept.pca)}: with ten groups, two directions cannot carry every neighborhood.`)} />
          <Do>
            <Choice question={tr("Quelles observations aplatir ?", "Which observations to flatten?")} value={shape} options={[["ten", tr("Dix groupes", "Ten groups")], ["ball", tr("Boule creuse", "Hollow ball")]]} onChange={setShape} />
            <Slider question={tr("Quelle perplexité essayer face à la PCA ?", "Which perplexity to try against PCA?")} value={versus} min={2} max={50} ends={[tr("voisinage étroit", "narrow neighborhood"), tr("voisinage large", "wide neighborhood")]} onChange={setVersus} />
          </Do>
          <See>{mapReading({ shape, order: run.order?.tsne ?? null })}{tr(` t-SNE garde ${percent(run.kept.tsne)} des voisins, la PCA ${percent(run.kept.pca)}.`, ` t-SNE keeps ${percent(run.kept.tsne)} of the neighbors, PCA ${percent(run.kept.pca)}.`)}</See>
        </Step>

        <Step title={tr("Ce que la carte ne dit pas", "What the map does not say")}
          keep={tr("on ne lit sur une carte t-SNE ni la taille des groupes, ni l’espace entre eux, ni les axes : seuls les voisinages comptent.", "on a t-SNE map you read neither the size of the groups, nor the space between them, nor the axes: only the neighborhoods count.")}>
          <p>{tr("Cinq groupes alignés dans l’ordre de leurs numéros, à égale distance les uns des autres. Une carte qui respecterait les distances garderait cet ordre. t-SNE, lui, ne le promet pas.", "Five groups lined up in the order of their numbers, at equal distances from one another. A map that respected distances would keep that order. t-SNE does not promise it.")}</p>
          <Quiz question={tr(`Avec une perplexité de ${BROKEN.order.perplexity} (tirage ${BROKEN.order.seed}), l’ordre des distances entre ces groupes alignés est, sur la carte…`, `With a perplexity of ${BROKEN.order.perplexity} (draw ${BROKEN.order.seed}), the order of the distances between these lined-up groups is, on the map…`)}
            options={[tr("à peu près intact", "about intact"), tr("à moitié gardé", "half kept"), tr("presque perdu", "nearly lost")]}
            right={orderRight}
            onAnswer={() => setLined({ perplexity: BROKEN.order.perplexity, seed: BROKEN.order.seed })}
            why={tr(`L’ordre des distances tombe à ${num(lost.order, 2)} (1 serait parfait, 0 le hasard), alors qu’avec une perplexité de ${OPENING.versus} il vaut ${num(held.order, 2)} : t-SNE sépare bien les groupes, mais place les paquets où il veut, et l’espace vide entre eux ne dit rien.`,
              `The order of the distances drops to ${num(lost.order, 2)} (1 would be perfect, 0 chance), whereas with a perplexity of ${OPENING.versus} it is ${num(held.order, 2)}: t-SNE separates the groups well, but puts the clumps wherever it likes, and the empty space between them says nothing.`)} />
          <Do>
            <Slider question={tr("Quelle perplexité demander ?", "Which perplexity to ask for?")} value={lined.perplexity} min={2} max={50} ends={[tr("quelques voisins", "a few neighbors"), tr("beaucoup", "many")]} onChange={(n) => setLined((l) => ({ ...l, perplexity: n }))} />
            <Slider question={tr("Quel tirage de départ ?", "Which starting draw?")} value={lined.seed} min={1} max={6} ends={[tr("premier", "first"), tr("sixième", "sixth")]} onChange={(n) => setLined((l) => ({ ...l, seed: n }))} />
          </Do>
          <See>{tr(`Ordre entre les groupes : ${num(lineUp.order, 2)}, voisins gardés : ${percent(lineUp.kept)}. ${lineUp.order >= 0.95 ? "Les groupes sont rangés comme au départ." : lineUp.order < 0.5 ? "La carte range les groupes presque au hasard." : "Certains groupes ne sont pas à leur place."}`,
            `Order between the groups: ${num(lineUp.order, 2)}, neighbors kept: ${percent(lineUp.kept)}. ${lineUp.order >= 0.95 ? "The groups are arranged as at the start." : lineUp.order < 0.5 ? "The map arranges the groups almost at random." : "Some groups are not in their place."}`)}</See>
        </Step>

        <Step title={tr("Et si on casse les réglages ?", "And if you break the settings?")}>
          <p>{tr("L’atelier laisse jouer avec la perplexité et le nombre d’itérations, et les défis cassent la carte : des groupes en miettes, une descente arrêtée trop tôt, un ordre perdu.", "The workshop lets you play with perplexity and the number of iterations, and the challenges break the map: groups in pieces, a descent stopped too early, a lost order.")}</p>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("t-SNE cherche à garder sur la carte…", "t-SNE tries to keep on the map…"),
          options: [tr("les voisins proches", "the near neighbors"), tr("les grandes distances", "the large distances")], right: 0,
          why: tr("Seuls les voisinages comptent : les grandes distances sont écrasées, c’est ce qui permet de déplier les groupes.", "Only the neighborhoods count: the large distances are squashed, which is what lets the groups unfold."),
        },
        {
          question: tr("Deux groupes sont loin l’un de l’autre sur la carte. Sont-ils très différents ?", "Two groups are far apart on the map. Are they very different?"),
          options: [tr("Pas forcément : l’espace vide ne se lit pas", "Not necessarily: the empty space cannot be read"), tr("Oui, les distances sont fidèles", "Yes, the distances are faithful")], right: 0,
          why: tr("Chaque cloche s’adapte à son entourage : un groupe serré et un groupe étalé peuvent occuper la même place, et la distance entre deux paquets ne mesure rien.", "Each bell adapts to its surroundings: a tight group and a spread-out group can take up the same room, and the distance between two clumps measures nothing."),
        },
        {
          question: tr("Une nouvelle observation arrive. Comment la placer sur la carte ?", "A new observation arrives. How do you place it on the map?"),
          options: [tr("Appliquer la formule de la carte", "Apply the formula of the map"), tr("Recalculer la carte : il n’y a pas de formule", "Recompute the map: there is no formula")], right: 1,
          why: tr("t-SNE place des points, il n’apprend aucune fonction : une nouvelle observation oblige à relancer le calcul, et la carte peut changer.", "t-SNE places points, it learns no function: a new observation means running the computation again, and the map may change."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("t-SNE dessine une carte où les voisins restent voisins ; il ne cherche pas à garder les grandes distances.", "t-SNE draws a map where neighbors stay neighbors; it does not try to keep large distances.")}</li>
          <li>{tr("La perplexité règle le nombre de voisins qui comptent ; la descente doit aller assez loin, car les groupes ne se déplient qu’une fois l’exagération levée.", "Perplexity sets how many neighbors count; the descent has to go far enough, since the groups only unfold once the exaggeration is lifted.")}</li>
          <li>{tr("Ni la taille des groupes, ni l’espace qui les sépare, ni les axes ne se lisent : essayez plusieurs perplexités et tirages avant de croire un dessin.", "Neither the size of the groups, nor the space between them, nor the axes can be read: try several perplexities and draws before trusting a picture.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct et le calcul à la main", "The idea in plain words, the formula live and the calculation by hand")}</summary>
          <Deeper sigma={sigma} bell={bell} />
        </details>
      </div>
    </>
  );
}
