import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import Mountain from "./Mountain";

// jsdom draws nothing, so it cannot turn a pointer position into chart units: a click lands where we say
// (x = 0,70 and y = 0,45 of the map, on the 760-unit frame).
vi.mock("../lib/svg", () => ({ svgPoint: () => [534.6, 249.2] }));

const open = (moment = "?moment=atelier") => {
  SVGElement.prototype.setPointerCapture = () => {};
  window.scrollTo = () => {};
  return render(<MemoryRouter initialEntries={[`/montagne-du-gradient${moment}`]}><Mountain /></MemoryRouter>);
};
const slider = (name: string) => screen.getByRole("slider", { name });
const set = (name: string, value: number) => fireEvent.change(slider(name), { target: { value: String(value) } });
/** The layer on show: the lesson stays in the page, hidden, and draws maps of its own. */
const found = (selector: string): Element[] => [...document.querySelectorAll(selector)].filter((e) => !e.closest("[hidden]"));
const first = (selector: string): Element | null => found(selector)[0] ?? null;
const result = () => screen.getByRole("region", { name: "Résultat" });
const part = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("feeling the slope", () => {
  test("opens on a ball with its slope: where the ground climbs, and how hard", () => {
    open();
    expect(screen.getByRole("img", { name: /le relief vu de dessus, la bille et la flèche/i })).toBeInTheDocument();
    expect(within(result()).getByText("Altitude ici")).toBeInTheDocument();
    expect(result()).toHaveTextContent(/Le sol monte vers/);
    expect(first("[data-slope]")).not.toBeNull();
  });

  test("the sliders carry the ball, and the result follows", () => {
    open();
    const before = result().textContent;
    set("Position est–ouest (θ₁)", 0.7);
    expect(screen.getAllByText("0,70").length).toBeGreaterThan(0);
    expect(result().textContent).not.toBe(before);
  });

  test("a click on the map puts the ball there", () => {
    open();
    fireEvent.pointerDown(screen.getByRole("img", { name: /le relief vu de dessus, la bille/i }));
    expect(screen.getByText("0,70", { selector: "output" })).toBeInTheDocument();
    expect(screen.getByText("0,45", { selector: "output" })).toBeInTheDocument();
  });

  test("at the bottom of a basin, the arrow gives way to a ring and the result says it is a minimum", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Une cuvette" }));
    set("Position est–ouest (θ₁)", 0.55);
    set("Position sud–nord (θ₂)", 0.45);
    expect(first("[data-slope]")).toBeNull();
    expect(result()).toHaveTextContent(/un creux. C’est un minimum/);
  });
});

describe("walking down", () => {
  test("starts at step 0, moves with each step, and ends where the slope is nil", () => {
    open();
    part("Descendre");
    expect(found("*").filter((e) => e.children.length === 0 && e.textContent === "pas 0 sur 80")).toHaveLength(1);
    expect(result()).toHaveTextContent(/encore au départ/);
    fireEvent.click(screen.getByRole("button", { name: "Étape suivante" }));
    expect(found("*").filter((e) => e.children.length === 0 && e.textContent === "pas 1 sur 80")).toHaveLength(1);
    for (let i = 0; i < 80; i++) fireEvent.click(screen.getByRole("button", { name: "Étape suivante" }));
    expect(found("*").filter((e) => e.children.length === 0 && e.textContent === "pas 80 sur 80")).toHaveLength(1);
    // From (0,35 ; 0,50) the ball settles in the shallower valley, and the card says so.
    expect(result()).toHaveTextContent(/alors que le point le plus bas du relief est à −0,92/);
  });

  test("another start, on the other side of the ridge, reaches the deepest valley", () => {
    open();
    part("Descendre");
    fireEvent.click(screen.getByText("Changer le départ"));
    set("Départ : est–ouest (θ₁)", 0.7);
    set("Départ : sud–nord (θ₂)", 0.45);
    for (let i = 0; i < 80; i++) fireEvent.click(screen.getByRole("button", { name: "Étape suivante" }));
    expect(result()).toHaveTextContent(/Arrivée au creux le plus profond/);
  });

  test("a step too large for the relief throws the ball to the edge of the map", () => {
    open();
    part("Descendre");
    set("Quel pas de descente η ?", 0.06);
    for (let i = 0; i < 80; i++) fireEvent.click(screen.getByRole("button", { name: "Étape suivante" }));
    expect(result()).not.toHaveTextContent(/Arrivée au creux/);
  });
});

