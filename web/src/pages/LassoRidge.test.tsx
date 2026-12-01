import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import LassoRidge from "./LassoRidge";
import * as bridge from "../engine/bridge";

// jsdom has no real <canvas> 2d context (the optional @napi-rs/canvas peer
// dep that jsdom 31 supports is not installed here), so echarts' real
// CanvasPainter crashes as soon as RegularizationPathChart mounts with
// data. That rendering path is already covered by RegularizationPathChart's
// own tests (which test `buildPathChartOption` rather than mounting the
// component, for the same reason); this page's tests are about wiring, not
// about re-testing echarts, so echarts is mocked here to let the component
// mount without touching its real canvas painter.
vi.mock("echarts", () => ({
  init: () => ({ setOption: vi.fn(), dispose: vi.fn() }),
  getInstanceByDom: () => ({ setOption: vi.fn() }),
}));

describe("LassoRidge page", () => {
  beforeEach(() => {
    // The page calls startEngine() itself on mount (subscribeEngine alone
    // never starts the worker); stub it so no real Worker/Pyodide bootstrap
    // is attempted in jsdom.
    vi.spyOn(bridge, "startEngine").mockResolvedValue(undefined);
    vi.spyOn(bridge, "subscribeEngine").mockImplementation((listener) => {
      listener({ status: "loading", progress: { step: "Chargement", done: 0, total: 1 } });
      return () => {};
    });
    // Default callEngine stub so tests that don't care about the path
    // result (e.g. the CSV-import test) don't exercise the real bridge —
    // which would try to talk to a real Worker in jsdom and reject, now
    // that a rejection surfaces as its own "role=alert" error banner.
    // Tests that care about the actual resolved value override this.
    vi.spyOn(bridge, "callEngine").mockResolvedValue({ alphas: [], coefs: [], mse: [] });
  });

  afterEach(() => {
    // Mocks are re-established per test above; restore between tests so
    // none of them leaks into the next (e.g. a stale callEngine resolution).
    vi.restoreAllMocks();
  });

  it("shows a loading state before the engine is ready", () => {
    render(<LassoRidge />);
    expect(screen.getByText(/Chargement/i)).toBeInTheDocument();
  });

  it("renders the path chart once the engine is ready and a call resolves", async () => {
    vi.spyOn(bridge, "subscribeEngine").mockImplementation((listener) => {
      listener({ status: "ready" });
      return () => {};
    });
    vi.spyOn(bridge, "callEngine").mockResolvedValue({
      alphas: [0.1, 1.0],
      coefs: [[1.0], [0.0]],
      mse: [0.1, 0.2],
    });
    render(<LassoRidge />);
    await waitFor(() => expect(screen.queryByText(/Chargement/i)).not.toBeInTheDocument());
  });

  it("shows an error message for a malformed CSV import, without crashing", async () => {
    vi.spyOn(bridge, "subscribeEngine").mockImplementation((listener) => {
      listener({ status: "ready" });
      return () => {};
    });
    render(<LassoRidge />);
    const file = new File(["a,b\n1,oops\n"], "bad.csv", { type: "text/csv" });
    const input = screen.getByLabelText(/importer/i);
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
  });

  it("shows a cours section citing the methodology doc, with the penalized objectives rendered via KaTeX", () => {
    render(<LassoRidge />);
    // Section heading: resilient to KaTeX's internal DOM (never asserted on
    // directly), just the presence of a "cours" section.
    expect(screen.getByRole("heading", { name: /cours/i })).toBeInTheDocument();
    // Citation line pointing to the authoritative long-form doc, instead of
    // duplicating its content on the page.
    expect(screen.getByText(/docs\/METHODOLOGIE\.md/)).toBeInTheDocument();
    // The two penalized objectives, rendered through KaTeX: assert on
    // KaTeX's own public marker class rather than its generated span tree.
    const renderedFormulas = document.querySelectorAll(".katex");
    expect(renderedFormulas.length).toBeGreaterThanOrEqual(2);
  });
});
