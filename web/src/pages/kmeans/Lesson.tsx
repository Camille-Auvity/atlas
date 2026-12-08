import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Slider, Choice } from "../../components/lab/Controls";
import { GroupPlot } from "../../components/lab/kmeansCharts";
import { SHAPES, percent, RUNS, type Shape } from "../../lib/challenges/kmeans";
import { agreement, nearest, randomStart, startReading } from "../../lib/demos/kmeans";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { shapeReading, useGroups } from "./useGroups";

const SHAPE_CHOICES = (Object.keys(SHAPES) as Shape[]).map((shape) => [shape, shape === "round" ? tr("des groupes ronds", "round groups") : SHAPES[shape].name] as [Shape, string]);

/** The lesson of k-means: choose k, play the two moves, see that the start matters, see what the shape does. */
export function KMeansLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  // The lesson starts at the start, not at the end: the reader plays the moves.
  const g = useGroups(1);
  const { s, run, starts, top, stepper, frame, centres, trails, change, reshape, finished } = g;
  const [tried, setTried] = useState(false);

  const worst = starts.reduce((a, b) => (b.wcss > a.wcss ? b : a));
  const atBest = starts.filter((r) => r.wcss < top.wcss + 1e-6).length;
  const right = atBest === RUNS ? 0 : atBest >= RUNS / 2 ? 1 : 2;
  const phase = frame.phase === "start"
    ? tr("le départ : des centres posés au hasard", "the start: centers placed at random")
    : frame.phase === "assign"
      ? tr(`tour ${frame.round} : chaque point rejoint le centre le plus proche`, `round ${frame.round}: each point joins the nearest center`)
      : tr(`tour ${frame.round} : chaque centre va au milieu de ses points`, `round ${frame.round}: each center moves to the middle of its points`);

  const stage = (
    <>
      <div className="lesson-readout">
        <span>{tr("critère", "criterion")} <b>WCSS</b> = <b>{frame.wcss === null ? "–" : num(frame.wcss, 2)}</b></span>
        <span>{tr("demi-tour", "half-step")} <b>{stepper.step - 1}</b> / {run.frames.length - 1}</span>
        {s.shape === "round" ? null : <span>{tr("bien classés", "correctly classified")} <b>{frame.labels ? percent(agreement(frame.labels, s.cloud.truth)) : "–"}</b></span>}
      </div>
      <div className="panel">
        <GroupPlot points={s.cloud.points} labels={frame.labels} centres={centres} trails={trails}
          claim={(x, y) => nearest([x, y], frame.centres)}
          onCentre={(index, x, y) => change({ start: s.start.map((c, i) => (i === index ? [x, y] : c)) })} />
      </div>
      <div className="legend">
        <span><b>{tr("carrés numérotés : les centres, avec leur trajet en pointillés", "numbered squares: the centers, with their path dotted")}</b></span>
        <span><b>{tr("fond : la région la plus proche de chaque centre", "background: the region closest to each center")}</b></span>
      </div>
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Pas de cible : on cherche des groupes", "No target: looking for groups")}
          keep={tr("k, le nombre de groupes, se choisit avant. L’algorithme pose k centres au hasard, puis fait le reste.", "k, the number of groups, is chosen beforehand. The algorithm places k centers at random, then does the rest.")}>
          <p>{tr("Ces points n’ont aucune étiquette : personne n’a dit à quel groupe ils appartiennent. À l’œil on en voit trois ; l’ordinateur doit les trouver. Vous choisissez combien de groupes, k, et l’algorithme pose k centres, les carrés numérotés.",
            "These points have no label: nobody said which group they belong to. By eye you see three; the computer has to find them. You choose how many groups, k, and the algorithm places k centers, the numbered squares.")}</p>
          <Do>
            <Slider question={tr("Combien de groupes ?", "How many groups?")} value={s.k} min={2} max={8} ends={["2", "8"]}
              onChange={(n) => { setTried(false); change({ k: n, start: randomStart(s.cloud.points, n, s.seed) }); }} />
            <p className="muted small-text">{tr("Vous pouvez aussi glisser un carré pour changer le départ.", "You can also drag a square to change the start.")}</p>
          </Do>
          <See>{tr(`${s.k} centres posés. Pour l’instant, aucun point n’a de groupe : le critère WCSS, la somme des carrés des distances aux centres, n’est pas encore calculé.`,
            `${s.k} centers placed. For now, no point has a group: the WCSS criterion, the sum of squared distances to the centers, is not computed yet.`)}</See>
        </Step>

        <Step title={tr("Deux gestes, répétés", "Two moves, repeated")}
          keep={tr("affecter chaque point au centre le plus proche, déplacer chaque centre au milieu des siens. Le critère baisse à chaque demi-tour.", "assign each point to the nearest center, move each center to the middle of its points. The criterion goes down at every half-step.")}>
          <p>{tr("Chaque point rejoint le centre le plus proche. Puis chaque centre va au milieu de ses points. Et on recommence, jusqu’à ce que plus rien ne bouge.", "Each point joins the nearest center. Then each center moves to the middle of its points. And you start again, until nothing moves.")}</p>
          <Do>
            <div className="row">
              <button type="button" className="btn primary" disabled={finished} onClick={() => stepper.go(stepper.step + 1)}>{tr("Demi-tour suivant", "Next half-step")}</button>
              <button type="button" className="btn" onClick={stepper.toggle}>{stepper.running ? tr("Pause", "Pause") : tr("Lecture", "Play")}</button>
              <button type="button" className="btn" onClick={() => stepper.go(1)}>{tr("Recommencer", "Start again")}</button>
            </div>
          </Do>
          <See>{phase}{frame.wcss !== null && tr(` — critère ${num(frame.wcss, 2)}.`, ` — criterion ${num(frame.wcss, 2)}.`)}{finished && tr(" Plus rien ne change : l’algorithme s’arrête.", " Nothing changes any more: the algorithm stops.")}</See>
        </Step>

        {/* The sentence to keep gives the answer to the question, so it waits until the reader has tried. */}
        <Step title={tr("Où s’arrête-t-il ?", "Where does it stop?")}
          keep={tried ? tr("l’algorithme s’arrête toujours, mais sur un minimum local qui dépend du départ : on le lance de nombreuses fois et on garde le meilleur.", "the algorithm always stops, but at a local minimum that depends on the start: run it many times and keep the best.") : undefined}>
          <Quiz question={tr(`On relance avec un autre départ au hasard, ${RUNS} fois. Trouve-t-on toujours les mêmes groupes ?`, `You run it again from another random start, ${RUNS} times. Do you always find the same groups?`)}
            options={[tr("Oui, toujours", "Yes, always"), tr("Presque toujours, pas à coup sûr", "Almost always, not for sure"), tr("Non, c’est chaque fois autre chose", "No, it is something else every time")]}
            right={right}
            onAnswer={() => { setTried(true); change({ start: worst.frames[0].centres }); stepper.end(); }}
            why={tr(`Sur ${RUNS} départs au hasard, ${atBest} arrivent au meilleur critère (${num(top.wcss, 2)}) ; les autres s’arrêtent plus haut, jusqu’à ${num(worst.wcss, 2)}.`,
              `Out of ${RUNS} random starts, ${atBest} reach the best criterion (${num(top.wcss, 2)}); the others stop higher, up to ${num(worst.wcss, 2)}.`)} />
          <Do>
            <div className="row">
              <button type="button" className="btn" onClick={() => { setTried(true); change({ start: worst.frames[0].centres }); stepper.end(); }}>{tr("Voir le pire départ", "See the worst start")}</button>
              <button type="button" className="btn" onClick={() => { setTried(true); change({ seed: s.seed + 1, start: randomStart(s.cloud.points, s.k, s.seed + 1) }); stepper.end(); }}>{tr("Un départ au hasard", "A random start")}</button>
            </div>
          </Do>
          <See>{tried ? startReading(frame.wcss, finished, top.wcss, RUNS) : tr("Choisissez une réponse, ou regardez un départ.", "Pick an answer, or look at a start.")}</See>
        </Step>

        <Step title={tr("Quand k-means se trompe", "When k-means goes wrong")}
          keep={tr("k-means suppose des groupes ronds, de tailles voisines, sans point isolé, dans une même unité.", "k-means assumes round groups of similar sizes, with no stray point, in the same unit.")}>
          <p>{tr("Les groupes réels ne sont pas toujours ronds. Choisissez une forme et regardez où l’algorithme se trompe, une fois arrêté.", "Real groups are not always round. Pick a shape and see where the algorithm goes wrong once it has stopped.")}</p>
          <Do><Choice question={tr("Quelle forme ?", "Which shape?")} value={s.shape} options={SHAPE_CHOICES} onChange={(shape) => { setTried(true); reshape(shape); stepper.end(); }} /></Do>
          <See>{s.shape === "round" ? tr("Trois groupes ronds, de même taille : le cas où k-means est à l’aise.", "Three round groups of the same size: the case where k-means is at ease.") : shapeReading(s, run)}</See>
        </Step>

        <Step title={tr("Et avec de vraies données ?", "And with real data?")}>
          <p>{tr("Pour de vraies séries, il faut aussi choisir k, et le critère baisse toujours quand k grandit. L’atelier le montre sur 49 industries simulées.", "With real series, you also have to choose k, and the criterion always goes down as k grows. The workshop shows it on 49 simulated industries.")}</p>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Chaque centre se déplace… ", "Each center moves…"),
          options: [tr("au milieu des points qui l’ont choisi", "to the middle of the points that chose it"), tr("vers le point le plus éloigné", "toward the farthest point")], right: 0,
          why: tr("Le milieu, c’est la moyenne de ses points : c’est le point dont la somme des carrés des distances aux autres est la plus petite. Voilà pourquoi le critère baisse.", "The middle is the mean of its points: the point whose sum of squared distances to the others is smallest. That is why the criterion goes down."),
        },
        {
          question: tr("Le critère WCSS baisse quand k grandit. Peut-on s’en servir pour choisir k ?", "The WCSS criterion goes down as k grows. Can you use it to choose k?"),
          options: [tr("Oui : on prend le k où il est le plus bas", "Yes: take the k where it is lowest"), tr("Non : il baisse toujours, on cherche un coude", "No: it always goes down, look for an elbow")], right: 1,
          why: tr("Avec un centre par point, le critère vaut zéro : il ne choisit rien. On regarde où la baisse ralentit, et si les groupes se racontent.", "With one center per point, the criterion is zero: it chooses nothing. You look at where the decrease slows down, and whether the groups can be described."),
        },
        {
          question: tr("Une variable est mesurée en milliers, l’autre en unités. Que faire avant k-means ?", "One variable is measured in thousands, the other in units. What to do before k-means?"),
          options: [tr("Rien", "Nothing"), tr("Les standardiser", "Standardize them")], right: 1,
          why: tr("La distance est dominée par la variable aux grands nombres : sans standardiser, les groupes ne dépendent presque que d’elle.", "The distance is dominated by the variable with large numbers: without standardizing, the groups depend almost only on it."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Chaque point rejoint le centre le plus proche, chaque centre va à la moyenne des siens : le critère baisse à chaque demi-tour.", "Each point joins the nearest center, each center moves to the mean of its points: the criterion goes down at every half-step.")}</li>
          <li>{tr("L’algorithme s’arrête toujours, mais sur un minimum local : lancez beaucoup de départs et gardez le meilleur.", "The algorithm always stops, but at a local minimum: run many starts and keep the best.")}</li>
          <li>{tr("Le critère baisse toujours avec k : il ne choisit pas k. Cherchez un coude, et des groupes qui se racontent.", "The criterion always goes down with k: it does not choose k. Look for an elbow, and for groups you can describe in words.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("Le critère en formule, et k-means refait à la main sur cinq nombres", "The criterion as a formula, and k-means redone by hand on five numbers")}</summary>
          <Deeper groups={g} />
        </details>
      </div>
    </>
  );
}
