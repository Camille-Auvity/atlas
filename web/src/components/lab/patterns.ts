// Lines of a chart must not be told apart by colour alone: someone who cannot tell two of the colours apart still has to
// follow each line. When a chart draws several lines, each one gets a stroke pattern of its own, and a legend can draw
// the same pattern beside the name (the CSS classes `dashed`, `dotted`, `dashdot` and `dashdotdot` on `.legend i`).

/** The stroke-dasharray of each pattern: solid, dashed, dotted, dash and dot, dash and two dots. */
const DASHES: (string | undefined)[] = [undefined, "6 6", "2 5", "12 4 2 4", "12 4 2 4 2 4"];
export const PATTERN_NAMES = ["solid", "dashed", "dotted", "dashdot", "dashdotdot"] as const;
export type PatternName = (typeof PATTERN_NAMES)[number];

/**
 * The pattern of every line, in order. A line that asks to be dashed gets the dashes and no other line takes them;
 * the rest take the free patterns in order, the first of them solid. Past five lines the patterns start again.
 */
export function strokePatterns(lines: { dashed?: boolean }[]): (string | undefined)[] {
  const taken = new Set<number>();
  const chosen: number[] = lines.map(() => -1);
  const free = (from: number) => {
    for (let k = 0; k < DASHES.length; k += 1) {
      const candidate = (from + k) % DASHES.length;
      if (!taken.has(candidate)) return candidate;
    }
    return from % DASHES.length; // every pattern is used: they start again
  };
  lines.forEach((line, i) => {
    if (!line.dashed) return;
    chosen[i] = free(1);
    taken.add(chosen[i]);
  });
  lines.forEach((line, i) => {
    if (line.dashed) return;
    chosen[i] = free(0);
    taken.add(chosen[i]);
  });
  return chosen.map((k) => DASHES[k]);
}

/** The stroke-dasharray of a named pattern, for a series whose pattern is fixed from chart to chart, as its colour is. */
export const dashOf = (name: PatternName | undefined): string | undefined => (name === undefined ? undefined : DASHES[PATTERN_NAMES.indexOf(name)]);

/** The name of a pattern given its stroke-dasharray, for the class of a legend swatch. */
export const patternName = (dash: string | undefined): PatternName => PATTERN_NAMES[Math.max(0, DASHES.indexOf(dash))];

/** The class of each line's legend swatch: undefined for a solid line, else the name of the pattern. */
export const legendKeys = (lines: { dashed?: boolean }[]): (PatternName | undefined)[] =>
  strokePatterns(lines).map((dash) => (dash === undefined ? undefined : patternName(dash)));
