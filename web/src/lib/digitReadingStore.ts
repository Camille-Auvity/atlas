import { useEffect, useSyncExternalStore } from "react";
import { readDigits, type DigitReading } from "./demos/confusion";
import { fetchDigits } from "./digitsStore";

// The digits are fetched and read once; leaving the confusion fiche and coming back finds them there.

let reading: DigitReading | null = null;
let failed = false;
let asked = false;
/** Raised each time a reading is handed over, so that an answer fetched earlier is not kept. */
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

async function load() {
  if (asked || reading) return;
  asked = true;
  const mine = handed;
  try {
    const read = readDigits(await fetchDigits());
    if (mine === handed) reading = read;
  } catch {
    if (mine === handed) failed = true;
  }
  if (mine === handed) changed();
}

/** Hands over a reading, or forgets it: the tests do without a server this way. */
export function offerReading(next: DigitReading | null): void {
  handed++;
  reading = next;
  failed = false;
  asked = false;
  changed();
}

export function retryReading(): void {
  failed = false;
  asked = false;
  changed();
  void load();
}

/** The digits and the matrix of their reading, fetched on first use. */
export function useDigitReading(): { digits: DigitReading | null; failed: boolean } {
  useSyncExternalStore(subscribe, () => version);
  useEffect(() => {
    void load();
  }, []);
  return { digits: reading, failed };
}
