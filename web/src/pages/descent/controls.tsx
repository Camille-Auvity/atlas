import type { JSX } from "react";
import { Choice, Slider } from "../../components/lab/Controls";
import { ETA_RANGE } from "../../lib/demos/descentChallenges";
import { fr } from "../../lib/format";

// The settings of the gradient descent fiche.

export const EtaSlider = ({ value, onChange }: { value: number; onChange: (v: number) => void }): JSX.Element =>
  <Slider question="Quelle taille de pas (η) ?" value={value} output={fr(value)} {...ETA_RANGE} ends={["prudent", "trop grand"]} onChange={onChange} />;
export const RhoSlider = ({ value, onChange }: { value: number; onChange: (v: number) => void }): JSX.Element =>
  <div className="control-block"><Slider question="Quelle corrélation entre x₁ et x₂ (ρ) ?" value={value} output={fr(value, 2)} min={-0.95} max={0.95} step={0.05} ends={["−0,95", "0,95"]} onChange={onChange} /></div>;

type Pick<T> = { value: T; onChange: (v: T) => void };
export const ScaleChoice = (p: Pick<number>) =>
  <Choice question="Quelle échelle pour x₂ ?" options={[[1, "standardisée"], [3, "× 3"], [5, "× 5"]]} {...p} />;
export const BatchChoice = (p: Pick<number>) =>
  <Choice question="Combien d’observations par pas ?" options={[[1, "1"], [32, "32"], [400, "les 400"]]} {...p} />;
export const DecayChoice = (p: Pick<boolean>) =>
  <Choice question="Et le pas, au fil des époques ?" options={[[false, "constant"], [true, "décroissant"]]} {...p} />;
export const OrderChoice = (p: Pick<boolean>) =>
  <Choice question="Dans quel ordre les observations ?" options={[[false, "mélangées"], [true, "triées selon y"]]} {...p} />;
