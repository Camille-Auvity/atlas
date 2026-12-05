import { type JSX } from "react";
import type { Grid } from "../../lib/demos/convolution";
import { AMBER, CORAL, LINE, MINT, MUTED, SKY, TEXT } from "./view";

/** Width of the viewBox of a grid that shares its row with another. */
const HALF = 360;
const PAD = 8;
// The pixels of an image keep their own darkness in both themes: a bright cell stays bright.
const DARK = "#0d1a1d";
const LIGHT = "#f4ecdd";

const written = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ",")).replace("-", "−");

export type Mark = { row: number; column: number; size: number; colour: string };

/** A grid of numbers seen as cells: an image (0 dark, 1 bright), or signed answers in blue and coral. */
export function PixelGrid({ values, signed = false, numbers = false, known, marks = [], width = HALF, cell: largest = 60, scale, label }: {
  values: Grid; signed?: boolean; numbers?: boolean;
  /** How many cells are computed, in reading order; the others are left blank. */
  known?: number;
  marks?: Mark[]; width?: number; cell?: number;
  /** The value drawn with the densest tint, when several grids share it; the largest of this one otherwise. */
  scale?: number;
  label: string;
}): JSX.Element {
  const [rows, columns] = [values.length, values[0].length];
  const cell = Math.min((width - 2 * PAD) / columns, largest);
  const left = (width - cell * columns) / 2;
  const most = scale ?? Math.max(1e-9, ...values.flat().map(Math.abs));
  const size = Math.min(15, cell * 0.38);
  return (
    <svg className="viz" viewBox={`0 0 ${width} ${cell * rows + 2 * PAD}`} role="img" aria-label={label}>
      {values.flatMap((line, r) => line.map((v, c) => {
        const blank = known !== undefined && r * columns + c >= known;
        const [x, y] = [left + c * cell, PAD + r * cell];
        return (
          <g key={`${r}-${c}`} data-cell>
            <rect x={x} y={y} width={cell} height={cell} fill={signed || blank ? "none" : DARK} stroke={LINE} strokeWidth={0.7} />
            {!blank && !signed && v > 0 && <rect x={x + 0.5} y={y + 0.5} width={cell - 1} height={cell - 1} fill={LIGHT} fillOpacity={Math.min(1, v)} />}
            {!blank && signed && v !== 0 && <rect x={x + 0.5} y={y + 0.5} width={cell - 1} height={cell - 1} fill={v > 0 ? SKY : CORAL} fillOpacity={0.12 + (0.5 * Math.abs(v)) / most} />}
            {numbers && (
              <text x={x + cell / 2} y={y + cell / 2 + size * 0.36} fontSize={size} textAnchor="middle" fill={blank ? MUTED : signed ? TEXT : v > 0.5 ? DARK : LIGHT}>
                {blank ? "·" : written(v)}
              </text>
            )}
          </g>
        );
      }))}
      {marks.map((m, i) => (
        <rect key={i} data-mark x={left + m.column * cell + 1.5} y={PAD + m.row * cell + 1.5} width={m.size * cell - 3} height={m.size * cell - 3} rx={3} fill="none" stroke={m.colour} strokeWidth={3} />
      ))}
    </svg>
  );
}

/** Every place of the cross: green where the filter finds it, coral where it passes by. */
export function PlacesGrid({ placed, label }: { placed: boolean[][]; label: string }): JSX.Element {
  const cell = (HALF - 2 * PAD) / placed.length;
  return (
    <svg className="viz" viewBox={`0 0 ${HALF} ${cell * placed.length + 2 * PAD}`} role="img" aria-label={label}>
      {placed.flatMap((line, r) => line.map((found, c) => (
        <rect key={`${r}-${c}`} data-found={found} x={PAD + c * cell + 2} y={PAD + r * cell + 2} width={cell - 4} height={cell - 4} rx={4} fill={found ? MINT : CORAL} fillOpacity={found ? 0.95 : 0.22} />
      )))}
    </svg>
  );
}

/** The cells of the largest padded image, so that the image and its map keep the same scale. */
const WIDEST = 34;
const UNIT = (HALF - 2 * PAD) / WIDEST;

const lines = (side: number, left: number) => Array.from({ length: side + 1 }, (_, i) => `M${left + i * UNIT} ${PAD}v${side * UNIT}M${left} ${PAD + i * UNIT}h${side * UNIT}`).join("");

/** The image and its margin, the first two places of the filter, and the columns it never reaches. */
export function SweepPlot({ image, size, stride, pad, unread, label }: { image: number; size: number; stride: number; pad: number; unread: number; label: string }): JSX.Element {
  const side = image + 2 * pad;
  const left = (HALF - side * UNIT) / 2;
  const box = (column: number, colour: string, dashed?: boolean) => (
    <rect x={left + column * UNIT} y={PAD} width={size * UNIT} height={size * UNIT} fill={colour} fillOpacity={0.18} stroke={colour} strokeWidth={2.4} strokeDasharray={dashed ? "5 4" : undefined} />
  );
  return (
    <svg className="viz" viewBox={`0 0 ${HALF} ${WIDEST * UNIT + 2 * PAD}`} role="img" aria-label={label}>
      <rect data-image x={left + pad * UNIT} y={PAD + pad * UNIT} width={image * UNIT} height={image * UNIT} fill={SKY} fillOpacity={0.2} />
      <path d={lines(side, left)} stroke={LINE} strokeWidth={0.6} fill="none" />
      {unread > 0 && <rect data-unread x={left + (side - unread) * UNIT} y={PAD} width={unread * UNIT} height={side * UNIT} fill={CORAL} fillOpacity={0.4} />}
      {box(0, AMBER)}
      {box(stride, TEXT, true)}
    </svg>
  );
}

/** The map: one cell per place of the filter. */
export function OutputPlot({ side, label }: { side: number; label: string }): JSX.Element {
  const left = (HALF - side * UNIT) / 2;
  return (
    <svg className="viz" viewBox={`0 0 ${HALF} ${WIDEST * UNIT + 2 * PAD}`} role="img" aria-label={label}>
      <rect x={left} y={PAD} width={UNIT} height={UNIT} fill={AMBER} />
      <rect x={left + UNIT} y={PAD} width={UNIT} height={UNIT} fill={TEXT} fillOpacity={0.6} />
      <path d={lines(side, left)} stroke={LINE} strokeWidth={0.8} fill="none" />
    </svg>
  );
}
