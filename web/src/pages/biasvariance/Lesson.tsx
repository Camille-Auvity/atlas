import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Slider } from "../../components/lab/Controls";
import { BIAS } from "../../lib/challenges/foundations";
import { decomposeAt, errorByDegree, repeatedFits } from "../../lib/demos/foundations";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { biasReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { DEGREE_ENDS, DEGREE_Q, DEGREES, DRAWS, NOISE, REFERENCE_DRAWS, SHOWN_AT_START, SIZE_ENDS, SIZE_Q, X0, X0_Q } from "./settings";
import { Curves, DegreeChart, Pieces } from "./views";
import { dmath } from "../../lib/dmath";

/** The degree the first and third steps hold fixed: the one at which the bias is gone, so that what moves is the variance. */
const STEADY = 3;
const SMALL = BIAS.n;
const LARGE = 60;

/** The lesson of bias and variance: one draw is luck, what the model always misses, what changes from a draw to the next, the three pieces, the degree. */
export function BiasVarianceLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [count, setCount] = useState(SHOWN_AT_START);
  const [degree, setDegree] = useState(1);
  const [n, setN] = useState(SMALL);
  const [x0, setX0] = useState(X0);
  const [guessed, setGuessed] = useState(false);

  const draws = useMemo(() => repeatedFits(DRAWS, SMALL, NOISE, STEADY), []);
  const flexible = useMemo(() => repeatedFits(DRAWS, n, NOISE, degree), [n, degree]);
  const steady = useMemo(() => repeatedFits(DRAWS, n, NOISE, STEADY), [n]);
  const byDegree = useMemo(() => errorByDegree(DEGREES, REFERENCE_DRAWS, SMALL, NOISE), []);
  // The fits the questions are answered from, made once.
  const references = useMemo(() => ({
    large: repeatedFits(DRAWS, LARGE, NOISE, STEADY),
    rigid: repeatedFits(DRAWS, SMALL, NOISE, 1),
    rigidLarge: repeatedFits(DRAWS, LARGE, NOISE, 1),
    loose: repeatedFits(DRAWS, SMALL, NOISE, 10),
  }), []);

  const shown = draws.slice(0, count);
  const seen = decomposeAt(shown, x0, NOISE);
  const at = decomposeAt(flexible, x0, NOISE);
  const calm = decomposeAt(steady, x0, NOISE);

  // The question asks what more points do to the variance; the answer is read from the fits, not written down.
  const small = decomposeAt(draws, x0, NOISE);
  const large = decomposeAt(references.large, x0, NOISE);
  const right = large.variance < small.variance ? 0 : large.variance > small.variance ? 2 : 1;

  const rigid = decomposeAt(references.rigid, x0, NOISE);
  const rigidLarge = decomposeAt(references.rigidLarge, x0, NOISE);
  const loose = decomposeAt(references.loose, x0, NOISE);
  const best = byDegree.reduce((a, b) => (b.total < a.total ? b : a));
  const here = byDegree.find((r) => r.degree === degree)!;

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("tirage", "draw")} <b>{count}</b> / {DRAWS}</span>
          <span>{tr("prédictions en x₀, de", "predictions at x₀, from")} <b>{num(Math.min(...seen.predictions), 2)}</b> {tr("à", "to")} <b>{num(Math.max(...seen.predictions), 2)}</b></span>
        </div>
      );
    }
    if (active === 4) return null;
    const parts = active === 2 ? calm : at;
    return (
      <div className="lesson-readout">
        <span>{tr("degré", "degree")} <b>{active === 2 ? STEADY : degree}</b></span>
        <span>{tr("biais²", "bias²")} <b>{num(parts.bias2, 4)}</b></span>
        <span>variance <b>{num(parts.variance, 4)}</b></span>
        {active === 3 && <span>{tr("erreur attendue", "expected error")} <b>{num(parts.total, 4)}</b></span>}
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Curves fits={shown} x0={x0} />}
      {active === 1 && <Curves fits={flexible} x0={x0} withSample={false} />}
      {active === 2 && <Curves fits={steady} x0={x0} withSample={false} />}
      {active === 3 && (
        <>
          <Curves fits={flexible} x0={x0} withSample={false} />
          <Pieces parts={at} x0={x0} />
        </>
      )}
      {active >= 4 && <DegreeChart byDegree={byDegree} degree={degree} onSelect={setDegree} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Un jeu de données n’est qu’un tirage", "A dataset is just one draw")}
          keep={tr("recommencer avec d’autres données donnerait une autre courbe : le modèle lui-même est une variable aléatoire.", "starting over with other data would give another curve: the model itself is a random variable.")}>
          <p>{tr(`Même méthode (une courbe de degré ${STEADY}), même relation, mais chaque fois un nouvel échantillon de ${SMALL} points. Chaque courbe corail est un tirage ; le trait noir est leur moyenne, le trait vert la vraie relation.`,
            `Same method (a degree ${STEADY} curve), same relationship, but each time a new sample of ${SMALL} points. Each coral curve is one draw; the black line is their average, the green line the true relationship.`)}</p>
          <Do>
            <Slider question={tr("Combien de tirages ?", "How many draws?")} value={count} output={`${count} / ${DRAWS}`} min={1} max={DRAWS} ends={["1", String(DRAWS)]} onChange={setCount} />
          </Do>
          <See>{count < 2
            ? tr("Un seul tirage : une seule courbe. On ne peut pas encore voir ce qui change d’un échantillon à l’autre.", "A single draw: a single curve. You cannot yet see what changes from one sample to the next.")
            : tr(`Sur ${count} tirages, la prédiction en x₀ (les points ambre, sur la verticale) va de ${num(Math.min(...seen.predictions), 2)} à ${num(Math.max(...seen.predictions), 2)} : mêmes réglages, autres données, autre réponse.`,
              `Over ${count} draws, the prediction at x₀ (the amber dots on the vertical) runs from ${num(Math.min(...seen.predictions), 2)} to ${num(Math.max(...seen.predictions), 2)}: same settings, other data, another answer.`)}</See>
        </Step>

        <Step title={tr("Le biais : ce que le modèle rate toujours", "Bias: what the model always misses")}
          keep={tr("le biais baisse quand le modèle s’assouplit : un modèle trop rigide rate la vraie relation de la même façon à chaque tirage.", "bias falls as the model gets more flexible: a model too rigid misses the true relationship in the same way at every draw.")}>
          <p>{tr(`Réglez la souplesse de la courbe. Le biais est l’écart, en x₀ (la verticale ambre), entre la courbe moyenne et la vraie relation, au carré.`, `Set the flexibility of the curve. Bias is the gap, at x₀ (the amber vertical), between the average curve and the true relationship, squared.`)}</p>
          <Do>
            <Slider question={DEGREE_Q} value={degree} min={1} max={10} ends={DEGREE_ENDS} onChange={setDegree} />
          </Do>
          <See>{tr(`Degré ${degree} : biais² ${num(at.bias2, 4)}, variance ${num(at.variance, 4)}. `, `Degree ${degree}: bias² ${num(at.bias2, 4)}, variance ${num(at.variance, 4)}. `)}{at.bias2 > at.variance
            ? tr("La courbe moyenne s’écarte de la vraie relation : c’est le biais qui domine.", "The average curve strays from the true relationship: bias dominates.")
            : tr("La courbe moyenne colle à la vraie relation : il n’y a presque plus de biais.", "The average curve sticks to the true relationship: there is almost no bias left.")}</See>
        </Step>

        {/* The sentence to keep says what more points do, so it waits until the reader has answered. */}
        <Step title={tr("La variance : ce qui change d’un tirage à l’autre", "Variance: what changes from one draw to the next")}
          keep={guessed ? tr("plus de points calme la variance ; cela ne corrige pas le biais d’un modèle trop rigide.", "more points calm the variance; this does not correct the bias of a model too rigid.") : undefined}>
          <Quiz question={tr(`Au degré ${STEADY}, si chaque échantillon passe de ${SMALL} à ${LARGE} points, la variance en x₀…`, `At degree ${STEADY}, if each sample goes from ${SMALL} to ${LARGE} points, the variance at x₀…`)}
            options={[tr("baisse", "falls"), tr("ne change pas", "does not change"), tr("monte", "rises")]}
            right={right}
            onAnswer={() => { setGuessed(true); setN(LARGE); }}
            why={tr(`Elle passe de ${num(small.variance, 4)} à ${num(large.variance, 4)} : avec plus de points, les courbes se ressemblent davantage d’un tirage à l’autre.`, `It goes from ${num(small.variance, 4)} to ${num(large.variance, 4)}: with more points, the curves look more alike from one draw to the next.`)} />
          <Do>
            <Slider question={SIZE_Q} value={n} min={12} max={LARGE} ends={SIZE_ENDS} onChange={setN} />
          </Do>
          <See>{tr(`${n} points par échantillon, degré ${STEADY} : variance ${num(calm.variance, 4)}, biais² ${num(calm.bias2, 4)}.`, `${n} points per sample, degree ${STEADY}: variance ${num(calm.variance, 4)}, bias² ${num(calm.bias2, 4)}.`)}</See>
        </Step>

        <Step title={tr("Les trois morceaux de l’erreur", "The three pieces of the error")}
          keep={tr("erreur attendue = bruit + biais² + variance. Le bruit reste, quel que soit le modèle.", "expected error = noise + bias² + variance. The noise stays, whatever the model.")}>
          <p>{tr("Au point x₀, l’erreur que l’on fera sur une donnée neuve se découpe : le bruit des données, que rien n’enlève, le biais et la variance. Déplacez x₀.", "At the point x₀, the error you will make on new data breaks down: the noise of the data, which nothing removes, the bias and the variance. Move x₀.")}</p>
          <Do>
            <Slider question={X0_Q} value={x0} output={num(x0, 2)} min={-0.95} max={0.95} step={0.01} onChange={setX0} />
          </Do>
          <See>{biasReading(DRAWS, at.bias2, at.variance, at.noise2)} {tr(`Bruit ${num(at.noise2, 4)} + biais² ${num(at.bias2, 4)} + variance ${num(at.variance, 4)} = ${num(at.total, 4)}.`, `Noise ${num(at.noise2, 4)} + bias² ${num(at.bias2, 4)} + variance ${num(at.variance, 4)} = ${num(at.total, 4)}.`)}</See>
        </Step>

        <Step title={tr("Quel degré choisir ?", "Which degree to choose?")}
          keep={tr("trop rigide, le biais domine ; trop souple, c’est la variance : le bon degré est entre les deux. Il se choisit sur des données neuves.", "too rigid, bias dominates; too flexible, it is variance: the right degree is in between. It is chosen on new data.")}>
          <p>{tr(`Moyennées sur ${REFERENCE_DRAWS} échantillons, les trois pièces pour chaque degré. Cliquez sur le graphique ou réglez le degré.`, `Averaged over ${REFERENCE_DRAWS} samples, the three pieces for each degree. Click the chart or set the degree.`)}</p>
          <Do>
            <Slider question={DEGREE_Q} value={degree} min={1} max={10} ends={DEGREE_ENDS} onChange={setDegree} />
          </Do>
          <See>{tr(`Degré ${degree} : erreur attendue ${num(here.total, 4)} (biais² ${num(here.bias2, 4)}, variance ${num(here.variance, 4)}, bruit ${num(here.noise2, 4)}). `, `Degree ${degree}: expected error ${num(here.total, 4)} (bias² ${num(here.bias2, 4)}, variance ${num(here.variance, 4)}, noise ${num(here.noise2, 4)}). `)}
            {best.degree === degree
              ? tr("C’est le degré qui fait l’erreur la plus basse.", "This is the degree with the lowest error.")
              : tr(`Le plus bas est au degré ${best.degree}, à ${num(best.total, 4)}.`, `The lowest is at degree ${best.degree}, at ${num(best.total, 4)}.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr(`Au degré 1, les courbes se ressemblent (variance ${num(rigid.variance, 4)}) mais s’écartent de la vraie relation (biais² ${num(rigid.bias2, 4)}). De quoi souffre ce modèle ?`,
            `At degree 1, the curves look alike (variance ${num(rigid.variance, 4)}) but stray from the true relationship (bias² ${num(rigid.bias2, 4)}). What does this model suffer from?`),
          options: [tr("De biais", "Bias"), tr("De variance", "Variance")], right: 0,
          why: tr(`Il se trompe de la même façon à chaque tirage. Au degré 10, c’est l’inverse : biais² ${num(loose.bias2, 4)}, variance ${num(loose.variance, 4)}.`, `It is wrong in the same way at every draw. At degree 10, it is the reverse: bias² ${num(loose.bias2, 4)}, variance ${num(loose.variance, 4)}.`),
        },
        {
          question: tr(`Un modèle de degré 1 se trompe. On passe de ${SMALL} à ${LARGE} points par échantillon. Cela le corrige-t-il ?`, `A degree 1 model is wrong. We go from ${SMALL} to ${LARGE} points per sample. Does that fix it?`),
          options: [tr("Oui, plus de points, moins d’erreur", "Yes, more points, less error"), tr("Non : le biais ne bouge pas", "No: the bias does not move")], right: 1,
          why: tr(`Le biais² passe de ${num(rigid.bias2, 4)} à ${num(rigidLarge.bias2, 4)} : plus de points calme la variance (${num(rigid.variance, 4)} à ${num(rigidLarge.variance, 4)}), pas le défaut d’un modèle trop rigide.`,
            `The bias² goes from ${num(rigid.bias2, 4)} to ${num(rigidLarge.bias2, 4)}: more points calm the variance (${num(rigid.variance, 4)} to ${num(rigidLarge.variance, 4)}), not the flaw of a model that is too rigid.`),
        },
        {
          question: tr(`Le bruit vaut σ² = ${num(dmath.pow(NOISE, 2), 4)}. Un degré assez élevé peut-il le faire disparaître ?`, `The noise is σ² = ${num(dmath.pow(NOISE, 2), 4)}. Can a high enough degree make it vanish?`),
          options: [tr("Oui, avec assez de souplesse", "Yes, with enough flexibility"), tr("Non : il reste quel que soit le modèle", "No: it stays whatever the model")], right: 1,
          why: tr(`L’erreur attendue ne descend pas sous ${num(dmath.pow(NOISE, 2), 4)}, et trop de souplesse la fait remonter : en x₀, ${num(loose.total, 4)} au degré 10 contre ${num(calm.total, 4)} au degré ${STEADY}.`,
            `The expected error does not fall below ${num(dmath.pow(NOISE, 2), 4)}, and too much flexibility pushes it back up: at x₀, ${num(loose.total, 4)} at degree 10 against ${num(calm.total, 4)} at degree ${STEADY}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Un jeu de données n’est qu’un tirage : recommencer donnerait une autre courbe.", "A dataset is just one draw: starting over would give another curve.")}</li>
          <li>{tr("Biais : l’écart entre la courbe moyenne et la vraie relation. Il baisse quand le modèle s’assouplit. Variance : l’agitation autour de cette moyenne. Elle monte avec la souplesse et baisse avec le nombre de points.", "Bias: the gap between the average curve and the true relationship. It falls as the model gets more flexible. Variance: the scatter around that average. It rises with flexibility and falls with the number of points.")}</li>
          <li>{tr("Le bruit reste, quel que soit le modèle.", "The noise stays, whatever the model.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("La décomposition en formule, le calcul refait à la main sur cinq tirages, et le bruit en finance", "The decomposition as a formula, the calculation redone by hand on five draws, and noise in finance")}</summary>
          <Deeper fits={flexible} x0={x0} />
        </details>
      </div>
    </>
  );
}
