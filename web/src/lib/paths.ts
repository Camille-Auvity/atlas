import { FICHES, territoryPath, THEMES } from "./catalog.ts"; // with its extension: vite.config.ts reads this file too

/** Earlier pages, no longer on the map, still reachable by their address. */
export const OLD_PATHS = ["/pipeline", "/regression", "/ridge-lasso", "/arbres", "/gradient-et-neurones", "/non-supervise"];

/**
 * Every page of the app besides the home page, drawn from the catalogue. App.tsx must give each one a
 * component, and the build writes one HTML file for each, so that GitHub Pages answers its direct link with
 * a 200 instead of a 404.
 */
export const PAGE_PATHS: readonly string[] = [
  ...new Set(["/fiches", ...THEMES.map(territoryPath), ...FICHES.flatMap((f) => (f.status === "bientot" ? [] : [f.to])), ...OLD_PATHS]),
];
