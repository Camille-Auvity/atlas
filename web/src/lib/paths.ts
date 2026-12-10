import { FICHES, territoryPath, THEMES } from "./catalog.ts"; // with its extension: vite.config.ts reads this file too

/** An earlier page, no longer on the map, still reachable by its address. */
export const OLD_PATHS = ["/ridge-lasso"];

/** Earlier pages that the fiches replaced: their old address sends the visitor to the fiche that took over. */
export const REDIRECTS: Readonly<Record<string, string>> = {
  "/pipeline": "/train-test",
  "/regression": "/regression-lineaire",
  "/arbres": "/arbre-de-decision",
  "/gradient-et-neurones": "/descente-de-gradient",
  "/non-supervise": "/carte/non-supervise",
};

/**
 * Every page of the app besides the home page, drawn from the catalogue. App.tsx must give each one a
 * component, and the build writes one HTML file for each, so that GitHub Pages answers its direct link with
 * a 200 instead of a 404.
 */
export const PAGE_PATHS: readonly string[] = [
  ...new Set(["/fiches", ...THEMES.map(territoryPath), ...FICHES.flatMap((f) => (f.status === "bientot" ? [] : [f.to])), ...OLD_PATHS, ...Object.keys(REDIRECTS)]),
];
