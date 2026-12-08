import { useState } from "react";
import type { Image } from "../../lib/demos/cnn";
import { drawn, type Course, type Point, type Stroke } from "../../lib/demos/digits";

/** What is read: what the reader traces, or an image of the test never shown to the network. */
export type Input = { strokes: Stroke[]; shown: number | null };

/** The image the network is given, and its digit when it is one of the test. */
export function given(learnt: Course | null, input: Input): { image: Image | null; truth: number | null } {
  if (input.shown === null) return { image: drawn(input.strokes), truth: null };
  const example = learnt?.data.test[input.shown % learnt.data.test.length];
  return { image: example?.image ?? null, truth: example?.label ?? null };
}

/** The digit being read, drawn on the square or taken from the test, and the ways to change it. */
export function useReading() {
  const [input, setInput] = useState<Input>({ strokes: [], shown: 0 });
  const [next, setNext] = useState(1);
  const trace = (point: Point) => setInput((now) => ({ shown: null, strokes: [...now.strokes.slice(0, -1), [...(now.strokes.at(-1) ?? []), point]] }));
  const start = (point: Point) => setInput((now) => ({ shown: null, strokes: [...(now.shown === null ? now.strokes : []), [point]] }));
  const clear = () => setInput({ strokes: [], shown: null });
  const another = () => { setInput({ strokes: [], shown: next }); setNext(next + 1); };
  return { input, trace, start, clear, another };
}
