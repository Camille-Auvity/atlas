import { FICHES, plain, territoryPath, THEMES, type Level, type Theme } from "./catalog";

// What the menu and its search know of the site: each territory with the fiches that can be opened.

export type Entry = { name: string; to: string; blurb: string; level: Level };

export const MENU: { theme: Theme; fiches: Entry[] }[] = THEMES.map((theme) => ({
  theme,
  fiches: FICHES.flatMap((f) => (f.theme === theme && f.status !== "bientot" ? [{ name: f.name, to: f.to, blurb: f.blurb, level: f.level }] : [])),
}));

/** The territory that lists a page, if any. */
export const themeOf = (pathname: string): Theme | undefined => MENU.find((m) => m.fiches.some((f) => f.to === pathname))?.theme;

/** One line of the search: a territory or a fiche, and what to say under its name. */
export type Hit = { name: string; to: string; theme: Theme; hint: string };

const count = (n: number) => `${n} fiche${n > 1 ? "s" : ""}`;

/** The eight territories: what the search offers before anything is typed. */
export const TERRITORIES: Hit[] = MENU.map(({ theme, fiches }) => ({ name: theme, to: territoryPath(theme), theme, hint: `Territoire · ${count(fiches.length)}` }));

const FICHE_HITS: (Hit & { blurb: string })[] = MENU.flatMap(({ theme, fiches }) => fiches.map((f) => ({ name: f.name, to: f.to, theme, hint: `${theme} · ${f.level}`, blurb: f.blurb })));

/** The most lines the search shows. */
export const LIMIT = 10;

/** 0 when the name starts with what was typed, 1 when one of its words does, 2 when it only contains it, 3 when its description or territory does. */
function rank(wanted: string, name: string, rest: string): number {
  const own = plain(name);
  if (own.startsWith(wanted)) return 0;
  if (own.split(/[^a-z0-9]+/).some((word) => word.startsWith(wanted))) return 1;
  if (own.includes(wanted)) return 2;
  return plain(rest).includes(wanted) ? 3 : -1;
}

/**
 * The territories and fiches a search names, the closest name first. Accents and capitals do not
 * matter; at equal rank a territory comes before its fiches, which keep the order of the catalogue.
 */
export function search(query: string): Hit[] {
  const wanted = plain(query.trim());
  if (!wanted) return [];
  const scored = [
    ...TERRITORIES.map((hit) => ({ hit, score: rank(wanted, hit.name, "") })),
    ...FICHE_HITS.map(({ blurb, ...hit }) => ({ hit, score: rank(wanted, hit.name, `${blurb} ${hit.theme}`) })),
  ].flatMap((entry, order) => (entry.score < 0 ? [] : [{ ...entry, order }]));
  return scored.sort((a, b) => a.score - b.score || a.order - b.order).slice(0, LIMIT).map((entry) => entry.hit);
}
