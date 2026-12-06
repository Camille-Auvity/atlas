import type { JSX } from "react";
import { Choice, Slider } from "../../components/lab/Controls";
import { ETA_RANGE } from "../../lib/demos/descentChallenges";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

// The settings of the gradient descent fiche.

export const EtaSlider = ({ value, onChange }: { value: number; onChange: (v: number) => void }): JSX.Element =>
  <Slider question={tr("Quelle taille de pas (η) ?", "What step size (η)?")} value={value} output={num(value)} {...ETA_RANGE} ends={tr(["prudent", "trop grand"], ["cautious", "too big"])} onChange={onChange} />;
export const RhoSlider = ({ value, onChange }: { value: number; onChange: (v: number) => void }): JSX.Element =>
  <div className="control-block"><Slider question={tr("Quelle corrélation entre x₁ et x₂ (ρ) ?", "What correlation between x₁ and x₂ (ρ)?")} value={value} output={num(value, 2)} min={-0.95} max={0.95} step={0.05} ends={tr(["−0,95", "0,95"], ["−0.95", "0.95"])} onChange={onChange} /></div>;

type Pick<T> = { value: T; onChange: (v: T) => void };
export const ScaleChoice = (p: Pick<number>) =>
  <Choice question={tr("Quelle échelle pour x₂ ?", "What scale for x₂?")} options={[[1, tr("standardisée", "standardized")], [3, "× 3"], [5, "× 5"]]} {...p} />;
export const BatchChoice = (p: Pick<number>) =>
  <Choice question={tr("Combien d’observations par pas ?", "How many observations per step?")} options={[[1, "1"], [32, "32"], [400, tr("les 400", "all 400")]]} {...p} />;
export const DecayChoice = (p: Pick<boolean>) =>
  <Choice question={tr("Et le pas, au fil des époques ?", "And the step, over the epochs?")} options={[[false, tr("constant", "constant")], [true, tr("décroissant", "decaying")]]} {...p} />;
export const OrderChoice = (p: Pick<boolean>) =>
  <Choice question={tr("Dans quel ordre les observations ?", "In what order are the observations?")} options={[[false, tr("mélangées", "shuffled")], [true, tr("triées selon y", "sorted by y")]]} {...p} />;
