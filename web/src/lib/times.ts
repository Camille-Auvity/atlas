import { fr } from "./format";

/** A number of two significant figures, written the French way: « 2,6 », « 280 000 ». */
const french = (v: number) => Number(v.toPrecision(2)).toLocaleString("fr-FR");

/** How the quantity `value` compares with `reference`, in words that follow "une pente". */
export function timesText(value: number, reference: number): string {
  if (!(value > 0 && reference > 0)) return "sans commune mesure";
  const smaller = value < reference;
  const ratio = smaller ? reference / value : value / reference;
  if (!Number.isFinite(ratio)) return "sans commune mesure";
  if (ratio < 1.2) return "à peu près égale";
  const round = Number(ratio.toPrecision(2));
  const counted = (unit: number, name: string) => `${french(round / unit)} ${name}${round / unit >= 2 ? "s" : ""} de`;
  const size = round >= 1e9 ? counted(1e9, "milliard") : round >= 1e6 ? counted(1e6, "million") : round < 10 ? fr(ratio, 1) : french(round);
  return `${size} fois plus ${smaller ? "petite" : "grande"}`;
}
