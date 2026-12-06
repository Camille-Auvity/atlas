import { num } from "./format";
import { LOCALE, tr } from "./i18n";

/** A number of two significant figures, written the way of the language: « 2,6 », « 280 000 » in French, 2.6 and 280,000 in English. */
const written = (v: number) => Number(v.toPrecision(2)).toLocaleString(LOCALE);

/** How the quantity `value` compares with `reference`, in words that follow "une pente" ("a slope") and precede "que" ("than"). */
export function timesText(value: number, reference: number): string {
  if (!(value > 0 && reference > 0)) return tr("sans commune mesure", "on an entirely different scale");
  const smaller = value < reference;
  const ratio = smaller ? reference / value : value / reference;
  if (!Number.isFinite(ratio)) return tr("sans commune mesure", "on an entirely different scale");
  if (ratio < 1.2) return tr("à peu près égale", "barely different");
  const round = Number(ratio.toPrecision(2));
  const counted = (unit: number, name: string, english: string) => tr(`${written(round / unit)} ${name}${round / unit >= 2 ? "s" : ""} de`, `${written(round / unit)} ${english}`);
  const size = round >= 1e9 ? counted(1e9, "milliard", "billion") : round >= 1e6 ? counted(1e6, "million", "million") : round < 10 ? num(ratio, 1) : written(round);
  return tr(`${size} fois plus ${smaller ? "petite" : "grande"}`, `${size} times ${smaller ? "smaller" : "larger"}`);
}
