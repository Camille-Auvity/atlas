import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { evidenceGrid, FIRST, LENGTHS, NOISES, PROBES, run } from "../../lib/challenges/gaussian";
import { round } from "../../lib/challenges/svm";
import { predictGp } from "../../lib/demos/gaussian";
import { dmath } from "../../lib/dmath";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { evidenceReading, uncertaintyReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { meanTurns } from "./maps";
import { NOISE_OPTIONS, NOISE_Q, NOISE_ENDS, REACH_ENDS, REACH_OPTIONS, REACH_Q, SEEN_OPTIONS, SEEN_Q, WHERE_OPTIONS, WHERE_Q } from "./settings";
import { EvidenceStage, FitStage, PriorStage } from "./views";

const nearest = (value: number, targets: number[]) => targets.indexOf(targets.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a)));
const nearestRatio = (value: number, targets: number[]) => nearest(dmath.log(value), targets.map((t) => dmath.log(t)));
const percent = (v: number, digits = 0) => percentOf(v, digits);

/** The lesson of the Gaussian process: curves in place of a curve, and an honest band. */
export function GaussianLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [length1, setLength1] = useState(0.8);
  const [seen2, setSeen2] = useState(0);
  const [where3, setWhere3] = useState("seen");
  const [pair4, setPair4] = useState({ length: 0.1, noise: 0.05 });
  const [noise5, setNoise5] = useState(0.2);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated points, not written down.
  const full = run(FIRST);
  const run2 = run(FIRST, seen2);
  const grid = evidenceGrid();
  const cell4 = grid.cells.find((c) => c.length === pair4.length && c.noise === pair4.noise)!;
  const run5 = run({ ...FIRST, noise: noise5 });
  const sure = run({ ...FIRST, noise: 0.01 });
  const x3 = where3 === "seen" ? full.gp.x[3] : where3 === "gap" ? PROBES.gap : PROBES.beyond;
  const probe3 = predictGp(full.gp, [x3]);

  const right1 = nearestRatio(meanTurns(0.4) / meanTurns(0.8), [1, 2, 4]);
  const right2 = nearestRatio(full.at.seen / full.at.prior, [1, 0.5, 0.2]);
  const right3 = nearest(full.at.gap / full.at.prior, [full.at.seen / full.at.prior, 0.5, 1]);
  const right4 = nearest(grid.chosen.coverage, [0.6, 0.8, 0.95]);
  const right5 = nearest(sure.coverage, [0.95, 0.6, 0.05]);

  const pair = (a: string, av: string, b: string, bv: string) => <div className="lesson-readout"><span>{a} <b>{av}</b></span><span>{b} <b>{bv}</b></span></div>;
  const readout = (active: number) => {
    if (active === 0) return pair(tr("changements de sens, en moyenne", "turns, on average"), num(meanTurns(length1), 1), tr("portée", "reach"), num(length1, 1));
    if (active === 1) return pair(tr("points vus", "points seen"), String(seen2), tr("incertitude dans le trou", "uncertainty in the gap"), num(run2.at.gap, 2));
    if (active === 2) return pair(tr("courbe moyenne", "mean curve"), num(probe3.mean[0], 2), tr("incertitude", "uncertainty"), num(dmath.pow(probe3.variance[0] + FIRST.noise * FIRST.noise, 0.5), 2));
    if (active === 3) return pair(tr("vraisemblance", "evidence"), num(cell4.evidence, 1), tr("nouveaux points dans la bande", "new points inside the band"), percent(cell4.coverage));
    return pair(tr("nouveaux points dans la bande", "new points inside the band"), percent(run5.coverage), tr("distance à la vraie courbe", "distance to the true curve"), num(run5.rmse, 3));
  };
  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <PriorStage length={length1} />}
      {active === 1 && <FitStage seen={seen2} curves={seen2 === 16 ? 0 : 4} />}
      {active === 2 && <FitStage marker={x3} />}
      {active === 3 && <EvidenceStage length={pair4.length} noise={pair4.noise} onPick={(length, noise) => setPair4({ length, noise })} />}
      {active >= 4 && <FitStage h={{ ...FIRST, noise: noise5 }} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Des courbes, pas une courbe", "Curves, not a curve")}
          keep={guessed.prior ? tr("avant tout point, le processus est une loi sur les courbes, dont le noyau fixe la forme : la portée ℓ dit à quelle vitesse une courbe peut changer. Plus elle est courte, plus les courbes tirées changent de sens.", "before any point, the process is a distribution over curves, whose kernel fixes the shape: the reach ℓ says how fast a curve can change. The shorter it is, the more the curves drawn turn round.") : undefined}>
          <p>{tr("Voici quatre courbes tirées au hasard du processus avant que le moindre point soit vu. Elles n’ont rien de particulier : ce sont celles que le noyau juge possibles, et elles se ressemblent par leur nervosité, pas par leur place.", "Here are four curves drawn at random from the process before a single point is seen. They have nothing special: they are the ones the kernel finds possible, and they look alike by their liveliness, not by their place.")}</p>
          <Quiz question={tr("Avec une portée de 0,4 au lieu de 0,8, une courbe tirée change de sens…", "With a reach of 0.4 instead of 0.8, a curve drawn turns round…")}
            options={[tr("à peu près autant", "about as often"), tr("environ 2 fois plus souvent", "about 2 times as often"), tr("environ 4 fois plus souvent", "about 4 times as often")]} right={right1}
            onAnswer={() => { guess("prior"); setLength1(0.4); }}
            why={tr(`${num(meanTurns(0.4), 1)} changements de sens en moyenne contre ${num(meanTurns(0.8), 1)}, soit ${num(meanTurns(0.4) / meanTurns(0.8), 1)} fois plus : la portée divise la longueur d’une oscillation.`, `${num(meanTurns(0.4), 1)} turns on average against ${num(meanTurns(0.8), 1)}, that is ${num(meanTurns(0.4) / meanTurns(0.8), 1)} times as many: the reach divides the length of an oscillation.`)} />
          <Do>
            <Choice question={REACH_Q} value={length1} options={REACH_OPTIONS} onChange={setLength1} />
          </Do>
          <See>{tr(`Portée ${num(length1, 1)} : ${num(meanTurns(length1), 1)} changements de sens en moyenne sur les 6 unités du graphique.`, `Reach ${num(length1, 1)}: ${num(meanTurns(length1), 1)} turns on average over the 6 units of the chart.`)}</See>
        </Step>

        <Step title={tr("Conditionner sur les points", "Conditioning on the points")}
          keep={guessed.cond ? tr("conditionner garde, parmi les courbes possibles, celles qui passent près des points : la moyenne s’en approche, et l’incertitude tombe là où l’on a vu un point. Elle ne tombe pas à zéro : les points sont bruités.", "conditioning keeps, among the possible curves, those that pass near the points: the mean approaches them, and the uncertainty falls where a point has been seen. It does not fall to zero: the points are noisy.") : undefined}>
          <p>{tr("Ajoutez les points un à un. À chaque point, le processus ne garde que les courbes qui passent près : la bande se resserre autour de lui, la courbe moyenne s’en approche.", "Add the points one at a time. At each point, the process keeps only the curves that pass near it: the band tightens around it, the mean curve approaches it.")}</p>
          <Quiz question={tr("Sur un point observé, l’incertitude, comparée à celle d’avant tout point, tombe à…", "On an observed point, the uncertainty, compared with that before any point, falls to…")}
            options={[tr("presque la même", "nearly the same"), tr("environ la moitié", "about half"), tr("environ le cinquième", "about a fifth")]} right={right2}
            onAnswer={() => { guess("cond"); setSeen2(16); }}
            why={tr(`${num(full.at.seen, 2)} contre ${num(full.at.prior, 2)}, soit ${num(full.at.prior / full.at.seen, 0)} fois moins. Elle ne tombe pas plus bas : le bruit de ${num(FIRST.noise, 1)} reste.`, `${num(full.at.seen, 2)} against ${num(full.at.prior, 2)}, that is ${num(full.at.prior / full.at.seen, 0)} times less. It does not fall lower: the noise of ${num(FIRST.noise, 1)} remains.`)} />
          <Do>
            <Choice question={SEEN_Q} value={seen2} options={SEEN_OPTIONS} onChange={setSeen2} />
          </Do>
          <See>{uncertaintyReading({ seen: seen2, atSeen: run2.at.seen, inGap: run2.at.gap, beyond: run2.at.beyond, prior: run2.at.prior })}</See>
        </Step>

        <Step title={tr("Ce que l’on ignore se voit", "What we ignore shows")}
          keep={guessed.gap ? tr("loin des points, le processus le dit : l’incertitude remonte dans le trou, et au-delà des données elle revient à son niveau de départ, avec une courbe moyenne qui retombe vers sa moyenne a priori. Il ne prolonge aucune tendance.", "far from the points, the process says so: the uncertainty rises in the gap, and beyond the data it returns to its starting level, with a mean curve that falls back towards its prior mean. It extends no trend.") : undefined}>
          <p>{tr("Les points laissent un trou entre 2,2 et 3,4, et rien au-delà de 4,4. Le marqueur montre la courbe moyenne et la bande en un endroit de votre choix.", "The points leave a gap between 2.2 and 3.4, and nothing beyond 4.4. The marker shows the mean curve and the band at a place of your choice.")}</p>
          <Quiz question={tr("Au milieu du trou (x = 2,75), l’incertitude vaut, par rapport à celle d’avant tout point…", "In the middle of the gap (x = 2.75), the uncertainty is, compared with that before any point…")}
            options={[tr("autant que sur un point vu", "as low as on a point seen"), tr("environ la moitié", "about half"), tr("autant : le trou n’apprend rien", "the same: the gap teaches nothing")]} right={right3}
            onAnswer={() => { guess("gap"); setWhere3("gap"); }}
            why={tr(`${num(full.at.gap, 2)} contre ${num(full.at.prior, 2)}, soit ${percent(full.at.gap / full.at.prior)} : les points de chaque côté renseignent encore le milieu, à une portée de ${num(FIRST.length, 1)}. Au-delà des points, elle remonte à ${num(full.at.beyond, 2)}.`, `${num(full.at.gap, 2)} against ${num(full.at.prior, 2)}, that is ${percent(full.at.gap / full.at.prior)}: the points on either side still inform the middle, at a reach of ${num(FIRST.length, 1)}. Beyond the points, it rises to ${num(full.at.beyond, 2)}.`)} />
          <Do>
            <Choice question={WHERE_Q} value={where3} options={WHERE_OPTIONS} onChange={setWhere3} />
          </Do>
          <See>{tr(`En x = ${num(x3, 2)} : la courbe vaut ${num(probe3.mean[0], 2)}, avec une incertitude de ${num(Math.sqrt(probe3.variance[0] + FIRST.noise * FIRST.noise), 2)}.`, `At x = ${num(x3, 2)}: the curve is ${num(probe3.mean[0], 2)}, with an uncertainty of ${num(Math.sqrt(probe3.variance[0] + FIRST.noise * FIRST.noise), 2)}.`)}</See>
        </Step>

        <Step title={tr("Les réglages se lisent dans les points", "The settings are read in the points")}
          keep={guessed.evidence ? tr("la vraisemblance des points, p(y), dit si un couple (portée, bruit) leur convient : elle récompense l’accord avec les points et punit un modèle trop souple. On la maximise sans mettre un seul point de côté.", "the evidence of the points, p(y), says whether a pair (reach, noise) suits them: it rewards the agreement with the points and punishes a model that is too flexible. It is maximised without setting a single point aside.") : undefined}>
          <p>{tr("Pour chaque couple (portée, bruit), la grille donne la vraisemblance des 16 points, en log. On regarde ensuite ce que le couple vaut sur de nouveaux points : la part qui tombe dans sa bande de 95 %.", "For each pair (reach, noise), the grid gives the evidence of the 16 points, in log. We then look at what the pair is worth on new points: the share that falls in its 95% band.")}</p>
          <Quiz question={tr("Sur de nouveaux points, la bande de 95 % du couple le plus vraisemblable en contient…", "On new points, the 95% band of the most likely pair holds…")}
            options={[tr("environ 60 %", "about 60%"), tr("environ 80 %", "about 80%"), tr("environ 95 %", "about 95%")]} right={right4}
            onAnswer={() => { guess("evidence"); setPair4({ length: grid.chosen.length, noise: grid.chosen.noise }); }}
            why={tr(`${percent(grid.chosen.coverage)} : le couple retenu (ℓ = ${num(grid.chosen.length, 1)}, bruit ${num(grid.chosen.noise, 1)}) est aussi celui dont la bande est la plus honnête. Le couple le plus proche de la vraie courbe n’en contient que ${percent(grid.sharpest.coverage)}.`, `${percent(grid.chosen.coverage)}: the pair kept (ℓ = ${num(grid.chosen.length, 1)}, noise ${num(grid.chosen.noise, 1)}) is also the one whose band is the most honest. The pair closest to the true curve holds only ${percent(grid.sharpest.coverage)}.`)} />
          <Do>
            <Slider question={REACH_Q} value={LENGTHS.indexOf(pair4.length)} output={round(pair4.length)} min={0} max={LENGTHS.length - 1} ends={REACH_ENDS} onChange={(i) => setPair4({ ...pair4, length: LENGTHS[i] })} />
            <Slider question={NOISE_Q} value={NOISES.indexOf(pair4.noise)} output={round(pair4.noise)} min={0} max={NOISES.length - 1} ends={NOISE_ENDS} onChange={(i) => setPair4({ ...pair4, noise: NOISES[i] })} />
          </Do>
          <See>{evidenceReading({ evidence: cell4.evidence, best: grid.chosen.evidence, coverage: cell4.coverage, rmse: cell4.rmse, isChosen: cell4 === grid.chosen })}</See>
        </Step>

        <Step title={tr("Une bande à croire", "A band to believe")}
          keep={guessed.band ? tr("une bande de 95 % doit contenir environ 95 % des nouveaux points. Si elle en contient bien moins, le modèle est trop sûr de lui : le plus souvent parce qu’il suppose trop peu de bruit.", "a 95% band should hold about 95% of new points. If it holds far fewer, the model is too sure of itself: most often because it assumes too little noise.") : undefined}>
          <p>{tr(`Les points ont un bruit réel de ${num(FIRST.noise, 1)}. Que se passe-t-il si le modèle suppose que chaque point est exact ?`, `The points have a real noise of ${num(FIRST.noise, 1)}. What happens if the model assumes each point is exact?`)}</p>
          <Quiz question={tr("Avec un bruit supposé de 0,01, la bande de 95 % contient, parmi de nouveaux points…", "With a noise assumed of 0.01, the 95% band holds, among new points…")}
            options={[tr("à peu près 95 %", "about 95%"), tr("environ 60 %", "about 60%"), tr("à peine 5 %", "barely 5%")]} right={right5}
            onAnswer={() => { guess("band"); setNoise5(0.01); }}
            why={tr(`${percent(sure.coverage)} : la bande est si fine qu’elle rate presque tous les nouveaux points, et la courbe, qui suit chaque point, s’éloigne de ${num(sure.rmse, 2)} de la vraie.`, `${percent(sure.coverage)}: the band is so thin that it misses almost all new points, and the curve, which follows each point, strays ${num(sure.rmse, 2)} from the true one.`)} />
          <Do>
            <Choice question={NOISE_Q} value={noise5} options={NOISE_OPTIONS} onChange={setNoise5} />
          </Do>
          <See>{tr(`Bruit supposé ${num(noise5, 2)} : ${percent(run5.coverage)} des nouveaux points dans la bande, à ${num(run5.rmse, 2)} de la vraie courbe.`, `Noise assumed ${num(noise5, 2)}: ${percent(run5.coverage)} of new points inside the band, ${num(run5.rmse, 2)} from the true curve.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Vous prédisez bien au-delà de toutes vos données. Que dit un processus gaussien ?", "You predict well beyond all your data. What does a Gaussian process say?"),
          options: [tr("Sa courbe revient à sa moyenne a priori, et sa bande à son niveau de départ : il ne sait pas", "Its curve returns to its prior mean, and its band to its starting level: it does not know"), tr("Il prolonge la tendance des derniers points", "It extends the trend of the last points")], right: 0,
          why: tr(`En x = ${num(PROBES.beyond, 1)}, l’incertitude vaut ${num(full.at.beyond, 2)}, presque les ${num(full.at.prior, 2)} d’avant tout point.`, `At x = ${num(PROBES.beyond, 1)}, the uncertainty is ${num(full.at.beyond, 2)}, nearly the ${num(full.at.prior, 2)} of before any point.`),
        },
        {
          question: tr("Votre bande de 95 % ne contient que la moitié des nouveaux points. Que regarder en premier ?", "Your 95% band holds only half of the new points. What to look at first?"),
          options: [tr("Le bruit supposé : il est sans doute trop petit", "The noise assumed: it is probably too small"), tr("Le nombre de points : il en faut toujours plus", "The number of points: more are always needed")], right: 0,
          why: tr(`Avec un bruit supposé de 0,01, la bande ne contient que ${percent(sure.coverage)} des nouveaux points ; avec ${num(FIRST.noise, 1)}, ${percent(full.coverage)}.`, `With a noise assumed of 0.01, the band holds only ${percent(sure.coverage)} of new points; with ${num(FIRST.noise, 1)}, ${percent(full.coverage)}.`),
        },
        {
          question: tr("Comment choisir la portée sans mettre de points de côté ?", "How to choose the reach without setting points aside?"),
          options: [tr("En maximisant la vraisemblance des points", "By maximising the evidence of the points"), tr("En prenant la portée la plus courte : elle suit mieux les points", "By taking the shortest reach: it follows the points better")], right: 0,
          why: tr(`La vraisemblance retient ℓ = ${num(grid.chosen.length, 1)} et un bruit de ${num(grid.chosen.noise, 1)} ; une portée de 0,1 donne ${num(run({ ...FIRST, length: 0.1 }).evidence, 1)} contre ${num(grid.chosen.evidence, 1)}.`, `The evidence keeps ℓ = ${num(grid.chosen.length, 1)} and a noise of ${num(grid.chosen.noise, 1)}; a reach of 0.1 gives ${num(run({ ...FIRST, length: 0.1 }).evidence, 1)} against ${num(grid.chosen.evidence, 1)}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Un processus gaussien est une loi sur les courbes, dont le noyau fixe la forme ; conditionné sur les points, il donne en chaque x une moyenne et une incertitude.", "A Gaussian process is a distribution over curves, whose kernel fixes the shape; conditioned on the points, it gives at each x a mean and an uncertainty.")}</li>
          <li>{tr("L’incertitude tombe sur les points, remonte dans les trous et revient à son niveau de départ au-delà des données : le modèle sait ce qu’il ignore.", "The uncertainty falls on the points, rises in the gaps and returns to its starting level beyond the data: the model knows what it ignores.")}</li>
          <li>{tr("Trois réglages : la portée, l’amplitude et le bruit supposé. On les choisit en maximisant la vraisemblance des points, sans point de validation.", "Three settings: the reach, the amplitude and the noise assumed. They are chosen by maximising the evidence of the points, without any validation point.")}</li>
          <li>{tr("Une bande de 95 % doit contenir environ 95 % des nouveaux points ; un bruit supposé trop petit la rend trop sûre d’elle.", "A 95% band should hold about 95% of new points; a noise assumed too small makes it too sure of itself.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots, la formule en direct, et le calcul à la main", "The idea in words, the formula live, and the calculation by hand")}</summary>
          <Deeper />
        </details>
      </div>
    </>
  );
}
