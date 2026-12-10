import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { VoteChart } from "../../components/lab/boostCharts";
import { Choice, Slider } from "../../components/lab/Controls";
import { CURVE, DISKS, FLIPPED } from "../../lib/challenges/boosting";
import { forestRun } from "../../lib/challenges/trees";
import { adaBoost, adaErrors, boost, diskPoints, errorsByRound, NOISE, vote } from "../../lib/demos/boosting";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { adaReading, boostReading, retouchReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import {
  count, DEFAULTS, DEPTH_Q, ETA_ENDS, ETA_Q, GAMMA_ENDS, GAMMA_Q, LABELS_Q, LAMBDA_ENDS, LAMBDA_Q, MOST_STUMPS, MOST_TREES, percent, retouch, STUMPS_Q, TREES_Q,
} from "./settings";
import { ErrorByTrees, Residuals, Retouched, VoteLegend } from "./views";
import { dmath } from "../../lib/dmath";

const SOME = 5;
const grown = (depth: number, eta: number) => boost(CURVE.train, { depth, eta, lambda: 0, gamma: 0, trees: MOST_TREES + 1 });
const scored = (depth: number, eta: number) => errorsByRound(grown(depth, eta), CURVE.train, CURVE.test).slice(0, MOST_TREES + 1);
const lowest = (errors: { test: number }[]) => errors.reduce((at, e, i) => (e.test < errors[at].test ? i : at), 0);

/** The lesson of boosting: correcting the residuals, the share kept of each tree, too many trees, AdaBoost's weights, XGBoost's touch-up. */
export function BoostingLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [eta, setEta] = useState(DEFAULTS.eta);
  const [depth, setDepth] = useState(DEFAULTS.depth);
  const [added, setAdded] = useState(0);
  const [flip, setFlip] = useState(0);
  const [used, setUsed] = useState(0);
  const [lambda, setLambda] = useState(0);
  const [gamma, setGamma] = useState(0);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated points, not written down.
  const model = useMemo(() => grown(depth, eta), [depth, eta]);
  const errors = useMemo(() => errorsByRound(model, CURVE.train, CURVE.test).slice(0, MOST_TREES + 1), [model]);
  const best = lowest(errors);
  const calm = useMemo(() => scored(DEFAULTS.depth, DEFAULTS.eta), []);
  const bold = useMemo(() => scored(DEFAULTS.depth, 1), []);
  const deep = useMemo(() => scored(3, DEFAULTS.eta), []);
  const noise = dmath.pow(NOISE, 2);

  const rightStart = calm[SOME].test >= 0.28 ? 0 : calm[SOME].test >= 0.12 ? 1 : 2;
  const stepRatio = bold[MOST_TREES].test / calm[MOST_TREES].test;
  const rightStep = stepRatio > 1.05 ? 0 : stepRatio < 0.95 ? 2 : 1;
  const deepBest = lowest(deep);
  const deepRise = deep[MOST_TREES].test / deep[deepBest].test;
  const rightMany = deepRise > 1.15 ? 2 : deepBest >= MOST_TREES - 10 ? 0 : 1;

  const rows = useMemo(() => diskPoints(2, DISKS.n, flip), [flip]);
  const ada = useMemo(() => adaBoost(rows, MOST_STUMPS), [rows]);
  const votes = useMemo(() => adaErrors(ada, rows, diskPoints(9, DISKS.test, flip)), [ada, rows, flip]);
  const clean = useMemo(() => {
    const train = diskPoints(2, DISKS.n, 0);
    return adaErrors(adaBoost(train, MOST_STUMPS), train, diskPoints(9, DISKS.test, 0));
  }, []);
  const noisy = useMemo(() => {
    const train = diskPoints(2, DISKS.n, FLIPPED);
    return adaErrors(adaBoost(train, MOST_STUMPS), train, diskPoints(9, DISKS.test, FLIPPED));
  }, []);
  const lastStump = used > 0 ? ada.stumps[used - 1] : null;
  const rightStumps = clean[MOST_STUMPS].test >= 0.25 ? 0 : clean[MOST_STUMPS].test >= 0.1 ? 1 : 2;

  const shaped = retouch(lambda, gamma);
  const plain = retouch(0, 0);
  const trimmed = retouch(0, 0.1);
  const rightLeaves = trimmed.leaves > 500 ? 0 : trimmed.leaves >= 50 ? 1 : 2;

  const forest = forestRun(1).history;
  const forestRise = forest[forest.length - 1].test - Math.min(...forest.map((h) => h.test));
  const boostRise = deep[MOST_TREES].test - deep[deepBest].test;
  const noisyGap = noisy[MOST_STUMPS].test - noisy[MOST_STUMPS].train;
  const first = ada.stumps[0];

  const readout = (active: number) => {
    if (active <= 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("arbres", "trees")} <b>{added} / {MOST_TREES}</b></span>
          <span>{tr("erreur sur de nouveaux points", "error on new points")} <b>{num(errors[added].test, 3)}</b></span>
          <span>{tr("le bruit seul", "the noise alone")} <b>{num(noise, 3)}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("arbres", "trees")} <b>{added}</b></span>
          <span>{tr("entraînement", "training")} <b>{num(errors[added].train, 3)}</b></span>
          <span>{tr("nouveaux points", "new points")} <b>{num(errors[added].test, 3)}</b></span>
          <span>{tr("meilleur nombre d’arbres", "best number of trees")} <b>{best}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("souches", "stumps")} <b>{used} / {MOST_STUMPS}</b></span>
          <span>{tr("nouveaux points mal classés", "new points misclassified")} <b>{percent(votes[used].test)}</b></span>
          <span>{tr("voix de la dernière (α)", "say of the last one (α)")} <b>{lastStump ? num(lastStump.alpha, 2) : "–"}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>λ <b>{num(lambda, 1)}</b></span>
        <span>γ <b>{num(gamma, 2)}</b></span>
        <span>{tr("feuilles gardées", "leaves kept")} <b>{shaped.leaves}</b></span>
        <span>{tr("nouveaux points", "new points")} <b>{num(shaped.test, 3)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active <= 1 && <Residuals model={model} added={added} eta={eta} />}
      {active === 2 && <ErrorByTrees errors={errors} selected={added} onSelect={setAdded} />}
      {active === 3 && (
        <>
          <VoteChart rows={rows} weights={ada.weights[used]} says={(x) => vote(ada, x, used)} stump={lastStump} />
          <VoteLegend />
        </>
      )}
      {active >= 4 && <Retouched model={shaped.model} />}
    </>
  );

  const treesSlider = <Slider question={TREES_Q} value={added} output={String(added)} min={0} max={MOST_TREES} ends={[tr("aucun", "none"), String(MOST_TREES)]} onChange={setAdded} />;
  const etaSlider = <Slider question={ETA_Q} value={eta} output={num(eta, 2)} min={0.05} max={1} step={0.05} ends={ETA_ENDS} onChange={setEta} />;
  const depthChoice = <Choice question={DEPTH_Q} value={depth} options={[[1, "1"], [2, "2"], [3, "3"]]} onChange={setDepth} />;

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Corriger les restes, un petit arbre à la fois", "Fixing the residuals, one small tree at a time")}
          keep={guessed.start ? tr("le boosting part de la moyenne, regarde ce qui reste, et ajoute un petit arbre qui corrige ces restes ; chaque arbre apprend ce qui manque encore.", "boosting starts from the mean, looks at what is left, and adds a small tree that corrects those residuals; each tree learns what is still missing.") : undefined}>
          <p>{tr("Un premier modèle très simple, la moyenne, se trompe presque partout. On regarde ce qui reste à expliquer en chaque point : les restes. Un tout petit arbre, une seule question, apprend ces restes ; on ajoute sa correction, on regarde ce qui reste, et on recommence.",
            "A very simple first model, the mean, is wrong nearly everywhere. We look at what is left to explain at each point: the residuals. A tiny tree, a single question, learns these residuals; we add its correction, look at what is left, and start again.")}</p>
          <Quiz question={tr(`Sans aucun arbre, le modèle répond la moyenne : ${num(errors[0].test, 3)} d’erreur sur de nouveaux points (le bruit seul coûte ${num(noise, 3)}). Après ${SOME} arbres à une seule question, l’erreur sera…`,
            `With no tree at all, the model answers the mean: ${num(errors[0].test, 3)} error on new points (the noise alone costs ${num(noise, 3)}). After ${SOME} trees of a single question, the error will be…`)}
            options={[tr("encore au-dessus de 0,28", "still above 0.28"), tr("entre 0,12 et 0,28", "between 0.12 and 0.28"), tr("sous 0,12", "under 0.12")]}
            right={rightStart}
            onAnswer={() => { guess("start"); setAdded(SOME); }}
            why={tr(`${num(calm[SOME].test, 3)} : cinq coupes, et l’erreur est déjà passée de ${num(calm[0].test, 3)} à ${num(calm[SOME].test, 3)}. Il en reste à gagner : avec ${MOST_TREES} arbres, ${num(calm[MOST_TREES].test, 3)}.`,
              `${num(calm[SOME].test, 3)}: five splits, and the error has already gone from ${num(calm[0].test, 3)} to ${num(calm[SOME].test, 3)}. There is more to gain: with ${MOST_TREES} trees, ${num(calm[MOST_TREES].test, 3)}.`)} />
          <Do>{treesSlider}</Do>
          <See>{tr(`${count(added, "arbre", "tree")} : ${num(errors[added].test, 3)} d’erreur sur de nouveaux points. ${boostReading({ count: added, best, error: errors[added].test, lowest: errors[best].test })}`,
            `${count(added, "arbre", "tree")}: ${num(errors[added].test, 3)} error on new points. ${boostReading({ count: added, best, error: errors[added].test, lowest: errors[best].test })}`)}</See>
        </Step>

        <Step title={tr("Garder seulement une part de chaque arbre", "Keeping only a share of each tree")}
          keep={guessed.eta ? tr("η rétrécit chaque arbre : plus il est petit, plus il faut d’arbres, mais plus la route est sûre ; avec η = 1, chaque arbre corrige tout de suite et on oscille.", "η shrinks each tree: the smaller it is, the more trees you need, but the safer the road; with η = 1, each tree corrects at once and the model swings.") : undefined}>
          <p>{tr("Chaque arbre ajoute sa correction multipliée par η, entre 0 et 1. Avec η petit, on avance à petits pas : il faut plus d’arbres. Avec η = 1, on garde tout de chaque arbre : on va vite, mais on corrige aussi le bruit.",
            "Each tree adds its correction multiplied by η, between 0 and 1. With a small η, we move in small steps: more trees are needed. With η = 1, we keep all of each tree: we go fast, but we correct the noise too.")}</p>
          <Quiz question={tr(`À une seule question par arbre, η = ${num(DEFAULTS.eta, 1)} atteint ${num(calm[MOST_TREES].test, 3)} après ${MOST_TREES} arbres. Avec η = 1, après ${MOST_TREES} arbres, l’erreur sera…`,
            `With a single question per tree, η = ${num(DEFAULTS.eta, 1)} reaches ${num(calm[MOST_TREES].test, 3)} after ${MOST_TREES} trees. With η = 1, after ${MOST_TREES} trees, the error will be…`)}
            options={[tr("plus haute", "higher"), tr("à peu près la même", "about the same"), tr("plus basse", "lower")]}
            right={rightStep}
            onAnswer={() => { guess("eta"); setEta(1); setAdded(MOST_TREES); }}
            why={tr(`${num(bold[MOST_TREES].test, 3)} contre ${num(calm[MOST_TREES].test, 3)}. Avec η = 1, le meilleur point est atteint dès ${lowest(bold)} arbres (${num(bold[lowest(bold)].test, 3)}) : ensuite les corrections suivent le bruit. Un petit pas arrive plus bas, mais plus lentement.`,
              `${num(bold[MOST_TREES].test, 3)} against ${num(calm[MOST_TREES].test, 3)}. With η = 1, the best point is reached at ${lowest(bold)} trees (${num(bold[lowest(bold)].test, 3)}): after that the corrections follow the noise. A small step ends up lower, but more slowly.`)} />
          <Do>{etaSlider}{treesSlider}</Do>
          <See>{tr(`η = ${num(eta, 2)}, ${count(added, "arbre", "tree")} : ${num(errors[added].test, 3)} sur de nouveaux points. Le meilleur nombre d’arbres, pour cet η, est ${best}.`,
            `η = ${num(eta, 2)}, ${count(added, "arbre", "tree")}: ${num(errors[added].test, 3)} on new points. The best number of trees, for this η, is ${best}.`)}</See>
        </Step>

        <Step title={tr("Trop d’arbres : le boosting surapprend", "Too many trees: boosting overfits")}
          keep={guessed.many ? tr("contrairement à une forêt, un boosting surapprend quand on ajoute trop d’arbres : les derniers n’apprennent que le bruit, et le nombre d’arbres se règle par validation.", "unlike a forest, a boosting model overfits when too many trees are added: the last ones only learn the noise, and the number of trees is set by validation.") : undefined}>
          <p>{tr("L’erreur d’entraînement, en vert, baisse toujours : chaque arbre colle un peu plus aux points. Celle sur de nouveaux points, en corail, dit si ce qu’il apprend est du signal ou du bruit. Des arbres plus profonds corrigent plus vite, et apprennent le bruit plus tôt.",
            "The training error, in green, always falls: each tree sticks a little more to the points. The error on new points, in coral, says whether what it learns is signal or noise. Deeper trees correct faster, and learn the noise sooner.")}</p>
          <Quiz question={tr(`Avec des arbres de 3 questions d’affilée (η = ${num(DEFAULTS.eta, 1)}), l’erreur d’entraînement tombe à ${num(deep[MOST_TREES].train, 3)} après ${MOST_TREES} arbres. L’erreur sur de nouveaux points…`,
            `With trees of 3 questions in a row (η = ${num(DEFAULTS.eta, 1)}), the training error falls to ${num(deep[MOST_TREES].train, 3)} after ${MOST_TREES} trees. The error on new points…`)}
            options={[tr("continue de baisser", "keeps falling"), tr("se stabilise", "levels off"), tr("remonte après un minimum", "rises after a minimum")]}
            right={rightMany}
            onAnswer={() => { guess("many"); setDepth(3); setEta(DEFAULTS.eta); setAdded(MOST_TREES); }}
            why={tr(`Minimum de ${num(deep[deepBest].test, 3)} à ${deepBest} arbres, puis ${num(deep[MOST_TREES].test, 3)} après ${MOST_TREES}. Les derniers arbres n’ont appris que le bruit.`,
              `Minimum of ${num(deep[deepBest].test, 3)} at ${deepBest} trees, then ${num(deep[MOST_TREES].test, 3)} after ${MOST_TREES}. The last trees only learned the noise.`)} />
          <Do>{depthChoice}{treesSlider}</Do>
          <See>{tr(`${depth} question${depth > 1 ? "s" : ""} par arbre, ${count(added, "arbre", "tree")} : ${num(errors[added].train, 3)} à l’entraînement, ${num(errors[added].test, 3)} sur de nouveaux points. ${boostReading({ count: added, best, error: errors[added].test, lowest: errors[best].test })}`,
            `${depth} question${depth > 1 ? "s" : ""} per tree, ${count(added, "arbre", "tree")}: ${num(errors[added].train, 3)} on training, ${num(errors[added].test, 3)} on new points. ${boostReading({ count: added, best, error: errors[added].test, lowest: errors[best].test })}`)}</See>
        </Step>

        <Step title={tr("AdaBoost : peser les erreurs", "AdaBoost: weighing the errors")}
          keep={guessed.stumps ? tr("AdaBoost additionne des souches, des arbres à une seule question : après chacune, les points ratés pèsent plus lourd, et la souche suivante s’en occupe en priorité.", "AdaBoost adds up stumps, trees with a single question: after each one, the missed points weigh more, and the next stump takes care of them first.") : undefined}>
          <p>{tr("Pour classer, AdaBoost ne regarde pas des restes : il pèse les points. Au début, ils pèsent autant. Après chaque souche, ceux qu’elle a ratés pèsent plus lourd, et la suivante est choisie pour eux. Chaque souche vote avec une force α qui dépend de son erreur pondérée. Un point plus gros pèse plus.",
            "To classify, AdaBoost does not look at residuals: it weighs the points. At the start, they weigh the same. After each stump, those it missed weigh more, and the next one is chosen for them. Each stump votes with a strength α that depends on its weighted error. A bigger point weighs more.")}</p>
          <Quiz question={tr(`Une souche seule, une seule coupe droite, ne sait pas dessiner un disque : ici, la première se trompe sur ${percent(clean[1].test)} des nouveaux points. En additionnant ${MOST_STUMPS} souches pondérées, l’erreur sera…`,
            `A single stump, one straight cut, cannot draw a disk: here, the first one is wrong on ${percent(clean[1].test)} of new points. Adding up ${MOST_STUMPS} weighted stumps, the error will be…`)}
            options={[tr("encore au-dessus de 25 %", "still above 25%"), tr("entre 10 et 25 %", "between 10 and 25%"), tr("sous 10 %", "under 10%")]}
            right={rightStumps}
            onAnswer={() => { guess("stumps"); setUsed(MOST_STUMPS); }}
            why={tr(`${percent(clean[MOST_STUMPS].test)} : à force de s’occuper des points ratés, ${MOST_STUMPS} coupes droites dessinent un disque. Avec 8 souches, ${percent(clean[8].test)}.`,
              `${percent(clean[MOST_STUMPS].test)}: by taking care of the missed points, ${MOST_STUMPS} straight cuts draw a disk. With 8 stumps, ${percent(clean[8].test)}.`)} />
          <Do>
            <Slider question={STUMPS_Q} value={used} output={String(used)} min={0} max={MOST_STUMPS} ends={[tr("aucune", "none"), String(MOST_STUMPS)]} onChange={setUsed} />
            <Choice question={LABELS_Q} value={flip} options={[[0, tr("toutes justes", "all right")], [FLIPPED, tr("une sur cinq fausse", "one in five wrong")]]} onChange={setFlip} />
          </Do>
          <See>{tr(`${count(used, "souche", "stump")} : ${percent(votes[used].test)} des nouveaux points mal classés. ${adaReading({ count: used, train: votes[used].train })}`,
            `${count(used, "souche", "stump")}: ${percent(votes[used].test)} of new points misclassified. ${adaReading({ count: used, train: votes[used].train })}`)}</See>
        </Step>

        <Step title={tr("XGBoost : rétrécir les feuilles, refuser les coupes inutiles", "XGBoost: shrinking the leaves, refusing useless splits")}
          keep={guessed.cuts ? tr("XGBoost rétrécit les feuilles avec λ et refuse les coupes dont le gain ne dépasse pas γ : moins de feuilles, moins de bruit appris.", "XGBoost shrinks the leaves with λ and refuses the splits whose gain does not exceed γ: fewer leaves, less noise learned.") : undefined}>
          <p>{tr("Avec cent arbres profonds, la plupart des coupes ne servent qu’à suivre le bruit. XGBoost ajoute deux freins : λ rétrécit la valeur de chaque feuille, γ refuse une coupe si le gain qu’elle apporte reste sous ce seuil.",
            "With a hundred deep trees, most splits only follow the noise. XGBoost adds two brakes: λ shrinks the value of each leaf, γ refuses a split if the gain it brings stays under that threshold.")}</p>
          <Quiz question={tr(`Sans retouche, ${MOST_TREES} arbres profonds gardent ${plain.leaves} feuilles et font ${num(plain.test, 3)} d’erreur sur de nouveaux points. En refusant les coupes dont le gain est sous γ = 0,1, il restera…`,
            `Left alone, ${MOST_TREES} deep trees keep ${plain.leaves} leaves and make ${num(plain.test, 3)} error on new points. Refusing the splits whose gain is under γ = 0.1, there will remain…`)}
            options={[tr("plus de 500 feuilles", "more than 500 leaves"), tr("entre 50 et 500 feuilles", "between 50 and 500 leaves"), tr("moins de 50 feuilles", "fewer than 50 leaves")]}
            right={rightLeaves}
            onAnswer={() => { guess("cuts"); setGamma(0.1); }}
            why={tr(`${trimmed.leaves} feuilles, et ${num(trimmed.test, 3)} d’erreur sur de nouveaux points, contre ${num(plain.test, 3)} : les coupes refusées ne suivaient que le bruit.`,
              `${trimmed.leaves} leaves, and ${num(trimmed.test, 3)} error on new points, against ${num(plain.test, 3)}: the refused splits only followed the noise.`)} />
          <Do>
            <Slider question={LAMBDA_Q} value={lambda} output={num(lambda, 1)} min={0} max={10} step={0.5} ends={LAMBDA_ENDS} onChange={setLambda} />
            <Slider question={GAMMA_Q} value={gamma} output={num(gamma, 2)} min={0} max={2} step={0.05} ends={GAMMA_ENDS} onChange={setGamma} />
          </Do>
          <See>{tr(`λ = ${num(lambda, 1)}, γ = ${num(gamma, 2)} : ${shaped.leaves} feuilles, ${num(shaped.test, 3)} sur de nouveaux points. ${retouchReading({ lambda, gamma, error: shaped.test, untouched: plain.test })}`,
            `λ = ${num(lambda, 1)}, γ = ${num(gamma, 2)}: ${shaped.leaves} leaves, ${num(shaped.test, 3)} on new points. ${retouchReading({ lambda, gamma, error: shaped.test, untouched: plain.test })}`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr(`Avec une étiquette sur cinq fausse, AdaBoost se trompe, après ${MOST_STUMPS} souches, sur ${percent(noisy[MOST_STUMPS].train)} des points d’entraînement. Sur de nouveaux points, il se trompera…`,
            `With one label in five wrong, AdaBoost is wrong, after ${MOST_STUMPS} stumps, on ${percent(noisy[MOST_STUMPS].train)} of the training points. On new points, it will be wrong…`),
          options: [tr("à peu près autant", "about as often"), tr("nettement plus souvent", "markedly more often")], right: noisyGap > 0.05 ? 1 : 0,
          why: tr(`${percent(noisy[MOST_STUMPS].test)} : il a appris des erreurs d’étiquette, qui ne se retrouvent pas dans les nouveaux points.`,
            `${percent(noisy[MOST_STUMPS].test)}: it has learned label errors, which are not found in the new points.`),
        },
        {
          question: tr("Au-delà du bon nombre d’arbres, ajouter des arbres…", "Beyond the right number of trees, adding trees…"),
          options: [tr("fait surapprendre une forêt comme un boosting", "makes a forest overfit as much as a boosting model"), tr("ne fait pas surapprendre une forêt, mais fait surapprendre un boosting", "does not make a forest overfit, but makes a boosting model overfit")],
          right: forestRise < 0.02 && boostRise > 0.02 ? 1 : 0,
          why: tr(`Forêt : l’erreur sur du neuf ne remonte que de ${num(forestRise * 100, 1)} point au-dessus de son minimum. Boosting de 3 questions : elle remonte de ${num(boostRise, 3)}, de ${num(deep[deepBest].test, 3)} à ${num(deep[MOST_TREES].test, 3)}.`,
            `Forest: the error on new data only rises by ${num(forestRise * 100, 1)} point above its minimum. Boosting with 3 questions: it rises by ${num(boostRise, 3)}, from ${num(deep[deepBest].test, 3)} to ${num(deep[MOST_TREES].test, 3)}.`),
        },
        {
          question: tr("Une souche AdaBoost dont l’erreur pondérée est de 50 %, comme un tirage à pile ou face, vote avec la force α = ½ ln((1 − e) / e). Cette force vaut…", "An AdaBoost stump whose weighted error is 50%, like a coin toss, votes with the strength α = ½ ln((1 − e) / e). This strength is…"),
          options: [tr("0 : son vote ne compte pas", "0: its vote does not count"), tr("1 : un vote ordinaire", "1: an ordinary vote"), tr("infinie", "infinite")], right: 0,
          why: tr(`α = ½ ln(1) = 0. La première souche, à ${percent(first.error)} d’erreur pondérée, vote avec α = ${num(first.alpha, 2)} ; plus l’erreur est basse, plus la voix est forte.`,
            `α = ½ ln(1) = 0. The first stump, with ${percent(first.error)} weighted error, votes with α = ${num(first.alpha, 2)}; the lower the error, the stronger the say.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Le boosting additionne de petits arbres, l’un après l’autre : chaque nouvel arbre apprend ce qui manque encore. Il réduit le biais, quand la forêt réduit la variance.", "Boosting adds up small trees, one after another: each new tree learns what is still missing. It reduces bias, where a forest reduces variance.")}</li>
          <li>{tr("η rétrécit chaque arbre : plus il est petit, plus il faut d’arbres. Trop d’arbres finissent par surapprendre, leur nombre se choisit par validation.", "η shrinks each tree: the smaller it is, the more trees you need. Too many trees end up overfitting, so their number is chosen by validation.")}</li>
          <li>{tr("AdaBoost augmente le poids des points ratés ; une souche d’erreur pondérée e vote avec la force α = ½ ln((1 − e) / e).", "AdaBoost raises the weight of the missed points; a stump with weighted error e votes with strength α = ½ ln((1 − e) / e).")}</li>
          <li>{tr("XGBoost rétrécit les feuilles avec λ et refuse les coupes dont le gain ne dépasse pas γ.", "XGBoost shrinks the leaves with λ and refuses the splits whose gain does not exceed γ.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, les formules en direct, le premier arbre et la première souche à la main, et les pièges", "The idea in plain words, the formulas live, the first tree and the first stump by hand, and the pitfalls")}</summary>
          <Deeper eta={eta} lambda={lambda} rows={rows} ada={ada} />
        </details>
      </div>
    </>
  );
}

