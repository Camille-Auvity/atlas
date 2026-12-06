import { THEME_NAMES, type Theme } from "../../lib/catalog";
import { tr } from "../../lib/i18n";

export const fichesCount = (count: number): string => tr(`${count} fiche${count > 1 ? "s" : ""}`, `${count} ${count === 1 ? "entry" : "entries"}`);

/** What a link into a territory is called, on the map and in the list. */
export const territoryLabel = (theme: Theme, count: number): string => tr(`Territoire ${THEME_NAMES[theme]}, ${fichesCount(count)}`, `${THEME_NAMES[theme]} territory, ${fichesCount(count)}`);
