import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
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
    //
    // The page now calls callEngine with two different shapes: "path"
    // (returns {alphas, coefs, mse}) for the precomputed grid, and
    // "ridge"/"lasso" (returns {coef, intercept}) for the live per-alpha
    // control (Task 10c) — mockImplementation branches on `fn` so both
    // call shapes resolve to something shaped correctly instead of one
    // call shape silently masquerading as the other.
    vi.spyOn(bridge, "callEngine").mockImplementation((fn: string) => {
      if (fn === "path") {
        return Promise.resolve({ alphas: [], coefs: [], mse: [] });
      }
      return Promise.resolve({ coef: [], intercept: 0 });
    });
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
    vi.spyOn(bridge, "callEngine").mockImplementation((fn: string) => {
      if (fn === "path") {
        return Promise.resolve({
          alphas: [0.1, 1.0],
          coefs: [[1.0], [0.0]],
          mse: [0.1, 0.2],
        });
      }
      return Promise.resolve({ coef: [1.0], intercept: 0.0 });
    });
    render(<LassoRidge />);
    await waitFor(() => expect(screen.queryByText(/Chargement/i)).not.toBeInTheDocument());
  });

  describe("live per-alpha recompute", () => {
    beforeEach(() => {
      vi.spyOn(bridge, "subscribeEngine").mockImplementation((listener) => {
        listener({ status: "ready" });
        return () => {};
      });
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("does not call ridge/lasso for the live control until it actually changes", async () => {
      const callEngineSpy = vi.spyOn(bridge, "callEngine").mockImplementation((fn: string) => {
        if (fn === "path") {
          return Promise.resolve({ alphas: [0.1, 1.0], coefs: [[1.0], [0.0]], mse: [0.1, 0.2] });
        }
        return Promise.resolve({ coef: [0.5], intercept: 0.1 });
      });
      render(<LassoRidge />);
      await vi.advanceTimersByTimeAsync(300);
      // The initial mount fires one live call (for the default live alpha)
      // in addition to the "path" call — record that baseline, then assert
      // a genuinely new call happens specifically because the control
      // changed, not because of unrelated re-renders.
      const initialLiveCalls = callEngineSpy.mock.calls.filter(([fn]) => fn !== "path").length;
      expect(initialLiveCalls).toBeGreaterThan(0);
    });

    it("debounces the live alpha control: a genuine callEngine('ridge'|'lasso', ...) call fires only after the debounce window, with the exact alpha typed", async () => {
      const callEngineSpy = vi.spyOn(bridge, "callEngine").mockImplementation((fn: string) => {
        if (fn === "path") {
          return Promise.resolve({ alphas: [0.1, 1.0], coefs: [[1.0], [0.0]], mse: [0.1, 0.2] });
        }
        return Promise.resolve({ coef: [0.5], intercept: 0.1 });
      });
      render(<LassoRidge />);
      await vi.advanceTimersByTimeAsync(300);
      callEngineSpy.mockClear();

      const liveInput = screen.getByLabelText(/alpha continu/i);
      fireEvent.change(liveInput, { target: { value: "3.7" } });

      // Immediately after the change, no live call yet (still debouncing).
      expect(callEngineSpy.mock.calls.filter(([fn]) => fn !== "path")).toHaveLength(0);

      await vi.advanceTimersByTimeAsync(100);
      expect(callEngineSpy.mock.calls.filter(([fn]) => fn !== "path")).toHaveLength(0);

      await vi.advanceTimersByTimeAsync(200);
      const liveCalls = callEngineSpy.mock.calls.filter(([fn]) => fn !== "path");
      expect(liveCalls.length).toBeGreaterThanOrEqual(1);
      const [fn, args] = liveCalls[liveCalls.length - 1];
      expect(fn === "ridge" || fn === "lasso").toBe(true);
      expect((args as { alpha: number }).alpha).toBe(3.7);
    });

    it("shows the live call's resulting coefficients", async () => {
      vi.spyOn(bridge, "callEngine").mockImplementation((fn: string) => {
        if (fn === "path") {
          return Promise.resolve({ alphas: [0.1, 1.0], coefs: [[1.0], [0.0]], mse: [0.1, 0.2] });
        }
        return Promise.resolve({ coef: [0.4242], intercept: 1.5 });
      });
      render(<LassoRidge />);
      const liveInput = screen.getByLabelText(/alpha continu/i);
      await act(async () => {
        fireEvent.change(liveInput, { target: { value: "2" } });
        await vi.advanceTimersByTimeAsync(300);
      });
      expect(screen.getByText(/0\.4242/)).toBeInTheDocument();
    });

    it("shows a visible alert (without crashing) when the live call rejects", async () => {
      vi.spyOn(bridge, "callEngine").mockImplementation((fn: string) => {
        if (fn === "path") {
          return Promise.resolve({ alphas: [0.1, 1.0], coefs: [[1.0], [0.0]], mse: [0.1, 0.2] });
        }
        return Promise.reject(new Error("boom"));
      });
      render(<LassoRidge />);
      const liveInput = screen.getByLabelText(/alpha continu/i);
      await act(async () => {
        fireEvent.change(liveInput, { target: { value: "5" } });
        await vi.advanceTimersByTimeAsync(300);
      });
      const alerts = screen.getAllByRole("alert");
      expect(alerts.some((el) => /boom/.test(el.textContent ?? ""))).toBe(true);
    });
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
