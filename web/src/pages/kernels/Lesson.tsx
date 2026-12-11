import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { choiceName, gridRun, kernelOf, scaleRun, shapeRun, UNIT, type Anchor, type KernelChoice } from "../../lib/challenges/kernels";
import { round } from "../../lib/challenges/svm";
import { dmath } from "../../lib/dmath";
import { liftedColumns } from "../../lib/demos/kernels";
import { kernelValue } from "../../lib/demos/svm";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { gridReading, similarityReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { columnsOf, kindOf, similarityPair, POINT_A, POINT_B } from "./maps";
import { ANCHOR_OPTIONS, ANCHOR_Q, CS, DEGREE_OPTIONS, DEGREE_Q, GAMMAS, KERNEL_OPTIONS, KERNEL_Q, PRICE_Q, REACH_Q, SCALE_OPTIONS, SCALE_Q } from "./settings";
import { GridStage, LiftTable, ScaleStage, ShapeStage, SimilarityStage } from "./views";

const nearest = (value: number, targets: number[]) => targets.indexOf(targets.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a)));
const nearestRatio = (value: number, targets: number[]) => nearest(dmath.log(value), targets.map((t) => dmath.log(t)));
const percent = (v: number, digits = 0) => percentOf(v, digits);

/** The lesson of kernels: the same machine, a different way of measuring how alike two points are. */
export function KernelsLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [kernel1, setKernel1] = useState<KernelChoice>("linear");
  const [degree2, setDegree2] = useState(2);
  const [kernel3, setKernel3] = useState<KernelChoice>("linear");
  const [anchor3, setAnchor3] = useState<Anchor>("corner");
  const [pair4, setPair4] = useState({ C: 0.1, gamma: 0.1 });
  const [scaled5, setScaled5] = useState(false);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated points, not written down.
  const straight = shapeRun("xor", kernelOf("linear"));
  const bent = shapeRun("xor", kernelOf("rbf"));
  const run1 = shapeRun("xor", kernelOf(kernel1));
  const columns = liftedColumns(5, 10);
  const lifted2 = liftedColumns(degree2, 2);
  const kernel2 = kernelValue({ kind: "poly", degree: degree2 }, POINT_A, POINT_B);
  const rbf = similarityPair("rbf", 3);
  const sim3 = similarityPair(kernel3, 3);
  const grid = gridRun();
  const cell4 = grid.cells.find((c) => c.C === pair4.C && c.gamma === pair4.gamma)!;
  const extra = grid.chosen.test / grid.best.test - 1;
  const raw = scaleRun(false);
  const scaled = scaleRun(true);
  const run5 = scaleRun(scaled5);

  const right1 = nearest(straight.test, [0.1, 0.25, 0.5]);
  const right2 = nearestRatio(columns, [50, 500, 3000]);
  const right3 = Math.abs(rbf.far - rbf.near) < 0.005 ? 1 : rbf.far > rbf.near ? 2 : 0;
  const right4 = nearest(extra, [0, 0.2, 1]);
  const right5 = nearestRatio(scaled.test / raw.test, [1, 1 / 5, 1 / 20]);

  const pair = (a: string, av: string, b: string, bv: string) => <div className="lesson-readout"><span>{a} <b>{av}</b></span><span>{b} <b>{bv}</b></span></div>;
  const readout = (active: number) => {
    if (active === 0) return pair(tr("erreur sur de nouveaux points", "error on new points"), percent(run1.test, 1), tr("vecteurs de support", "support vectors"), String(run1.support));
    if (active === 1) return pair(tr("colonnes du noyau", "kernel columns"), String(lifted2), tr("noyau de A et B", "kernel of A and B"), num(kernel2, 3));
    if (active === 2) return pair(tr("près du coin", "near the corner"), num(sim3.near, 2), tr("loin du coin", "far from the corner"), num(sim3.far, 2));
    if (active === 3) return pair(tr("erreur de validation", "validation error"), percent(cell4.valid, 0), tr("sur de nouveaux points", "on new points"), percent(cell4.test, 1));
    return pair(tr("erreur sur de nouveaux points", "error on new points"), percent(run5.test, 1), tr("vecteurs de support", "support vectors"), String(run5.support));
  };
  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <ShapeStage shape="xor" kernel={kernelOf(kernel1)} />}
      {active === 1 && <LiftTable degree={degree2} />}
      {active === 2 && <SimilarityStage kernel={kernelOf(kernel3, 3)} anchor={anchor3} bare />}
      {active === 3 && <GridStage C={pair4.C} gamma={pair4.gamma} onPick={(C, gamma) => setPair4({ C, gamma })} />}
      {active >= 4 && <ScaleStage scaled={scaled5} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Quand une droite ne suffit pas", "When a line is not enough")}
          keep={guessed.line ? tr("la machine à vecteurs de support ne sait tracer qu’une frontière droite, tant qu’on ne change pas la façon de comparer deux points. Les coins croisés demandent une frontière qui change de sens : une droite en fait une erreur de pile ou face.", "the support vector machine can only draw a straight boundary, as long as the way of comparing two points is not changed. Crossed corners need a boundary that changes direction: a line makes a coin-toss error.") : undefined}>
          <p>{tr("Deux classes occupent les coins opposés du carré. La machine à vecteurs de support de la fiche précédente cherche une frontière droite à la marge la plus large : ici, il n’y a rien de bon à trouver.", "Two classes occupy the opposite corners of the square. The support vector machine of the previous fiche looks for a straight boundary and the widest margin: here, there is nothing to find.")}</p>
          <Quiz question={tr("Avec le noyau linéaire, l’erreur sur de nouveaux points est d’environ…", "With the linear kernel, the error on new points is about…")}
            options={[tr("10 %", "10 %"), tr("25 %", "25 %"), tr("50 % : pile ou face", "50%: a coin toss")]} right={right1}
            onAnswer={() => { guess("line"); setKernel1("rbf"); }}
            why={tr(`${percent(straight.test, 1)} : la meilleure droite, avec ${straight.support} vecteurs de support sur ${straight.rows.length}. Un noyau gaussien ramène l’erreur à ${percent(bent.test, 1)}.`, `${percent(straight.test, 1)}: the best line, with ${straight.support} support vectors out of ${straight.rows.length}. A Gaussian kernel brings the error to ${percent(bent.test, 1)}.`)} />
          <Do>
            <Choice question={KERNEL_Q} value={kernel1} options={KERNEL_OPTIONS} onChange={setKernel1} />
          </Do>
          <See>{tr(`Noyau ${choiceName(kernel1)} : ${percent(run1.test, 1)} d’erreur sur de nouveaux points, ${run1.support} vecteurs de support.`, `${choiceName(kernel1)[0].toUpperCase()}${choiceName(kernel1).slice(1)} kernel: ${percent(run1.test, 1)} error on new points, ${run1.support} support vectors.`)}</See>
        </Step>

        <Step title={tr("Un noyau, ce sont des colonnes de plus", "A kernel is more columns")}
          keep={guessed.lift ? tr("un noyau k(a, b) vaut un produit scalaire dans un espace à bien plus de colonnes (produits des colonnes d’origine). La machine n’écrit jamais ces colonnes : elle ne calcule que k, ce qui coûte presque rien, même quand elles seraient des milliers, ou une infinité.", "a kernel k(a, b) equals a dot product in a space with many more columns (products of the original columns). The machine never writes those columns: it only computes k, which costs almost nothing, even when there would be thousands, or infinitely many.") : undefined}>
          <p>{tr("Pour le noyau polynomial (1 + a·b)^d, ces colonnes sont tous les produits d’au plus d des colonnes d’origine. Le tableau les écrit pour deux points, A et B : leur produit, colonne à colonne, s’additionne exactement au noyau.", "For the polynomial kernel (1 + a·b)^d, those columns are all the products of at most d of the original columns. The table writes them out for two points, A and B: their product, column by column, adds up exactly to the kernel.")}</p>
          <Quiz question={tr("Avec 10 colonnes d’origine, le noyau de degré 5 équivaut à combien de colonnes ?", "With 10 original columns, the degree 5 kernel stands for how many columns?")}
            options={[tr("environ 50", "about 50"), tr("environ 500", "about 500"), tr("environ 3 000", "about 3,000")]} right={right2}
            onAnswer={() => { guess("lift"); setDegree2(3); }}
            why={tr(`${columns.toLocaleString("fr-FR")} colonnes : tous les produits d’au plus 5 des 10 colonnes. Calculer le noyau, lui, ne coûte que 10 produits et une puissance.`, `${columns.toLocaleString("en-US")} columns: all the products of at most 5 of the 10 columns. Computing the kernel itself costs only 10 products and a power.`)} />
          <Do>
            <Choice question={DEGREE_Q} value={degree2} options={DEGREE_OPTIONS} onChange={setDegree2} />
          </Do>
          <See>{tr(`Degré ${degree2} : ${lifted2} colonnes pour 2 d’origine, et leur produit s’additionne à ${num(kernel2, 3)}, le noyau de A et B.`, `Degree ${degree2}: ${lifted2} columns for 2 original ones, and their product adds up to ${num(kernel2, 3)}, the kernel of A and B.`)}</See>
        </Step>

        <Step title={tr("La ressemblance plutôt que la position", "Similarity rather than position")}
          keep={guessed.similar ? tr("le noyau gaussien exp(−γ‖a − b‖²) ne regarde que la distance entre deux points : il vaut 1 pour un même point et tombe vers 0 quand ils s’éloignent. Chaque point du plan ressemble surtout à ses voisins, et γ dit jusqu’où.", "the Gaussian kernel exp(−γ‖a − b‖²) only looks at the distance between two points: it is 1 for the same point and falls towards 0 as they move apart. Each point of the plane mostly looks like its neighbours, and γ says how far.") : undefined}>
          <p>{tr("Posez un point dans le plan : la carte colore tout le plan selon sa ressemblance avec lui. Pour le noyau linéaire, c’est un produit scalaire, qui dépend d’où l’on est ; pour le noyau gaussien, une cloche autour du point.", "Drop a point in the plane: the map colours the whole plane by its similarity to it. For the linear kernel, it is a dot product, which depends on where you are; for the Gaussian kernel, a bell around the point.")}</p>
          <Quiz question={tr("Deux points à 0,2 l’un de l’autre : pour le noyau gaussien, ils se ressemblent…", "Two points 0.2 apart: for the Gaussian kernel, they look alike…")}
            options={[tr("plus près de l’origine que loin", "more near the origin than far from it"), tr("pareil où qu’ils soient", "the same wherever they are"), tr("plus loin de l’origine que près", "more far from the origin than near it")]} right={right3}
            onAnswer={() => { guess("similar"); setKernel3("rbf"); }}
            why={tr(`${num(rbf.near, 2)} près du coin, ${num(rbf.far, 2)} loin du coin : le noyau gaussien ne regarde que la distance. Le noyau linéaire, lui, donne ${num(similarityPair("linear", 3).near, 2)} et ${num(similarityPair("linear", 3).far, 2)}.`, `${num(rbf.near, 2)} near the corner, ${num(rbf.far, 2)} far from the corner: the Gaussian kernel only looks at the distance. The linear kernel gives ${num(similarityPair("linear", 3).near, 2)} and ${num(similarityPair("linear", 3).far, 2)}.`)} />
          <Do>
            <Choice question={KERNEL_Q} value={kernel3} options={KERNEL_OPTIONS} onChange={setKernel3} />
            <Choice question={ANCHOR_Q} value={anchor3} options={ANCHOR_OPTIONS} onChange={setAnchor3} />
          </Do>
          <See>{similarityReading({ kernel: kindOf(kernel3), near: sim3.near, far: sim3.far })} {tr(`Colonnes du noyau : ${columnsOf(kernel3)}.`, `Kernel columns: ${columnsOf(kernel3)}.`)}</See>
        </Step>

        <Step title={tr("C et γ se règlent ensemble", "C and γ are set together")}
          keep={guessed.grid ? tr("γ dit jusqu’où la ressemblance porte, C le prix d’une intrusion : un γ grand fait des îles autour de chaque point, que seul un C bas ou une validation freine. On cherche le couple sur des points de validation, et on le juge sur de nouveaux points.", "γ says how far similarity reaches, C the price of an intrusion: a large γ makes islands around each point, which only a low C or validation holds back. The pair is searched on validation points and judged on new points.") : undefined}>
          <p>{tr(`Sur les deux lunes, chaque couple (C, γ) de la grille a une erreur sur 100 points de validation. On garde le premier couple le plus bas, puis on regarde ce qu’il vaut sur de nouveaux points.`, `On the two moons, each pair (C, γ) of the grid has an error on 100 validation points. We keep the first lowest pair, then look at what it is worth on new points.`)}</p>
          <Quiz question={tr("Sur de nouveaux points, le couple que la validation retient fait pire que le meilleur couple de la grille de…", "On new points, the pair that validation keeps does worse than the best pair of the grid by…")}
            options={[tr("rien : c’est le meilleur", "nothing: it is the best"), tr("environ 20 %", "about 20 %"), tr("plus du double", "more than double")]} right={right4}
            onAnswer={() => { guess("grid"); setPair4({ C: grid.chosen.C, gamma: grid.chosen.gamma }); }}
            why={tr(`${percent(grid.chosen.test, 1)} contre ${percent(grid.best.test, 1)} pour le meilleur, soit ${percent(extra, 0)} de plus : la validation n’a que 100 points, plusieurs couples y font aussi bien.`, `${percent(grid.chosen.test, 1)} against ${percent(grid.best.test, 1)} for the best, that is ${percent(extra, 0)} more: validation has only 100 points, several pairs do as well on it.`)} />
          <Do>
            <Slider question={PRICE_Q} value={CS.indexOf(pair4.C)} output={round(pair4.C)} min={0} max={CS.length - 1} ends={[tr("bas", "low"), tr("élevé", "high")]} onChange={(i) => setPair4({ ...pair4, C: CS[i] })} />
            <Slider question={REACH_Q} value={GAMMAS.indexOf(pair4.gamma)} output={round(pair4.gamma)} min={0} max={GAMMAS.length - 1} ends={[tr("loin", "far"), tr("tout près", "very close")]} onChange={(i) => setPair4({ ...pair4, gamma: GAMMAS[i] })} />
          </Do>
          <See>{gridReading({ valid: cell4.valid, test: cell4.test, chosenTest: grid.chosen.test, bestTest: grid.best.test, isChosen: cell4 === grid.chosen })}</See>
        </Step>

        <Step title={tr("Des colonnes à la même échelle", "Columns on the same scale")}
          keep={guessed.scale ? tr("un noyau gaussien ne mesure que des distances : une colonne écrite en grandes unités les écrase toutes. On standardise les colonnes avant, avec la moyenne et l’écart des points d’entraînement.", "a Gaussian kernel only measures distances: a column written in big units crushes all the others. The columns are standardised first, with the mean and spread of the training points.") : undefined}>
          <p>{tr(`Mêmes lunes, mais la seconde colonne est écrite ${UNIT} fois plus grande, comme un montant en centimes à côté d’un taux. Pour le noyau, deux points ne diffèrent presque plus que par cette colonne.`, `Same moons, but the second column is written ${UNIT} times larger, like an amount in cents next to a rate. For the kernel, two points now differ almost only by that column.`)}</p>
          <Quiz question={tr("Mettre les colonnes à la même échelle ramène l’erreur à…", "Putting the columns on the same scale brings the error to…")}
            options={[tr("à peu près la même", "about the same"), tr("environ 5 fois moins", "about 5 times less"), tr("environ 20 fois moins", "about 20 times less")]} right={right5}
            onAnswer={() => { guess("scale"); setScaled5(true); }}
            why={tr(`${percent(raw.test, 1)} contre ${percent(scaled.test, 1)}, soit ${num(raw.test / scaled.test, 0)} fois moins.`, `${percent(raw.test, 1)} against ${percent(scaled.test, 1)}, that is ${num(raw.test / scaled.test, 0)} times less.`)} />
          <Do>
            <Choice question={SCALE_Q} value={scaled5} options={SCALE_OPTIONS} onChange={setScaled5} />
          </Do>
          <See>{tr(`Colonnes ${scaled5 ? "à la même échelle" : "telles quelles"} : ${percent(run5.test, 1)} d’erreur sur de nouveaux points, ${run5.support} vecteurs de support.`, `Columns ${scaled5 ? "on the same scale" : "as they are"}: ${percent(run5.test, 1)} error on new points, ${run5.support} support vectors.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Vos classes ne se séparent pas par une droite. Que changer dans la machine à vecteurs de support ?", "Your classes cannot be separated by a line. What to change in the support vector machine?"),
          options: [tr("Le noyau : la façon de mesurer la ressemblance de deux points", "The kernel: the way of measuring how alike two points are"), tr("Rien : la marge saura s’adapter", "Nothing: the margin will adapt")], right: 0,
          why: tr(`Sur les coins croisés, ${percent(straight.test, 0)} d’erreur avec une droite, ${percent(bent.test, 0)} avec un noyau gaussien.`, `On crossed corners, ${percent(straight.test, 0)} error with a line, ${percent(bent.test, 0)} with a Gaussian kernel.`),
        },
        {
          question: tr("Un noyau gaussien trop large (γ petit), c’est…", "A Gaussian kernel too wide (small γ) is…"),
          options: [tr("Tous les points se ressemblent : la frontière reste presque droite", "All points look alike: the boundary stays almost straight"), tr("Une frontière qui suit chaque point : une île par point", "A boundary that follows each point: an island per point")], right: 0,
          why: tr("Un γ grand fait l’inverse : une île par point. La portée se règle sur de la validation.", "A large γ does the opposite: an island per point. The reach is set on validation."),
        },
        {
          question: tr("Une colonne est écrite en centimes, l’autre en euros. Avant un noyau gaussien :", "One column is written in cents, the other in euros. Before a Gaussian kernel:"),
          options: [tr("Standardiser les colonnes", "Standardise the columns"), tr("Rien : le noyau choisira lui-même", "Nothing: the kernel will choose by itself")], right: 0,
          why: tr(`${percent(raw.test, 1)} d’erreur telles quelles, ${percent(scaled.test, 1)} à la même échelle.`, `${percent(raw.test, 1)} error as they are, ${percent(scaled.test, 1)} on the same scale.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("La machine à vecteurs de support n’utilise des points que leur ressemblance deux à deux : un noyau est cette ressemblance, et changer de noyau change la forme de la frontière.", "The support vector machine uses of the points only how alike they are two by two: a kernel is that similarity, and changing the kernel changes the shape of the boundary.")}</li>
          <li>{tr("Un noyau vaut un produit scalaire dans un espace à bien plus de colonnes, qu’on n’écrit jamais : des milliers pour un noyau polynomial, une infinité pour le gaussien.", "A kernel equals a dot product in a space with many more columns, which is never written: thousands for a polynomial kernel, infinitely many for the Gaussian one.")}</li>
          <li>{tr("γ (la portée) et C (le prix d’une intrusion) se règlent ensemble, sur des points de validation ; de nouveaux points jugent ensuite.", "γ (the reach) and C (the price of an intrusion) are set together, on validation points; new points then judge.")}</li>
          <li>{tr("Un noyau gaussien ne mesure que des distances : mettez les colonnes à la même échelle avant.", "A Gaussian kernel only measures distances: put the columns on the same scale first.")}</li>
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
