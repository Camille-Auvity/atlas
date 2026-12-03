import type { JSX } from "react";
import { ETA_RANGE } from "../../lib/demos/descentChallenges";
import { fr } from "../../lib/format";

// The settings of the gradient descent fiche, each asked in plain words.

export function EtaSlider({ value, onChange }: { value: number; onChange: (v: number) => void }): JSX.Element {
  return (
    <label className="slider">
      <span className="slider-label"><span>Quelle taille de pas (η) ?</span><output>{fr(value)}</output></span>
      <input type="range" {...ETA_RANGE} value={value} aria-label="Quelle taille de pas (η) ?" onChange={(e) => onChange(Number(e.target.value))} />
      <span className="ends"><span>prudent</span><span>trop grand</span></span>
    </label>
  );
}

export function RhoSlider({ value, onChange }: { value: number; onChange: (v: number) => void }): JSX.Element {
  return (
    <label className="slider control-block">
      <span className="slider-label"><span>Quelle corrélation entre x₁ et x₂ (ρ) ?</span><output>{fr(value, 2)}</output></span>
      <input type="range" min={-0.95} max={0.95} step={0.05} value={value} aria-label="Quelle corrélation entre x₁ et x₂ (ρ) ?" onChange={(e) => onChange(Number(e.target.value))} />
      <span className="ends"><span>−0,95</span><span>0,95</span></span>
    </label>
  );
}

function Choice<T extends string | number | boolean>({ question, value, options, onChange }: {
  question: string; value: T; options: [T, string][]; onChange: (v: T) => void;
}): JSX.Element {
  return (
    <div className="control-block">
      <span className="slider-label">{question}</span>
      <div className="seg" role="group" aria-label={question}>
        {options.map(([option, name]) => <button key={name} type="button" aria-pressed={value === option} onClick={() => onChange(option)}>{name}</button>)}
      </div>
    </div>
  );
}

export const ScaleChoice = (p: { value: number; onChange: (v: number) => void }) =>
  <Choice question="Quelle échelle pour x₂ ?" options={[[1, "standardisée"], [3, "× 3"], [5, "× 5"]]} {...p} />;
export const BatchChoice = (p: { value: number; onChange: (v: number) => void }) =>
  <Choice question="Combien d’observations par pas ?" options={[[1, "1"], [32, "32"], [400, "les 400"]]} {...p} />;
export const DecayChoice = (p: { value: boolean; onChange: (v: boolean) => void }) =>
  <Choice question="Et le pas, au fil des époques ?" options={[[false, "constant"], [true, "décroissant"]]} {...p} />;
export const OrderChoice = (p: { value: boolean; onChange: (v: boolean) => void }) =>
  <Choice question="Dans quel ordre les observations ?" options={[[false, "mélangées"], [true, "triées selon y"]]} {...p} />;
