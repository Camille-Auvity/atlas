import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import App from "../../App";
import { course, parseDigits } from "../../lib/demos/digits";
import { offerDigits } from "../../lib/digitsStore";
import { chartWidth } from "./frame";
import { cx, dataX, VIEW } from "./view";

// The digits are handed over already learnt, from a handful of them: only the width of the charts matters here.
const digits = parseDigits(gunzipSync(readFileSync("public/data/mnist.bin")));
const taught = course({ train: digits.train.slice(0, 200), test: digits.test.slice(0, 100) });
taught.finish();
offerDigits(taught);

/** A screen whose width can cross the phone breakpoint during a test. */
function screenOf(narrow: boolean) {
  const listeners = new Set<() => void>();
  const list = {
    matches: narrow,
    addEventListener: (_: string, f: () => void) => listeners.add(f),
    removeEventListener: (_: string, f: () => void) => listeners.delete(f),
  };
  vi.stubGlobal("matchMedia", () => list);
  vi.stubGlobal("scrollTo", () => {}); // The app scrolls to the top on navigation; jsdom only complains about it.
  return (next: boolean) => act(() => { list.matches = next; listeners.forEach((f) => f()); });
}

// The tree diagram is the exception: it keeps its wide frame and scrolls sideways.
const widths = () => [...document.querySelectorAll("svg.viz")].filter((svg) => !svg.closest(".tree-scroll"))
  .map((svg) => Number(svg.getAttribute("viewBox")!.split(" ")[2]));
const open = async (route: string) => {
  render(<MemoryRouter initialEntries={[route]}><App /></MemoryRouter>);
  await screen.findByRole("heading", { level: 1 }, { timeout: 20000 });
};

afterEach(() => vi.unstubAllGlobals());

describe("charts on a phone", () => {
  test.each([
    "/qu-est-ce-qu-un-modele", "/train-test", "/biais-variance", "/validation-croisee", "/mise-a-l-echelle", "/encodage-categories", "/fonctions-de-perte", "/k-plus-proches-voisins", "/bayes-naif", "/svm", "/softmax", "/frontieres-de-decision", "/classification-hierarchique", "/dbscan", "/t-sne", "/umap", "/regression-lineaire", "/regression-logistique", "/precision-rappel", "/courbe-roc", "/autoencodeur",
    "/regression-polynomiale", "/regression-quantile", "/regression-poisson", "/analyse-discriminante", "/extra-trees", "/isolation-forest", "/detection-anomalies", "/gradient-boosting", "/svm-noyau", "/processus-gaussien", "/clustering-spectral", "/nmf", "/arbre-de-decision", "/bagging", "/foret-aleatoire", "/boosting", "/ridge", "/lasso", "/elastic-net",
    "/descente-de-gradient", "/montagne-du-gradient", "/optimiseurs", "/fonctions-activation", "/retropropagation", "/perceptron", "/neurone", "/propagation-avant", "/convolution", "/reseaux-convolutifs", "/plongements-de-mots", "/attention", "/chiffre-dessine", "/reseau-de-neurones", "/acp", "/k-means", "/melanges-gaussiens", "/detection-de-regimes",
  ])("%s is drawn on a narrow frame", async (route) => {
    screenOf(true);
    await open(route);
    const drawn = widths();
    expect(drawn.length).toBeGreaterThan(0);
    // "At most": map crops keep only the inside of the frame.
    expect(drawn.filter((w) => w > 360)).toEqual([]);
  }, 30000);

  test("the plane of the neighbours is no taller than its square on a phone", async () => {
    screenOf(true);
    await open("/k-plus-proches-voisins");
    const [, , width, height] = screen.getByRole("img", { name: /les voisins du nouveau client/ }).getAttribute("viewBox")!.split(" ").map(Number);
    expect(height).toBeLessThan(width);
  }, 30000);

  test("the two ends of the evidence chart are named briefly enough not to collide on a phone", async () => {
    screenOf(true);
    await open("/bayes-naif");
    expect(screen.getByText("← bonne")).toBeInTheDocument();
    expect(screen.getByText("mauvaise →")).toBeInTheDocument();
  }, 30000);

  test("turning the phone redraws the charts, and pointer positions follow", async () => {
    const turn = screenOf(true);
    await open("/acp");
    expect(Math.max(...widths())).toBe(360);
    expect(dataX(cx(0.5))).toBeCloseTo(0.5);
    expect(cx(1.08)).toBe(360 - VIEW.r);
    turn(false);
    expect(Math.max(...widths())).toBe(760);
    expect(chartWidth).toBe(760);
    expect(cx(1.08)).toBe(760 - VIEW.r);
  }, 30000);
});
