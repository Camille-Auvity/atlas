import { useLayoutEffect, useState } from "react";

export type Appearance = "dark" | "light";

/** index.html reads the same key before the app loads, so that a saved choice is painted at once. */
const KEY = "atlas-theme";

function saved(): Appearance {
  try {
    return localStorage.getItem(KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark"; // storage refused: the site still works, it only forgets
  }
}

/** Dark or light, as the visitor last chose it; dark until they choose. */
export function useAppearance(): [Appearance, (next: Appearance) => void] {
  const [appearance, setAppearance] = useState(saved);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = appearance;
  }, [appearance]);
  const choose = (next: Appearance) => {
    setAppearance(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // storage refused: the choice lasts as long as the page
    }
  };
  return [appearance, choose];
}
