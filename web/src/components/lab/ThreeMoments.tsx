import type { JSX, ReactNode } from "react";
import { LabHead } from "./LabHead";
import { Moments } from "./Moments";
import { useMoment } from "./useMoment";

/** A fiche: its title, then one of its three moments. */
export function ThreeMoments({ to, title, lead, manipulate, breaking, course }: {
  to: string; title: string; lead: string;
  manipulate: (toBreak: () => void) => ReactNode;
  breaking: () => ReactNode;
  course: () => ReactNode;
}): JSX.Element {
  const [moment, setMoment] = useMoment();
  return (
    <>
      <LabHead to={to} title={title} lead={lead} />
      <Moments value={moment} onChange={setMoment}>
        {moment === "manipuler" && manipulate(() => setMoment("casser"))}
        {moment === "casser" && breaking()}
        {moment === "cours" && course()}
      </Moments>
    </>
  );
}
