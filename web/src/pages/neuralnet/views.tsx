import type { JSX } from "react";
import { Choice, Slider } from "../../components/lab/Controls";
import { Curves } from "../../components/lab/Curves";
import { WavePlot } from "../../components/lab/netCharts";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { lowest, percent, seedsRun, SEEDS, waveRun, type NetChallenge, type NetKnobs } from "../../lib/challenges/net";
import type { Activation, Net, Sample } from "../../lib/demos/net";
import { num } from "../../lib/format";
import { LOCALE, tr } from "../../lib/i18n";
import { ACTIVATION, EPOCHS, EQUAL, PICK, RANGE, RAW } from "./settings";
import { dmath } from "../../lib/dmath";

/** Where the step size sits on its log slider. */
export function EtaSlider({ value, onChange }: { value: number; onChange: (eta: number) => void }): JSX.Element {
  return (
    <Slider question={tr("Quelle taille de pas (η, Adam) ?", "What step size (η, Adam)?")} value={dmath.log10(value)} output={num(value)} min={-3} max={0} step={0.01} ends={[tr("0,001", "0.001"), "1"]}
      onChange={(v) => onChange(Math.round(dmath.pow(10, v) * 1000) / 1000)} />
  );
}
export const DecaySlider = ({ value, onChange }: { value: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={tr("Quelle pénalité sur les poids (α) ?", "What penalty on the weights (α)?")} value={value} output={num(value)} min={0} max={0.03} step={0.001} ends={[tr("aucune", "none"), tr("forte", "strong")]} onChange={onChange} />
);

export const ActivationChoice = ({ value, onChange }: { value: Activation; onChange: (v: Activation) => void }): JSX.Element => (
  <Choice question={ACTIVATION} value={value} options={[["relu", "ReLU"], ["none", tr("aucune", "none")]]} onChange={onChange} />
);
export const EqualChoice = ({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }): JSX.Element => (
  <Choice question={EQUAL} value={value} options={[[false, tr("au hasard", "random")], [true, tr("tous égaux", "all equal")]]} onChange={onChange} />
);
export const RawChoice = ({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }): JSX.Element => (
  <Choice question={RAW} value={value} options={[[false, tr("à leur échelle", "on their own scale")], [true, "× 100"]]} onChange={onChange} />
);
export const EpochsSlider = ({ value, onChange }: { value: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={EPOCHS} value={value} min={50} max={1500} step={50} ends={["50", tr("1 500", "1,500")]} onChange={onChange} />
);
export const RangeSlider = ({ value, onChange }: { value: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={RANGE} value={value} output={`± ${value}`} min={3} max={6} ends={["± 3", "± 6"]} onChange={onChange} />
);
export const PickChoice = ({ value, onChange }: { value: NetKnobs["pick"]; onChange: (v: NetKnobs["pick"]) => void }): JSX.Element => (
  <Choice question={PICK} value={value} options={[["best", tr("la meilleure graine", "the best seed")], ["mean", tr("la moyenne des dix", "the mean of the ten")]]} onChange={onChange} />
);

/** What the curve and the points of the sine are. */
export function WaveLegend({ chosen }: { chosen?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: CORAL }} /><b>{tr("réseau", "network")}</b></span>
      <span><i style={{ background: MINT }} /><b>{tr("vraie courbe sin x (pointillés)", "true curve sin x (dashed)")}</b></span>
      <span><i style={{ background: SKY }} /><b>{tr("observations", "observations")}</b></span>
      {chosen && <span><i style={{ background: AMBER }} /><b>{tr("apport du neurone choisi, son pli en bas", "contribution of the chosen neuron, its bend at the bottom")}</b></span>}
    </div>
  );
}

/** A trained network on the sine, with nothing to move. */
export function Fit({ rows, net }: { rows: Sample[]; net: Net }): JSX.Element {
  return (
    <>
      <WavePlot data={rows} net={net} activation="relu" scale={1} reach={3} selected={0} live />
      <WaveLegend />
    </>
  );
}

/** The chart of a challenge: the fit on the sine, the loss when the length is the point, or the ten networks. */
export function Challenged({ challenge, knobs }: { challenge: NetChallenge; knobs: NetKnobs }): JSX.Element {
  if (challenge.id === "best") {
    const { ten, settings } = seedsRun(knobs);
    const chosen = knobs.pick === "best" ? lowest(ten.valid) + 1 : settings.seed;
    return (
      <>
        <h3>{tr("Erreur sur du neuf, graine par graine", "Error on new data, seed by seed")}</h3>
        <Curves xs={SEEDS} selected={chosen} xName={tr("graine", "seed")} label={tr("Erreur selon la graine", "Error by seed")} zero={false} format={(v) => percent(v, 0)}
          lines={[
            { name: "test", color: CORAL, values: ten.test, dots: true },
            { name: "valid", color: AMBER, values: ten.valid, dashed: true },
            { name: "together", color: MINT, values: SEEDS.map(() => ten.together) },
          ]} />
        <div className="legend">
          <span><i style={{ background: CORAL }} /><b>{tr("sur du neuf", "on new data")}</b></span>
          <span><i className="dashed" style={{ background: AMBER }} /><b>{tr("sur la validation (pointillés)", "on validation (dashed)")}</b></span>
          <span><i className="dotted" style={{ background: MINT }} /><b>{tr("moyenne des dix réseaux, sur du neuf", "mean of the ten networks, on new data")}</b></span>
        </div>
      </>
    );
  }
  const { rows, run, settings } = waveRun(challenge.id, knobs);
  const outside = challenge.id === "outside";
  return (
    <>
      <WavePlot data={rows} net={run.net} activation={knobs.activation} scale={knobs.raw ? 100 : 1} reach={outside ? 6 : 3} covered={outside ? knobs.range : 3}
        selected={0} live />
      <WaveLegend />
      {challenge.id === "long" && (
        <>
          <h3>{tr("La perte au fil de l’entraînement", "The loss over the course of training")}</h3>
          <Curves xs={run.train.map((_, i) => i)} xName={tr("époque", "epoch")} label={tr("Perte selon l’époque", "Loss by epoch")} format={(v) => num(v, 2)}
            marks={[{ x: lowest(run.valid), text: tr(`validation au plus bas : époque ${lowest(run.valid)}`, `validation lowest: epoch ${lowest(run.valid)}`) }]}
            lines={[
              { name: "train", color: SKY, values: run.train.map((v) => Math.min(v, 1)) },
              { name: "valid", color: AMBER, values: run.valid.map((v) => Math.min(v, 1)) },
            ]} />
          <div className="legend">
            <span><i style={{ background: SKY }} /><b>{tr("entraînement", "training")}</b></span>
            <span><i className="dashed" style={{ background: AMBER }} /><b>{tr("validation", "validation")}</b></span>
            <span><b>{tr(`${settings.epochs} époques, perte ½(ŷ − y)² coupée à 1`, `${settings.epochs.toLocaleString(LOCALE)} epochs, loss ½(ŷ − y)² capped at 1`)}</b></span>
          </div>
        </>
      )}
    </>
  );
}
