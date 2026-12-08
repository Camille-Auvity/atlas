import type { JSX, ReactNode } from "react";
import { Choice, Slider } from "../../components/lab/Controls";
import { ClassBars, ClassPlane, type Paint } from "../../components/lab/softmaxCharts";
import { CLASS_COLORS, TEXT } from "../../components/lab/view";
import { CLASSES, MAIN, mainPath, oneVsRest, softmaxRun, TEMPERATURES, THRESHOLDS, WEIGHTS, type SoftmaxId, type SoftmaxKnobs } from "../../lib/challenges/softmax";
import { independent, probabilities, softmax } from "../../lib/demos/softmax";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import {
  APPLIED, claimed, type Done, percent, SCORES, shade, TEMPERATURE_ENDS, TEMPERATURE_Q, THRESHOLD_ENDS, THRESHOLD_Q, VIOLET, WEIGHT_Q, WHAT_Q, written, X1_Q, X2_Q,
} from "./settings";

/** The three sliders of the scores, and what to do to them. */
export function Given({ given, done, onGiven, onDone }: { given: number[]; done: Done; onGiven: (next: number[]) => void; onDone: (next: Done) => void }): JSX.Element {
  return (
    <>
      {SCORES.map((question, k) => (
        <Slider key={question} question={question} value={given[k]} output={num(given[k], 1)} min={-5} max={5} step={0.5}
          onChange={(next) => onGiven(given.map((v, j) => (j === k ? next : v)))} />
      ))}
      <Choice question={WHAT_Q} value={done} options={[["none", tr("Rien", "Nothing")], ["shift", tr("+ 10 à chacun", "+ 10 to each")], ["double", tr("× 2 chacun", "× 2 each")]]} onChange={onDone} />
    </>
  );
}

/** The two sliders that place the client on the plane. */
export function Place({ client, onChange }: { client: [number, number]; onChange: (next: [number, number]) => void }): JSX.Element {
  return (
    <>
      <Slider question={X1_Q} value={client[0]} output={num(client[0], 2)} min={0} max={1} step={0.01} onChange={(next) => onChange([next, client[1]])} />
      <Slider question={X2_Q} value={client[1]} output={num(client[1], 2)} min={0} max={1} step={0.01} onChange={(next) => onChange([client[0], next])} />
    </>
  );
}

export function Temperature({ value, onChange }: { value: number; onChange: (next: number) => void }): JSX.Element {
  return <Slider question={TEMPERATURE_Q} value={TEMPERATURES.indexOf(value)} output={written(value)} min={0} max={TEMPERATURES.length - 1} ends={TEMPERATURE_ENDS} onChange={(i) => onChange(TEMPERATURES[i])} />;
}

export function Weight({ value, onChange }: { value: number; onChange: (next: number) => void }): JSX.Element {
  return <Slider question={WEIGHT_Q} value={value} output={`× ${value}`} min={WEIGHTS.min} max={WEIGHTS.max} ends={tr(["une fois", `${WEIGHTS.max} fois`], ["once", `${WEIGHTS.max} times`])} onChange={onChange} />;
}

export function Threshold({ value, onChange }: { value: number; onChange: (next: number) => void }): JSX.Element {
  return <Slider question={THRESHOLD_Q} value={THRESHOLDS.indexOf(value)} output={percent(value)} min={0} max={THRESHOLDS.length - 1} ends={THRESHOLD_ENDS} onChange={(i) => onChange(THRESHOLDS[i])} />;
}

export function Key({ also }: { also?: JSX.Element }): JSX.Element {
  return (
    <div className="legend">
      {CLASSES.map((name, k) => <span key={name}><i style={{ background: CLASS_COLORS[k] }} /><b>{name}</b></span>)}
      {also}
    </div>
  );
}

