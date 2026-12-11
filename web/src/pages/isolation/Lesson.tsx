import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { count, flagsOf, isoRun, ruleName, spotRow, type IsoRun, type Rule, type Spot } from "../../lib/challenges/isolation";
import { alertQuality, averagePath, cutsToIsolate, flagTop, hitsAtK, pathLength, scoreOfPath, scoresOf } from "../../lib/demos/isolation";
import { fixed, num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { percent, RULE_OPTIONS, RULE_Q, SPOT_OPTIONS, SPOT_Q, SUB_OPTIONS, SUB_Q, TREES, TREES_Q } from "./settings";
import { topFlags, usePathMaps } from "./maps";
import { IsolationLegend, IsolationPair, ScoreMap, TreesCurve } from "./views";

const closest = (value: number, targets: number[]) => targets.indexOf(targets.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a)));
const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;
const pointsOf = (run: IsoRun) => run.rows.map((r) => r.x);
/** The planted anomalies among as many of the highest scores of the first `size` trees. */
const hitsAfter = (run: IsoRun, size: number) => hitsAtK(scoresOf(run.forest, pointsOf(run), size), run.anomalies);

/** The lesson of the isolation forest: points that a few random cuts isolate, a score, trees to steady it, small samples, and a threshold. */
export function IsolationLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [spot, setSpot] = useState<Spot>("centre");
  const [trees2, setTrees2] = useState(1);
  const [trees3, setTrees3] = useState(3);
  const [subsample4, setSubsample4] = useState(256);
  const [rule5, setRule5] = useState<Rule>("above50");
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated clients, not written down.
  const round = isoRun({ world: "round", trees: TREES, subsample: 256 });
  const small = isoRun({ world: "round", trees: TREES, subsample: 16 });
  const group = isoRun({ world: "group", trees: TREES, subsample: subsample4 });
  const group256 = isoRun({ world: "group", trees: TREES, subsample: 256 });
  const group16 = isoRun({ world: "group", trees: TREES, subsample: 16 });
  const band8 = isoRun({ world: "band", trees: TREES, subsample: 8 });
  const band256 = isoRun({ world: "band", trees: TREES, subsample: 256 });
  const pathsOf = (spotName: Spot) => round.forest.trees.map((t) => pathLength(t, round.rows[spotRow(spotName)].x));
  const centreMean = mean(pathsOf("centre"));
  const farMean = mean(pathsOf("far"));
  const right1 = closest(centreMean / farMean, [1.2, 4, 10]);
  const half = averagePath(256);
  const right2 = closest(scoreOfPath(half, 256), [0.1, 0.5, 0.9]);
  const small3 = hitsAfter(small, 3);
  const right3 = small3 >= 0.8 * small.planted ? 0 : small3 >= 0.3 * small.planted ? 1 : 2;
  const right4 = group256.hits >= 0.9 * group256.planted ? 0 : group256.hits >= 0.45 * group256.planted ? 1 : 2;
  const above50 = round.scores.filter((s) => s > 0.5).length;
  const right5 = closest(above50, [round.planted, 40, 150]);

  const spotPaths = pathsOf(spot);
  const path2 = mean(spotPaths.slice(0, trees2));
  const maps = usePathMaps(round);
  const mapsSmall = usePathMaps(small);
  const mapsGroup = usePathMaps(group);
  const flags3 = flagTop(scoresOf(small.forest, pointsOf(small), trees3), small.planted / small.rows.length);
  const flags5 = flagsOf(rule5, round.scores);
  const quality5 = alertQuality(flags5, round.anomalies);
  const quality4 = alertQuality(topFlags(group), group.anomalies);

  const pair = (a: string, av: string, b: string, bv: string) => <div className="lesson-readout"><span>{a} <b>{av}</b></span><span>{b} <b>{bv}</b></span></div>;
  const readout = (active: number) => {
    if (active === 0) return pair(tr("coupes dans l’arbre n° 1", "cuts in tree no. 1"), String(cutsToIsolate(round.forest.trees[0], round.rows[spotRow(spot)].x).cuts), tr(`coupes en moyenne sur ${TREES} arbres`, `cuts on average over ${TREES} trees`), num(mean(spotPaths), 1));
    if (active === 1) return pair(tr(`chemin moyen sur ${trees2} arbre${trees2 > 1 ? "s" : ""}`, `mean path over ${trees2} ${trees2 > 1 ? "trees" : "tree"}`), num(path2, 1), tr("score", "score"), num(scoreOfPath(path2, 256), 2));
    if (active === 2) return pair(tr(`anomalies parmi les ${small.planted} scores les plus hauts`, `anomalies among the ${small.planted} highest scores`), String(hitsAfter(small, trees3)), tr("AUC", "AUC"), fixed(small.history[trees3 - 1], 2));
    if (active === 3) return pair(tr(`anomalies parmi les ${group.planted} scores les plus hauts`, `anomalies among the ${group.planted} highest scores`), String(group.hits), tr("AUC", "AUC"), fixed(group.auc, 2));
    return pair(tr("alertes", "alerts"), count(quality5.alerts), tr("alertes justes", "alerts that are right"), percent(quality5.precision));
  };
  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <IsolationPair run={round} size={1} spot={spot} />}
      {active === 1 && <IsolationPair run={round} size={trees2} spot={spot} />}
      {active === 2 && <><ScoreMap run={small} maps={mapsSmall} size={trees3} flags={flags3} /><IsolationLegend alerts /><TreesCurve run={small} size={trees3} /></>}
      {active === 3 && <><ScoreMap run={group} maps={mapsGroup} size={TREES} flags={topFlags(group)} /><IsolationLegend alerts /></>}
      {active >= 4 && <><ScoreMap run={round} maps={maps} size={TREES} flags={flags5} /><IsolationLegend alerts /></>}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Isoler plutôt que décrire", "Isolating rather than describing")}
          keep={guessed.isolate ? tr("une anomalie est un point que quelques coupes au hasard suffisent à isoler, parce qu’il est loin des autres ; un point au cœur du nuage demande beaucoup de coupes. On n’a pas besoin de décrire ce qui est normal.", "an anomaly is a point that a few random cuts are enough to isolate, because it is far from the others; a point in the middle of the cloud takes many cuts. There is no need to describe what is normal.") : undefined}>
          <p>{tr(`Voici ${round.rows.length} clients, sans étiquette : un nuage, et quelques points qui s’en écartent. Un arbre coupe le plan au hasard (une variable, puis un seuil tiré entre le plus petit et le plus grand des points de la case) jusqu’à ce que chaque point soit seul. Les coupes sont tirées sans regarder les données : seul l’endroit où l’on tombe compte.`,
            `Here are ${round.rows.length} clients, unlabelled: a cloud, and a few points away from it. A tree cuts the plane at random (a feature, then a threshold drawn between the smallest and the largest of the points in the box) until every point is alone. The cuts are drawn without looking at the data: only where the point lands counts.`)}</p>
          <Quiz question={tr("En moyenne sur 100 arbres, isoler le point du centre demande…", "On average over 100 trees, isolating the point at the centre takes…")}
            options={[tr("à peu près autant de coupes que le point lointain", "about as many cuts as the far point"), tr("environ 4 fois plus de coupes", "about 4 times more cuts"), tr("environ 10 fois plus de coupes", "about 10 times more cuts")]} right={right1}
            onAnswer={() => { guess("isolate"); setSpot("far"); }}
            why={tr(`${num(centreMean, 1)} coupes contre ${num(farMean, 1)}, soit ${num(centreMean / farMean, 1)} fois plus. Le point lointain est vite seul ; celui du centre est entouré de points qui lui ressemblent.`, `${num(centreMean, 1)} cuts against ${num(farMean, 1)}, that is ${num(centreMean / farMean, 1)} times more. The far point is alone quickly; the one at the centre is surrounded by points like itself.`)} />
          <Do>
            <Choice question={SPOT_Q} value={spot} options={SPOT_OPTIONS} onChange={setSpot} />
          </Do>
          <See>{tr(`Dans l’arbre n° 1, ce point finit seul dans la zone ambrée après ${cutsToIsolate(round.forest.trees[0], round.rows[spotRow(spot)].x).cuts} coupe${cutsToIsolate(round.forest.trees[0], round.rows[spotRow(spot)].x).cuts > 1 ? "s" : ""} ; en moyenne sur ${TREES} arbres, ${num(mean(spotPaths), 1)}.`, `In tree no. 1, this point ends up alone in the amber zone after ${cutsToIsolate(round.forest.trees[0], round.rows[spotRow(spot)].x).cuts} cut${cutsToIsolate(round.forest.trees[0], round.rows[spotRow(spot)].x).cuts > 1 ? "s" : ""}; on average over ${TREES} trees, ${num(mean(spotPaths), 1)}.`)}</See>
        </Step>

        <Step title={tr("Du chemin au score", "From the path to the score")}
          keep={guessed.score ? tr("le score est 2 puissance moins la longueur moyenne du chemin, rapportée à celle d’un point moyen : 0,5 pour un point moyen, vers 1 pour un point isolé d’emblée, sous 0,5 pour un point enfoui.", "the score is 2 to the power of minus the average path length, divided by that of an average point: 0.5 for an average point, towards 1 for a point isolated at once, below 0.5 for a buried point.") : undefined}>
          <p>{tr(`Un arbre qui n’a vu que 256 points isole un point moyen en c(256) = ${num(half, 1)} coupes. Le score compare le chemin du point à ce chemin moyen : s = 2^(−h / c).`, `A tree that has seen only 256 points isolates an average point in c(256) = ${num(half, 1)} cuts. The score compares the path of the point with that average path: s = 2^(−h / c).`)}</p>
          <Quiz question={tr(`Un point isolé en moyenne en ${num(half, 1)} coupes, comme un point moyen, aura un score de…`, `A point isolated on average in ${num(half, 1)} cuts, like an average point, will have a score of…`)}
            options={["0,1", "0,5", "0,9"]} right={right2} onAnswer={() => guess("score")}
            why={tr(`2^(−1) = 0,5. Quand h = c, l’exposant vaut −1 : ni anomalie, ni point enfoui.`, `2^(−1) = 0.5. When h = c, the exponent is −1: neither an anomaly nor a buried point.`)} />
          <Do>
            <Choice question={SPOT_Q} value={spot} options={SPOT_OPTIONS} onChange={setSpot} />
            <Slider question={TREES_Q} value={trees2} output={String(trees2)} min={1} max={TREES} step={1} ends={["1", String(TREES)]} onChange={setTrees2} />
          </Do>
          <See>{tr(`Avec ${trees2} arbre${trees2 > 1 ? "s" : ""} : un chemin moyen de ${num(path2, 1)}, score ${num(scoreOfPath(path2, 256), 2)}. Avec ${TREES} : un chemin de ${num(mean(spotPaths), 1)}, score ${num(scoreOfPath(mean(spotPaths), 256), 2)}.`, `With ${trees2} tree${trees2 > 1 ? "s" : ""}: a mean path of ${num(path2, 1)}, score ${num(scoreOfPath(path2, 256), 2)}. With ${TREES}: a path of ${num(mean(spotPaths), 1)}, score ${num(scoreOfPath(mean(spotPaths), 256), 2)}.`)}</See>
        </Step>

        <Step title={tr("Un arbre ne suffit pas", "One tree is not enough")}
          keep={guessed.trees ? tr("chaque arbre ne voit que quelques points et tire ses coupes au hasard : son avis est très bruité. La moyenne de beaucoup d’arbres stabilise le classement.", "each tree sees only a few points and draws its cuts at random: its opinion is very noisy. The average of many trees steadies the ranking.") : undefined}>
          <p>{tr(`Chaque arbre ne voit ici que 16 points, tirés au hasard parmi les ${small.rows.length}. Un seul arbre dit surtout n’importe quoi ; c’est leur moyenne qui compte.`, `Each tree here sees only 16 points, drawn at random from the ${small.rows.length}. A single tree mostly says nonsense; it is their average that counts.`)}</p>
          <Quiz question={tr(`Avec 3 arbres, parmi les ${small.planted} scores les plus hauts, combien sont de vraies anomalies ?`, `With 3 trees, among the ${small.planted} highest scores, how many are real anomalies?`)}
            options={[tr("presque toutes", "almost all"), tr("à peu près la moitié", "about half"), tr("presque aucune", "almost none")]} right={right3} onAnswer={() => { guess("trees"); setTrees3(3); }}
            why={tr(`${small3} sur ${small.planted}. Avec ${TREES} arbres, ${small.hits} sur ${small.planted}.`, `${small3} out of ${small.planted}. With ${TREES} trees, ${small.hits} out of ${small.planted}.`)} />
          <Do>
            <Slider question={TREES_Q} value={trees3} output={String(trees3)} min={1} max={TREES} step={1} ends={["1", String(TREES)]} onChange={setTrees3} />
          </Do>
          <See>{tr(`Avec ${trees3} arbre${trees3 > 1 ? "s" : ""} : ${hitsAfter(small, trees3)} anomalies sur ${small.planted} parmi les scores les plus hauts, AUC ${fixed(small.history[trees3 - 1], 2)}. Avec ${TREES} : ${small.hits} sur ${small.planted}, AUC ${fixed(small.auc, 2)}.`, `With ${trees3} tree${trees3 > 1 ? "s" : ""}: ${hitsAfter(small, trees3)} anomalies out of ${small.planted} among the highest scores, AUC ${fixed(small.history[trees3 - 1], 2)}. With ${TREES}: ${small.hits} out of ${small.planted}, AUC ${fixed(small.auc, 2)}.`)}</See>
        </Step>

        <Step title={tr("Un petit échantillon par arbre", "A small sample per tree")}
          keep={guessed.masking ? tr("quand les anomalies sont nombreuses et serrées, elles s’entourent les unes les autres dans un grand échantillon et se cachent : chaque arbre n’en voit alors que quelques-unes si son échantillon est petit. Mais trop petit, l’arbre ne voit plus la forme des données.", "when the anomalies are many and tight, they surround one another in a large sample and hide: each tree then sees only a few of them if its sample is small. But too small, the tree no longer sees the shape of the data.") : undefined}>
          <p>{tr(`Ici, ${group.planted} anomalies forment un groupe serré, loin du nuage. Si chaque arbre voit 256 des ${group.rows.length} points, il voit presque tout le groupe, et ses points s’isolent mal les uns des autres.`, `Here, ${group.planted} anomalies form a tight group, far from the cloud. If each tree sees 256 of the ${group.rows.length} points, it sees almost the whole group, and its points are hard to isolate from one another.`)}</p>
          <Quiz question={tr(`Avec 256 points par arbre, parmi les ${group256.planted} scores les plus hauts, combien sont de vraies anomalies ?`, `With 256 points per tree, among the ${group256.planted} highest scores, how many are real anomalies?`)}
            options={[tr("presque toutes", "almost all"), tr("à peu près la moitié", "about half"), tr("moins de la moitié", "fewer than half")]} right={right4} onAnswer={() => { guess("masking"); setSubsample4(16); }}
            why={tr(`${group256.hits} sur ${group256.planted}. Avec 16 points par arbre, ${group16.hits} sur ${group16.planted} : chaque arbre n’en voit qu’environ deux, que quelques coupes isolent.`, `${group256.hits} out of ${group256.planted}. With 16 points per tree, ${group16.hits} out of ${group16.planted}: each tree sees only about two of them, which a few cuts isolate.`)} />
          <Do>
            <Choice question={SUB_Q} value={subsample4} options={SUB_OPTIONS} onChange={setSubsample4} />
          </Do>
          <See>{tr(`${subsample4} points par arbre : ${group.hits} anomalies sur ${group.planted} parmi les scores les plus hauts, AUC ${fixed(group.auc, 2)}. ${quality4.precision < 1 ? "Les cercles marquent les scores les plus hauts : certains tombent sur le nuage." : "Tous les cercles sont sur le groupe."}`, `${subsample4} points per tree: ${group.hits} anomalies out of ${group.planted} among the highest scores, AUC ${fixed(group.auc, 2)}. ${quality4.precision < 1 ? "The circles mark the highest scores: some land on the cloud." : "Every circle is on the group."}`)}</See>
        </Step>

        <Step title={tr("Un score n’est pas une probabilité", "A score is not a probability")}
          keep={guessed.threshold ? tr("0,5 est le score d’un point moyen, pas un seuil d’alerte. Le score classe les points ; reste à choisir combien en signaler, selon ce que l’équipe peut examiner.", "0.5 is the score of an average point, not an alert threshold. The score ranks the points; what is left is to choose how many to flag, according to what the team can examine.") : undefined}>
          <p>{tr(`Le score classe les points, il ne dit pas lesquels signaler. Ici, ${round.planted} anomalies vraies parmi ${round.rows.length} points. 0,5 est le score d’un point moyen, mais un bon nombre de points ordinaires le dépassent sans être des anomalies.`, `The score ranks the points; it does not say which to flag. Here, ${round.planted} real anomalies among ${round.rows.length} points. 0.5 is the score of an average point, but a good number of ordinary points exceed it without being anomalies.`)}</p>
          <Quiz question={tr("Combien de points ont un score au-dessus de 0,5 ?", "How many points have a score above 0.5?")}
            options={[tr(`environ ${round.planted}, les anomalies`, `about ${round.planted}, the anomalies`), tr("environ 40", "about 40"), tr("environ 150, la moitié", "about 150, half of them")]} right={right5} onAnswer={() => { guess("threshold"); setRule5("above60"); }}
            why={tr(`${above50}, pour ${round.planted} anomalies : ${fixed(above50 / round.planted, 1)} fois trop. Un seuil à 0,6 colle ici au nombre d’anomalies.`, `${above50}, for ${round.planted} anomalies: ${fixed(above50 / round.planted, 1)} times too many. A threshold at 0.6 fits the number of anomalies here.`)} />
          <Do>
            <Choice question={RULE_Q} value={rule5} options={RULE_OPTIONS} onChange={setRule5} />
          </Do>
          <See>{tr(`${ruleName(rule5)} : ${count(quality5.alerts)} alertes, ${percent(quality5.precision)} justes, ${percent(quality5.recall)} des anomalies retrouvées.`, `${ruleName(rule5)}: ${count(quality5.alerts)} alerts, ${percent(quality5.precision)} right, ${percent(quality5.recall)} of the anomalies found.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Vos transactions forment un grand nuage, avec des fraudes en petits paquets serrés. Quel réglage de départ ?", "Your transactions form a large cloud, with fraud in small tight packets. Which starting setting?"),
          options: [tr("Peu de points par arbre (quelques dizaines)", "Few points per tree (a few dozen)"), tr("Tous les points dans chaque arbre", "All the points in every tree")], right: 0,
          why: tr(`Avec tous les points, un groupe serré se cache : ${group256.hits} sur ${group256.planted} retrouvés, contre ${group16.hits} avec 16 points par arbre.`, `With all the points, a tight group hides: ${group256.hits} out of ${group256.planted} found, against ${group16.hits} with 16 points per tree.`),
        },
        {
          question: tr("Vos clients forment une bande étroite en diagonale. Vous réglez 8 points par arbre pour « mieux voir les groupes ». Que se passe-t-il ?", "Your clients form a thin diagonal band. You set 8 points per tree to “see groups better”. What happens?"),
          options: [tr("Les arbres ne voient plus assez de points pour juger la forme : des anomalies sont manquées", "The trees no longer see enough points to judge the shape: anomalies are missed"), tr("Rien : plus petit est toujours mieux", "Nothing: smaller is always better")], right: 0,
          why: tr(`Parmi les scores les plus hauts, ${band8.hits} anomalies sur ${band8.planted} avec 8 points par arbre, contre ${band256.hits} avec 256 : un échantillon trop petit est un compromis, pas un gain.`, `Among the highest scores, ${band8.hits} anomalies out of ${band8.planted} with 8 points per tree, against ${band256.hits} with 256: a sample that is too small is a trade-off, not a gain.`),
        },
        {
          question: tr("Vous ne savez pas combien de vos points sont des anomalies. Que faire du score ?", "You do not know how many of your points are anomalies. What do you do with the score?"),
          options: [tr("Choisir la part à signaler selon ce que l’équipe peut examiner", "Choose the share to flag according to what the team can examine"), tr("Signaler tout ce qui dépasse 0,5", "Flag everything above 0.5")], right: 0,
          why: tr(`Au-dessus de 0,5, ${above50} points sont signalés pour ${round.planted} anomalies : seule une alerte sur ${fixed(1 / alertQuality(flagsOf("above50", round.scores), round.anomalies).precision, 0)} est juste.`, `Above 0.5, ${above50} points are flagged for ${round.planted} anomalies: only one alert in ${fixed(1 / alertQuality(flagsOf("above50", round.scores), round.anomalies).precision, 0)} is right.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Une anomalie est un point que peu de coupes au hasard suffisent à isoler : on n’a pas à décrire ce qui est normal.", "An anomaly is a point that few random cuts are enough to isolate: there is no need to describe what is normal.")}</li>
          <li>{tr("Le score 2^(−h / c) vaut 0,5 pour un point moyen, vers 1 pour un point isolé d’emblée, sous 0,5 pour un point enfoui ; il se calcule en moyenne sur beaucoup d’arbres.", "The score 2^(−h / c) is 0.5 for an average point, towards 1 for a point isolated at once, below 0.5 for a buried point; it is computed on average over many trees.")}</li>
          <li>{tr("Chaque arbre ne voit qu’un petit échantillon : cela accélère le calcul et empêche un groupe d’anomalies de se cacher, mais un échantillon trop petit ne voit plus la forme des données.", "Each tree sees only a small sample: this speeds up the work and keeps a group of anomalies from hiding, but a sample that is too small no longer sees the shape of the data.")}</li>
          <li>{tr("Le score n’est pas une probabilité : 0,5 n’est pas un seuil. Choisissez la part à signaler, ou un seuil, selon ce que vous pouvez examiner.", "The score is not a probability: 0.5 is not a threshold. Choose the share to flag, or a threshold, according to what you can examine.")}</li>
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
