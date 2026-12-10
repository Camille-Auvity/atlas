import { useRef, type JSX, type PointerEvent } from "react";
import type { Point, Stroke } from "../../lib/demos/digits";
import { tr } from "../../lib/i18n";
import { dmath } from "../../lib/dmath";

// A square to trace a digit on, with the mouse, a finger or a pen. The strokes are kept as points,
// their coordinates between 0 and 1: the image the network reads is computed from them.

/** Width of the pen, in hundredths of the side of the square. */
const WIDTH = 7;
/** Points closer than this to the last one add nothing to the stroke. */
const STEP = 0.006;

const path = (stroke: Stroke) => stroke.map(([x, y], i) => `${i ? "L" : "M"}${(x * 100).toFixed(1)} ${(y * 100).toFixed(1)}`).join("") + (stroke.length === 1 ? "h0.01" : "");

export function DrawPad({ strokes, onStart, onTrace, label }: {
  strokes: Stroke[];
  /** The pen touches the square. */
  onStart: (point: Point) => void;
  /** It moves on. */
  onTrace: (point: Point) => void;
  label: string;
}): JSX.Element {
  const last = useRef<Point | null>(null);
  const at = (event: PointerEvent<SVGSVGElement>): Point => {
    const box = event.currentTarget.getBoundingClientRect();
    const within = (v: number) => Math.max(0, Math.min(1, v));
    return [within((event.clientX - box.left) / box.width), within((event.clientY - box.top) / box.height)];
  };
  const lift = () => {
    last.current = null;
  };
  return (
    <svg className="drawpad" viewBox="0 0 100 100" role="img" aria-label={label}
      onPointerDown={(event) => {
        if (event.button > 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        last.current = at(event);
        onStart(last.current);
      }}
      onPointerMove={(event) => {
        const from = last.current;
        if (!from) return;
        const to = at(event);
        if (dmath.hypot(to[0] - from[0], to[1] - from[1]) < STEP) return;
        last.current = to;
        onTrace(to);
      }}
      onPointerUp={lift} onPointerCancel={lift}>
      {strokes.length === 0 && <text x={50} y={52} textAnchor="middle" fontSize={7}>{tr("Tracez ici", "Draw here")}</text>}
      {strokes.map((stroke, i) => <path key={i} d={path(stroke)} strokeWidth={WIDTH} />)}
    </svg>
  );
}