/** The three scores on an unbounded scale, then the three probabilities they become. */
export function Scores({ given, done }: { given: number[]; done: Done }): JSX.Element {
  const z = given.map(APPLIED[done]);
  const shares = softmax(z);
  return (
    <>
      <p className="muted small-text">{tr("Les scores, sur une échelle sans bornes.", "The scores, on an unbounded scale.")}</p>
      <ClassBars names={CLASSES} values={z} texts={z.map((v) => num(v, 1))} min={-10} max={20} label={tr("Les trois scores du client", "The client’s three scores")} />
      <p className="muted small-text">{tr("Les probabilités : exp de chaque score, divisée par leur somme.", "The probabilities: exp of each score, divided by their sum.")}</p>
      <ClassBars names={CLASSES} values={shares} texts={shares.map((p) => percent(p))} max={1} label={tr("Les trois probabilités du client", "The client’s three probabilities")} />
    </>
  );
}

/** The territories the model has learnt after a number of steps, and what it says of the client. `children` sits under the plane. */
export function Territories({ steps, client, onSelect, children }: { steps: number; client: [number, number]; onSelect: (next: [number, number]) => void; children?: ReactNode }): JSX.Element {
  const model = mainPath()[steps];
  const answered = probabilities(model, client);
  return (
    <>
      <ClassPlane rows={MAIN.train} paint={(p) => shade(probabilities(model, p))} client={client} onSelect={onSelect}
        label={tr("Les clients, les territoires appris et le nouveau client", "The clients, the learned territories and the new client")} />
      <Key also={<span><i style={{ background: TEXT }} /><b>{tr("le losange : le nouveau client", "the diamond: the new client")}</b></span>} />
      {children}
      <ClassBars names={CLASSES} values={answered} texts={answered.map((p) => percent(p))} max={1} label={tr("Les probabilités du nouveau client", "The new client’s probabilities")} />
      <p className="muted small-text">{tr(<>{MAIN.train.length} anciens clients simulés. La couleur pâlit quand le modèle hésite ; l’erreur sur les nouveaux est mesurée sur {MAIN.test.length} autres.</>, <>{MAIN.train.length} simulated past clients. The color fades when the model hesitates; the error on new ones is measured on {MAIN.test.length} others.</>)}</p>
    </>
  );
}

/** The three separate yes-or-no models: where each claims the plane, and what each answers for the client. */
export function Alone({ client, onSelect }: { client: [number, number]; onSelect: (next: [number, number]) => void }): JSX.Element {
  const alone = independent(oneVsRest(), client);
  return (
    <>
      <ClassPlane rows={MAIN.train} paint={(p) => claimed(independent(oneVsRest(), p))} client={client} onSelect={onSelect}
        label={tr("Les clients, les zones réclamées par chaque modèle et le nouveau client", "The clients, the areas claimed by each model and the new client")} />
      <Key also={<span><i style={{ background: VIOLET }} /><b>{tr("deux modèles disent oui", "two models say yes")}</b></span>} />
      <ClassBars names={CLASSES} values={alone} texts={alone.map((p) => percent(p))} max={1} label={tr("Les trois réponses séparées pour le nouveau client", "The three separate answers for the new client")} />
      <p className="muted small-text">{tr("Une couleur : un seul modèle dit « oui » (plus d’une chance sur deux). Une zone vide : aucun ne le dit. Pour trancher, on prend la réponse la plus haute.", "One color: a single model says “yes” (better than even odds). An empty area: none says it. To decide, the highest answer wins.")}</p>
    </>
  );
}

/** The chart of a model to repair, one of the three that break. */
export function Challenged({ id, knobs }: { id: SoftmaxId; knobs: SoftmaxKnobs }): JSX.Element {
  const run = softmaxRun(id, knobs);
  const paint = (point: number[]): Paint => {
    const p = probabilities(run.model, point, id === "facade" ? knobs.temperature : 1);
    return id === "abstain" && Math.max(...p) < knobs.threshold ? null : shade(p);
  };
  return (
    <>
      <ClassPlane rows={run.rows} paint={paint} label={tr("Les clients et les territoires du modèle à réparer", "The clients and the territories of the model to fix")} />
      <Key />
      <p className="muted small-text">
        {id === "abstain" ? tr("La couleur dit la classe répondue ; les zones vides sont celles où le modèle se tait.", "The color shows the class answered; the empty areas are those where the model stays silent.")
          : tr("La couleur dit la classe la plus probable ; elle pâlit quand le modèle hésite.", "The color shows the most likely class; it fades when the model hesitates.")}
      </p>
    </>
  );
}
