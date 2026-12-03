import { useSyncExternalStore } from "react";

const query = () => window.matchMedia?.("(max-width: 1100px)");

/** True under the width where the map would shrink its names too small to read. */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const list = query();
      list?.addEventListener("change", changed);
      return () => list?.removeEventListener("change", changed);
    },
    () => query()?.matches ?? false,
  );
}
