import { LANG, LOCALE } from "./i18n";

// Numbers as the live readouts write them: a decimal comma in French, a point in English.

/** `1234567.5` written for the language of the page: no grouping in French readouts, commas in English. */
const grouped = (text: string): string => text.replace(/^(−?)(\d+)/, (_, sign: string, whole: string) => sign + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ","));
/** The decimal mark of the language, and a true minus sign. */
const mark = (text: string): string => (LANG === "en" ? grouped(text.replace(/^-/, "−")) : text.replace(".", ",").replace(/^-/, "−"));

/** A number for a live readout: the decimal mark of the language, an exponent when needed. */
export function num(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "–";
  const size = Math.abs(value);
  if (size >= 10000 || (value !== 0 && size < 0.001)) {
    const power = value.toExponential(1);
    return (LANG === "en" ? power : power.replace(".", ",")).replace(/^-/, "−");
  }
  return mark(value.toFixed(size >= 100 ? 0 : digits));
}

/** A width read in thousandths: a value a hair under 0,001 is not written in powers of ten. */
export const thousandths = (value: number): string => num(Math.round(value * 1000) / 1000, 3);

/** An amount in euros, with the symbol where the language puts it. */
export const money = (text: string): string => {
  const negative = text.startsWith("−");
  const digits = negative ? text.slice(1) : text;
  return LANG === "en" ? `${negative ? "−" : ""}€${digits}` : `${text} €`;
};

/** A rent or an error in euros; a runaway value is said in words, not in powers of ten. */
export const euros = (value: number): string => {
  if (Math.abs(value) < 10000) return money(num(value, 0));
  const sign = value < 0;
  return LANG === "en" ? `${sign ? "below −" : "over "}€10,000` : `${sign ? "moins de −" : "plus de "}10 000 €`;
};

/** A share of one, written in percent: French sets a space before the sign, English none. */
export const percentOf = (share: number, digits = 0): string => (LANG === "en" ? `${num(share * 100, digits)}%` : `${num(share * 100, digits)} %`);

/** How far an answer is from the right one, in percent of it; a miss of ten times or more is said in words. */
export const missedBy = (said: number, real: number): string => {
  const miss = Math.abs(said - real) / Math.abs(real);
  return miss >= 10 ? (LANG === "en" ? "over 1000%" : "plus de 1000 %") : percentOf(miss);
};

/** An error that can be close to nothing: said in words below a thousandth, rather than in powers of ten. */
export const tiny = (value: number): string => (value < 0.001 ? (LANG === "en" ? "under 0.001" : "moins de 0,001") : num(value, 3));

const RAISED: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };

/** A positive quantity of any size: plain between a thousandth and a thousand, in powers of ten beyond. */
export function powers(value: number): string {
  if (!Number.isFinite(value)) return "–";
  if (value === 0) return "0";
  const point = (text: string) => (LANG === "en" ? text : text.replace(".", ","));
  if (value >= 0.001 && value < 1000) return point(String(Number(value.toPrecision(2))));
  const [digits, e] = value.toExponential(1).split("e");
  return `${point(digits)} × 10${[...String(Number(e))].map((c) => RAISED[c]).join("")}`;
}

/** A number with exactly this many decimals, in the language of the page, never grouped and never in powers of ten. */
export const fixed = (value: number, digits: number): string =>
  value.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false }).replace("-", "−");
