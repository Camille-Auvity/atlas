/// <reference lib="webworker" />
// In-browser engine: runs the regularization engine (fit_ridge/fit_lasso/
// compute_path) with Pyodide in a web worker, so fitting never freezes
// the page. No FastAPI, no HTTP emulation — just a direct
// {fn, args} -> result RPC over engine.regularization.browser.handle.

const PYODIDE_VERSION = "0.26.4";
const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
// Only numpy: the browser never needs scipy/pandas/scikit-learn.
const PYODIDE_PACKAGES = ["numpy"];

export type EngineFn = "ridge" | "lasso" | "path";

export type WorkerIn = { type: "call"; id: number; fn: EngineFn; args: Record<string, unknown> };

export type WorkerOut =
  | { type: "progress"; step: string; done: number; total: number }
  | { type: "ready" }
  | { type: "fatal"; message: string }
  | { type: "result"; id: number; data: unknown }
  | { type: "error"; id: number; message: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Pyodide = any;

const post = (msg: WorkerOut) => (self as unknown as Worker).postMessage(msg);
let pyodide: Pyodide = null;
// One Python runtime: calls are served one after another, never concurrently.
let queue: Promise<unknown> = Promise.resolve();

async function init() {
  const total = 3;
  post({ type: "progress", step: "Loading Python (WebAssembly)", done: 0, total });
  const { loadPyodide } = await import(/* @vite-ignore */ `${PYODIDE_URL}pyodide.mjs`);
  pyodide = await loadPyodide({ indexURL: PYODIDE_URL });

  post({ type: "progress", step: "Loading numpy", done: 1, total });
  await pyodide.loadPackage(PYODIDE_PACKAGES);

  post({ type: "progress", step: "Loading the regularization engine", done: 2, total });
  const zipResponse = await fetch(`${import.meta.env.BASE_URL}engine/regularization.zip`);
  // `response.ok` alone isn't enough: Vite's dev server answers a missing
  // static asset with a 200 and its `index.html` fallback body (SPA
  // fallback), not a 404 — so also reject an HTML body where a zip is
  // expected, or unpackArchive would otherwise choke on it cryptically.
  const zipContentType = zipResponse.headers.get("content-type") ?? "";
  if (!zipResponse.ok || zipContentType.includes("html")) {
    throw new Error("regularization.zip introuvable — lancer scripts/bundle_engine.py");
  }
  const code = await zipResponse.arrayBuffer();
  pyodide.unpackArchive(code, "zip", { extractDir: "/home/pyodide/regularization" });

  await pyodide.runPythonAsync(`
import sys
sys.path.insert(0, "/home/pyodide/regularization")
from engine.regularization import browser
`);
  post({ type: "ready" });
}

async function handleCall(id: number, fn: EngineFn, args: Record<string, unknown>) {
  try {
    pyodide.globals.set("_fn", fn);
    pyodide.globals.set("_args_json", JSON.stringify(args));
    const resultJson = await pyodide.runPythonAsync("browser.handle(_fn, _args_json)");
    post({ type: "result", id, data: JSON.parse(resultJson) });
  } catch (e) {
    post({ type: "error", id, message: String((e as Error).message ?? e) });
  }
}

self.onmessage = (event: MessageEvent<WorkerIn>) => {
  const msg = event.data;
  if (msg.type === "call") {
    queue = queue.then(() => handleCall(msg.id, msg.fn, msg.args));
  }
};

init().catch((e) => post({ type: "fatal", message: String((e as Error).message ?? e) }));
