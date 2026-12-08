import { useSearchParams } from "react-router-dom";
import { tr } from "../../lib/i18n";

/** The three ways to read a fiche: a lesson to follow, a workshop to explore, a memo to revise from. */
export const LAYERS = [
  ["lecon", tr("Leçon", "Lesson"), tr("comprendre, pas à pas", "understand, step by step")],
  ["atelier", tr("Atelier", "Workshop"), tr("tout régler, tout essayer", "set everything, try everything")],
  ["memo", tr("Mémo", "Memo"), tr("réviser en une page", "revise on one page")],
] as const;
export type Layer = (typeof LAYERS)[number][0];
export type WorkshopMode = "free" | "challenges";

/** Links made when a fiche had three moments keep working: Manipulate and Break are the workshop, Course is the memo. */
const OLD: Record<string, [Layer, WorkshopMode]> = {
  manipuler: ["atelier", "free"],
  casser: ["atelier", "challenges"],
  cours: ["memo", "free"],
  defis: ["atelier", "challenges"],
};

/** The layer on screen is kept in the address, so that a link can open the memo or the challenges directly. */
export function useLayer(): [Layer, (next: Layer) => void, WorkshopMode] {
  const [params, setParams] = useSearchParams();
  const asked = params.get("moment") ?? "";
  const known = LAYERS.find(([id]) => id === asked)?.[0];
  const [layer, mode]: [Layer, WorkshopMode] = known ? [known, "free"] : OLD[asked] ?? ["lecon", "free"];
  const open = (next: Layer) => setParams(next === "lecon" ? {} : { moment: next }, { replace: true, preventScrollReset: true });
  return [layer, open, mode];
}
