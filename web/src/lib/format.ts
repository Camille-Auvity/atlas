/** French number formatting for live readouts: decimal comma, exponent when needed. */
export function fr(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "–";
  const size = Math.abs(value);
  const text =
    size >= 10000 || (value !== 0 && size < 0.001)
      ? value.toExponential(1)
      : value.toFixed(size >= 100 ? 0 : digits);
  return text.replace(".", ",").replace(/^-/, "−");
}

/** A width read in thousandths: a value a hair under 0,001 is not written in powers of ten. */
export const thousandths = (value: number): string => fr(Math.round(value * 1000) / 1000, 3);

/** An error that can be close to nothing: said in words below a thousandth, rather than in powers of ten. */
export const tiny = (value: number): string => (value < 0.001 ? "moins de 0,001" : fr(value, 3));

const RAISED: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };

/** A positive quantity of any size: plain between a thousandth and a thousand, in powers of ten beyond. */
export function powers(value: number): string {
  if (!Number.isFinite(value)) return "–";
  if (value === 0) return "0";
  if (value >= 0.001 && value < 1000) return String(Number(value.toPrecision(2))).replace(".", ",");
  const [digits, e] = value.toExponential(1).split("e");
  return `${digits.replace(".", ",")} × 10${[...String(Number(e))].map((c) => RAISED[c]).join("")}`;
}
