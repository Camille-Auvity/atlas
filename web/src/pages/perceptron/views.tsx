import type { JSX } from "react";
import { Choice, Slider } from "../../components/lab/Controls";
import { ClassPlane, PassTrace } from "../../components/lab/perceptronCharts";
import { AMBER, MINT, MUTED, TEXT } from "../../components/lab/view";
import { gapRun, MINGLED, mingleRun, MINGLE_PASSES, STEPPED, trialRun, widened, type Correction, type Extra, type PerceptronChallenge, type PerceptronKnobs } from "../../lib/challenges/perceptron";
import { score, TRUTH, type Line } from "../../lib/demos/perceptron";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { EXTRA, EXTRA_OPTIONS, ORDER, sideOf, STOP, traced, WIDTH } from "./settings";

export function Shapes(): JSX.Element {
  return <p className="muted small-text">{tr("Ronds bleus : classe +1. Carrés corail : classe −1.", "Blue circles: class +1. Coral squares: class −1.")}</p>;
}

/** The plane of a broken run. */
export function Challenged({ challenge, knobs }: { challenge: PerceptronChallenge; knobs: PerceptronKnobs }): JSX.Element {
  const run = trialRun(challenge.id, knobs);
  const frontier: (p: number[]) => number = challenge.id === "xor"
    ? (p) => score(run.line, widened({ points: [p], labels: [1] }, knobs.extra).points[0])
    : sideOf(run.line);
  return (
    <>
      <ClassPlane data={run.data} sides={frontier} ringed={run.wrong} lines={challenge.id === "xor" ? [] : [{ line: run.line, colour: TEXT }]}
        label={tr("Les observations et le partage du plan obtenu avec ces réglages", "The observations and the split of the plane obtained with these settings")} />
      <Shapes />
      <p className="muted small-text">
        {tr("Les observations mal classées sont cerclées.", "Misclassified observations are circled.")}
        {challenge.id === "last" && tr(" La droite dessinée est celle de l’arrêt le plus mal tombé.", " The line drawn is the one from the unluckiest stop.")}
        {challenge.id === "xor" && tr(" Les teintes montrent le côté que le perceptron donne à chaque endroit du plan.", " The tints show the side the perceptron gives to each place of the plane.")}
      </p>
    </>
  );
}

/** The 40 observations of the first part, and the line after the correction on show (none before the first). */
export function Corrected({ current, line, before }: { current?: Correction; line?: Line; before?: Line }): JSX.Element {
  const lines = current
    ? [{ line: current.before, colour: MUTED, dashed: true, faint: true }, { line: current.after, colour: TEXT }]
    : line ? [...(before ? [{ line: before, colour: MUTED, dashed: true, faint: true }] : []), { line, colour: TEXT }] : [];
  const shown = current?.after ?? line;
  return (
    <>
      <ClassPlane data={STEPPED} lines={lines} sides={shown ? sideOf(shown) : undefined} looked={current?.index}
        label={tr("Les observations et la droite après la correction", "The observations and the line after the correction")} />
      <Shapes />
    </>
  );
}

/** The two classes, the empty corridor between them, and the line where the perceptron stops. */
export function Corridored({ gap }: { gap: number }): JSX.Element {
  const run = gapRun(gap);
  const bank = (shift: number): Line => ({ w: TRUTH.w, b: TRUTH.b + shift });
  return (
    <>
      <ClassPlane data={run.data} sides={sideOf(run.line)}
        lines={[{ line: bank(gap / 2), colour: AMBER, dashed: true, faint: true }, { line: bank(-gap / 2), colour: AMBER, dashed: true, faint: true }, { line: run.line, colour: TEXT }]}
        label={tr("Les deux classes, le couloir vide entre elles et la droite où le perceptron s’arrête", "The two classes, the empty corridor between them and the line where the perceptron stops")} />
      <Shapes />
    </>
  );
}

/** The two mingled clouds, the line of the moment, the best one in the pocket, and the errors epoch after epoch. */
export function Mingled({ pass }: { pass: number }): JSX.Element {
  const run = mingleRun(pass);
  const all = traced();
  return (
    <>
      <ClassPlane data={MINGLED} sides={sideOf(run.line)} lines={[{ line: run.pocket, colour: MINT, dashed: true }, { line: run.line, colour: TEXT }]}
        label={tr("Les deux nuages, la droite du moment et la meilleure gardée en poche", "The two clouds, the current line and the best one kept in the pocket")} />
      <PassTrace errors={all.map((r) => r.errors)} best={all.map((r) => r.best)} at={pass} label={tr("Erreurs après chaque passage", "Errors after each epoch")} />
      <Shapes />
    </>
  );
}

export const Order = ({ order, onChange }: { order: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={ORDER} value={order} min={1} max={8} ends={[tr("premier", "first"), tr("huitième", "eighth")]} onChange={onChange} />
);
export const Width = ({ gap, onChange }: { gap: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={WIDTH} value={gap} output={num(gap, 2)} min={0.05} max={0.8} step={0.05} ends={[tr("très étroit", "very narrow"), tr("large", "wide")]} onChange={(next) => onChange(Math.round(next * 100) / 100)} />
);
export const Stop = ({ pass, onChange }: { pass: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={STOP} value={pass} min={1} max={MINGLE_PASSES} ends={[tr("tôt", "early"), tr("tard", "late")]} onChange={onChange} />
);
export const Extras = ({ extra, onChange }: { extra: Extra; onChange: (v: Extra) => void }): JSX.Element => (
  <Choice question={EXTRA} value={extra} options={EXTRA_OPTIONS} onChange={onChange} />
);
