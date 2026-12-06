import { FICHES, THEMES, type Level, type Theme } from "./catalog";

// What the menu knows of the site: each territory with the fiches that can be opened.

export type Entry = { name: string; to: string; blurb: string; level: Level };

export const MENU: { theme: Theme; fiches: Entry[] }[] = THEMES.map((theme) => ({
  theme,
  fiches: FICHES.flatMap((f) => (f.theme === theme && f.status !== "bientot" ? [{ name: f.name, to: f.to, blurb: f.blurb, level: f.level }] : [])),
}));

/** The territory that lists a page, if any. */
export const themeOf = (pathname: string): Theme | undefined => MENU.find((m) => m.fiches.some((f) => f.to === pathname))?.theme;
