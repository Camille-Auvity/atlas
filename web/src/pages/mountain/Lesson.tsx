import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { PlayBar } from "../../components/lab/PlayBar";
import { useStepper } from "../../components/lab/useStepper";
import { MOUNTAIN_CHALLENGES } from "../../lib/challenges/mountain";
import { altitude, curvature, FLAT, gradient, heading, lowest, NEAR, PRESETS, run, spotAt, steepness, type Point } from "../../lib/demos/mountain";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { groundReading, landingReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { NARROW_ETA, OPENING, OTHER_SIDE, pair, PERIOD, START_X, START_Y, STEPS, WIDE_ETA } from "./settings";
import { Challenged, Eta, Ground, Positions } from "./views";
import { dmath } from "../../lib/dmath";

const [, NARROW, WIDE] = MOUNTAIN_CHALLENGES;
const RELIEF = PRESETS[0].relief;

/** The lesson of the gradient mountain: the slope under the ball, the walk down, the start that decides, a step too large, a step too small. */
export function MountainLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [walker, setWalker] = useState<Point>(OPENING.walker);
  const [eta, setEta] = useState(OPENING.eta);
  const [start, setStart] = useState<Point>(OPENING.walker);
  const [bigEta, setBigEta] = useState(NARROW.broken.eta);
  const [smallEta, setSmallEta] = useState(WIDE.broken.eta);
  const walking = useStepper(1, STEPS + 1, PERIOD);
  const restarting = useStepper(1, STEPS + 1, PERIOD);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the walk itself, not written down.
  const floor = lowest(RELIEF);
  const g = gradient(RELIEF, walker[0], walker[1]);
  const startG = gradient(RELIEF, OPENING.walker[0], OPENING.walker[1]);
  const up = heading(startG).word;
  const down = heading([-startG[0], -startG[1]]).word;
  const across = heading([-startG[1], startG[0]]).word;
  const here = heading(g);

  const walkRun = run(RELIEF, walker, eta, STEPS);
  const frame = walking.step - 1;
  const at = walkRun.path[frame];
  const standing = spotAt(RELIEF, at[0], at[1]);
  const slope = steepness(gradient(RELIEF, at[0], at[1]));
  const opening = run(RELIEF, OPENING.walker, OPENING.eta, STEPS);
  const rightWalk = opening.altitude < floor.altitude + NEAR && opening.slope < FLAT ? 0 : opening.edge ? 2 : 1;

  const otherRun = run(RELIEF, start, OPENING.eta, STEPS);
  const other = run(RELIEF, OTHER_SIDE, OPENING.eta, STEPS);
  const sameEnd = dmath.hypot(other.end[0] - opening.end[0], other.end[1] - opening.end[1]) < 0.05;
  const rightStart = sameEnd ? 0 : other.altitude < floor.altitude + NEAR ? 2 : 1;
  const startFrame = restarting.step - 1;
  const startAt = otherRun.path[startFrame];

  const bigFloor = lowest(NARROW.relief);
  const bigNow = run(NARROW.relief, NARROW.broken.start, NARROW.broken.eta, NARROW.steps);
  const bigFine = run(NARROW.relief, NARROW.broken.start, NARROW_ETA, NARROW.steps);
  const bigShown = run(NARROW.relief, NARROW.broken.start, bigEta, NARROW.steps);
  const bottomCurve = curvature(NARROW.relief, bigFloor.at[0], bigFloor.at[1]).xx;
  const rightBig = bigFine.altitude < bigFloor.altitude + NEAR && bigFine.slope < FLAT ? 0 : bigFine.altitude > bigFloor.altitude + 0.3 ? 1 : 2;

  const wideFloor = lowest(WIDE.relief);
  const smallNow = run(WIDE.relief, WIDE.broken.start, WIDE.broken.eta, WIDE.steps);
  const smallFine = run(WIDE.relief, WIDE.broken.start, WIDE_ETA, WIDE.steps);
  const smallShown = run(WIDE.relief, WIDE.broken.start, smallEta, WIDE.steps);
  const rightSmall = smallFine.altitude < wideFloor.altitude + NEAR && smallFine.slope < FLAT ? 2 : smallFine.slope > 0.5 ? 1 : 0;

  const rewindWalk = () => walking.go(1);
  const rewindStart = () => restarting.go(1);

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("altitude ici", "altitude here")} <b>{num(altitude(RELIEF, walker[0], walker[1]), 2)}</b></span>
          <span>{tr("pente", "slope")} <b>{num(steepness(g), 2)}</b></span>
          <span>{tr("le sol monte vers", "the ground rises toward")} <b>{here.word}</b></span>
        </div>
      );
    }
    if (active === 1 || active === 2) {
      const [steps, point] = active === 1 ? [frame, at] : [startFrame, startAt];
      return (
        <div className="lesson-readout">
          <span>{tr("pas", "step")} <b>{steps} / {STEPS}</b></span>
          <span>{tr("altitude", "altitude")} <b>{num(altitude(RELIEF, point[0], point[1]), 2)}</b></span>
          <span>{tr("point le plus bas du relief", "lowest point of the terrain")} <b>{num(floor.altitude, 2)}</b></span>
        </div>
      );
    }
    const [run_, floor_, eta_] = active === 3 ? [bigShown, bigFloor, bigEta] : [smallShown, wideFloor, smallEta];
    return (
      <div className="lesson-readout">
        <span>η <b>{num(eta_, 3)}</b></span>
        <span>{tr("altitude à l’arrivée", "altitude at arrival")} <b>{num(run_.altitude, 2)}</b></span>
        <span>{tr("fond du creux", "bottom of the hollow")} <b>{num(floor_.altitude, 2)}</b></span>
        <span>{tr("pente à l’arrivée", "slope at arrival")} <b>{num(run_.slope, 2)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Ground feel relief={RELIEF} walker={walker} onWalker={setWalker} />}
      {active === 1 && <Ground relief={RELIEF} walker={walker} onWalker={(next) => { setWalker(next); rewindWalk(); }} here={at} path={walkRun.path.slice(0, frame + 1)} />}
      {active === 2 && <Ground relief={RELIEF} walker={start} onWalker={(next) => { setStart(next); rewindStart(); }} here={startAt} path={otherRun.path.slice(0, startFrame + 1)} />}
      {active === 3 && <Challenged challenge={NARROW} knobs={{ start: NARROW.broken.start, eta: bigEta }} />}
      {active === 4 && <Challenged challenge={WIDE} knobs={{ start: WIDE.broken.start, eta: smallEta }} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Sentir la pente : la flèche montre où le sol monte", "Feeling the slope: the arrow shows where the ground rises")}
          keep={guessed.slope ? tr("le gradient pointe là où le sol monte le plus vite, et sa longueur dit la raideur ; la descente fait le pas inverse : θ ← θ − η∇L(θ).", "the gradient points where the ground rises fastest, and its length tells the steepness; the descent takes the opposite step: θ ← θ − η∇L(θ).") : undefined}>
          <p>{tr("Le relief est la perte d’un modèle à deux paramètres, vue de dessus : chaque point de la carte est un choix de paramètres, et son altitude l’erreur qui en résulte. La bille ne voit rien de loin : elle sent seulement la pente sous ses pieds, que la flèche dessine.",
            "The terrain is the loss of a model with two parameters, seen from above: each point of the map is a choice of parameters, and its altitude the error that results. The ball sees nothing from afar: it only feels the slope under its feet, which the arrow draws.")}</p>
          <Quiz question={tr(`Au point de départ ${pair(OPENING.walker[0], OPENING.walker[1])}, le sol monte vers ${up}. Pour descendre, la bille va vers…`,
            `At the starting point ${pair(OPENING.walker[0], OPENING.walker[1])}, the ground rises toward ${up}. To go down, the ball heads toward…`)}
            options={[up, down, across]}
            right={1}
            onAnswer={() => { guess("slope"); setWalker(OPENING.walker); }}
            why={tr(`${down} : le pas de la descente est −η fois le gradient, donc à l’opposé de la flèche. La pente vaut ${num(steepness(startG), 2)} ici : avec η = ${num(OPENING.eta, 2)}, le premier pas est de ${num(OPENING.eta * steepness(startG), 2)}.`,
              `${down}: the step of the descent is −η times the gradient, so opposite the arrow. The slope is ${num(steepness(startG), 2)} here: with η = ${num(OPENING.eta, 2)}, the first step is ${num(OPENING.eta * steepness(startG), 2)} long.`)} />
          <Do><Positions point={walker} onChange={setWalker} /></Do>
          <See>{groundReading({ steep: steepness(g), up: here.word, down: heading([-g[0], -g[1]]).word, spot: spotAt(RELIEF, walker[0], walker[1]) })}</See>
        </Step>

        <Step title={tr("Descendre : un pas à la fois, dans le brouillard", "Walking down: one step at a time, in the fog")}
          keep={guessed.walk ? tr("une pente nulle n’est pas un minimum : la descente s’arrête dès que le sol est plat sous ses pieds, même si un creux plus profond existe ailleurs.", "a zero slope is not a minimum: the descent stops as soon as the ground is flat under its feet, even if a deeper hollow exists elsewhere.") : undefined}>
          <p>{tr("À chaque pas, la bille sent la pente et part à l’opposé de la flèche, d’une longueur proportionnelle à la pente. Puis elle recommence. Appuyez sur Lecture : elle s’arrête quand la pente devient nulle.",
            "At each step, the ball feels the slope and moves opposite the arrow, by a length proportional to the slope. Then it starts again. Press Play: it stops when the slope becomes zero.")}</p>
          <Quiz question={tr(`Du point de départ ${pair(OPENING.walker[0], OPENING.walker[1])}, avec η = ${num(OPENING.eta, 2)}, la descente de ${STEPS} pas s’arrête…`,
            `From the starting point ${pair(OPENING.walker[0], OPENING.walker[1])}, with η = ${num(OPENING.eta, 2)}, the ${STEPS}-step descent stops…`)}
            options={[tr("au point le plus bas du relief", "at the lowest point of the terrain"), tr("dans un creux, mais pas le plus profond", "in a hollow, but not the deepest"), tr("sur le bord de la carte", "on the edge of the map")]}
            right={rightWalk}
            onAnswer={() => { guess("walk"); setWalker(OPENING.walker); setEta(OPENING.eta); rewindWalk(); }}
            why={tr(`À l’altitude ${num(opening.altitude, 2)}, avec une pente de ${num(opening.slope, 2)} : un creux, bien moins profond que le point le plus bas du relief, à ${num(floor.altitude, 2)}. Rien ne dit à la descente qu’il existe mieux ailleurs.`,
              `At altitude ${num(opening.altitude, 2)}, with a slope of ${num(opening.slope, 2)}: a hollow, far shallower than the lowest point of the terrain, at ${num(floor.altitude, 2)}. Nothing tells the descent that there is something better elsewhere.`)} />
          <Do>
            <PlayBar playing={walking.running} onToggle={walking.toggle} onBack={() => walking.go(walking.step - 1)} onForward={() => walking.go(walking.step + 1)} onReset={rewindWalk}
              speed={walking.speed} onSpeed={walking.setSpeed} label={tr(`pas ${frame} sur ${STEPS}`, `step ${frame} of ${STEPS}`)} />
            <Eta eta={eta} onChange={(next) => { setEta(next); rewindWalk(); }} />
          </Do>
          <See>{landingReading({ steps: frame, altitude: altitude(RELIEF, at[0], at[1]), floor: floor.altitude, slope, edge: walkRun.path.slice(0, frame + 1).some(([x, y]) => x === 0 || x === 1 || y === 0 || y === 1), spot: standing })}</See>
        </Step>

        <Step title={tr("Le départ décide du creux où l’on arrive", "The start decides which hollow you reach")}
          keep={guessed.start ? tr("sur un relief à plusieurs creux, le point de départ décide de celui où l’on arrive : la descente trouve le creux qui est en dessous d’elle, pas le plus profond.", "on terrain with several hollows, the starting point decides which one you end up in: the descent finds the hollow below it, not the deepest one.") : undefined}>
          <p>{tr("Les deux vallées sont séparées par une crête. Une bille posée d’un côté descend dans sa vallée, une bille posée de l’autre côté dans l’autre. Déplacez le départ, et regardez où la descente s’arrête.",
            "The two valleys are separated by a ridge. A ball placed on one side goes down into its valley, a ball placed on the other side into the other. Move the start, and watch where the descent stops.")}</p>
          <Quiz question={tr(`On repart de ${pair(OTHER_SIDE[0], OTHER_SIDE[1])}, de l’autre côté de la crête. La descente s’arrête…`, `We start again from ${pair(OTHER_SIDE[0], OTHER_SIDE[1])}, on the other side of the ridge. The descent stops…`)}
            options={[tr("dans le même creux", "in the same hollow"), tr("nulle part : elle ne s’arrête pas", "nowhere: it does not stop"), tr("dans l’autre creux, le plus profond", "in the other hollow, the deepest")]}
            right={rightStart}
            onAnswer={() => { guess("start"); setStart(OTHER_SIDE); rewindStart(); }}
            why={tr(`À l’altitude ${num(other.altitude, 2)} : le point le plus bas du relief, quand l’autre départ s’arrêtait à ${num(opening.altitude, 2)}. Les deux descentes ont fait exactement la même chose ; seul le départ a changé.`,
              `At altitude ${num(other.altitude, 2)}: the lowest point of the terrain, when the other start stopped at ${num(opening.altitude, 2)}. The two descents did exactly the same thing; only the start changed.`)} />
          <Do>
            <PlayBar playing={restarting.running} onToggle={restarting.toggle} onBack={() => restarting.go(restarting.step - 1)} onForward={() => restarting.go(restarting.step + 1)} onReset={rewindStart}
              speed={restarting.speed} onSpeed={restarting.setSpeed} label={tr(`pas ${startFrame} sur ${STEPS}`, `step ${startFrame} of ${STEPS}`)} />
            <Positions point={start} onChange={(next) => { setStart(next); rewindStart(); }} names={[START_X, START_Y]} />
          </Do>
          <See>{tr(`Départ en ${pair(start[0], start[1])} : après ${startFrame} pas, altitude ${num(altitude(RELIEF, startAt[0], startAt[1]), 2)}. Le point le plus bas du relief est à ${num(floor.altitude, 2)}.`,
            `Start at ${pair(start[0], start[1])}: after ${startFrame} steps, altitude ${num(altitude(RELIEF, startAt[0], startAt[1]), 2)}. The lowest point of the terrain is at ${num(floor.altitude, 2)}.`)}</See>
        </Step>

        <Step title={tr("Un pas trop grand : sortir d’un creux étroit", "A step too large: leaving a narrow hollow")}
          keep={guessed.big ? tr("le pas η se règle sur la courbure : un creux étroit demande un petit pas, et la limite est η < 2 divisé par la courbure.", "the step η is set by the curvature: a narrow hollow needs a small step, and the limit is η < 2 divided by the curvature.") : undefined}>
          <p>{tr("Ce creux est étroit : ses flancs sont raides, et la pente change vite. Un pas qui convenait ailleurs peut dépasser le fond, retomber de l’autre côté plus haut, et s’éloigner à chaque pas.",
            "This hollow is narrow: its sides are steep, and the slope changes fast. A step that suited elsewhere can overshoot the bottom, land on the other side higher up, and drift away at every step.")}</p>
          <Quiz question={tr(`Avec η = ${num(NARROW.broken.eta, 3)}, la descente finit à l’altitude ${num(bigNow.altitude, 2)} (le fond est à ${num(bigFloor.altitude, 2)}). Avec un pas de ${num(NARROW_ETA, 3)}, elle…`,
            `With η = ${num(NARROW.broken.eta, 3)}, the descent ends at altitude ${num(bigNow.altitude, 2)} (the bottom is at ${num(bigFloor.altitude, 2)}). With a step of ${num(NARROW_ETA, 3)}, it…`)}
            options={[tr("arrive au fond et s’y arrête", "reaches the bottom and stops there"), tr("reste loin du fond", "stays far from the bottom"), tr("quitte encore le creux", "still leaves the hollow")]}
            right={rightBig}
            onAnswer={() => { guess("big"); setBigEta(NARROW_ETA); }}
            why={tr(`Au fond, à l’altitude ${num(bigFine.altitude, 2)}, avec une pente nulle. La courbure du creux y est de ${num(bottomCurve, 0)} : η doit rester sous 2 / ${num(bottomCurve, 0)} = ${num(2 / bottomCurve, 4)}. Au-delà, chaque pas dépasse le fond de plus qu’il n’en a parcouru.`,
              `At the bottom, at altitude ${num(bigFine.altitude, 2)}, with a zero slope. The curvature of the hollow there is ${num(bottomCurve, 0)}: η must stay under 2 / ${num(bottomCurve, 0)} = ${num(2 / bottomCurve, 4)}. Beyond that, each step overshoots the bottom by more than it covered.`)} />
          <Do><Eta eta={bigEta} onChange={setBigEta} range={NARROW.etaRange} /></Do>
          <See>{tr(`η = ${num(bigEta, 3)} : altitude ${num(bigShown.altitude, 2)} à l’arrivée pour un fond à ${num(bigFloor.altitude, 2)}, pente ${num(bigShown.slope, 2)}.`,
            `η = ${num(bigEta, 3)}: altitude ${num(bigShown.altitude, 2)} at arrival for a bottom at ${num(bigFloor.altitude, 2)}, slope ${num(bigShown.slope, 2)}.`)}</See>
        </Step>

        <Step title={tr("Un pas trop petit : trop lent pour arriver", "A step too small: too slow to arrive")}
          keep={guessed.small ? tr("un pas trop petit va dans le bon sens mais n’arrive pas : sur un creux large à la pente douce, il en faut un plus grand, et la limite existe aussi.", "a step too small goes the right way but does not arrive: on a wide hollow with a gentle slope, a larger one is needed, and a limit exists there too.") : undefined}>
          <p>{tr("Ce creux est large et sa pente douce. Un pas minuscule va dans le bon sens, mais le nombre de pas est limité : il peut ne pas avoir le temps d’arriver.",
            "This hollow is wide and its slope gentle. A tiny step goes the right way, but the number of steps is limited: it may not have time to arrive.")}</p>
          <Quiz question={tr(`Avec η = ${num(WIDE.broken.eta, 3)}, la descente n’atteint que l’altitude ${num(smallNow.altitude, 2)} en ${WIDE.steps} pas (le fond est à ${num(wideFloor.altitude, 2)}). Avec ${num(WIDE_ETA, 2)}, un pas ${Math.round(WIDE_ETA / WIDE.broken.eta)} fois plus grand, elle…`,
            `With η = ${num(WIDE.broken.eta, 3)}, the descent only reaches altitude ${num(smallNow.altitude, 2)} in ${WIDE.steps} steps (the bottom is at ${num(wideFloor.altitude, 2)}). With ${num(WIDE_ETA, 2)}, a step ${Math.round(WIDE_ETA / WIDE.broken.eta)} times larger, it…`)}
            options={[tr("n’avance pas plus", "goes no farther"), tr("dépasse le fond et repart", "overshoots the bottom and leaves again"), tr("arrive au fond et s’y arrête", "reaches the bottom and stops there")]}
            right={rightSmall}
            onAnswer={() => { guess("small"); setSmallEta(WIDE_ETA); }}
            why={tr(`À l’altitude ${num(smallFine.altitude, 2)}, pente ${num(smallFine.slope, 2)} : au fond. Mais le même pas qui convient ici sortirait du creux étroit de l’étape précédente : aucun pas ne convient à tous les creux.`,
              `At altitude ${num(smallFine.altitude, 2)}, slope ${num(smallFine.slope, 2)}: at the bottom. But the very step that suits here would leave the narrow hollow of the previous step: no step suits every hollow.`)} />
          <Do><Eta eta={smallEta} onChange={setSmallEta} range={WIDE.etaRange} /></Do>
          <See>{tr(`η = ${num(smallEta, 3)} : altitude ${num(smallShown.altitude, 2)} à l’arrivée pour un fond à ${num(wideFloor.altitude, 2)}, pente ${num(smallShown.slope, 2)}.`,
            `η = ${num(smallEta, 3)}: altitude ${num(smallShown.altitude, 2)} at arrival for a bottom at ${num(wideFloor.altitude, 2)}, slope ${num(smallShown.slope, 2)}.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Le gradient pointe vers…", "The gradient points toward…"),
          options: [tr("là où le sol descend le plus vite", "where the ground goes down fastest"), tr("là où le sol monte le plus vite", "where the ground rises fastest")], right: 1,
          why: tr(`Au point de départ, il pointe vers ${up} ; la descente va vers ${down}, à l’opposé.`, `At the starting point, it points toward ${up}; the descent goes toward ${down}, the opposite way.`),
        },
        {
          question: tr("Quand la pente devient nulle, la descente a-t-elle trouvé le point le plus bas ?", "When the slope becomes zero, has the descent found the lowest point?"),
          options: [tr("oui, forcément", "yes, necessarily"), tr("pas forcément : un creux moins profond, un col ou un sommet ont aussi une pente nulle", "not necessarily: a shallower hollow, a saddle or a peak also has a zero slope")], right: 1,
          why: tr(`Du départ ${pair(OPENING.walker[0], OPENING.walker[1])}, elle s’arrête à l’altitude ${num(opening.altitude, 2)} avec une pente nulle, alors que le point le plus bas est à ${num(floor.altitude, 2)}.`,
            `From the start ${pair(OPENING.walker[0], OPENING.walker[1])}, it stops at altitude ${num(opening.altitude, 2)} with a zero slope, while the lowest point is at ${num(floor.altitude, 2)}.`),
        },
        {
          question: tr("Peut-on régler le pas η une fois pour toutes ?", "Can the step η be set once and for all?"),
          options: [tr("oui, un bon pas convient partout", "yes, a good step suits everywhere"), tr("non : il dépend de la courbure, étroite ou large, qui change d’un endroit à l’autre", "no: it depends on the curvature, narrow or wide, which changes from place to place")], right: 1,
          why: tr(`${num(NARROW_ETA, 3)} arrive au fond du creux étroit, mais n’aurait pas de quoi avancer dans le creux large ; ${num(WIDE_ETA, 2)} arrive dans le large, mais sortirait de l’étroit.`,
            `${num(NARROW_ETA, 3)} reaches the bottom of the narrow hollow, but would not get far in the wide one; ${num(WIDE_ETA, 2)} arrives in the wide one, but would leave the narrow one.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Le gradient pointe là où le sol monte le plus vite ; la descente fait le pas inverse : θ ← θ − η∇L(θ).", "The gradient points where the ground rises fastest; the descent takes the opposite step: θ ← θ − η∇L(θ).")}</li>
          <li>{tr("Une pente nulle n’est pas un minimum : un sommet, un col et un creux ont tous un gradient nul. Seule la courbure les distingue.", "A zero slope is not a minimum: a peak, a saddle and a hollow all have a zero gradient. Only the curvature tells them apart.")}</li>
          <li>{tr("Sur un relief à plusieurs creux, le point de départ décide du creux où l’on arrive. La descente ne voit que la pente sous ses pieds.", "On terrain with several hollows, the starting point decides which hollow you end up in. The descent only sees the slope under its feet.")}</li>
          <li>{tr("Le pas η se règle sur la courbure : trop grand pour un creux étroit, il en sort ; trop petit pour une pente douce, il n’arrive pas.", "The step η is set by the curvature: too large for a narrow hollow, and it jumps out; too small for a gentle slope, and it never arrives.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, le gradient en direct, sommet, col et creux par la courbure, et les pièges", "The idea in plain words, the gradient live, peak, saddle and hollow by curvature, and the pitfalls")}</summary>
          <Deeper relief={RELIEF} walker={walker} eta={eta} />
        </details>
      </div>
    </>
  );
}
