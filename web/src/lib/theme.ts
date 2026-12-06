import { useLayoutEffect, useState } from "react";
import { tr } from "./i18n";

export type Appearance = "dark" | "light";

/** The colour themes of the hidden menu. src/index.css paints each one in both appearances. */
export const PALETTES = [
  { value: "lagon", name: tr("Lagon", "Lagoon"), swatch: ["#06161a", "#163640", "#ff8a6b"] },
  { value: "abysse", name: tr("Abysse", "Abyss"), swatch: ["#080d1f", "#1b274b", "#ffd166"] },
  { value: "sienne", name: tr("Sienne", "Sienna"), swatch: ["#17100b", "#35261b", "#f2a65a"] },
  { value: "graphite", name: "Graphite", swatch: ["#0e0f11", "#26292e", "#c8f169"] },
  { value: "prune", name: tr("Prune", "Plum"), swatch: ["#150b1b", "#331f45", "#f59ac9"] },
] as const;
export type Palette = (typeof PALETTES)[number]["value"];

/**
 * One choice of the visitor, written on <html data-…> and kept for the next visit.
 * index.html reads the same keys before the app loads, so that a saved choice is painted at once.
 */
function useRemembered<T extends string>(key: string, attribute: "theme" | "palette", values: readonly T[]): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      return values.find((v) => v === localStorage.getItem(key)) ?? values[0];
    } catch {
      return values[0]; // storage refused: the site still works, it only forgets
    }
  });
  useLayoutEffect(() => {
    document.documentElement.dataset[attribute] = value;
  }, [attribute, value]);
  const choose = (next: T) => {
    setValue(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // storage refused: the choice lasts as long as the page
    }
  };
  return [value, choose];
}

const APPEARANCES: readonly Appearance[] = ["dark", "light"];
const PALETTE_VALUES: readonly Palette[] = PALETTES.map((p) => p.value);

/** Dark or light, as the visitor last chose it; dark until they choose. */
export const useAppearance = () => useRemembered("atlas-theme", "theme", APPEARANCES);

/** The colour theme; the first of the list until the visitor finds the menu. */
export const usePalette = () => useRemembered("atlas-palette", "palette", PALETTE_VALUES);
