import type { JSX } from "react";
import {
  CATEGORIES, columnsOf, MEANS, RARE, shifted, TRAIN_ROWS,
  type Order, type Scheme, type Trial,
} from "../../lib/demos/encoding";
import { euros, hood } from "../../lib/challenges/encoding";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { chartWidth as W, isNarrow } from "./frame";
import { AMBER, CORAL, LINE, MINT, MUTED, SKY, TEXT } from "./view";

// What a model is told of a neighbourhood: its price chart, the columns it is written as, and
// how well a neighbourhood with few sales is known.

const L = 44;
const R = 14;

/** A column of the design table, named for the reader: a neighborhood, the intercept, or the code. */
const column = (name: string): string =>
  name === "constante" ? tr("constante", "intercept") : name === "code du quartier" ? tr("code du quartier", "neighborhood code") : hood(name);

/** A sale's place across its neighbourhood's slot, from -0.5 to 0.5, spread without a random draw. */
const spread = (i: number) => ((i * 37) % 100) / 100 - 0.5;

/** The name of a neighbourhood, shortened on a phone where six names do not fit side by side. */
const short = (name: string) => (isNarrow() ? hood(name).split(" ")[0] : hood(name));

/**
 * The training sales of each neighbourhood, the price the model gives it, and its true mean.
 * With a number per neighbourhood the slots follow the codes, so a straight line can be seen to miss.
 */
export function NeighbourhoodPrices({ result, scheme, order, label }: { result: Trial; scheme: Scheme; order: Order; label: string }): JSX.Element {
  const H = isNarrow() ? 250 : 300;
  const base = H - 34;
  const top = 14;
  const price = (v: number) => base - (v / 700) * (base - top);
  const slot = (W - L - R) / CATEGORIES.length;
  const codes = scheme === "codes";
  const place = (cat: number) => (codes ? columnsOf("codes", order).row(cat)[1] : cat);
  const x = (cat: number) => L + (place(cat) + 0.5) * slot;
  const ordered = [...CATEGORIES.keys()].sort((a, b) => place(a) - place(b));
  const first = ordered[0];
  const last = ordered[ordered.length - 1];
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {[0, 200, 400, 600].map((v) => (
        <g key={v}>
          <line x1={L} y1={price(v)} x2={W - R} y2={price(v)} stroke={LINE} opacity={v === 0 ? 1 : 0.5} />
          <text x={L - 6} y={price(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{v}</text>
        </g>
      ))}
      <text x={L - 6} y={top - 2} fill={MUTED} fontSize={12} textAnchor="end">{tr("k€", "€k")}</text>
      {TRAIN_ROWS.map((r, i) => (
        <circle key={i} cx={x(r.cat) + spread(i) * slot * 0.7} cy={price(r.price)} r={2.4} fill={SKY} opacity={0.55} />
      ))}
      {ordered.map((cat) => (
        <g key={cat}>
          <path d={`M${x(cat) - 11} ${price(MEANS[cat])}h22`} stroke={MINT} strokeWidth={2} />
          <text x={x(cat)} y={H - 10} fill={TEXT} fontSize={isNarrow() ? 11 : 12} textAnchor="middle">{short(CATEGORIES[cat])}</text>
          {codes && <text x={x(cat)} y={H - 24} fill={MUTED} fontSize={11} textAnchor="middle">{place(cat)}</text>}
        </g>
      ))}
      {codes && <path d={`M${x(first)} ${price(result.predicted[first])}L${x(last)} ${price(result.predicted[last])}`} stroke={CORAL} strokeWidth={2} />}
      {ordered.map((cat) => (
        <circle key={cat} cx={x(cat)} cy={price(result.predicted[cat])} r={5} fill={CORAL} />
      ))}
    </svg>
  );
}

/** The columns of each neighbourhood, as the model receives them, and the coefficients it fitted on them. */
export function DesignTable({ result, scheme, order, move, label }: { result: Trial; scheme: Scheme; order: Order; move: number; label: string }): JSX.Element {
  const cols = columnsOf(scheme, order);
  const other = scheme === "trap" && move !== 0 ? shifted(result.beta, move) : null;
  const coefficients = (values: number[]) => values.map((b, j) => <td key={j}>{num(b, 0)}</td>);
  return (
    <div className="hand flat">
      <table className="fit design" aria-label={label}>
        <thead>
          <tr>
            <th scope="col">{tr("Quartier", "Neighborhood")}</th>
            {cols.names.map((name) => <th key={name} scope="col">{column(name)}</th>)}
            <th scope="col">{tr("prix donné", "price given")}</th>
          </tr>
        </thead>
        <tbody>
          {CATEGORIES.map((name, k) => (
            <tr key={name}>
              <th scope="row">{hood(name)}</th>
              {cols.row(k).map((v, j) => <td key={j}>{v}</td>)}
              <td>{euros(result.predicted[k])}</td>
            </tr>
          ))}
          <tr className="coef"><th scope="row">coefficients</th>{coefficients(result.beta)}<td /></tr>
          {other && <tr className="coef"><th scope="row">{tr(`autres coefficients (constante + ${num(move, 0)})`, `other coefficients (intercept + ${num(move, 0)})`)}</th>{coefficients(other)}<td /></tr>}
        </tbody>
      </table>
    </div>
  );
}

const FROM = 250;
const TO = 750;

/** Thirty estimates of the price of the rare neighbourhood, each from other sales, against its true mean. */
export function RareStrip({ estimates, label }: { estimates: number[]; label: string }): JSX.Element {
  const H = isNarrow() ? 150 : 170;
  const base = H - 34;
  const x = (v: number) => L + ((v - FROM) / (TO - FROM)) * (W - L - R);
  const centre = estimates.reduce((a, b) => a + b, 0) / estimates.length;
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <line x1={L} y1={base} x2={W - R} y2={base} stroke={LINE} />
      <line x1={x(MEANS[RARE])} y1={12} x2={x(MEANS[RARE])} y2={base} stroke={MINT} strokeWidth={2} />
      <text x={x(MEANS[RARE]) + 6} y={22} fill={TEXT} fontSize={12}>{tr("prix réel du quartier", "true price of the neighborhood")}</text>
      {estimates.map((v, i) => (
        <circle key={i} cx={x(Math.min(TO, Math.max(FROM, v)))} cy={base - 16 - ((i * 7) % 10) * 8} r={4} fill={SKY} opacity={0.75} />
      ))}
      <path d={`M${x(centre)} ${base + 3}l5 9h-10z`} fill={AMBER} />
      {[300, 400, 500, 600, 700].map((v) => (
        <text key={v} x={x(v)} y={H - 6} fill={MUTED} fontSize={12} textAnchor="middle">{v}</text>
      ))}
      <text x={L - 6} y={H - 6} fill={MUTED} fontSize={12} textAnchor="end">{tr("k€", "€k")}</text>
      <path d={`M${x(centre)} ${base - 8 * 10 - 16}V${base}`} stroke={AMBER} strokeDasharray="4 4" opacity={0.7} fill="none" />
    </svg>
  );
}
