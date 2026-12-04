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

/** An error that can be close to nothing: said in words below a thousandth, rather than in powers of ten. */
export const tiny = (value: number): string => (value < 0.001 ? "moins de 0,001" : fr(value, 3));
