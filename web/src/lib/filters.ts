import { FICHES, LEVELS, plain, THEME_NAMES, type Fiche, type Level } from "./catalog";

export type LevelChoice = Level | "Tous niveaux";

export const readLevel = (raw: string | null): LevelChoice => LEVELS.find((level) => level === raw) ?? "Tous niveaux";

/** The fiches a level keeps on the map. */
export const atLevel = (level: LevelChoice): Fiche[] => (level === "Tous niveaux" ? FICHES : FICHES.filter((f) => f.level === level));

/** The fiches a search names, whatever their theme and level. Nothing typed, nothing listed. */
export function found(query: string): Fiche[] {
  const wanted = plain(query.trim());
  return wanted ? FICHES.filter((f) => plain(`${f.name} ${f.blurb} ${THEME_NAMES[f.theme]}`).includes(wanted)) : [];
}