describe("sculpting", () => {
  test("shows a handle for each bump, and a bump added shows up on the map and in the count", () => {
    open();
    part("Sculpter le relief");
    expect(found("[data-bump]")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Ajouter un creux" }));
    expect(found("[data-bump]")).toHaveLength(4);
    expect(result()).toHaveTextContent("4 sur 8");
  });

  test("the last bump stays, and a full map takes no more", () => {
    open();
    part("Sculpter le relief");
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole("button", { name: "Ajouter un sommet" }));
    expect(found("[data-bump]")).toHaveLength(8);
    expect(screen.getByRole("button", { name: "Ajouter un sommet" })).toBeDisabled();
    for (let i = 0; i < 9; i++) fireEvent.click(screen.getByRole("button", { name: "Retirer cette bosse" }));
    expect(found("[data-bump]")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Retirer cette bosse" })).toBeDisabled();
  });

  test("a relief with no basin left says so, and its lowest point is on the edge", () => {
    open();
    part("Sculpter le relief");
    fireEvent.click(screen.getByRole("button", { name: "Creux 1" }));
    set("Hauteur de la bosse (négative : un creux)", 0.8);
    fireEvent.click(screen.getByRole("button", { name: "Creux 2" }));
    set("Hauteur de la bosse (négative : un creux)", 0.8);
    expect(result()).toHaveTextContent(/aucun creux à creuser/);
  });

  test("a bump moved from its sliders changes the lowest point", () => {
    open();
    part("Sculpter le relief");
    const before = result().textContent;
    fireEvent.click(screen.getByText("Position de la bosse, départ et pas"));
    set("Bosse : est–ouest", 0.9);
    expect(result().textContent).not.toBe(before);
  });
});

describe("the terrain in 3D", () => {
  const relief3d = () => screen.getByRole("img", { name: /le relief en 3D/i });
  const toRelief = () => fireEvent.click(screen.getByRole("button", { name: "Relief 3D" }));

  test("opens on the map, and a button swaps it for the terrain in 3D and back", () => {
    open();
    expect(screen.getByRole("button", { name: "Carte" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("img", { name: /le relief en 3D/i })).toBeNull();
    toRelief();
    expect(screen.getByRole("button", { name: "Relief 3D" })).toHaveAttribute("aria-pressed", "true");
    expect(relief3d()).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /le relief vu de dessus/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Carte" }));
    expect(screen.getByRole("img", { name: /le relief vu de dessus/i })).toBeInTheDocument();
  });

  test("shows the ball and its arrow, turns and tilts with two sliders, and has no contour lines to explain", () => {
    open();
    toRelief();
    expect(first("[data-ball]")).not.toBeNull();
    expect(first("[data-slope]")).not.toBeNull();
    const before = first("polygon")!.getAttribute("points");
    set("Tourner la vue", 120);
    expect(first("polygon")!.getAttribute("points")).not.toBe(before);
    set("Incliner la vue", 30);
    expect(screen.getByRole("slider", { name: "Incliner la vue" })).toHaveValue("30");
    expect(found("*").filter((e) => e.textContent === "courbes de niveau")).toHaveLength(0);
  });

  test("the view of the terrain is kept when the map is shown and then the terrain again", () => {
    open();
    toRelief();
    set("Tourner la vue", -75);
    fireEvent.click(screen.getByRole("button", { name: "Carte" }));
    toRelief();
    expect(screen.getByRole("slider", { name: "Tourner la vue" })).toHaveValue("-75");
  });

  test("it is read-only: the ball is moved from the sliders, and the card follows", () => {
    open();
    toRelief();
    const ball = first("[data-ball]")!.getAttribute("cx");
    const before = result().textContent;
    set("Position est–ouest (θ₁)", 0.7);
    expect(first("[data-ball]")!.getAttribute("cx")).not.toBe(ball);
    expect(result().textContent).not.toBe(before);
    expect(screen.getByText(/curseurs/)).toBeInTheDocument();
  });

  test("the descent is walked over the ground, one more stretch of path at each step", () => {
    open();
    part("Descendre");
    toRelief();
    expect(found("[data-path]")).toHaveLength(0);
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole("button", { name: "Étape suivante" }));
    expect(found("[data-path]")).toHaveLength(3);
  });

  test("when sculpting, the 3D terrain shows the change and its lowest point", () => {
    open();
    part("Sculpter le relief");
    toRelief();
    expect(first("[data-low]")).not.toBeNull();
    // A peak added at the centre of the map changes the patches near the centre, wherever they come in the drawing order.
    const drawn = () => [...found("polygon")].map((p) => p.getAttribute("points")).join("|");
    const before = drawn();
    fireEvent.click(screen.getByRole("button", { name: "Ajouter un sommet" }));
    expect(drawn()).not.toBe(before);
  });

  test("a challenge offers it too, over the same relief and descent", () => {
    open("?moment=casser");
    toRelief();
    expect(screen.getByRole("img", { name: /le relief en 3D/i })).toBeInTheDocument();
    expect(found("[data-path]").length).toBeGreaterThan(0);
  });
});

describe("breaking it", () => {
  test("a wrong valley: the start repairs it, from the sliders or by a click on the map", () => {
    open("?moment=casser");
    expect(first(".told")).toHaveTextContent(/creux de gauche/);
    expect(result()).toHaveTextContent(/Pas encore/);
    fireEvent.pointerDown(screen.getByRole("img", { name: /le relief et la descente de 120 pas/i }));
    expect(result()).toHaveTextContent(/Réparé : d’ici/);
  });

  test("a step too large for a narrow valley is repaired by a small one only", () => {
    open("?moment=casser");
    fireEvent.click(screen.getByRole("button", { name: /Un pas trop grand/ }));
    expect(result()).toHaveTextContent(/Pas encore/);
    set("Quel pas de descente η ?", 0.004);
    expect(result()).toHaveTextContent(/Réparé/);
    expect(screen.getByRole("button", { name: /Un pas trop grand.*réparé/ })).toBeInTheDocument();
  });

  test("a step too small for a wide valley is repaired by a larger one", () => {
    open("?moment=casser");
    fireEvent.click(screen.getByRole("button", { name: /Un pas trop petit/ }));
    expect(result()).toHaveTextContent(/trop petit/);
    set("Quel pas de descente η ?", 0.1);
    expect(result()).toHaveTextContent(/Réparé/);
  });
});

describe("going further", () => {
  test("the lesson keeps the gradient of the starting point, and the three flat spots, for those who want them", () => {
    open("");
    fireEvent.click(screen.getByText(/^L’idée en mots simples, le gradient en direct/));
    const more = document.querySelector("details.more[open]") as HTMLElement;
    expect(within(more).getByRole("heading", { name: "Le gradient, en direct" })).toBeInTheDocument();
    expect(within(more).getByRole("table", { name: "Sommet, col, creux" })).toBeInTheDocument();
    expect(within(more).getByText("pente vers l’est")).toBeInTheDocument();
  });
});
