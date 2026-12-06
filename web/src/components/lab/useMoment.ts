import { useSearchParams } from "react-router-dom";
import { tr } from "../../lib/i18n";

export const MOMENTS = [["manipuler", tr("Manipuler", "Play")], ["casser", tr("Casser", "Break")], ["cours", tr("Cours", "Course")]] as const;
export type Moment = (typeof MOMENTS)[number][0];

/** The moment on screen is kept in the address, so that a link can open the course directly. */
export function useMoment(): [Moment, (next: Moment) => void] {
  const [params, setParams] = useSearchParams();
  const asked = params.get("moment");
  const moment = MOMENTS.find(([id]) => id === asked)?.[0] ?? "manipuler";
  const open = (next: Moment) => setParams(next === "manipuler" ? {} : { moment: next }, { replace: true, preventScrollReset: true });
  return [moment, open];
}
