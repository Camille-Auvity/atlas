import { useCallback, useSyncExternalStore } from "react";

/** Whether a media query holds now, and whether it still does after the window is resized. False where there is no `matchMedia`. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback((changed: () => void) => {
    const list = window.matchMedia?.(query);
    list?.addEventListener("change", changed);
    return () => list?.removeEventListener("change", changed);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(query)?.matches ?? false);
}
