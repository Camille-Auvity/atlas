import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { SelfCheck, Quiz } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { useReplay } from "../../components/fiche/useReplay";
import { Slider } from "../../components/lab/Controls";
import { ParabolaPlot } from "../../components/lab/descentCharts";
import { AMBER, CORAL, MINT } from "../../components/lab/view";
import { parabola, parabolaPath, TARGET } from "../../lib/demos/descent";
import { ETA_RANGE, START_B } from "../../lib/demos/descentChallenges";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { GENTLE, type Settings } from "./settings";
import { Deeper } from "./Course";
import { dmath } from "../../lib/dmath";

const SHOWN = 15;
const slope = (b: number) => 2 * (b - TARGET);

/** What a step does to b, written as the page writes calculations. */
const stepLine = (from: number, eta: number) =>
  `${num(from)} − ${num(eta)} × (${num(slope(from))}) = ${num(from - eta * slope(from))}`;

/** How a step size acts, in words, from the factor 1 − 2η by which each step multiplies the gap. */
function behaviour(factor: number): string {
  const a = Math.abs(factor);
  if (a < 0.005) return tr("arrive au minimum en un seul pas", "reaches the minimum in a single step");
  if (a < 1 - 1e-9) return factor > 0 ? tr("converge sans osciller", "converges without oscillating") : tr("converge en oscillant de part et d’autre", "converges, oscillating from side to side");
  if (a < 1 + 1e-9) return tr("rebondit entre deux points, pour toujours", "bounces between two points, forever");
  return tr("s’éloigne : chaque pas aggrave l’écart", "moves away: each step makes the gap worse");
}

