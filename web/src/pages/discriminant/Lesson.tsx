import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { averaged, FEW, SHAPE, SKEW, testOf, trainOf } from "../../lib/challenges/discriminant";
import { centroidField, errorOf, fit, sample, shareInside, type Kind, type Model, type Priors } from "../../lib/demos/discriminant";
import { dmath } from "../../lib/dmath";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { KIND_OPTIONS, KIND_Q, percent, POINTS_Q, PRIORS_OPTIONS, PRIORS_Q, RULE_OPTIONS, RULE_Q, sizeOptions, type Rule } from "./settings";
import { Mapped } from "./views";

const SIZES = [6, 12, 20, 40];
const SHARED = trainOf("shared", FEW.seed, 60, 60);
const DIFFERENT = trainOf(SHAPE.world, SHAPE.seed, SHAPE.n, SHAPE.n);
const SKEWED = trainOf(SKEW.world, SKEW.seed, SKEW.majority, SKEW.minority);
const closest = (value: number, targets: number[]) => targets.indexOf(targets.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a)));
/** The model, its rule being the nearest centre when asked. */
const nearestOf = (model: Model): Model => ({ ...model, field: centroidField(model.means) });

/** The lesson of discriminant analysis: a cloud per class, distances in units of the cloud, a curve when shapes differ, too few points, rare classes. */
export function DiscriminantLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [level, setLevel] = useState(1);
  const [rule, setRule] = useState<Rule>("nearest");
  const [kind3, setKind3] = useState<Kind>("lda");
  const [kind4, setKind4] = useState<Kind>("qda");
  const [n4, setN4] = useState(SIZES[0]);
  const [priors5, setPriors5] = useState<Priors>("equal");
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated data, not written down.
  const sharedTest = testOf("shared");
  const diffTest = testOf(SHAPE.world);
  const skewTest = testOf(SKEW.world, SKEW.mix);
  const ldaShared = fit(SHARED, "lda");
  const nearestError = errorOf(sharedTest, centroidField(ldaShared.means));
  const ldaError = errorOf(sharedTest, ldaShared.field);
  const inside2 = shareInside(SHARED, 1, 2);
  const right1 = closest(inside2, [0.68, 0.86, 0.95]);
  const right2 = ldaError < nearestError - 0.02 ? 1 : ldaError > nearestError + 0.02 ? 2 : 0;
  const ldaDiff = errorOf(diffTest, fit(DIFFERENT, "lda").field);
  const qdaDiff = errorOf(diffTest, fit(DIFFERENT, "qda").field);
  const right3 = closest(ldaDiff, [0.1, 0.2, 0.33]);
  const [qdaFew, ldaFew] = [averaged(FEW.world, "qda", SIZES[0], FEW.reps), averaged(FEW.world, "lda", SIZES[0], FEW.reps)];
  const right4 = qdaFew < ldaFew - 0.015 ? 0 : qdaFew > ldaFew + 0.015 ? 2 : 1;
  const equalError = errorOf(skewTest, fit(SKEWED, "lda", "equal").field);
  const right5 = equalError < SKEW.mix - 0.015 ? 0 : equalError > SKEW.mix + 0.015 ? 2 : 1;

  const model1 = ldaShared;
  const model2 = rule === "nearest" ? nearestOf(ldaShared) : ldaShared;
  const model3 = fit(DIFFERENT, kind3);
  const rows4 = sample(FEW.world, FEW.seed, n4, n4);
  const model4 = fit(rows4, kind4);
  const model5 = fit(SKEWED, "lda", priors5);
  const err3 = errorOf(diffTest, model3.field);
  const err4 = averaged(FEW.world, kind4, n4, FEW.reps);
  const err5 = errorOf(skewTest, model5.field);
  const recall5 = 1 - errorOf(skewTest.filter((r) => r.y === 1), model5.field);

  const pair = (a: string, av: string, b: string, bv: string) => <div className="lesson-readout"><span>{a} <b>{av}</b></span><span>{b} <b>{bv}</b></span></div>;
  const readout = (active: number) => {
    if (active === 0) return pair(tr("première classe dans l’ellipse", "first class inside the ellipse"), percent(shareInside(SHARED, 0, level)), tr("seconde classe dans l’ellipse", "second class inside the ellipse"), percent(shareInside(SHARED, 1, level)));
    if (active === 1) return pair(tr("erreur de cette règle", "error of this rule"), percent(errorOf(sharedTest, model2.field)), tr("erreur de l’autre", "error of the other"), percent(rule === "nearest" ? ldaError : nearestError));
    if (active === 2) return pair(tr("erreur du modèle", "error of the model"), percent(err3), tr("erreur de l’autre", "error of the other"), percent(kind3 === "lda" ? qdaDiff : ldaDiff));
    if (active === 3) return pair(tr(`erreur moyenne sur ${FEW.reps} tirages`, `mean error over ${FEW.reps} draws`), percent(err4), tr("erreur de l’autre", "error of the other"), percent(averaged(FEW.world, kind4 === "lda" ? "qda" : "lda", n4, FEW.reps)));
    return pair(tr("erreur sur des points neufs", "error on fresh points"), percent(err5), tr("petite classe reconnue", "small class recognized"), percent(recall5));
  };
  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Mapped rows={SHARED} model={model1} levels={[level]} />}
      {active === 1 && <Mapped rows={SHARED} model={model2} clouds={false} />}
      {active === 2 && <Mapped rows={DIFFERENT} model={model3} />}
      {active === 3 && <Mapped rows={rows4} model={model4} />}
      {active >= 4 && <Mapped rows={SKEWED} model={model5} clouds={false} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Chaque classe est un nuage", "Each class is a cloud")}
          keep={guessed.cloud ? tr("l’analyse discriminante résume chaque classe par un centre (la moyenne) et une forme (la covariance), dessinée par des ellipses ; en deux dimensions, l’ellipse à 2 écarts types contient environ 86 % des points, et non 95 %.", "discriminant analysis sums up each class with a centre (the mean) and a shape (the covariance), drawn as ellipses; in two dimensions, the ellipse at 2 standard deviations holds about 86% of the points, not 95%.") : undefined}>
          <p>{tr(`Deux classes de ${SHARED.length / 2} points chacune. Le modèle suppose que chacune forme un nuage gaussien : il n’en retient que le centre et la forme, et l’ellipse dessine cette forme à un nombre donné d’écarts types.`, `Two classes of ${SHARED.length / 2} points each. The model assumes each one forms a Gaussian cloud: it keeps only the centre and the shape, and the ellipse draws that shape at a given number of standard deviations.`)}</p>
          <Quiz question={tr("Dans une dimension, l’intervalle à 2 écarts types contient environ 95 % des points. Dans le plan, l’ellipse à 2 écarts types en contient…", "In one dimension, the interval at 2 standard deviations holds about 95% of the points. In the plane, the ellipse at 2 standard deviations holds…")}
            options={["68 %", "86 %", "95 %"]} right={right1}
            onAnswer={() => { guess("cloud"); setLevel(2); }}
            why={tr(`${percent(inside2)} des points de la seconde classe. Dans le plan, le carré de la distance suit une loi plus étalée : 1 − e⁻² ≈ 86,5 % à 2 écarts types, et il faut 2,45 écarts types pour retrouver 95 %.`,
              `${percent(inside2)} of the points of the second class. In the plane, the squared distance follows a wider law: 1 − e⁻² ≈ 86.5% at 2 standard deviations, and 2.45 standard deviations are needed to get back to 95%.`)} />
          <Do>
            <Slider question={tr("À combien d’écarts types, l’ellipse ?", "At how many standard deviations, the ellipse?")} value={level} output={`${level}`} min={1} max={3} step={1} ends={["1", "3"]} onChange={setLevel} />
          </Do>
          <See>{tr(`À ${level} écart${level > 1 ? "s" : ""} type${level > 1 ? "s" : ""} : ${percent(shareInside(SHARED, 0, level))} de la première classe et ${percent(shareInside(SHARED, 1, level))} de la seconde sont dans leur ellipse.`, `At ${level} standard deviation${level > 1 ? "s" : ""}: ${percent(shareInside(SHARED, 0, level))} of the first class and ${percent(shareInside(SHARED, 1, level))} of the second are inside their ellipse.`)}</See>
        </Step>

        <Step title={tr("Mesurer en unités du nuage", "Measure in units of the cloud")}
          keep={guessed.units ? tr("pour classer un point, on ne compare pas les distances en ligne droite aux deux centres, mais en unités de chaque nuage (la distance de Mahalanobis) : un pas le long d’un axe long compte pour peu.", "to classify a point, the straight-line distances to the two centres are not compared, but distances in units of each cloud (the Mahalanobis distance): a step along a long axis counts for little.") : undefined}>
          <p>{tr("Ces deux nuages sont longs et inclinés. La règle la plus simple donne un point au centre le plus proche. LDA mesure plutôt la distance en unités du nuage : s’éloigner du centre le long de l’axe long coûte peu, en travers coûte cher.", "These two clouds are long and tilted. The simplest rule gives a point to the nearest centre. LDA instead measures the distance in units of the cloud: moving away from the centre along the long axis costs little, across it costs a lot.")}</p>
          <Quiz question={tr(`Le centre le plus proche se trompe ${percent(nearestError)} du temps sur des points neufs. En mesurant en unités du nuage (LDA), l’erreur sera…`, `The nearest centre is wrong ${percent(nearestError)} of the time on fresh points. Measuring in units of the cloud (LDA), the error will be…`)}
            options={[tr("à peu près la même", "about the same"), tr("nettement plus faible", "clearly lower"), tr("plus forte", "higher")]} right={right2}
            onAnswer={() => { guess("units"); setRule("lda"); }}
            why={tr(`${percent(ldaError)}. Le centre le plus proche coupe les deux nuages par une médiatrice qui ignore leur inclinaison ; LDA la fait tourner pour suivre la forme commune.`, `${percent(ldaError)}. The nearest centre cuts the two clouds with a perpendicular bisector that ignores their tilt; LDA turns it to follow the shared shape.`)} />
          <Do>
            <Choice question={RULE_Q} value={rule} options={RULE_OPTIONS} onChange={setRule} />
          </Do>
          <See>{tr(`Règle choisie : ${percent(errorOf(sharedTest, model2.field))} d’erreur ; l’autre : ${percent(rule === "nearest" ? ldaError : nearestError)}. La frontière de LDA est une droite, comme celle du centre le plus proche, mais inclinée autrement.`, `Chosen rule: ${percent(errorOf(sharedTest, model2.field))} error; the other: ${percent(rule === "nearest" ? ldaError : nearestError)}. The boundary of LDA is a line, like that of the nearest centre, but tilted differently.`)}</See>
        </Step>

        <Step title={tr("Une courbe quand les formes diffèrent", "A curve when the shapes differ")}
          keep={guessed.curve ? tr("LDA donne la même forme aux deux classes, donc une frontière droite ; QDA estime une forme par classe, et la frontière devient une courbe (une conique) qui peut entourer un nuage.", "LDA gives both classes the same shape, hence a straight boundary; QDA estimates one shape per class, and the boundary becomes a curve (a conic) that can wrap around a cloud.") : undefined}>
          <p>{tr("Ici une classe est un petit nuage rond, l’autre un grand nuage oblong qui l’entoure : leurs centres sont presque les mêmes. LDA les met dans le même moule ; QDA en estime un pour chacune.", "Here one class is a small round cloud, the other a large oblong cloud around it: their centres are almost the same. LDA puts them in the same mould; QDA estimates one for each.")}</p>
          <Quiz question={tr("Quelle erreur sur des points neufs pour LDA, dont la frontière est forcément une droite ?", "What error on fresh points for LDA, whose boundary is necessarily a line?")}
            options={["≈ 10 %", "≈ 20 %", "≈ 33 %"]} right={right3}
            onAnswer={() => { guess("curve"); setKind3("qda"); }}
            why={tr(`${percent(ldaDiff)}, contre ${percent(qdaDiff)} pour QDA. Aucune droite ne sépare un nuage de celui qui l’entoure : LDA se trompe presque une fois sur trois.`, `${percent(ldaDiff)}, against ${percent(qdaDiff)} for QDA. No line separates a cloud from the one around it: LDA is wrong almost one time in three.`)} />
          <Do>
            <Choice question={KIND_Q} value={kind3} options={KIND_OPTIONS} onChange={setKind3} />
          </Do>
          <See>{tr(`${kind3 === "lda" ? "LDA" : "QDA"} : ${percent(err3)} d’erreur sur des points neufs.`, `${kind3 === "lda" ? "LDA" : "QDA"}: ${percent(err3)} error on fresh points.`)}</See>
        </Step>

        <Step title={tr("Trop peu de points pour QDA", "Too few points for QDA")}
          keep={guessed.few ? tr("QDA paie sa souplesse en paramètres : six nombres de covariance de plus que LDA, à estimer sur les points de chaque classe seule. Avec peu de points, c’est trop, et le modèle simple gagne.", "QDA pays for its flexibility in parameters: six covariance numbers more than LDA, estimated from the points of each class alone. With few points, it is too much, and the simple model wins.") : undefined}>
          <p>{tr(`Les deux classes ont maintenant la même forme : LDA a raison de supposer une forme commune. QDA, elle, estime deux covariances, soit six nombres, sur les points de chaque classe. On compare les erreurs moyennes de chacune sur ${FEW.reps} tirages.`, `The two classes now have the same shape: LDA is right to assume a shared shape. QDA estimates two covariances, six numbers, from the points of each class. We compare the mean errors of each over ${FEW.reps} draws.`)}</p>
          <Quiz question={tr(`Avec ${SIZES[0]} points par classe, QDA se trompera en moyenne, par rapport à LDA…`, `With ${SIZES[0]} points per class, QDA will be wrong on average, compared with LDA…`)}
            options={[tr("moins souvent", "less often"), tr("aussi souvent", "as often"), tr("plus souvent", "more often")]} right={right4}
            onAnswer={() => { guess("few"); setKind4("lda"); }}
            why={tr(`${percent(qdaFew)} pour QDA, ${percent(ldaFew)} pour LDA. Avec ${SIZES[0]} points, une covariance est mal connue : la frontière de QDA suit le hasard de ces points. Avec 100 points par classe, les deux se valent.`, `${percent(qdaFew)} for QDA, ${percent(ldaFew)} for LDA. With ${SIZES[0]} points, a covariance is poorly known: the boundary of QDA follows the luck of those points. With 100 points per class, they are equal.`)} />
          <Do>
            <Choice question={KIND_Q} value={kind4} options={KIND_OPTIONS} onChange={setKind4} />
            <Choice question={POINTS_Q} value={n4} options={sizeOptions(SIZES)} onChange={setN4} />
          </Do>
          <See>{tr(`${kind4 === "lda" ? "LDA" : "QDA"} avec ${n4} points par classe : ${percent(err4)} d’erreur en moyenne sur ${FEW.reps} tirages ; l’autre modèle : ${percent(averaged(FEW.world, kind4 === "lda" ? "qda" : "lda", n4, FEW.reps))}.`, `${kind4 === "lda" ? "LDA" : "QDA"} with ${n4} points per class: ${percent(err4)} error on average over ${FEW.reps} draws; the other model: ${percent(averaged(FEW.world, kind4 === "lda" ? "qda" : "lda", n4, FEW.reps))}.`)}</See>
        </Step>

        <Step title={tr("Des classes déséquilibrées", "Unbalanced classes")}
          keep={guessed.rare ? tr("une classe rare pèse peu : la probabilité a priori d’une classe (sa proportion) déplace la frontière vers la classe rare. Les supposer égales à 50 / 50 la rend trop envahissante.", "a rare class weighs little: the prior probability of a class (its proportion) moves the boundary toward the rare class. Assuming them equal at 50 / 50 makes it too invasive.") : undefined}>
          <p>{tr(`Une classe sur dix seulement : ${SKEW.majority} points contre ${SKEW.minority}. La règle de décision compte aussi la probabilité a priori de chaque classe, sa proportion dans les données. Ici elle est réglée à 50 / 50.`, `Only one class in ten: ${SKEW.majority} points against ${SKEW.minority}. The decision rule also counts the prior probability of each class, its proportion in the data. Here it is set to 50 / 50.`)}</p>
          <Quiz question={tr(`Répondre toujours « grande classe » se trompe ${percent(SKEW.mix)} du temps. LDA réglée à 50 / 50 se trompera…`, `Always answering “large class” is wrong ${percent(SKEW.mix)} of the time. LDA set to 50 / 50 will be wrong…`)}
            options={[tr("moins souvent", "less often"), tr("à peu près autant", "about as often"), tr("plus souvent", "more often")]} right={right5}
            onAnswer={() => { guess("rare"); setPriors5("estimated"); }}
            why={tr(`${percent(equalError)} : à 50 / 50, la frontière se place entre les deux centres comme si les classes étaient aussi fréquentes, et la petite classe déborde sur la grande.`, `${percent(equalError)}: at 50 / 50, the boundary is placed between the two centres as if the classes were equally frequent, and the small class spills over the large one.`)} />
          <Do>
            <Choice question={PRIORS_Q} value={priors5} options={PRIORS_OPTIONS} onChange={setPriors5} />
          </Do>
          <See>{tr(`Probabilités ${priors5 === "equal" ? "égales" : "estimées"} : ${percent(err5)} d’erreur, et ${percent(recall5)} de la petite classe reconnue. Moins d’erreur ne veut pas dire que la petite classe est mieux reconnue.`, `${priors5 === "equal" ? "Equal" : "Estimated"} priors: ${percent(err5)} error, and ${percent(recall5)} of the small class recognized. A lower error does not mean the small class is better recognized.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Deux classes ont à peu près la même forme, mais vous n’avez que 15 points par classe. Quel modèle ?", "Two classes have about the same shape, but you have only 15 points per class. Which model?"),
          options: [tr("LDA : une seule covariance à estimer", "LDA: a single covariance to estimate"), tr("QDA : plus souple, donc meilleure", "QDA: more flexible, hence better")], right: 0,
          why: tr(`Avec peu de points, la souplesse de QDA se paie en covariances mal estimées : sur ${FEW.reps} tirages à ${SIZES[0]} points par classe, ${percent(qdaFew)} d’erreur pour QDA contre ${percent(ldaFew)} pour LDA.`, `With few points, the flexibility of QDA is paid for with poorly estimated covariances: over ${FEW.reps} draws at ${SIZES[0]} points per class, ${percent(qdaFew)} error for QDA against ${percent(ldaFew)} for LDA.`),
        },
        {
          question: tr("Une classe représente 1 % des cas. Que fait sa probabilité a priori à la frontière ?", "A class makes up 1% of the cases. What does its prior probability do to the boundary?"),
          options: [tr("Elle la rapproche de la classe rare : la classe fréquente garde plus de place", "It moves it toward the rare class: the frequent class keeps more room"), tr("Elle l’éloigne de la classe rare : la classe rare garde plus de place", "It moves it away from the rare class: the rare class keeps more room")], right: 0,
          why: tr(`Le score d’une classe ajoute le logarithme de sa probabilité a priori : ${num(dmath.log(0.01), 2)} pour 1 %, contre ${num(dmath.log(0.99), 2)} pour 99 %. À distance égale, la classe fréquente l’emporte.`, `A class’s score adds the logarithm of its prior probability: ${num(dmath.log(0.01), 2)} for 1%, against ${num(dmath.log(0.99), 2)} for 99%. At equal distance, the frequent class wins.`),
        },
        {
          question: tr("LDA et la régression logistique tracent toutes deux une frontière droite. Qu’est-ce qui les distingue ?", "LDA and logistic regression both draw a straight boundary. What sets them apart?"),
          options: [tr("LDA suppose des nuages gaussiens de même forme ; la logistique ne suppose rien sur la loi des variables", "LDA assumes Gaussian clouds of the same shape; logistic regression assumes nothing about the law of the variables"), tr("Rien : c’est le même modèle", "Nothing: it is the same model")], right: 0,
          why: tr("Si les nuages sont gaussiens et de même forme, les deux se rejoignent avec beaucoup de données ; sinon la logistique, qui en suppose moins, est plus sûre, et LDA plus stable avec peu de points.", "If the clouds are Gaussian and of the same shape, both agree with plenty of data; otherwise logistic regression, which assumes less, is safer, and LDA is steadier with few points."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Chaque classe est résumée par un centre et une forme (une covariance) ; un point va à la classe où il est le plus probable.", "Each class is summed up by a centre and a shape (a covariance); a point goes to the class where it is most probable.")}</li>
          <li>{tr("LDA donne la même forme aux deux classes : la frontière est une droite. QDA donne une forme à chacune : la frontière est une courbe.", "LDA gives both classes the same shape: the boundary is a line. QDA gives each its own shape: the boundary is a curve.")}</li>
          <li>{tr("Chaque covariance est six nombres de plus à estimer : avec peu de points par classe, le modèle simple gagne.", "Each covariance is six more numbers to estimate: with few points per class, the simple model wins.")}</li>
          <li>{tr("Les probabilités a priori déplacent la frontière : les régler à 50 / 50 sur des classes déséquilibrées agrandit trop la classe rare.", "The prior probabilities move the boundary: setting them at 50 / 50 on unbalanced classes makes the rare class too large.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots, la formule en direct, et le calcul refait à la main", "The idea in words, the formula live, and the calculation redone by hand")}</summary>
          <Deeper kind={kind3} />
        </details>
      </div>
    </>
  );
}
