import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { gapText, stepsText } from "../../lib/challenges/optimizers";
import { courseStep, latest, settled, tuned, tunedBoth, tunedNoise, uneven, valley, type Optimizer } from "../../lib/demos/optimizers";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { momentumReading, noiseReading, unevenReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { byHand, KINDS, LABELS, MU, OPENING, plain, TOO_MUCH } from "./settings";
import { Batches, Gap, Noise, Rho, Share, Unevenness, Valley } from "./views";

const ROUND = 0;
const ratioOf = (a: number, b: number) => (Number.isFinite(a) && Number.isFinite(b) ? a / b : Number.POSITIVE_INFINITY);

/** The lesson of the optimisers: a narrow valley, the speed kept, too much of it, one stride per parameter, the noise of mini-batches. */
export function OptimizersLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [rho, setRho] = useState(ROUND);
  const [mu, setMu] = useState(0);
  const [muHigh, setMuHigh] = useState(MU);
  const [ratio, setRatio] = useState(1);
  const [batch, setBatch] = useState(OPENING.batch);
  const [decay, setDecay] = useState(OPENING.decay);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the walks themselves, not written down.
  const slanted = OPENING.rho;
  const steps = useMemo(() => {
    const at = (r: number, share: number) => settled(valley(r), "momentum", courseStep(r), share);
    return {
      roundPlain: at(ROUND, 0), roundKept: at(ROUND, OPENING.mu), slantedPlain: at(slanted, 0), slantedKept: at(slanted, OPENING.mu),
      small: at(slanted, 0.7), high: at(slanted, MU), tooMuch: at(slanted, TOO_MUCH),
    };
  }, [slanted]);
  const steep = useMemo(() => {
    const surface = uneven(OPENING.ratio);
    const equal = uneven(1);
    return { sgd: tuned(surface, "sgd").steps, adam: tuned(surface, "adam").steps, equalSgd: tuned(equal, "sgd").steps, equalAdam: tuned(equal, "adam").steps };
  }, []);
  const quiet = useMemo(() => ({ constant: latest(tunedNoise("sgd", 1, false).gaps), shrinking: latest(tunedNoise("sgd", 1, true).gaps) }), []);

  const shown = useMemo(() => ({ plain: settled(valley(rho), "momentum", courseStep(rho), 0) }), [rho]);
  const walked = useMemo(() => ({ kept: settled(valley(slanted), "momentum", courseStep(slanted), mu), high: settled(valley(slanted), "momentum", courseStep(slanted), muHigh) }), [slanted, mu, muHigh]);
  const apart = useMemo(() => {
    const surface = uneven(ratio);
    const [sgd, momentum, adam] = KINDS.map((kind) => tuned(surface, kind));
    return { surface, sgd, momentum, adam, both: tunedBoth(surface) };
  }, [ratio]);
  const noise = useMemo(() => {
    const [sgd, momentum, adam] = KINDS.map((kind) => tunedNoise(kind, batch, decay));
    return { sgd, momentum, adam };
  }, [batch, decay]);
  const late = { sgd: latest(noise.sgd.gaps), momentum: latest(noise.momentum.gaps), adam: latest(noise.adam.gaps) };

  const slow = ratioOf(steps.slantedPlain, steps.roundPlain);
  const rightRho = slow >= 3 ? 2 : slow <= 1 / 1.2 ? 0 : 1;
  const quicker = ratioOf(steps.slantedPlain, steps.slantedKept);
  const rightKept = quicker >= 1.5 ? 0 : quicker <= 1 / 1.2 ? 1 : 2;
  const rightHigh = !Number.isFinite(steps.tooMuch) ? 1 : steps.tooMuch < steps.small ? 0 : 2;
  const better = ratioOf(steep.sgd, steep.adam);
  const rightAdam = better >= 3 ? 2 : better <= 1 / 1.2 ? 0 : 1;
  const calmer = quiet.constant / quiet.shrinking;
  const rightNoise = calmer >= 3 ? 1 : calmer <= 1 / 1.2 ? 2 : 0;

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>ρ <b>{plain(rho)}</b></span>
          <span>{tr("conditionnement κ", "condition number κ")} <b>{num((1 + rho) / (1 - rho), 1)}</b></span>
          <span>{tr("descente simple", "plain descent")} <b>{stepsText(shown.plain)}</b></span>
        </div>
      );
    }
    if (active === 1 || active === 2) {
      const [share, kept] = active === 1 ? [mu, walked.kept] : [muHigh, walked.high];
      return (
        <div className="lesson-readout">
          <span>μ <b>{num(share, 2)}</b></span>
          <span>{tr("avec momentum", "with momentum")} <b>{stepsText(kept)}</b></span>
          <span>{tr("sans momentum", "without momentum")} <b>{stepsText(steps.slantedPlain)}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("écart des pentes", "gap between the slopes")} <b>{tr(`${ratio} fois`, `${ratio} times`)}</b></span>
          <span>{LABELS.sgd} <b>{stepsText(apart.sgd.steps)}</b></span>
          <span>{LABELS.momentum} <b>{stepsText(apart.momentum.steps)}</b></span>
          <span>Adam <b>{stepsText(apart.adam.steps)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        {KINDS.map((kind: Optimizer) => <span key={kind}>{LABELS[kind]} <b>{gapText(late[kind])}</b></span>)}
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Valley rho={rho} mu={0} />}
      {active === 1 && <Valley rho={slanted} mu={mu} />}
      {active === 2 && <Valley rho={slanted} mu={muHigh} />}
      {active === 3 && <Unevenness surface={apart.surface} paths={{ sgd: apart.sgd.path, momentum: apart.momentum.path, adam: apart.adam.path }} />}
      {active === 4 && <Noise gaps={{ sgd: noise.sgd.gaps, momentum: noise.momentum.gaps, adam: noise.adam.gaps }} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Une vallée étroite ralentit la descente simple", "A narrow valley slows plain descent")}
          keep={guessed.valley ? tr("quand les variables sont corrélées, la vallée est étroite : le pas est limité par la direction la plus raide, et la direction plate avance à peine.", "when the variables are correlated, the valley is narrow: the step is limited by the steepest direction, and the flat direction barely moves.") : undefined}>
          <p>{tr("La descente simple fait un pas proportionnel à la pente, et oublie tout. Sur un bol rond, elle va droit au but. Mais quand deux variables sont presque identiques, la perte forme une vallée longue et étroite : les flancs sont raides, le fond est presque plat.",
            "Plain descent takes a step proportional to the slope, and forgets everything. On a round bowl, it goes straight to the goal. But when two variables are almost identical, the loss forms a long, narrow valley: the sides are steep, the floor almost flat.")}</p>
          <Quiz question={tr(`Variables indépendantes (ρ = 0) : la descente simple arrive en ${steps.roundPlain} pas. Avec des variables presque identiques (ρ = ${plain(slanted)}), au pas du cours, elle arrive en…`,
            `Independent variables (ρ = 0): plain descent gets there in ${steps.roundPlain} steps. With almost identical variables (ρ = ${plain(slanted)}), at the course’s step, it gets there in…`)}
            options={[tr("moins de pas", "fewer steps"), tr("à peu près autant de pas", "about as many steps"), tr("beaucoup plus de pas", "many more steps")]}
            right={rightRho}
            onAnswer={() => { guess("valley"); setRho(slanted); }}
            why={tr(`À ρ = ${plain(slanted)} : ${stepsText(steps.slantedPlain)}, soit ${num(slow, 1)} fois plus. Le conditionnement κ = (1 + ρ) / (1 − ρ) passe de 1 à ${num((1 + slanted) / (1 - slanted), 1)} : le pas ne peut pas dépasser ce que la pente raide permet, et la pente douce avance au ralenti.`,
              `At ρ = ${plain(slanted)}: ${stepsText(steps.slantedPlain)}, that is ${num(slow, 1)} times more. The condition number κ = (1 + ρ) / (1 − ρ) goes from 1 to ${num((1 + slanted) / (1 - slanted), 1)}: the step cannot exceed what the steep slope allows, and the gentle slope crawls.`)} />
          <Do><Rho rho={rho} onChange={setRho} /></Do>
          <See>{tr(`ρ = ${plain(rho)} : la descente simple arrive en ${stepsText(shown.plain)} ; le conditionnement κ vaut ${num((1 + rho) / (1 - rho), 1)}.`,
            `ρ = ${plain(rho)}: plain descent gets there in ${stepsText(shown.plain)}; the condition number κ is ${num((1 + rho) / (1 - rho), 1)}.`)}</See>
        </Step>

        <Step title={tr("Garder une part de la vitesse : le momentum", "Keeping a share of the speed: momentum")}
          keep={guessed.kept ? tr("le momentum garde une part μ de la vitesse du pas précédent : v ← μ v + g, puis θ ← θ − η v. Les allers-retours se compensent, les pas répétés dans le même sens s’additionnent.", "momentum keeps a share μ of the previous step’s speed: v ← μ v + g, then θ ← θ − η v. Back-and-forth moves cancel out, steps repeated the same way add up.") : undefined}>
          <p>{tr("Imaginez une bille qui roule plutôt qu’un marcheur qui oublie tout. Ce qui pousse toujours dans le même sens, le long de la vallée, s’accumule. Ce qui change de sens, d’un flanc à l’autre, se compense.",
            "Picture a rolling marble rather than a walker who forgets everything. What always pushes the same way, along the valley, builds up. What changes direction, from one side to the other, cancels out.")}</p>
          <Quiz question={tr(`Dans la vallée en biais (ρ = ${plain(slanted)}), la descente simple arrive en ${steps.slantedPlain} pas. En gardant la moitié de la vitesse (μ = ${num(OPENING.mu, 1)}), au même pas, le momentum arrive en…`,
            `In the slanted valley (ρ = ${plain(slanted)}), plain descent gets there in ${steps.slantedPlain} steps. Keeping half the speed (μ = ${num(OPENING.mu, 1)}), at the same step, momentum gets there in…`)}
            options={[tr("nettement moins de pas", "clearly fewer steps"), tr("plus de pas", "more steps"), tr("à peu près autant de pas", "about as many steps")]}
            right={rightKept}
            onAnswer={() => { guess("kept"); setMu(OPENING.mu); }}
            why={tr(`À μ = ${num(OPENING.mu, 1)} : ${stepsText(steps.slantedKept)}, contre ${steps.slantedPlain} : ${num(quicker, 1)} fois plus vite. Sur un bol rond (ρ = 0), ce même μ n’apporte rien : ${steps.roundKept} pas contre ${steps.roundPlain}. Le momentum sert quand la vallée est étroite.`,
              `At μ = ${num(OPENING.mu, 1)}: ${stepsText(steps.slantedKept)}, against ${steps.slantedPlain}: ${num(quicker, 1)} times faster. On a round bowl (ρ = 0), this same μ adds nothing: ${steps.roundKept} steps against ${steps.roundPlain}. Momentum pays when the valley is narrow.`)} />
          <Do><Share mu={mu} onChange={setMu} /></Do>
          <See>{momentumReading({ mu, with: walked.kept, without: steps.slantedPlain })}</See>
        </Step>

        <Step title={tr("Trop de vitesse : le point tourne autour du minimum", "Too much speed: the point circles the minimum")}
          keep={guessed.high ? tr("le meilleur μ n’est pas le plus grand : avec trop de vitesse, le point dépasse le minimum et tourne autour. Le momentum multiplie le pas par 1 / (1 − μ) : on baisse η quand on monte μ.", "the best μ is not the largest: with too much speed, the point overshoots the minimum and circles it. Momentum multiplies the step by 1 / (1 − μ): lower η when raising μ.") : undefined}>
          <p>{tr(`Si la pente reste la même, la vitesse grandit jusqu’à g / (1 − μ) : avec μ = ${num(MU, 1)}, le pas est dix fois plus grand ; avec μ = ${num(TOO_MUCH, 2)}, cent fois.`,
            `If the slope stays the same, the speed grows up to g / (1 − μ): with μ = ${num(MU, 1)}, the step is ten times larger; with μ = ${num(TOO_MUCH, 2)}, a hundred times.`)}</p>
          <Quiz question={tr(`Au même pas, μ = 0,7 arrive en ${steps.small} pas et μ = ${num(MU, 1)} en ${steps.high}. Avec μ = ${num(TOO_MUCH, 2)}, le momentum arrive…`,
            `At the same step, μ = 0.7 gets there in ${steps.small} steps and μ = ${num(MU, 1)} in ${steps.high}. With μ = ${num(TOO_MUCH, 2)}, momentum gets there…`)}
            options={[tr("en encore moins de pas", "in even fewer steps"), tr("pas du tout en 500 pas : il tourne encore autour du minimum", "not at all in 500 steps: it is still circling the minimum"), tr("en un peu plus de pas, mais il y arrive", "in a few more steps, but it gets there")]}
            right={rightHigh}
            onAnswer={() => { guess("high"); setMuHigh(TOO_MUCH); }}
            why={tr(`À μ = ${num(TOO_MUCH, 2)} : ${stepsText(steps.tooMuch)}. Le meilleur des trois est μ = 0,7, avec ${steps.small} pas : monter μ ne sert plus à rien passé un certain point, et finit par empêcher d’arriver.`,
              `At μ = ${num(TOO_MUCH, 2)}: ${stepsText(steps.tooMuch)}. The best of the three is μ = 0.7, with ${steps.small} steps: raising μ stops helping past a point, and ends up preventing arrival.`)} />
          <Do><Share mu={muHigh} onChange={setMuHigh} /></Do>
          <See>{momentumReading({ mu: muHigh, with: walked.high, without: steps.slantedPlain })}</See>
        </Step>

        <Step title={tr("Des pentes inégales : une foulée par réglage", "Uneven slopes: one stride per parameter")}
          keep={guessed.uneven ? tr("Adam règle une foulée pour chaque réglage : il divise la pente récente par sa taille habituelle, si bien qu’une pente énorme et une pente minuscule font avancer à peu près autant.", "Adam sets a stride for each parameter: it divides the recent slope by its usual size, so that a huge slope and a tiny one move you about the same amount.") : undefined}>
          <p>{tr("Parfois un réglage reçoit des pentes bien plus fortes que l’autre. Un même pas η ne peut pas convenir aux deux : celui qui convient à la pente raide laisse l’autre immobile. Adam donne à chaque réglage sa propre foulée.",
            "Sometimes one parameter gets much steeper slopes than the other. The same step η cannot suit both: the one that suits the steep slope leaves the other motionless. Adam gives each parameter its own stride.")}</p>
          <Quiz question={tr(`Un réglage reçoit des pentes ${OPENING.ratio} fois plus fortes que l’autre. Chacun à son meilleur pas, la descente simple arrive en ${steep.sgd} pas. Adam arrive en…`,
            `One parameter gets slopes ${OPENING.ratio} times steeper than the other. Each at its best step, plain descent gets there in ${steep.sgd} steps. Adam gets there in…`)}
            options={[tr("plus de pas", "more steps"), tr("à peu près autant de pas", "about as many steps"), tr("nettement moins de pas", "clearly fewer steps")]}
            right={rightAdam}
            onAnswer={() => { guess("uneven"); setRatio(OPENING.ratio); }}
            why={tr(`Adam arrive en ${steep.adam} pas, contre ${steep.sgd} : ${num(better, 1)} fois moins. Adam avance de η par réglage au premier pas, que la pente vaille 6 ou 6 000 ; la descente simple doit caler son pas sur la pente la plus raide. À pentes égales, c’est l’inverse : la descente simple arrive en ${steep.equalSgd} pas, Adam en ${steep.equalAdam}.`,
              `Adam gets there in ${steep.adam} steps, against ${steep.sgd}: ${num(better, 1)} times fewer. Adam moves by η per parameter at its first step, whether the slope is 6 or 6,000; plain descent has to match its step to the steepest slope. With equal slopes, it is the other way round: plain descent gets there in ${steep.equalSgd} ${steep.equalSgd === 1 ? "step" : "steps"}, Adam in ${steep.equalAdam}.`)} />
          <Do><Gap ratio={ratio} onChange={setRatio} /></Do>
          <See>{unevenReading({ ratio, sgd: apart.sgd.steps, momentum: apart.momentum.steps, adam: apart.adam.steps, both: apart.both.steps })}</See>
        </Step>

        <Step title={tr("Dans le bruit des mini-lots : le pas doit décroître", "In the noise of mini-batches: the step must shrink")}
          keep={guessed.noise ? tr("avec des mini-lots et un pas constant, le bruit ne s’éteint pas : le point oscille autour du minimum. Un pas qui décroît au fil des époques l’éteint.", "with mini-batches and a constant step, the noise does not die out: the point oscillates around the minimum. A step that shrinks over the epochs dies it out.") : undefined}>
          <p>{tr("Calculer la pente sur les 400 points coûte cher : on la calcule sur quelques-uns à la fois, un mini-lot. La pente est alors bruitée, et le point ne tombe plus dans le minimum : il tourne autour, d’autant plus large que le pas est grand.",
            "Computing the slope on all 400 points is costly: it is computed on a few at a time, a mini-batch. The slope is then noisy, and the point no longer settles into the minimum: it moves around it, the wider the larger the step.")}</p>
          <Quiz question={tr(`Avec un exemple par pas et un pas constant, à son meilleur pas, la descente simple reste à un écart de ${gapText(quiet.constant)} du minimum. Si son pas décroît au fil des époques, cet écart devient…`,
            `With one example per step and a constant step, at its best step, plain descent stays at a gap of ${gapText(quiet.constant)} from the minimum. If its step shrinks over the epochs, this gap becomes…`)}
            options={[tr("à peu près le même", "about the same"), tr("bien plus petit", "much smaller"), tr("plus grand", "larger")]}
            right={rightNoise}
            onAnswer={() => { guess("noise"); setDecay(true); }}
            why={tr(`Avec un pas qui décroît, l’écart tombe à ${gapText(quiet.shrinking)}, soit ${num(calmer, 1)} fois moins : un pas qui décroît éteint l’oscillation, au prix d’un départ réglé plus haut. Adam n’y échappe pas : lui aussi gagne à voir son pas décroître.`,
              `With a shrinking step, the gap falls to ${gapText(quiet.shrinking)}, that is ${num(calmer, 1)} times less: a shrinking step dies out the oscillation, at the price of a start set higher. Adam does not escape it: it too gains from a shrinking step.`)} />
          <Do><Batches batch={batch} decay={decay} onBatch={setBatch} onDecay={setDecay} /></Do>
          <See>{noiseReading(late)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Le momentum garde…", "Momentum keeps…"),
          options: [tr("une part de la vitesse du pas précédent", "a share of the previous step’s speed"), tr("la pente de tous les points d’entraînement", "the slope of every training point")], right: 0,
          why: tr(`v ← μ v + g : à μ = ${num(OPENING.mu, 1)}, la vallée en biais est traversée en ${steps.slantedKept} pas, contre ${steps.slantedPlain} sans vitesse gardée.`,
            `v ← μ v + g: at μ = ${num(OPENING.mu, 1)}, the slanted valley is crossed in ${steps.slantedKept} steps, against ${steps.slantedPlain} with no speed kept.`),
        },
        {
          question: tr("Adam divise la pente récente par…", "Adam divides the recent slope by…"),
          options: [tr("le nombre de pas déjà faits", "the number of steps already taken"), tr("sa taille habituelle, réglage par réglage", "its usual size, parameter by parameter")], right: 1,
          why: tr(`À son premier pas, m̂ = g et ŝ = g² : il avance de η × g / |g|, soit ${num(Math.abs(byHand("adam")[0]), 1)} avec η = 0,1, que la pente vaille 6 ou 6 000.`,
            `At its first step, m̂ = g and ŝ = g²: it moves by η × g / |g|, that is ${num(Math.abs(byHand("adam")[0]), 1)} with η = 0.1, whether the slope is 6 or 6,000.`),
        },
        {
          question: tr("Avec des mini-lots et un pas constant, le bruit…", "With mini-batches and a constant step, the noise…"),
          options: [tr("s’éteint au fil des époques", "dies out over the epochs"), tr("ne s’éteint pas : il faut faire décroître le pas", "does not die out: the step has to shrink")], right: 1,
          why: tr(`La descente simple reste à ${gapText(quiet.constant)} à pas constant, et descend à ${gapText(quiet.shrinking)} quand le pas décroît.`,
            `Plain descent stays at ${gapText(quiet.constant)} with a constant step, and drops to ${gapText(quiet.shrinking)} when the step shrinks.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("La descente simple oublie le passé ; le momentum garde sa vitesse ; Adam règle une foulée pour chaque réglage.", "Plain descent forgets the past; momentum keeps its speed; Adam sets a stride for each parameter.")}</li>
          <li>{tr("Un peu de momentum accélère dans une vallée étroite ; trop, et le point tourne longtemps autour du minimum.", "A little momentum speeds things up in a narrow valley; too much, and the point circles the minimum for a long time.")}</li>
          <li>{tr("Avec μ = 0,9, le momentum multiplie le pas par dix : baissez η, surtout avec des mini-lots.", "With μ = 0.9, momentum multiplies the step by ten: lower η, especially with mini-batches.")}</li>
          <li>{tr("Le η d’Adam est à peu près la longueur d’un pas : trop petit, il lui faut des milliers de pas quand le chemin est long.", "Adam’s η is roughly the length of a step: too small, and it needs thousands of steps when the path is long.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, quel optimiseur choisir, le calcul à la main et les pièges", "The idea in plain words, the formula live, which optimizer to choose, the calculation by hand and the pitfalls")}</summary>
          <Deeper rho={slanted} mu={mu} />
        </details>
      </div>
    </>
  );
}
