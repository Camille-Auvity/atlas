import type { JSX } from "react";
import { SideTree } from "../../components/lab/hierarchyCharts";
import { MUTED, TEXT } from "../../components/lab/view";
import { SECTORS, type Period } from "../../lib/challenges/hierarchy";
import { tr } from "../../lib/i18n";
import { SECTOR_COLORS } from "./settings";

export function SectorKey(): JSX.Element {
  return (
    <div className="legend">
      {SECTORS.returns.sectors.map((name, k) => <span key={name}><i style={{ background: SECTOR_COLORS[k] }} /><b>{name}</b></span>)}
    </div>
  );
}

export function PeriodTree({ period, title }: { period: Period; title: string }): JSX.Element {
  const made = period.merges.length + 1 - period.returns.sectors.length;
  const highest = period.merges[period.merges.length - 1].height;
  return (
    <>
      <p className="muted small-text">{title}</p>
      <SideTree merges={period.merges} names={period.returns.names} from={0.4} to={Math.max(1.4, highest)}
        dots={period.returns.sector.map((s) => SECTOR_COLORS[s])} branch={(i) => (i < made ? TEXT : MUTED)} label={tr(`L’arbre des titres, ${title}`, `The tree of the stocks, ${title}`)} />
    </>
  );
}
