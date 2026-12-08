import { tr } from "./i18n";

/** How a measured loss sits against that of the right setting. */
export type Side = "same" | "few" | "tenfold" | "lower";

/** Within a quarter of each other, ten times higher or more, in between, or lower. */
export function compare(measured: number, reference: number): Side {
  if (Math.max(measured / reference, reference / measured) < 1.25) return "same";
  if (measured < reference) return "lower";
  return measured / reference >= 10 ? "tenfold" : "few";
}

/** What each side says, to finish "sa perte est, par rapport au bon réglage…". */
export const SIDES: Record<Side, string> = {
  tenfold: tr("plus de dix fois plus haute", "more than ten times higher"),
  same: tr("à peu près la même", "about the same"),
  few: tr("quelques fois plus haute", "a few times higher"),
  lower: tr("plus basse", "lower"),
};
export const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
