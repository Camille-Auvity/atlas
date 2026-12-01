// Main-thread side of the in-browser regularization engine: starts the
// Pyodide worker, tracks its loading/ready/error state, and exposes a
// promise-based call() keyed by an incrementing request id.

import type { EngineFn, WorkerIn, WorkerOut } from "./worker";

export interface EngineProgress {
  step: string;
  done: number;
  total: number;
}

type Listener = (state: EngineState) => void;

export type EngineState =
  | { status: "loading"; progress: EngineProgress }
  | { status: "ready" }
  | { status: "error"; message: string };

let worker: Worker | null = null;
let state: EngineState = { status: "loading", progress: { step: "Starting", done: 0, total: 3 } };
const listeners = new Set<Listener>();
const pending = new Map<number, { resolve: (data: unknown) => void; reject: (err: Error) => void }>();
let nextId = 1;
let ready: Promise<void> | null = null;

function setState(s: EngineState) {
  state = s;
  listeners.forEach((l) => l(s));
}

export function startEngine(): Promise<void> {
  if (ready) return ready;
  ready = new Promise((resolve, reject) => {
    worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<WorkerOut>) => {
      const msg = event.data;
      if (msg.type === "progress") {
        setState({ status: "loading", progress: { step: msg.step, done: msg.done, total: msg.total } });
      } else if (msg.type === "ready") {
        setState({ status: "ready" });
        resolve();
      } else if (msg.type === "fatal") {
        setState({ status: "error", message: msg.message });
        reject(new Error(msg.message));
      } else if (msg.type === "result") {
        pending.get(msg.id)?.resolve(msg.data);
        pending.delete(msg.id);
      } else if (msg.type === "error") {
        pending.get(msg.id)?.reject(new Error(msg.message));
        pending.delete(msg.id);
      }
    };
    worker.onerror = (e) => {
      setState({ status: "error", message: e.message || "the engine failed to start" });
      reject(new Error(e.message));
    };
  });
  return ready;
}

export function subscribeEngine(listener: Listener): () => void {
  listeners.add(listener);
  listener(state);
  return () => listeners.delete(listener);
}

export async function callEngine<T>(fn: EngineFn, args: Record<string, unknown>): Promise<T> {
  await startEngine();
  return new Promise<T>((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve: resolve as (data: unknown) => void, reject });
    const msg: WorkerIn = { type: "call", id, fn, args };
    worker!.postMessage(msg);
  });
}
