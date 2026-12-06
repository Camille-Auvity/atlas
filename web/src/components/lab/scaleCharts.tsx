import type { JSX } from "react";
import type { Batch, Written } from "../../lib/demos/scaling";
import { tr } from "../../lib/i18n";
import { chartWidth as W, isNarrow } from "./frame";
import { AMBER, CORAL, LINE, MINT, MUTED, SKY, TEXT } from "./view";

// A column once written, as a histogram from its lowest to its highest value,
// and the debt ratios of new clients as a model reads them.

const L = 14;
const R = 14;

/** How many values fall in each of `bins` equal slices from `low` to `high`; the highest value goes in the last one. */
function histogram(values: number[], low: number, high: number, bins: number): number[] {
  const counts = Array<number>(bins).fill(0);
  for (const v of values) counts[Math.max(0, Math.min(bins - 1, Math.floor(((v - low) / (high - low || 1)) * bins)))]++;
  return counts;
}

/** The incomes as written: nine clients out of ten, in the middle, are under the mint band. */
export function ColumnStrip({ written, label, name }: { written: Written; label: string; name: (v: number) => string }): JSX.Element {
  const { values, far, low, high, mid, typical } = written;
  const H = isNarrow() ? 190 : 230;
  const base = H - 40;
  const x = (v: number) => L + ((v - low) / (high - low || 1)) * (W - L - R);
  const bins = isNarrow() ? 36 : 60;
  const counts = histogram(far === null ? values : values.slice(0, -1), low, high, bins);
  const most = Math.max(...counts);
  const step = (W - L - R) / bins;
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <rect x={x(mid[0])} y={14} width={Math.max(1.5, x(mid[1]) - x(mid[0]))} height={base - 14} fill={MINT} opacity={0.16} />
      {counts.map((n, i) => n > 0 && (
        <rect key={i} x={L + i * step + 0.5} y={base - (n / most) * (base - 34)} width={step - 1} height={(n / most) * (base - 34)} fill={SKY} />
      ))}
      <line x1={L} y1={base} x2={W - R} y2={base} stroke={LINE} />
      {far !== null && (
        <g>
          <line x1={x(far)} y1={base} x2={x(far)} y2={base - 40} stroke={CORAL} strokeWidth={2} />
          <circle cx={x(far)} cy={base - 44} r={5} fill={CORAL} />
          <text x={x(far)} y={base - 56} fill={TEXT} fontSize={12} textAnchor={x(far) > W / 2 ? "end" : "start"}>{tr("client hors norme", "outlier client")}</text>
        </g>
      )}
      <path d={`M${x(typical)} ${base + 3}l5 9h-10z`} fill={AMBER} />
      <text x={L} y={H - 8} fill={MUTED} fontSize={12}>{name(low)}</text>
      <text x={W - R} y={H - 8} fill={MUTED} fontSize={12} textAnchor="end">{name(high)}</text>
    </svg>
  );
}

const FROM = -4;
const TO = 6;

/** The debt ratios as the model reads them, in spreads of the training clients: those it learnt from, then the new ones. */
export function SeenRatios({ batch, label }: { batch: Batch; label: string }): JSX.Element {
  const panel = isNarrow() ? 84 : 100;
  const H = panel * 2 + 30;
  const x = (v: number) => L + ((v - FROM) / (TO - FROM)) * (W - L - R);
  const bins = 40;
  const step = (W - L - R) / bins;
  const rows: [string, number[], string][] = [[tr("ceux de l’entraînement", "those of the training set"), batch.learnt, MUTED], [tr("les nouveaux, tels que le modèle les lit", "the new ones, as the model reads them"), batch.seen, AMBER]];
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {rows.map(([title, values, color], i) => {
        const base = panel * (i + 1);
        const counts = histogram(values, FROM, TO, bins);
        const most = Math.max(...counts);
        return (
          <g key={title}>
            <text x={L} y={base - panel + 14} fill={TEXT} fontSize={12}>{title}</text>
            {counts.map((n, j) => n > 0 && (
              <rect key={j} x={L + j * step + 0.5} y={base - (n / most) * (panel - 24)} width={step - 1} height={(n / most) * (panel - 24)} fill={color} />
            ))}
            <line x1={L} y1={base} x2={W - R} y2={base} stroke={LINE} />
            {/* The mean of the training clients, drawn under each title so as not to cross it. */}
            <line className="mean" x1={x(0)} y1={base - panel + 22} x2={x(0)} y2={base} stroke={TEXT} strokeDasharray="4 4" opacity={0.6} />
          </g>
        );
      })}
      {[-4, -2, 0, 2, 4, 6].map((v) => (
        <text key={v} x={x(v)} y={H - 10} fill={MUTED} fontSize={12} textAnchor={v === FROM ? "start" : v === TO ? "end" : "middle"}>{v > 0 ? `+${v}` : String(v).replace("-", "−")}</text>
      ))}
    </svg>
  );
}
