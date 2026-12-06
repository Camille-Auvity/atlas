import { useState } from "react";

const KEY = "atlas-menu";

/**
 * Whether the visitor keeps the whole menu open, with every fiche listed, instead of the narrow rail.
 * Remembered for the next visit; a browser that refuses storage only forgets.
 */
export function useMenuPinned(): [boolean, (next: boolean) => void] {
  const [pinned, setPinned] = useState(() => {
    try {
      return localStorage.getItem(KEY) === "pinned";
    } catch {
      return false;
    }
  });
  const choose = (next: boolean) => {
    setPinned(next);
    try {
      localStorage.setItem(KEY, next ? "pinned" : "rail");
    } catch {
      // storage refused: the choice lasts as long as the page
    }
  };
  return [pinned, choose];
}
