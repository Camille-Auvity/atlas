import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { MixturePlot } from "../../components/lab/mixtureCharts";
import { useStepper } from "../../components/lab/useStepper";
import { aloneFit, ALONE, choicesOf, floorName, groupsFound, MIXED, startFit, topFit } from "../../lib/challenges/mixture";
import { axes, bestOf, chosen, collapsed, em, logDensity, SHAPES, softAgainstHard, startAt, TINY, unsure, type CovKind, type Shape } from "../../lib/demos/mixture";
import { num, thousandths } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { blendReading, collapseReading, criterionReading, stepReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { COMPONENTS_Q, FLOOR_OPTIONS, FLOOR_Q, KIND_OPTIONS, KIND_Q, OPENING_SEED, fitFor, share, SHAPE_OPTIONS, SHAPE_Q, STARTS_OPTIONS, STARTS_Q } from "./settings";
import { BicCurves } from "./views";
import { dmath } from "../../lib/dmath";

/** The lesson of Gaussian mixtures and EM: shares instead of a choice, the start, k-means as a limit, how many components, a component on one point. */
export function MixtureLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [k, setK] = useState(3);
  const [starts, setStarts] = useState(1);
  const [shape, setShape] = useState<Shape>("long");
  const [kind, setKind] = useState<CovKind>("spherical");
  const [count, setCount] = useState(6);
  const [floor, setFloor] = useState<number>(TINY);
  const [tried, setTried] = useState(false);

  const run = useMemo(() => em(MIXED.points, startAt(MIXED.points, k, OPENING_SEED)), [k]);
  const stepper = useStepper(1, run.frames.length, 600);
  const frame = run.frames[stepper.step - 1];
  const finished = stepper.step >= run.frames.length;
  const trails = frame.comps.map((_, c) => run.frames.slice(0, stepper.step).map((f) => f.comps[c].mean));
  const reference = fitFor(k);
  const unsureNow = frame.resp ? unsure(frame.resp) : 0;
  const phase = frame.phase === "start" ? tr("départ", "start") : tr(`tour ${frame.round} : ${frame.phase === "expect" ? "donner les parts" : "refaire les composantes"}`, `round ${frame.round}: ${frame.phase === "expect" ? "give the shares" : "rebuild the components"}`);

  const cloud = useMemo(() => SHAPES[shape].make(3), [shape]);
  const blend = useMemo(() => softAgainstHard(cloud, SHAPES[shape].k, kind), [cloud, shape, kind]);
  const blended = useMemo(() => bestOf(cloud.points, SHAPES[shape].k, kind, TINY, 10), [cloud, shape, kind]);

  const choices = choicesOf();
  const best = chosen(choices);
  const here = choices[count - 1];
  const countFit = fitFor(count);
  const alone = aloneFit(floor);
  const stuck = collapsed(alone.comps);
  const narrow = Math.min(...alone.comps.map((c) => axes(c).short));
  const found = groupsFound(alone);
  const lonely = startFit(starts);

  // The most doubtful point of the best fit of three, and what each component makes of it.
  const doubt = useMemo(() => {
    const fit = topFit();
    const i = fit.resp.reduce((low, r, j) => (Math.max(...r) < Math.max(...fit.resp[low]) ? j : low), 0);
    const parts = fit.comps.map((c, j) => ({ j, value: c.weight * dmath.exp(logDensity(c, MIXED.points[i])) }));
    const total = parts.reduce((t, p) => t + p.value, 0);
    return { parts: [...parts].sort((a, b) => b.value - a.value), total };
  }, []);

  // The questions are answered from the fits on screen.
  const settled = em(MIXED.points, startAt(MIXED.points, 3, OPENING_SEED));
  const last = settled.frames[settled.frames.length - 1];
  const doubtful = last.resp ? unsure(last.resp) : 0;
  const doubtShare = doubtful / MIXED.points.length;
  const doubtRight = doubtful === 0 ? 0 : doubtShare < 0.1 ? 1 : 2;
  const one = startFit(1);
  const top = topFit();
  const startRight = one.loglik >= top.loglik - 0.5 ? 0 : 1;
  const longClouds = SHAPES.long.make(3);
  const hardLong = softAgainstHard(longClouds, SHAPES.long.k, "full");
  const gain = hardLong.mixture - hardLong.kmeans;
  const betterRight = gain > 0.02 ? 0 : gain < -0.02 ? 2 : 1;
  const countOptions = [...new Set([2, 3, 4, 6, best])].sort((a, b) => a - b);
  const bare = aloneFit(TINY);
  const bareStuck = collapsed(bare.comps);
  const bareNarrow = Math.min(...bare.comps.map((c) => axes(c).short));
  const kept = aloneFit(1e-3);

  const stage = (active: number) => {
    if (active === 0) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("log-vraisemblance", "log-likelihood")} <b>{(finished ? run.loglik : frame.loglik) === null ? "–" : num((finished ? run.loglik : frame.loglik) as number, 1)}</b></span>
            <span>{tr("points partagés", "split points")} <b>{frame.resp ? unsureNow : "–"}</b></span>
            <span>{phase}</span>
          </div>
          <div className="panel">
            <MixturePlot points={MIXED.points} comps={frame.comps} resp={frame.resp} trails={trails} label={tr("Les observations, les composantes et leurs parts", "The observations, the components and their shares")} />
          </div>
          <div className="legend">
            <span><b>{tr("cercles : un et deux écarts-types de chaque composante", "circles: one and two standard deviations of each component")}</b></span>
            <span><b>{tr("couleur pâle ou point cerclé : une part partagée entre deux composantes", "pale color or circled point: a share split between two components")}</b></span>
          </div>
        </>
      );
    }
    if (active === 1) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("log-vraisemblance trouvée", "log-likelihood found")} <b>{num(lonely.loglik, 1)}</b></span>
            <span>{tr("meilleur de dix départs", "best of ten starts")} <b>{num(top.loglik, 1)}</b></span>
          </div>
          <div className="panel">
            <MixturePlot points={MIXED.points} comps={lonely.comps} resp={lonely.resp} label={tr("Les trois groupes et les composantes trouvées", "The three groups and the components found")} />
          </div>
          <div className="legend">
            <span><b>{tr("cercles : un et deux écarts-types de chaque composante", "circles: one and two standard deviations of each component")}</b></span>
          </div>
        </>
      );
    }
    if (active === 2) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("rangés par le mélange", "placed by the mixture")} <b>{share(blend.mixture)}</b></span>
            <span>{tr("rangés par k-means", "placed by k-means")} <b>{share(blend.kmeans)}</b></span>
            <span>{tr("points partagés", "split points")} <b>{blend.unsure}</b></span>
          </div>
          <div className="panel">
            <MixturePlot points={cloud.points} comps={blended.comps} resp={blended.resp} label={tr("Les observations et les composantes du mélange", "The observations and the components of the mixture")} />
          </div>
          <div className="legend">
            <span><b>{tr("point cerclé : aucune composante n’en a 90 %", "circled point: no component has 90% of it")}</b></span>
          </div>
        </>
      );
    }
    if (active === 3) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("composantes", "components")} <b>{count}</b></span>
            <span>BIC <b>{num(here.bic, 0)}</b></span>
            <span>{tr("log-vraisemblance", "log-likelihood")} <b>{num(here.loglik, 1)}</b></span>
          </div>
          <div className="panel">
            <MixturePlot points={MIXED.points} comps={countFit.comps} resp={countFit.resp} label={tr("Les observations et les composantes trouvées", "The observations and the components found")} />
          </div>
          <BicCurves selected={count} onSelect={(i) => setCount(i + 1)} />
        </>
      );
    }
    return (
      <>
        <div className="lesson-readout">
          <span>{tr("composantes sur un seul point", "components on a single point")} <b>{stuck}</b></span>
          <span>{tr("écart-type de la plus étroite", "standard deviation of the narrowest")} <b>{thousandths(narrow)}</b></span>
          <span>{tr("log-vraisemblance", "log-likelihood")} <b>{num(alone.loglik, 1)}</b></span>
        </div>
        <div className="panel">
          <MixturePlot points={ALONE.points} comps={alone.comps} resp={alone.resp} label={tr("Deux groupes, une observation isolée et les composantes trouvées", "Two groups, an isolated observation and the components found")} />
        </div>
        <div className="legend"><span><b>{tr("l’observation isolée est en haut à droite : la composante posée dessus devient un point", "the isolated observation is at the top right: the component placed on it becomes a point")}</b></span></div>
      </>
    );
  };

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Des parts, pas un choix", "Shares, not a choice")}
          keep={tr("chaque point reçoit une part de chaque composante ; EM alterne : donner les parts avec les composantes du moment, puis refaire les composantes avec les parts.", "each point gets a share of each component; EM alternates: give the shares with the current components, then rebuild the components with the shares.")}>
          <p>{tr("Trois groupes de formes différentes, dont deux se touchent. Un point entre deux groupes ne peut pas être rangé d’un seul bloc : il reçoit une part de chacun. Mais pour connaître les parts il faut les groupes, et pour connaître les groupes il faut les parts : EM les trouve en alternant.", "Three groups of different shapes, two of them touching. A point between two groups cannot be placed in one block: it gets a share of each. But to know the shares you need the groups, and to know the groups you need the shares: EM finds them by alternating.")}</p>
          <Quiz question={tr("Une fois l’algorithme arrêté sur ces trois groupes, combien de points restent partagés (aucune composante n’en a 90 %) ?", "Once the algorithm has stopped on these three groups, how many points remain split (no component has 90% of it)?")}
            options={[tr("aucun", "none"), tr("quelques-uns, moins d’un sur dix", "a few, less than one in ten"), tr("beaucoup, plus d’un sur dix", "many, more than one in ten")]}
            right={doubtRight}
            onAnswer={() => { setTried(true); stepper.end(); }}
            why={tr(`${doubtful} point${doubtful > 1 ? "s" : ""} sur ${MIXED.points.length} (${share(doubtShare)}) : les deux groupes qui se touchent partagent quelques points à leur frontière, les autres sont rangés presque d’un bloc.`,
              `${doubtful} point${doubtful > 1 ? "s" : ""} out of ${MIXED.points.length} (${share(doubtShare)}): the two touching groups share a few points on their boundary, the others are placed almost in one block.`)} />
          <Do>
            <div className="row">
              <button type="button" className="btn primary" disabled={finished} onClick={() => stepper.go(stepper.step + 1)}>{tr("Étape suivante", "Next step")}</button>
              <button type="button" className="btn" onClick={stepper.toggle}>{stepper.running ? tr("Pause", "Pause") : tr("Lecture", "Play")}</button>
              <button type="button" className="btn" onClick={() => stepper.go(1)}>{tr("Recommencer", "Start again")}</button>
            </div>
            <Slider question={COMPONENTS_Q} value={k} output={String(k)} min={2} max={5} ends={["2", "5"]} onChange={(next) => { setK(next); stepper.go(1); }} />
          </Do>
          <See>{stepReading({ phase: frame.phase, loglik: finished ? run.loglik : frame.loglik, unsure: unsureNow, finished, top: reference.loglik })}</See>
        </Step>

        <Step title={tr("Où s’arrête EM", "Where EM stops")}
          keep={tried ? tr("EM ne cesse de monter, mais vers le sommet le plus proche de son départ : on essaie plusieurs départs et on garde le meilleur.", "EM keeps climbing, but toward the peak nearest its start: try several starts and keep the best.") : undefined}>
          <p>{tr("La log-vraisemblance ne baisse jamais d’un tour à l’autre. Mais elle ne monte que jusqu’au sommet le plus proche du départ, qui n’est pas forcément le plus haut.", "The log-likelihood never goes down from one round to the next. But it only climbs to the peak nearest the start, which is not necessarily the highest.")}</p>
          <Quiz question={tr("Avec un seul départ au hasard, EM retrouve-t-il toujours le meilleur ajustement à trois composantes ?", "With a single random start, does EM always find the best fit with three components?")}
            options={[tr("Oui, toujours", "Yes, always"), tr("Non, il peut s’arrêter sur un ajustement moins bon", "No, it can stop on a poorer fit")]}
            right={startRight}
            onAnswer={() => { setTried(true); setStarts(1); }}
            why={tr(`Un départ malchanceux s’arrête à ${num(one.loglik, 1)} quand le meilleur de dix atteint ${num(top.loglik, 1)} : EM n’y change rien, il reste sur son sommet.`, `An unlucky start stops at ${num(one.loglik, 1)} when the best of ten reaches ${num(top.loglik, 1)}: EM changes nothing there, it stays on its peak.`)} />
          <Do>
            <Choice question={STARTS_Q} value={starts} options={STARTS_OPTIONS} onChange={(n) => { setTried(true); setStarts(n); }} />
          </Do>
          <See>{tr(`Avec ${starts === 1 ? "un seul départ" : `${starts} départs`}, la log-vraisemblance est de ${num(lonely.loglik, 1)} ; le meilleur de dix atteint ${num(top.loglik, 1)}.`, `With ${starts === 1 ? "a single start" : `${starts} starts`}, the log-likelihood is ${num(lonely.loglik, 1)}; the best of ten reaches ${num(top.loglik, 1)}.`)}</See>
        </Step>

        <Step title={tr("k-means, cas limite", "k-means, the limiting case")}
          keep={tr("k-means est le cas limite : composantes rondes de même taille, parts tout ou rien ; un mélange à formes libres suit des groupes allongés, inclinés ou de tailles différentes.", "k-means is the limiting case: round components of the same size, all-or-nothing shares; a mixture with free shapes follows groups that are elongated, tilted or of different sizes.")}>
          <p>{tr("Deux bandes allongées. k-means, avec ses groupes ronds, les coupe en travers. Un mélange dont les composantes peuvent s’étirer et s’incliner les suit-il ?", "Two elongated bands. k-means, with its round groups, cuts them across. Does a mixture whose components can stretch and tilt follow them?")}</p>
          <Quiz question={tr("Sur ces deux bandes allongées, un mélange à composantes libres range-t-il les points mieux que k-means ?", "On these two elongated bands, does a mixture with free components place the points better than k-means?")}
            options={[tr("Mieux", "Better"), tr("Pareil", "The same"), tr("Moins bien", "Worse")]}
            right={betterRight}
            onAnswer={() => { setShape("long"); setKind("full"); }}
            why={tr(`Le mélange range ${share(hardLong.mixture)} des points dans leur vrai groupe, k-means ${share(hardLong.kmeans)} : chaque bande devient une composante.`, `The mixture places ${share(hardLong.mixture)} of the points in their true group, k-means ${share(hardLong.kmeans)}: each band becomes a component.`)} />
          <Do>
            <Choice question={SHAPE_Q} value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
            <Choice question={KIND_Q} value={kind} options={KIND_OPTIONS} onChange={setKind} />
          </Do>
          <See>{blendReading({ shape, kind, mixture: blend.mixture, kmeans: blend.kmeans, unsure: blend.unsure })}</See>
        </Step>

        <Step title={tr("Combien de composantes", "How many components")}
          keep={tr("la log-vraisemblance monte toujours avec le nombre de composantes : pour le choisir, BIC retire un prix par paramètre.", "the log-likelihood always rises with the number of components: to choose it, BIC charges a price per parameter.")}>
          <p>{tr("Avec huit composantes on suit les points de très près, et on décrit autant le bruit que les groupes. La vraisemblance seule ne s’arrêterait qu’à une composante par point.", "With eight components you follow the points very closely, and describe the noise as much as the groups. The likelihood alone would only stop at one component per point.")}</p>
          <Quiz question={tr("Parmi 1 à 8 composantes, laquelle BIC choisit-il ?", "Among 1 to 8 components, which does BIC choose?")}
            options={countOptions.map((c) => tr(`${c} composante${c > 1 ? "s" : ""}`, `${c} component${c > 1 ? "s" : ""}`))}
            right={countOptions.indexOf(best)}
            onAnswer={() => setCount(best)}
            why={tr(`BIC est le plus bas à ${best} composantes (${num(choices[best - 1].bic, 0)}), le vrai nombre de groupes ; la log-vraisemblance, elle, monte encore de ${num(choices[best - 1].loglik, 0)} à ${num(choices[7].loglik, 0)} jusqu’à 8.`,
              `BIC is lowest at ${best} components (${num(choices[best - 1].bic, 0)}), the true number of groups; the log-likelihood, for its part, keeps rising from ${num(choices[best - 1].loglik, 0)} to ${num(choices[7].loglik, 0)} up to 8.`)} />
          <Do>
            <Slider question={COMPONENTS_Q} value={count} output={String(count)} min={1} max={8} ends={["1", "8"]} onChange={setCount} />
          </Do>
          <See>{criterionReading({ k: count, best, loglik: here.loglik, bic: here.bic, bestBic: choices[best - 1].bic })}</See>
        </Step>

        <Step title={tr("Une composante sur un point", "A component on a single point")}
          keep={tr("une composante posée sur un point voit sa variance tomber à zéro et la vraisemblance monter sans fin : on garde un plancher sous les variances.", "a component placed on a single point sees its variance fall to zero and the likelihood climb without end: keep a floor under the variances.")}>
          <p>{tr("Trois composantes : deux sur les groupes, une posée sur une observation isolée. Plus elle se rétrécit autour de ce point, plus sa densité en ce point grandit.", "Three components: two on the groups, one placed on an isolated observation. The more it shrinks around that point, the more its density there grows.")}</p>
          <Quiz question={tr("Sans rien ajouter aux variances, que devient la composante posée sur l’observation isolée ?", "With nothing added to the variances, what becomes of the component placed on the isolated observation?")}
            options={[tr("Elle se rétrécit sur ce seul point", "It shrinks onto that single point"), tr("Elle s’élargit pour rejoindre un groupe", "It widens to join a group"), tr("Elle reste telle quelle", "It stays as it is")]}
            right={bareStuck > 0 ? 0 : 1}
            onAnswer={() => setFloor(TINY)}
            why={tr(`Son écart-type tombe à ${thousandths(bareNarrow)} et la log-vraisemblance monte à ${num(bare.loglik, 1)}, sans rien décrire de plus. Avec 0,001 ajouté aux variances, elle reste à ${num(kept.loglik, 1)} et la composante est distincte d’un point.`,
              `Its standard deviation falls to ${thousandths(bareNarrow)} and the log-likelihood rises to ${num(bare.loglik, 1)}, describing nothing more. With 0.001 added to the variances, it stays at ${num(kept.loglik, 1)} and the component is distinct from a point.`)} />
          <Do>
            <Choice question={FLOOR_Q} value={floor} options={FLOOR_OPTIONS} onChange={setFloor} />
          </Do>
          <See>{collapseReading({ stuck, narrow, floor: floorName(floor), found, loglik: alone.loglik })}</See>
        </Step>

        <Step title={tr("Et si on casse les réglages ?", "And if you break the settings?")}>
          <p>{tr("L’atelier laisse jouer avec le départ, la forme des composantes, leur nombre et le plancher, et les défis cassent l’ajustement : un seul départ, trop de composantes, une composante qui s’effondre.", "The workshop lets you play with the start, the shape of the components, their number and the floor, and the challenges break the fit: a single start, too many components, a component that collapses.")}</p>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Un point entre deux groupes reçoit…", "A point between two groups gets…"),
          options: [tr("une part de chacun", "a share of each"), tr("le groupe le plus proche, d’un bloc", "the nearest group, in one block")], right: 0,
          why: tr("C’est la différence avec k-means : la part, ou responsabilité, est la probabilité que le point vienne de chaque composante.", "That is the difference with k-means: the share, or responsibility, is the probability that the point comes from each component."),
        },
        {
          question: tr("La log-vraisemblance d’un ajustement peut-elle baisser d’un tour d’EM au suivant ?", "Can the log-likelihood of a fit go down from one round of EM to the next?"),
          options: [tr("Oui, parfois", "Yes, sometimes"), tr("Non, jamais", "No, never")], right: 1,
          why: tr("Chaque étape améliore ou garde la vraisemblance : l’algorithme s’arrête quand elle ne monte plus, mais sur le sommet le plus proche du départ.", "Each step improves or keeps the likelihood: the algorithm stops when it no longer rises, but on the peak nearest the start."),
        },
        {
          question: tr("La log-vraisemblance est la plus haute avec huit composantes. Faut-il en prendre huit ?", "The log-likelihood is highest with eight components. Should you take eight?"),
          options: [tr("Non : elle monte toujours, on regarde BIC", "No: it always rises, look at BIC"), tr("Oui : plus haute, donc meilleure", "Yes: higher, so better")], right: 0,
          why: tr("Elle ne dit pas combien en garder : BIC ou AIC retirent un prix par paramètre, et le plus bas gagne.", "It does not say how many to keep: BIC or AIC charge a price per parameter, and the lowest wins."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Un mélange gaussien décrit les données comme plusieurs lois normales ; EM alterne donner les parts (E) et refaire les composantes (M).", "A Gaussian mixture describes the data as several normal distributions; EM alternates giving the shares (E) and rebuilding the components (M).")}</li>
          <li>{tr("La vraisemblance ne baisse jamais, mais ne monte qu’au sommet le plus proche du départ : plusieurs départs, et BIC pour choisir le nombre de composantes.", "The likelihood never goes down, but only climbs to the peak nearest the start: several starts, and BIC to choose the number of components.")}</li>
          <li>{tr("k-means est le cas limite ; une composante sur un point fait exploser la vraisemblance, d’où un plancher sous les variances.", "k-means is the limiting case; a component on a single point makes the likelihood explode, hence a floor under the variances.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, les formes, le nombre de composantes et les pièges", "The idea in plain words, the formula live, the shapes, the number of components and the traps")}</summary>
          <Deeper doubt={doubt} />
        </details>
      </div>
    </>
  );
}