/** The lesson of the gradient descent: one parabola, four steps that act on it, then questions. */
export function DescentLesson({ settings, onGo }: { settings: Settings; onGo: (layer: Layer) => void }): JSX.Element {
  const [start, setStart] = useState(START_B);
  const [eta, setEta] = useState(GENTLE);
  const [guessed, setGuessed] = useState(false);
  const replay = useReplay(SHOWN);
  const path = useMemo(() => parabolaPath(start, eta, SHOWN), [start, eta]);
  const count = replay.count;
  const here = path[count];
  const factor = 1 - 2 * eta;
  const atMinimum = Math.abs(start - TARGET) < 0.05;

  const place = (b: number) => { setStart(b); replay.show(0); };
  const choose = (value: number) => { setEta(value); replay.play(); };
  const ahead = Math.abs(factor) < 1 - 1e-9 && Math.abs(factor) >= 0.005 ? dmath.pow(Math.abs(factor), SHOWN) : null;

  const stage = (
    <>
      <div className="lesson-readout">
        <span>b = <b>{num(here, 2)}</b></span>
        <span>{tr("pente", "slope")} = <b>{num(slope(here), 2)}</b></span>
        <span>{tr("perte", "loss")} = <b>{num(parabola(here), 1)}</b></span>
        <span>{tr("pas", "step")} <b>{count}</b></span>
      </div>
      <div className="panel">
        <ParabolaPlot path={path} count={count} onStart={place} />
      </div>
      <div className="legend">
        <span><i style={{ background: MINT }} /><b>{tr("perte (b − 3)²", "loss (b − 3)²")}</b></span>
        <span><i style={{ background: CORAL }} /><b>{tr("la bille et ses pas", "the ball and its steps")}</b></span>
        <span><i style={{ background: AMBER }} /><b>{tr("pente sous la bille", "slope under the ball")}</b></span>
      </div>
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Dans le brouillard, que sent-on ?", "In the fog, what can you feel?")}
          keep={tr("la pente dit où le sol monte. Pour descendre, on va à l’opposé.", "the slope says where the ground rises. To go down, you go the other way.")}>
          <p>{tr("La perte (b − 3)² mesure l’erreur du modèle pour une valeur de b. On ne voit pas la vallée : on sent seulement la pente sous ses pieds.",
            "The loss (b − 3)² measures the model’s error for a value of b. You cannot see the valley: you only feel the slope under your feet.")}</p>
          <Do>
            <Slider question={tr("Où placer la bille (b) ?", "Where to put the ball (b)?")} value={start} output={num(start, 1)} min={-2} max={8} step={0.1}
              ends={[tr("à gauche", "left"), tr("à droite", "right")]} onChange={place} />
            <p className="muted small-text">{tr("Vous pouvez aussi cliquer ou glisser sur le graphique.", "You can also click or drag on the chart.")}</p>
          </Do>
          <See>
            {Math.abs(slope(start)) < 0.05
              ? tr("La pente est nulle : aucune direction ne descend. On est arrivé.", "The slope is zero: no direction goes down. You have arrived.")
              : slope(start) < 0
                ? tr(`En b = ${num(start, 1)}, la pente vaut ${num(slope(start), 1)} : négative, le sol monte vers la gauche. On ira vers la droite.`,
                  `At b = ${num(start, 1)}, the slope is ${num(slope(start), 1)}: negative, the ground rises to the left. You will go right.`)
                : tr(`En b = ${num(start, 1)}, la pente vaut +${num(slope(start), 1)} : positive, le sol monte vers la droite. On ira vers la gauche.`,
                  `At b = ${num(start, 1)}, the slope is +${num(slope(start), 1)}: positive, the ground rises to the right. You will go left.`)}
          </See>
        </Step>

        <Step title={tr("Un pas, c’est quoi exactement ?", "What exactly is a step?")}
          keep={<><code>b ← b − η × {tr("pente", "slope")}</code>. {tr("Plus la pente est forte, plus le pas est long.", "The steeper the slope, the longer the step.")}</>}>
          <p>{tr("On part de b et on retranche un morceau de la pente : la pente multipliée par la taille du pas, η.",
            "You start from b and subtract a piece of the slope: the slope times the step size, η.")}</p>
          <Do>
            <div className="row">
              <button type="button" className="btn primary" disabled={count >= SHOWN} onClick={() => replay.show(count + 1)}>{tr("Faire un pas", "Take a step")}</button>
              <button type="button" className="btn" onClick={() => replay.show(0)}>{tr("Recommencer", "Start again")}</button>
            </div>
          </Do>
          <See>
            {count === 0 ? tr("Premier pas, prévu : ", "First step, planned: ") : tr("Dernier pas : ", "Last step: ")}
            {count === 0 ? stepLine(path[0], eta) : stepLine(path[count - 1], eta)}
          </See>
        </Step>

        <Step title={tr("Quelle taille de pas choisir ?", "What step size to choose?")}
          keep={tr("trop petit, c’est lent ; trop grand, la bille saute de l’autre côté et peut s’éloigner.", "too small is slow; too big, and the ball jumps to the other side and can move away.")}>
          <p>{tr(`Réglez η et regardez ${SHOWN} pas. Un seul nombre décide de tout : 1 − 2η, ce par quoi chaque pas multiplie l’écart au minimum.`,
            `Set η and watch ${SHOWN} steps. A single number decides everything: 1 − 2η, what each step multiplies the gap to the minimum by.`)}</p>
          <Do>
            <Slider question={tr("Quelle taille de pas (η) ?", "What step size (η)?")} value={eta} output={num(eta)} {...ETA_RANGE}
              ends={tr(["prudent", "trop grand"], ["cautious", "too big"])} onChange={choose} />
          </Do>
          <See>
            {tr(`1 − 2η = ${num(factor)} : la bille ${behaviour(factor)}.`, `1 − 2η = ${num(factor)}: the ball ${behaviour(factor)}.`)}
            {ahead !== null && tr(` Après ${SHOWN} pas, il reste ${num(ahead * 100, ahead < 0.01 ? 3 : 1)} % de l’écart de départ.`, ` After ${SHOWN} steps, ${num(ahead * 100, ahead < 0.01 ? 3 : 1)}% of the starting gap is left.`)}
          </See>
        </Step>

        <Step title={tr("Une question avant de regarder", "A question before you look")}
          keep={guessed ? tr("η = 1 est la frontière ici : au-delà, l’écart grandit à chaque pas.", "η = 1 is the border here: beyond it, the gap grows at each step.") : undefined}>
          <Quiz question={tr("Avec η = 1, que fait la bille, d’après vous ?", "With η = 1, what does the ball do, do you think?")}
            options={[
              tr("Elle arrive au minimum en un pas", "It reaches the minimum in one step"),
              tr("Elle converge, mais lentement", "It converges, but slowly"),
              tr("Elle rebondit entre deux points, pour toujours", "It bounces between two points, forever"),
              tr("Elle s’éloigne de plus en plus", "It moves farther and farther away"),
            ]}
            right={2}
            onAnswer={() => { setGuessed(true); choose(1); }}
            why={atMinimum
              ? tr("Ici la bille est déjà au minimum et n’en bouge pas ; replacez-la ailleurs à l’étape 1 et refaites l’essai.", "Here the ball is already at the minimum and does not move; put it elsewhere in step 1 and try again.")
              : tr(`Avec η = 1, 1 − 2η = −1 : b passe de ${num(start, 1)} à ${num(parabolaPath(start, 1, 1)[1], 1)}, puis revient à ${num(parabolaPath(start, 1, 2)[2], 1)}, sans jamais se rapprocher de 3.`,
                `With η = 1, 1 − 2η = −1: b goes from ${num(start, 1)} to ${num(parabolaPath(start, 1, 1)[1], 1)}, then back to ${num(parabolaPath(start, 1, 2)[2], 1)}, never getting closer to 3.`)} />
        </Step>

        <Step title={tr("Et avec plusieurs paramètres ?", "And with several parameters?")}>
          <p>{tr("Un vrai modèle a des milliers de réglages, pas un seul : la vallée devient longue et étroite, et la direction la plus plate fixe la vitesse. L’atelier le montre avec deux coefficients, puis avec des paquets d’observations.",
            "A real model has thousands of settings, not just one: the valley becomes long and narrow, and the flattest direction sets the speed. The workshop shows it with two coefficients, then with batches of observations.")}</p>
          <div className="row-actions">
            <button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button>
          </div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("La pente en b vaut +6. La bille va…", "The slope at b is +6. The ball goes…"),
          options: [tr("vers la gauche", "to the left"), tr("vers la droite", "to the right")], right: 0,
          why: tr("Une pente positive veut dire que le sol monte vers la droite : on part donc à gauche. La bille va toujours à l’opposé de la pente.", "A positive slope means the ground rises to the right: so you go left. The ball always goes opposite the slope."),
        },
        {
          question: tr("η = 0,05 sur cette perte. Un problème ?", "η = 0.05 on this loss. A problem?"),
          options: [tr("Non, mais il faudra beaucoup de pas", "No, but it will take many steps"), tr("Oui, elle diverge", "Yes, it diverges")], right: 0,
          why: tr("1 − 2η = 0,9 : l’écart est multiplié par 0,9 à chaque pas, jamais plus. Ça converge, lentement : après 15 pas, il reste encore 21 % de l’écart.", "1 − 2η = 0.9: the gap is multiplied by 0.9 at each step, never more. It converges, slowly: after 15 steps, 21% of the gap is still there."),
        },
        {
          question: tr("La descente s’arrête quand…", "The descent stops when…"),
          options: [tr("la perte vaut 0", "the loss is 0"), tr("la pente devient nulle", "the slope becomes zero")], right: 1,
          why: tr("Le pas est η fois la pente : plus de pente, plus de pas. Mais une pente nulle se trouve aussi au sommet d’une bosse ou sur un col, et la perte n’est nulle que dans cet exemple.", "The step is η times the slope: no slope, no step. But a zero slope is also found at a hilltop or on a saddle, and the loss is zero only in this example."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("À chaque pas : b ← b − η × pente. La pente indique où la perte monte, on va à l’opposé.", "At each step: b ← b − η × slope. The slope shows where the loss rises, so you go the opposite way.")}</li>
          <li>{tr("Sur (b − 3)², chaque pas multiplie l’écart au minimum par 1 − 2η : au-delà de η = 1, la descente diverge.", "On (b − 3)², each step multiplies the gap to the minimum by 1 − 2η: beyond η = 1, the descent diverges.")}</li>
          <li>{tr("Avec plusieurs coefficients, le pas doit rester sous 1/λmax, et la direction la plus plate fixe la vitesse.", "With several coefficients, the step must stay below 1/λmax, and the flattest direction sets the speed.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("La formule en direct, le calcul à la main et la vitesse selon les valeurs propres", "The formula live, the calculation by hand and the speed by eigenvalue")}</summary>
          <Deeper settings={settings} />
        </details>
      </div>
    </>
  );
}
