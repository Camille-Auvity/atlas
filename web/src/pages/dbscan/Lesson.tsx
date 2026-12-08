import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Slider } from "../../components/lab/Controls";
import { DensityPlane, ReachChart, type Mark } from "../../components/lab/dbscanCharts";
import { useStepper } from "../../components/lab/useStepper";
import { CORAL, MUTED } from "../../components/lab/view";
import { groupCount, HANDFUL, LOOKED, noiseCount, OPENING, shapeRun, trialRun } from "../../lib/challenges/dbscan";
import { dbscan, neighbours, type Kind } from "../../lib/demos/dbscan";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { kindReading, radiusReading, spreadReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { colourOf, LOOK, NEIGHBOURS, percent, RADII, RADIUS, TRY_RADIUS } from "./settings";
import { Kinds } from "./views";

const ODD_AT = 0.3;
const GOOD_ODD = 0.08;
const ODD_MIN = 5;
const RADIUS_ENDS: [string, string] = [tr("petit cercle", "small circle"), tr("grand cercle", "large circle")];
const SHAPE_ENDS: [string, string] = [tr("petit", "small"), tr("grand", "large")];

/** The lesson of DBSCAN: what a circle holds, how a group spreads, the radius, one radius for everyone, noise as an answer. */
export function DbscanLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [looked, setLooked] = useState(LOOKED);
  const [eps, setEps] = useState(OPENING.eps);
  const [minPts, setMinPts] = useState(OPENING.minPts);
  const [crescentRadius, setCrescentRadius] = useState(0.03);
  const [unevenRadius, setUnevenRadius] = useState(0.03);
  const [oddRadius, setOddRadius] = useState(GOOD_ODD);
  const [spoken, setSpoken] = useState({ spread: false, uneven: false });

  const { points } = HANDFUL.cloud;
  const run = dbscan(points, eps, minPts);
  const near = neighbours(points, looked, eps).length;
  const kind = run.kinds[looked];

  const total = run.order.length;
  const player = useStepper(1, total + 1, 90);
  const done = player.step - 1;
  const joined = new Set(run.order.slice(0, done));
  const latest = done > 0 && done < total ? run.order[done - 1] : null;
  const mark = (i: number): Mark => (joined.has(i) ? run.kinds[i] : done === total ? "noise" : "waiting");
  const opened = new Set(run.order.slice(0, done).map((i) => run.labels[i])).size;

  const crescents = shapeRun("crescents", crescentRadius);
  const uneven = shapeRun("densities", unevenRadius);
  const odd = trialRun("odd", { eps: oddRadius, minPts: ODD_MIN });
  const oddCount = odd.cloud.truth.filter((t) => t < 0).length;

  // The questions are answered from the runs themselves.
  const closer = dbscan(points, 0.05, OPENING.minPts);
  const closerKind: Kind = closer.kinds[LOOKED];
  const openingNear = neighbours(points, LOOKED, OPENING.eps).length;
  const closerNear = neighbours(points, LOOKED, 0.05).length;
  const kindNames: [Kind, string][] = [["core", tr("au cœur", "at the core")], ["border", tr("au bord", "on the border")], ["noise", tr("du bruit", "noise")]];
  const settled = dbscan(points, OPENING.eps, OPENING.minPts);
  const settledGroups = groupCount(settled.labels);
  const groupOptions = [...new Set([1, 2, 3, 4, settledGroups])].sort((a, b) => a - b);
  const radiusOptions = [0.03, 0.06, 0.1];
  const radiusFound = radiusOptions.map((r) => shapeRun("crescents", r));
  const bestRadius = radiusFound.reduce((top, r, i) => (r.found > radiusFound[top].found ? i : top), 0);
  const bestOfAll = RADII.reduce((top, r) => (shapeRun("densities", r).found > shapeRun("densities", top).found ? r : top), RADII[0]);
  const bestUneven = shapeRun("densities", bestOfAll);
  const unevenRight = bestUneven.found >= 0.95 ? 0 : 1;
  const wide = trialRun("odd", { eps: ODD_AT, minPts: ODD_MIN });
  const wideRight = wide.caught === oddCount ? 0 : wide.caught <= 2 ? 2 : 1;
  const clean = trialRun("odd", { eps: GOOD_ODD, minPts: ODD_MIN });

  const stage = (active: number) => {
    if (active === 0) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("voisins dans son cercle", "neighbors in its circle")} <b>{near}</b></span>
            <span>{tr("au cœur", "at the core")} <b>{run.kinds.filter((k) => k === "core").length}</b></span>
            <span>{tr("au bord", "on the border")} <b>{run.kinds.filter((k) => k === "border").length}</b></span>
            <span>{tr("bruit", "noise")} <b>{run.kinds.filter((k) => k === "noise").length}</b></span>
          </div>
          <div className="panel">
            <DensityPlane points={points} mark={(i) => run.kinds[i]} colour={(i) => colourOf(run.labels[i])} circle={{ at: looked, eps }} onSelect={setLooked}
              label={tr("Les observations et le cercle du point regardé", "The observations and the circle of the point being looked at")} />
          </div>
          <Kinds />
        </>
      );
    }
    if (active === 1) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("points rattachés", "points attached")} <b>{done}</b></span>
            <span>{tr("groupes ouverts", "groups opened")} <b>{opened}</b></span>
            <span>{done} / {total}</span>
          </div>
          <div className="panel">
            <DensityPlane points={points} mark={mark} colour={(i) => (joined.has(i) ? colourOf(run.labels[i]) : MUTED)} circle={latest === null ? undefined : { at: latest, eps }}
              label={tr("Les groupes en train de se propager", "The groups as they spread")} />
          </div>
          <p className="muted small-text">{tr("Le cercle entoure le dernier point rattaché. S’il est au cœur, ses voisins suivent ; au bord, la propagation s’arrête là.", "The circle surrounds the last point attached. If it is at the core, its neighbors follow; on the border, the spreading stops there.")}</p>
        </>
      );
    }
    if (active === 2) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("points dans le bon groupe", "points in the right group")} <b>{percent(crescents.found)}</b></span>
            <span>{tr("groupes trouvés", "groups found")} <b>{groupCount(crescents.run.labels)}</b></span>
            <span>{tr("k-means", "k-means")} <b>{percent(crescents.kmeans)}</b></span>
          </div>
          <div className="panel">
            <DensityPlane points={crescents.cloud.points} mark={(i) => crescents.run.kinds[i]} colour={(i) => colourOf(crescents.run.labels[i])}
              label={tr("Les deux croissants, groupés avec le rayon essayé", "The two crescents, grouped with the radius tried")} />
          </div>
          <Kinds />
          <ReachChart values={crescents.reach} eps={crescentRadius} label={tr("Le rayon dont chaque point a besoin pour être au cœur, et le rayon essayé", "The radius each point needs to be at the core, and the radius tried")} />
        </>
      );
    }
    if (active === 3) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("points dans le bon groupe", "points in the right group")} <b>{percent(uneven.found)}</b></span>
            <span>{tr("groupes trouvés (3 attendus)", "groups found (3 expected)")} <b>{groupCount(uneven.run.labels)}</b></span>
            <span>{tr("points de bruit", "noise points")} <b>{noiseCount(uneven.run.labels)}</b></span>
          </div>
          <div className="panel">
            <DensityPlane points={uneven.cloud.points} mark={(i) => uneven.run.kinds[i]} colour={(i) => colourOf(uneven.run.labels[i])}
              label={tr("Deux groupes serrés et un groupe lâche, groupés avec le rayon essayé", "Two tight groups and a loose one, grouped with the radius tried")} />
          </div>
          <Kinds />
        </>
      );
    }
    return (
      <>
        <div className="lesson-readout">
          <span>{tr("journées anormales repérées", "abnormal days spotted")} <b>{odd.caught} / {oddCount}</b></span>
          <span>{tr("fausses alertes", "false alarms")} <b>{odd.alarms}</b></span>
          <span>{tr("rayon", "radius")} <b>{num(oddRadius, 3)}</b></span>
        </div>
        <div className="panel">
          <DensityPlane points={odd.cloud.points} mark={(i) => odd.run.kinds[i]} colour={(i) => (odd.run.labels[i] < 0 ? CORAL : colourOf(odd.run.labels[i]))}
            ringed={odd.cloud.truth.flatMap((t, i) => (t < 0 ? [i] : []))} label={tr("Les observations, selon les groupes que DBSCAN leur donne", "The observations, by the groups DBSCAN gives them")} />
        </div>
        <p className="muted small-text">{tr("Cerclées : les journées vraiment anormales, que DBSCAN ne connaît pas. Croix : celles qu’il laisse en bruit.", "Circled: the days that are truly abnormal, which DBSCAN does not know about. Crosses: the ones it leaves as noise.")}</p>
      </>
    );
  };

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Ce que contient un cercle", "What a circle holds")}
          keep={tr("un point est au cœur s’il compte assez de voisins dans son rayon ; au bord s’il est à portée d’un point au cœur ; sinon c’est du bruit.", "a point is at the core if it has enough neighbors within its radius; on the border if it is within reach of a core point; otherwise it is noise.")}>
          <p>{tr("DBSCAN ne cherche pas de centres : chaque point regarde autour de lui, dans un cercle de rayon ε, et compte ses voisins. Assez de voisins (minPts), c’est un point au cœur d’une zone dense.", "DBSCAN looks for no centers: each point looks around itself, within a circle of radius ε, and counts its neighbors. Enough neighbors (minPts) makes it a point at the core of a dense area.")}</p>
          <Quiz question={tr(`Le point n° ${LOOKED + 1} a ${openingNear} voisins dans son cercle de ${num(OPENING.eps, 2)}, assez pour être au cœur avec ${OPENING.minPts} demandés. Si l’on rétrécit le cercle à 0,05, que devient-il ?`, `Point no. ${LOOKED + 1} has ${openingNear} neighbors in its circle of ${num(OPENING.eps, 2)}, enough to be at the core with ${OPENING.minPts} asked for. If the circle shrinks to 0.05, what does it become?`)}
            options={kindNames.map(([, name]) => name)}
            right={kindNames.findIndex(([k]) => k === closerKind)}
            onAnswer={() => { setLooked(LOOKED); setMinPts(OPENING.minPts); setEps(0.05); }}
            why={tr(`Il n’a plus que ${closerNear} voisins dans son cercle, sous les ${OPENING.minPts} demandés. ${closerKind === "border" ? "Mais un point au cœur reste à sa portée : il est au bord." : closerKind === "noise" ? "Et aucun point au cœur n’est à sa portée : c’est du bruit." : "C’est encore assez pour être au cœur."}`,
              `It has only ${closerNear} neighbors left in its circle, under the ${OPENING.minPts} asked for. ${closerKind === "border" ? "But a core point is still within its reach: it is on the border." : closerKind === "noise" ? "And no core point is within its reach: it is noise." : "That is still enough to be at the core."}`)} />
          <Do>
            <Slider question={LOOK} value={looked + 1} min={1} max={points.length} onChange={(n) => setLooked(n - 1)} />
            <Slider question={RADIUS} value={eps} output={num(eps, 3)} min={0.02} max={0.2} step={0.005} ends={RADIUS_ENDS} onChange={setEps} />
            <Slider question={NEIGHBOURS} value={minPts} min={2} max={15} ends={[tr("peu exigeant", "not demanding"), tr("exigeant", "demanding")]} onChange={setMinPts} />
          </Do>
          <See>{kindReading({ kind, near, min: minPts })}</See>
        </Step>

        <Step title={tr("Un groupe se propage", "A group spreads")}
          keep={spoken.spread ? tr("un groupe se propage de point au cœur en point au cœur ; il prend n’importe quelle forme, et leur nombre n’est pas donné au départ.", "a group spreads from core point to core point; it can take any shape, and their number is not given at the start.") : undefined}>
          <p>{tr("Un point au cœur ouvre un groupe, qui gagne tous ses voisins ; ceux qui sont eux aussi au cœur gagnent à leur tour les leurs, et ainsi de suite. Un point au bord est rattaché mais ne propage rien.", "A core point opens a group, which gains all its neighbors; those that are also at the core gain theirs in turn, and so on. A border point is attached but spreads nothing.")}</p>
          <Quiz question={tr(`Avec un rayon de ${num(OPENING.eps, 2)} et ${OPENING.minPts} voisins, combien de groupes la propagation ouvre-t-elle, sans qu’on lui en donne le nombre ?`, `With a radius of ${num(OPENING.eps, 2)} and ${OPENING.minPts} neighbors, how many groups does the spreading open, without being told the number?`)}
            options={groupOptions.map((g) => tr(`${g} groupe${g > 1 ? "s" : ""}`, `${g} group${g > 1 ? "s" : ""}`))}
            right={groupOptions.indexOf(settledGroups)}
            onAnswer={() => { setSpoken((s) => ({ ...s, spread: true })); setEps(OPENING.eps); setMinPts(OPENING.minPts); player.end(); }}
            why={tr(`${settledGroups} groupe${settledGroups > 1 ? "s" : ""} : la propagation s’arrête au bord de chaque nuage, et ${noiseCount(settled.labels)} points restent du bruit.`, `${settledGroups} group${settledGroups > 1 ? "s" : ""}: the spreading stops at the edge of each cloud, and ${noiseCount(settled.labels)} points stay noise.`)} />
          <Do>
            <div className="row">
              <button type="button" className="btn primary" disabled={done >= total} onClick={() => player.go(player.step + 1)}>{tr("Étape suivante", "Next step")}</button>
              <button type="button" className="btn" onClick={player.toggle}>{player.running ? tr("Pause", "Pause") : tr("Lecture", "Play")}</button>
              <button type="button" className="btn" onClick={() => player.go(1)}>{tr("Recommencer", "Start again")}</button>
            </div>
          </Do>
          <See>{spreadReading({ done, total, groups: groupCount(run.labels) })}</See>
        </Step>

        <Step title={tr("Le rayon décide", "The radius decides")}
          keep={tr("un rayon trop court brise les groupes, trop long les soude ; la courbe des distances au voisin aide à le choisir.", "a radius that is too short breaks groups apart, one that is too long fuses them; the curve of neighbor distances helps choose it.")}>
          <p>{tr("Deux croissants imbriqués : k-means les coupe en deux demi-plans, DBSCAN peut les suivre. À condition de bien choisir le rayon, car lui seul fixe ce qui est « proche ». La courbe en bas donne, pour chaque point, le rayon dont il a besoin pour être au cœur.", "Two interlocking crescents: k-means cuts them in two half-planes, DBSCAN can follow them. As long as the radius is well chosen, because it alone sets what is “near”. The curve below gives, for each point, the radius it needs to be at the core.")}</p>
          <Quiz question={tr("Lequel de ces trois rayons retrouve chacun des deux croissants ?", "Which of these three radii finds each of the two crescents?")}
            options={radiusOptions.map((r) => num(r, 2))}
            right={bestRadius}
            onAnswer={() => setCrescentRadius(radiusOptions[bestRadius])}
            why={tr(`À ${num(radiusOptions[0], 2)}, ${percent(radiusFound[0].found)} des points sont bien groupés (${groupCount(radiusFound[0].run.labels)} groupes en miettes) ; à ${num(radiusOptions[1], 2)}, ${percent(radiusFound[1].found)} ; à ${num(radiusOptions[2], 2)}, ${percent(radiusFound[2].found)}, les deux croissants soudés en ${groupCount(radiusFound[2].run.labels)}. k-means n’atteint que ${percent(radiusFound[0].kmeans)}.`,
              `At ${num(radiusOptions[0], 2)}, ${percent(radiusFound[0].found)} of the points are grouped correctly (${groupCount(radiusFound[0].run.labels)} groups in pieces); at ${num(radiusOptions[1], 2)}, ${percent(radiusFound[1].found)}; at ${num(radiusOptions[2], 2)}, ${percent(radiusFound[2].found)}, the two crescents fused into ${groupCount(radiusFound[2].run.labels)}. k-means only reaches ${percent(radiusFound[0].kmeans)}.`)} />
          <Do>
            <Slider question={TRY_RADIUS} value={crescentRadius} output={num(crescentRadius, 3)} min={0.01} max={0.2} step={0.005} ends={SHAPE_ENDS} onChange={setCrescentRadius} />
          </Do>
          <See>{radiusReading({ found: crescents.found, groups: groupCount(crescents.run.labels), truth: 2, uneven: false })}</See>
        </Step>

        <Step title={tr("Un seul rayon pour tous", "One radius for everyone")}
          keep={spoken.uneven ? tr("un seul rayon vaut pour tout le monde : des groupes de densités très différentes le mettent en échec.", "a single radius applies to everyone: groups of very different densities defeat it.") : undefined}>
          <p>{tr("Deux groupes serrés et un groupe lâche. Le même rayon s’applique à tous les points : ce qui est proche dans un groupe serré est loin dans le groupe lâche.", "Two tight groups and a loose one. The same radius applies to every point: what is near in a tight group is far in the loose group.")}</p>
          <Quiz question={tr("Existe-t-il un rayon qui retrouve à la fois les deux groupes serrés et le groupe lâche ?", "Is there a radius that finds both the two tight groups and the loose one?")}
            options={[tr("Oui, il suffit de bien le choisir", "Yes, you only have to choose it well"), tr("Non, aucun rayon ne convient aux trois", "No, no radius suits all three")]}
            right={unevenRight}
            onAnswer={() => { setSpoken((s) => ({ ...s, uneven: true })); setUnevenRadius(bestOfAll); }}
            why={tr(`Sur tous les rayons de 0,01 à 0,2, le meilleur est ${num(bestOfAll, 3)} : ${percent(bestUneven.found)} des points bien groupés, ${groupCount(bestUneven.run.labels)} groupes et ${noiseCount(bestUneven.run.labels)} points de bruit. Plus court, le groupe lâche n’est que du bruit ; plus long, les deux groupes serrés se soudent.`,
              `Among all the radii from 0.01 to 0.2, the best is ${num(bestOfAll, 3)}: ${percent(bestUneven.found)} of the points grouped correctly, ${groupCount(bestUneven.run.labels)} groups and ${noiseCount(bestUneven.run.labels)} noise points. Shorter, the loose group is only noise; longer, the two tight groups fuse.`)} />
          <Do>
            <Slider question={TRY_RADIUS} value={unevenRadius} output={num(unevenRadius, 3)} min={0.01} max={0.2} step={0.005} ends={SHAPE_ENDS} onChange={setUnevenRadius} />
          </Do>
          <See>{radiusReading({ found: uneven.found, groups: groupCount(uneven.run.labels), truth: 3, uneven: true })}</See>
        </Step>

        <Step title={tr("Le bruit est une réponse", "Noise is an answer")}
          keep={tr("les points que DBSCAN laisse en bruit sont des observations isolées : de quoi repérer des anomalies, à condition d’un rayon qui ne les rattache à rien.", "the points DBSCAN leaves as noise are isolated observations: a way to spot anomalies, provided the radius attaches them to nothing.")}>
          <p>{tr("Des journées de marché sur deux mesures : les journées ordinaires forment un nuage, quelques journées anormales sont loin de tout. DBSCAN les laisse de côté sans qu’on lui ait dit lesquelles elles sont.", "Market days on two measures: the ordinary days form a cloud, a few abnormal days are far from everything. DBSCAN leaves them aside without being told which they are.")}</p>
          <Quiz question={tr(`Avec un rayon de ${num(GOOD_ODD, 2)}, les ${oddCount} journées anormales sont du bruit. Si l’on élargit à ${num(ODD_AT, 1)}, combien le restent ?`, `With a radius of ${num(GOOD_ODD, 2)}, the ${oddCount} abnormal days are noise. If it is widened to ${num(ODD_AT, 1)}, how many stay so?`)}
            options={[tr(`les ${oddCount}`, `all ${oddCount}`), tr("la plupart, mais pas toutes", "most, but not all"), tr("une seule ou presque", "one or hardly more")]}
            right={wideRight}
            onAnswer={() => setOddRadius(ODD_AT)}
            why={tr(`${wide.caught} sur ${oddCount} : à ce rayon presque toutes ont des voisins, elles se fondent dans les journées ordinaires. À ${num(GOOD_ODD, 2)}, ${clean.caught} sur ${oddCount} sont repérées, avec ${clean.alarms} fausse${clean.alarms > 1 ? "s" : ""} alerte${clean.alarms > 1 ? "s" : ""}.`,
              `${wide.caught} of ${oddCount}: at this radius almost all have neighbors, they blend into the ordinary days. At ${num(GOOD_ODD, 2)}, ${clean.caught} of ${oddCount} are spotted, with ${clean.alarms} false ${clean.alarms === 1 ? "alarm" : "alarms"}.`)} />
          <Do>
            <Slider question={RADIUS} value={oddRadius} output={num(oddRadius, 3)} min={0.02} max={0.35} step={0.005} ends={RADIUS_ENDS} onChange={setOddRadius} />
          </Do>
          <See>{tr(`Avec un rayon de ${num(oddRadius, 3)}, ${odd.caught} journée${odd.caught > 1 ? "s" : ""} anormale${odd.caught > 1 ? "s" : ""} sur ${oddCount} reste${odd.caught > 1 ? "nt" : ""} du bruit, et ${odd.alarms} journée${odd.alarms > 1 ? "s" : ""} ordinaire${odd.alarms > 1 ? "s sont prises" : " est prise"} pour du bruit.`,
            `With a radius of ${num(oddRadius, 3)}, ${odd.caught} of ${oddCount} abnormal days stay noise, and ${odd.alarms} ordinary ${odd.alarms === 1 ? "day is" : "days are"} taken for noise.`)}</See>
        </Step>

        <Step title={tr("Et si on casse les réglages ?", "And if you break the settings?")}>
          <p>{tr("L’atelier laisse jouer avec le cercle, la propagation et la forme des groupes, et les défis cassent DBSCAN : un rayon trop court, du bruit qui fait pont entre deux nuages, des anomalies qui passent.", "The workshop lets you play with the circle, the spreading and the shape of the groups, and the challenges break DBSCAN: a radius that is too short, noise that bridges two clouds, anomalies that slip through.")}</p>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr(`Un point compte 5 voisins dans son cercle, minPts vaut ${OPENING.minPts}, et un point au cœur est à sa portée. Il est…`, `A point has 5 neighbors in its circle, minPts is ${OPENING.minPts}, and a core point is within its reach. It is…`),
          options: [tr("au bord", "on the border"), tr("au cœur", "at the core"), tr("du bruit", "noise")], right: 0,
          why: tr("Trop peu de voisins pour être au cœur, mais à portée d’un point au cœur : il est rattaché au groupe sans le propager.", "Too few neighbors to be at the core, but within reach of a core point: it is attached to the group without spreading it."),
        },
        {
          question: tr("DBSCAN demande-t-il le nombre de groupes au départ ?", "Does DBSCAN ask for the number of groups at the start?"),
          options: [tr("Non : il sort de la propagation", "No: it comes out of the spreading"), tr("Oui, comme k-means", "Yes, like k-means")], right: 0,
          why: tr("On règle un rayon et un nombre de voisins ; le nombre de groupes en découle, et il peut être de zéro à beaucoup.", "You set a radius and a number of neighbors; the number of groups follows, and it can be anything from zero to many."),
        },
        {
          question: tr("Deux nuages sont soudés par des points perdus qui servent de relais. Que faire ?", "Two clouds are fused by stray points acting as relays. What should you do?"),
          options: [tr("Monter minPts : ces points ne seront plus au cœur", "Raise minPts: those points will no longer be at the core"), tr("Élargir le rayon", "Widen the radius")], right: 0,
          why: tr("Exiger plus de voisins retire aux points perdus le droit de propager ; élargir le rayon les rattacherait davantage.", "Requiring more neighbors takes away from the stray points the right to spread; widening the radius would attach them even more."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Un point est au cœur s’il compte assez de voisins dans son rayon ; au bord s’il est à portée d’un point au cœur ; sinon c’est du bruit.", "A point is at the core if it has enough neighbors within its radius; on the border if it is within reach of a core point; otherwise it is noise.")}</li>
          <li>{tr("Un groupe se propage de point au cœur en point au cœur : il peut prendre n’importe quelle forme, et leur nombre n’est pas donné au départ.", "A group spreads from core point to core point: it can take any shape, and their number is not given at the start.")}</li>
          <li>{tr("Un rayon trop court brise les groupes, trop long les soude ; un seul rayon pour tous met en échec des groupes de densités très différentes.", "A radius that is too short breaks groups apart, one that is too long fuses them; a single radius for everyone defeats groups of very different densities.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, le calcul à la main et les pièges", "The idea in plain words, the formula live, the calculation by hand and the pitfalls")}</summary>
          <Deeper near={near} eps={eps} minPts={minPts} kind={kind} />
        </details>
      </div>
    </>
  );
}
