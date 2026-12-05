import type { Theme } from "../../lib/catalog";

export const fichesCount = (count: number): string => `${count} fiche${count > 1 ? "s" : ""}`;

/** What a link into a territory is called, on the map and in the list. */
export const territoryLabel = (theme: Theme, count: number): string => `Territoire ${theme}, ${fichesCount(count)}`;
