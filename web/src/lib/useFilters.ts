import { useSearchParams } from "react-router-dom";
import { readLevel, type LevelChoice } from "./filters";

export type Filters = {
  query: string;
  level: LevelChoice;
  setQuery: (query: string) => void;
  setLevel: (level: LevelChoice) => void;
  /** What a link adds to its address to carry the filters along: empty when there are none. */
  suffix: string;
};

/** The search and the level, kept in the address so that they follow from one level of the map to the other. */
export function useFilters(): Filters {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const level = readLevel(params.get("niveau"));

  const kept = new URLSearchParams();
  if (query) kept.set("q", query);
  if (level !== "Tous niveaux") kept.set("niveau", level);
  const text = kept.toString();

  const set = (key: string, value: string) =>
    setParams((before) => {
      const next = new URLSearchParams(before);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: true });

  return {
    query,
    level,
    setQuery: (next) => set("q", next),
    setLevel: (next) => set("niveau", next === "Tous niveaux" ? "" : next),
    suffix: text && `?${text}`,
  };
}
