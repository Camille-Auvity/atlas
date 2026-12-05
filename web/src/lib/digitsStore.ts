import { useEffect, useSyncExternalStore } from "react";
import { course, parseDigits, unpack, type Course, type Digits } from "./demos/digits";

// The digits are fetched once and the network learns them once: leaving the fiche and coming back
// finds it where it was. It learns only while the fiche is on screen.

/** How long the network learns before leaving the page its turn, and how often the page is redrawn, in ms. */
const SLICE = 30;
const REDRAW = 250;

let learnt: Course | null = null;
let failed = false;
let asked = false;
/** Raised each time the digits are handed over, so that an answer fetched earlier is not kept. */
let handed = 0;
let version = 0;
const listeners = new Set<() => void>();

function changed() {
  version++;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** The digits shipped with the site. */
export async function fetchDigits(): Promise<Digits> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/mnist.bin`);
  if (!response.ok) throw new Error(`mnist.bin : ${response.status}`);
  return parseDigits(await unpack(new Uint8Array(await response.arrayBuffer())));
}

async function load() {
  if (asked || learnt) return;
  asked = true;
  const mine = handed;
  try {
    const data = await fetchDigits();
    if (mine === handed) learnt = course(data);
  } catch {
    if (mine === handed) failed = true;
  }
  if (mine === handed) changed();
}

/** Hands over a network and its digits, or forgets them: the tests do without a server this way. */
export function offerDigits(next: Course | null): void {
  handed++;
  learnt = next;
  failed = false;
  asked = false;
  changed();
}

export function retryDigits(): void {
  failed = false;
  asked = false;
  changed();
  void load();
}

/** The network of the digits, fetched on first use and taught a little at a time while the caller is on screen. */
export function useDigits(): { learnt: Course | null; failed: boolean } {
  useSyncExternalStore(subscribe, () => version);
  const current = learnt;

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!current || current.done) return;
    let timer: ReturnType<typeof setTimeout>;
    let told = performance.now();
    const work = () => {
      const until = performance.now() + SLICE;
      do current.step();
      while (!current.done && performance.now() < until);
      if (current.done || performance.now() - told > REDRAW) {
        told = performance.now();
        changed();
      }
      if (!current.done) timer = setTimeout(work, 0);
    };
    timer = setTimeout(work, 0);
    return () => clearTimeout(timer);
  }, [current]);

  return { learnt: current, failed };
}
