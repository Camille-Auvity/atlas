// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { PALETTES } from "./theme";

const css = readFileSync("src/index.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The variables of every rule whose selector list holds exactly this selector, later rules winning. */
function vars(selector: string): Record<string, string> {
  const found: Record<string, string> = {};
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!selectors.split(",").some((s) => s.trim() === selector)) continue;
    for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) found[name] = value.trim();
  }
  return found;
}

/** What a page of this theme and appearance paints with: the base palette, then what the theme changes. */
function painted(theme: string, appearance: "dark" | "light"): Record<string, string> {
  const base = appearance === "dark" ? vars(":root") : { ...vars(":root"), ...vars(':root[data-theme="light"]') };
  if (theme === "lagon") return base;
  const own = vars(`:root[data-palette="${theme}"]`);
  const mode = vars(appearance === "dark" ? `:root[data-palette="${theme}"]:not([data-theme="light"])` : `:root[data-palette="${theme}"][data-theme="light"]`);
  expect(Object.keys(mode), `${theme} ${appearance}`).toContain("--bg");
  return { ...base, ...own, ...mode };
}

const resolve = (v: Record<string, string>, name: string): string => {
  const value = v[name];
  const other = /^var\((--[\w-]+)\)$/.exec(value ?? "");
  return other ? resolve(v, other[1]) : value;
};
const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Ink on the ground it is written on. */
const PAIRS: [string, string][] = [
  ["--text", "--bg"], ["--text", "--surface"], ["--text", "--raised"], ["--text", "--tab"],
  ["--muted", "--bg"], ["--muted", "--surface"], ["--muted", "--raised"],
  ["--on-act", "--act"], ["--accent", "--surface"], ["--figure", "--result"], ["--muted", "--result"],
  ...["--coral", "--mint", "--amber", "--sky", "--violet"].flatMap((c): [string, string][] => [[c, "--surface"], [c, "--result"]]),
];

describe("every theme stays readable", () => {
  test.each(PALETTES.flatMap((p) => (["dark", "light"] as const).map((a) => [p.value, a] as const)))("%s, %s", (theme, appearance) => {
    const v = painted(theme, appearance);
    const faint = PAIRS.map(([ink, ground]) => [ink, ground, contrast(resolve(v, ink), resolve(v, ground))] as const)
      .filter(([, , ratio]) => !(ratio >= 4.5))
      .map(([ink, ground, ratio]) => `${ink} on ${ground}: ${ratio.toFixed(2)}`);
    expect(faint).toEqual([]);
  });

  test("the swatches shown in the menu are the theme's own ground and action colours", () => {
    for (const p of PALETTES) {
      const v = painted(p.value, "dark");
      expect(p.swatch, p.value).toEqual([resolve(v, "--bg"), resolve(v, "--raised"), resolve(v, "--act")]);
    }
  });
});
