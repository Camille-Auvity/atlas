import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { count, flagsOf, lofRun, ruleName, spotRow, type Rule, type Spot } from "../../lib/challenges/lof";
import { alertQuality } from "../../lib/demos/isolation";
import { fixed, num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { K_Q, MAX_K, MIN_K, percent, RULE_OPTIONS, RULE_Q, SPOT_OPTIONS, SPOT_Q } from "./settings";
import { topFlags } from "./maps";
import { KCurve, LofLegend, LofMap } from "./views";

const closest = (value: number, targets: number[]) => targets.indexOf(targets.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a)));

/** The lesson of the local outlier factor: far from the neighbours, a density for each point, a ratio, a k, a threshold. */
export function LofLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [k1, setK1] = useState(10);
  const [spot, setSpot] = useState<Spot>("tight");
  const [k4, setK4] = useState(5);
  const [rule5, setRule5] = useState<Rule>("above1");
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated points, not written down.
  const dens10 = lofRun({ world: "densities", k: 10, method: "lof" });
  const dist10 = lofRun({ world: "densities", k: 10, method: "distance" });
  const dist1 = lofRun({ world: "densities", k: k1, method: "distance" });
  const group5 = lofRun({ world: "group", k: 5, method: "lof" });
  const group20 = lofRun({ world: "group", k: 20, method: "lof" });
  const groupK = lofRun({ world: "group", k: k4, method: "lof" });
  const round = lofRun({ world: "round", k: 20, method: "lof" });
  const row = (s: Spot) => spotRow(s);
  const share = (hits: number, planted: number) => (hits >= 0.9 * planted ? 0 : hits >= 0.45 * planted ? 1 : 2);
  const portion = (hits: number, planted: number) => (hits >= 0.9 * planted ? 0 : hits > 0.5 * planted ? 1 : 2);
  const right1 = share(dist10.hits, dist10.planted);
  const densityRatio = dens10.model.density[row("tight")] / dens10.model.density[row("loose")];
  const right2 = closest(densityRatio, [2, 10, 40]);
  const factorLocal = dens10.model.factor[row("local")];
  const right3 = closest(factorLocal, [1, 3, 10]);
  const right4 = portion(group5.hits, group5.planted);
  const above1 = round.scores.filter((s) => s > 1).length;
  const right5 = closest(above1, [round.planted, 50, 170]);

  const model = dens10.model;
  const at = row(spot);
  const quality5 = alertQuality(flagsOf(rule5, round.scores), round.anomalies);
  const hits4 = groupK.hits;

  const pair = (a: string, av: string, b: string, bv: string) => <div className="lesson-readout"><span>{a} <b>{av}</b></span><span>{b} <b>{bv}</b></span></div>;
  const readout = (active: number) => {
    if (active === 0) return pair(tr(`anomalies parmi les ${dist1.planted} scores les plus hauts`, `anomalies among the ${dist1.planted} highest scores`), String(dist1.hits), tr("AUC", "AUC"), fixed(dist1.auc, 2));
    if (active === 1) return pair(tr("distance au 10ᵉ voisin", "distance to the 10th neighbour"), num(model.kdist[at], 3), tr("densité locale", "local density"), num(model.density[at], 1));
    if (active === 2) return pair(tr("densité du point", "density of the point"), num(model.density[at], 1), tr("facteur local", "local factor"), num(model.factor[at], 2));
    if (active === 3) return pair(tr(`anomalies parmi les ${groupK.planted} scores les plus hauts`, `anomalies among the ${groupK.planted} highest scores`), String(hits4), tr("AUC", "AUC"), fixed(groupK.auc, 2));
    return pair(tr("alertes", "alerts"), count(quality5.alerts), tr("alertes justes", "alerts that are right"), percent(quality5.precision));
  };
  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <><LofMap world="densities" k={k1} method="distance" flags={topFlags("densities", k1, "distance")} bare /><LofLegend method="distance" /></>}
      {active === 1 && <><LofMap world="densities" k={10} method="distance" selected={at} bare /><LofLegend alerts={false} method="distance" /></>}
      {active === 2 && <><LofMap world="densities" k={10} method="lof" selected={at} bare /><LofLegend alerts={false} /></>}
      {active === 3 && <><LofMap world="group" k={k4} method="lof" flags={topFlags("group", k4, "lof")} bare /><LofLegend /><KCurve world="group" k={k4} /></>}
      {active >= 4 && <><LofMap world="round" k={20} method="lof" flags={flagsOf(rule5, round.scores)} bare /><LofLegend /></>}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Loin de ses voisins", "Far from its neighbours")}
          keep={guessed.far ? tr("le plus simple pour juger un point étrange est sa distance à son k-ième voisin ; mais une même distance est banale dans un nuage clairsemé et énorme dans un nuage serré, et cette règle les confond.", "the simplest way to judge a strange point is its distance to its k-th neighbour; but the same distance is ordinary in a loose cloud and huge in a tight one, and this rule confuses them.") : undefined}>
          <p>{tr(`Voici ${dist10.rows.length} points : un nuage serré, un nuage clairsemé, et ${dist10.planted} anomalies autour du nuage serré, un peu trop loin de lui. Notons chaque point par la distance à son k-ième voisin (k = 10 au départ) : plus elle est longue, plus il est étrange.`,
            `Here are ${dist10.rows.length} points: a tight cloud, a loose cloud, and ${dist10.planted} anomalies around the tight cloud, a little too far from it. Let us rate each point by the distance to its k-th neighbour (k = 10 to begin with): the longer it is, the stranger the point.`)}</p>
          <Quiz question={tr(`Parmi les ${dist10.planted} scores les plus hauts, combien sont de vraies anomalies ?`, `Among the ${dist10.planted} highest scores, how many are real anomalies?`)}
            options={[tr("presque toutes", "almost all"), tr("à peu près la moitié", "about half"), tr("presque aucune", "almost none")]} right={right1}
            onAnswer={() => guess("far")}
            why={tr(`${dist10.hits} sur ${dist10.planted}. Les points au bord du nuage clairsemé sont plus loin de leurs voisins que les anomalies du nuage serré : ce sont eux qui passent devant.`, `${dist10.hits} out of ${dist10.planted}. The points at the edge of the loose cloud are farther from their neighbours than the anomalies of the tight cloud: they come first.`)} />
          <Do>
            <Slider question={K_Q} value={k1} output={String(k1)} min={MIN_K} max={MAX_K} step={1} ends={[String(MIN_K), String(MAX_K)]} onChange={setK1} />
          </Do>
          <See>{tr(`Avec k = ${k1} : ${dist1.hits} sur ${dist1.planted} parmi les scores les plus hauts sont de vraies anomalies, AUC ${fixed(dist1.auc, 2)}. Plus k grandit, plus la distance mesure un large voisinage, et plus elle accuse le nuage clairsemé.`, `With k = ${k1}: ${dist1.hits} out of ${dist1.planted} among the highest scores are real anomalies, AUC ${fixed(dist1.auc, 2)}. The larger k, the wider the neighbourhood the distance measures, and the more it accuses the loose cloud.`)}</See>
        </Step>

        <Step title={tr("Une densité par point", "A density for each point")}
          keep={guessed.density ? tr("la densité locale d’un point est l’inverse de la distance moyenne à ses voisins : très haute dans un nuage serré, bien plus basse dans un nuage clairsemé, qui est pourtant normal.", "the local density of a point is the inverse of the mean distance to its neighbours: very high in a tight cloud, far lower in a loose cloud, which is nonetheless normal.") : undefined}>
          <p>{tr("Plutôt qu’une distance brute, on donne à chaque point une densité : l’inverse de la distance moyenne à ses 10 voisins (en prenant, pour chaque voisin, au moins sa propre distance au 10ᵉ voisin, ce qui lisse le résultat).", "Rather than a raw distance, each point gets a density: the inverse of the mean distance to its 10 neighbours (taking, for each neighbour, at least its own distance to the 10th neighbour, which smooths the result).")}</p>
          <Quiz question={tr("La densité d’un point au centre du nuage serré, comparée à celle d’un point du nuage clairsemé, est…", "The density of a point at the centre of the tight cloud, compared with that of a point of the loose cloud, is…")}
            options={[tr("environ 2 fois plus haute", "about 2 times higher"), tr("environ 10 fois plus haute", "about 10 times higher"), tr("environ 40 fois plus haute", "about 40 times higher")]} right={right2}
            onAnswer={() => { guess("density"); setSpot("loose"); }}
            why={tr(`${num(model.density[row("tight")], 0)} contre ${num(model.density[row("loose")], 0)}, soit ${num(densityRatio, 0)} fois. Une même distance n’a donc pas la même signification d’un nuage à l’autre.`, `${num(model.density[row("tight")], 0)} against ${num(model.density[row("loose")], 0)}, that is ${num(densityRatio, 0)} times. The same distance therefore does not mean the same thing from one cloud to the other.`)} />
          <Do>
            <Choice question={SPOT_Q} value={spot} options={SPOT_OPTIONS} onChange={setSpot} />
          </Do>
          <See>{tr(`Ce point : distance au 10ᵉ voisin ${num(model.kdist[at], 3)}, densité ${num(model.density[at], 1)}.`, `This point: distance to the 10th neighbour ${num(model.kdist[at], 3)}, density ${num(model.density[at], 1)}.`)}</See>
        </Step>

        <Step title={tr("Le rapport aux voisins", "The ratio to the neighbours")}
          keep={guessed.ratio ? tr("le facteur local est la densité moyenne des voisins divisée par celle du point : environ 1 pour un point comme ses voisins, bien au-dessus pour un point dans un endroit plus clairsemé que ses voisins. On juge chaque point contre son voisinage, pas contre tout le monde.", "the local factor is the mean density of the neighbours divided by that of the point: about 1 for a point like its neighbours, well above for a point in a sparser place than its neighbours. Each point is judged against its neighbourhood, not against everyone.") : undefined}>
          <p>{tr("Le facteur local d’un point est la densité moyenne de ses voisins divisée par sa propre densité. Un point dans un nuage clairsemé a des voisins aussi clairsemés que lui : son facteur reste près de 1.", "The local factor of a point is the mean density of its neighbours divided by its own density. A point in a loose cloud has neighbours as loose as itself: its factor stays near 1.")}</p>
          <Quiz question={tr("Le facteur d’une anomalie placée près du nuage serré est environ…", "The factor of an anomaly placed near the tight cloud is about…")}
            options={["1", "3", "10"]} right={right3} onAnswer={() => { guess("ratio"); setSpot("local"); }}
            why={tr(`${num(factorLocal, 1)} : ses voisins, du nuage serré, sont environ ${num(factorLocal, 0)} fois plus denses qu’elle.`, `${num(factorLocal, 1)}: its neighbours, from the tight cloud, are about ${num(factorLocal, 0)} times denser than it.`)} />
          <Do>
            <Choice question={SPOT_Q} value={spot} options={SPOT_OPTIONS} onChange={setSpot} />
          </Do>
          <See>{tr(`Densité ${num(model.density[at], 1)}, facteur local ${num(model.factor[at], 2)}. ${model.factor[at] < 1.3 ? "Un point comme ses voisins." : "Un point bien moins dense que ses voisins."}`, `Density ${num(model.density[at], 1)}, local factor ${num(model.factor[at], 2)}. ${model.factor[at] < 1.3 ? "A point like its neighbours." : "A point far less dense than its neighbours."}`)}</See>
        </Step>

        <Step title={tr("Choisir k", "Choosing k")}
          keep={guessed.k ? tr("k doit dépasser la taille des petits groupes d’anomalies : sinon elles sont voisines les unes des autres, se ressemblent, et se jugent normales. Trop petit, le facteur est aussi bruité.", "k has to exceed the size of small groups of anomalies: otherwise they are neighbours of one another, resemble one another, and judge themselves normal. Too small, the factor is also noisy.") : undefined}>
          <p>{tr(`Ici, 6 des ${group5.planted} anomalies forment un petit groupe très serré. Si k est inférieur à 6, chacune a pour voisines les autres membres du groupe, qui lui ressemblent.`, `Here, 6 of the ${group5.planted} anomalies form a very tight little group. If k is below 6, each has the other members of the group as neighbours, which are like itself.`)}</p>
          <Quiz question={tr(`Avec k = 5, parmi les ${group5.planted} scores les plus hauts, combien sont de vraies anomalies ?`, `With k = 5, among the ${group5.planted} highest scores, how many are real anomalies?`)}
            options={[tr("presque toutes", "almost all"), tr("plus de la moitié", "more than half"), tr("moins de la moitié", "fewer than half")]} right={right4}
            onAnswer={() => { guess("k"); setK4(20); }}
            why={tr(`${group5.hits} sur ${group5.planted}. Avec k = 20, ${group20.hits} sur ${group20.planted} : le groupe ne se suffit plus à lui-même pour se juger.`, `${group5.hits} out of ${group5.planted}. With k = 20, ${group20.hits} out of ${group20.planted}: the group no longer suffices to judge itself.`)} />
          <Do>
            <Slider question={K_Q} value={k4} output={String(k4)} min={MIN_K} max={MAX_K} step={1} ends={[String(MIN_K), String(MAX_K)]} onChange={setK4} />
          </Do>
          <See>{tr(`Avec k = ${k4} : ${hits4} sur ${groupK.planted} parmi les scores les plus hauts sont de vraies anomalies, AUC ${fixed(groupK.auc, 2)}.`, `With k = ${k4}: ${hits4} out of ${groupK.planted} among the highest scores are real anomalies, AUC ${fixed(groupK.auc, 2)}.`)}</See>
        </Step>

        <Step title={tr("Un facteur n’est pas un seuil", "A factor is not a threshold")}
          keep={guessed.threshold ? tr("1 est le facteur d’un point comme ses voisins, pas un seuil : autour de 1, les points ordinaires se répartissent des deux côtés, par simple hasard. Choisissez la part à signaler, ou un seuil bien au-dessus de 1, selon ce que vous pouvez examiner.", "1 is the factor of a point like its neighbours, not a threshold: around 1, the ordinary points spread on both sides, by chance. Choose the share to flag, or a threshold well above 1, according to what you can examine.") : undefined}>
          <p>{tr(`Un point comme ses voisins a un facteur proche de 1, et le hasard le met d’un côté ou de l’autre. Ici, ${round.planted} anomalies vraies parmi ${round.rows.length} points.`, `A point like its neighbours has a factor close to 1, and chance puts it on one side or the other. Here, ${round.planted} real anomalies among ${round.rows.length} points.`)}</p>
          <Quiz question={tr("Combien de points ont un facteur au-dessus de 1 ?", "How many points have a factor above 1?")}
            options={[tr(`environ ${round.planted}, les anomalies`, `about ${round.planted}, the anomalies`), tr("environ 50", "about 50"), tr("environ 170, presque tous", "about 170, nearly all")]} right={right5}
            onAnswer={() => { guess("threshold"); setRule5("above2"); }}
            why={tr(`${above1} sur ${round.rows.length}, pour ${round.planted} anomalies. Un seuil à 2 colle ici au nombre d’anomalies.`, `${above1} out of ${round.rows.length}, for ${round.planted} anomalies. A threshold at 2 fits the number of anomalies here.`)} />
          <Do>
            <Choice question={RULE_Q} value={rule5} options={RULE_OPTIONS} onChange={setRule5} />
          </Do>
          <See>{tr(`${ruleName(rule5)} : ${count(quality5.alerts)} alertes, ${percent(quality5.precision)} justes, ${percent(quality5.recall)} des anomalies retrouvées.`, `${ruleName(rule5)}: ${count(quality5.alerts)} alerts, ${percent(quality5.precision)} right, ${percent(quality5.recall)} of the anomalies found.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Vos données mêlent une zone très dense et une zone clairsemée. Quel score pour repérer les anomalies ?", "Your data mixes a very dense area and a loose area. Which score to spot the anomalies?"),
          options: [tr("Le facteur local (LOF)", "The local factor (LOF)"), tr("La distance au k-ième voisin", "The distance to the k-th neighbour")], right: 0,
          why: tr(`Avec k = 10, le facteur retrouve ${dens10.hits} anomalies sur ${dens10.planted}, la distance ${dist10.hits}.`, `With k = 10, the factor finds ${dens10.hits} anomalies out of ${dens10.planted}, the distance ${dist10.hits}.`),
        },
        {
          question: tr("Vous craignez de petits groupes d’anomalies serrés, de 6 points environ. Quel k ?", "You fear small tight groups of anomalies, of about 6 points. Which k?"),
          options: [tr("Plus grand que le groupe, par exemple 20", "Larger than the group, for example 20"), tr("Petit, comme 3 ou 5", "Small, like 3 or 5")], right: 0,
          why: tr(`Avec k = 5, ${group5.hits} anomalies sur ${group5.planted} sont retrouvées ; avec k = 20, ${group20.hits}.`, `With k = 5, ${group5.hits} anomalies out of ${group5.planted} are found; with k = 20, ${group20.hits}.`),
        },
        {
          question: tr("Le facteur d’un point vaut 1,3. Que dire ?", "The factor of a point is 1.3. What can be said?"),
          options: [tr("Rien encore : beaucoup de points ordinaires sont un peu au-dessus de 1", "Nothing yet: many ordinary points are a little above 1"), tr("C’est une anomalie : tout ce qui dépasse 1 l’est", "It is an anomaly: anything above 1 is")], right: 0,
          why: tr(`${above1} points sur ${round.rows.length} dépassent 1, pour ${round.planted} anomalies.`, `${above1} points out of ${round.rows.length} exceed 1, for ${round.planted} anomalies.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Une distance au k-ième voisin accuse les nuages clairsemés : une même distance est banale dans un nuage et énorme dans un autre.", "A distance to the k-th neighbour accuses loose clouds: the same distance is ordinary in one cloud and huge in another.")}</li>
          <li>{tr("Le facteur local divise la densité moyenne des voisins par celle du point : environ 1 pour un point comme ses voisins, bien au-dessus pour un point dans un endroit plus clairsemé qu’eux.", "The local factor divides the mean density of the neighbours by that of the point: about 1 for a point like its neighbours, well above for a point in a sparser place than they are.")}</li>
          <li>{tr("k doit dépasser la taille des petits groupes d’anomalies, sinon elles se jugent entre elles.", "k has to exceed the size of small groups of anomalies, otherwise they judge one another.")}</li>
          <li>{tr("1 n’est pas un seuil : choisissez la part à signaler, ou un seuil bien au-dessus de 1, selon ce que vous pouvez examiner.", "1 is not a threshold: choose the share to flag, or a threshold well above 1, according to what you can examine.")}</li>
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
