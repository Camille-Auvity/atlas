import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { MountainDemo } from "./MountainDemo";

// jsdom has no SVG geometry: a click lands where we say, here on the right-hand side of the ridge (x = 0,70 ; y = 0,45).
const where = vi.hoisted(() => ({ at: [534.6, 249.2] as [number, number] }));
vi.mock("../lib/svg", () => ({ svgPoint: () => where.at }));

const chart = () => screen.getByRole("img", { name: /deux vallées vues de dessus/i });

describe("MountainDemo", () => {
  test("from its first start the ball stops in the shallower valley, and says so", () => {
    render(<MountainDemo />);
    expect(screen.getByText(/creux le moins profond/i)).toBeInTheDocument();
    expect(screen.getByText("−0,61")).toBeInTheDocument();
    expect(screen.getByText("−0,92")).toBeInTheDocument();
  });

  test("a start across the ridge reaches the deepest valley, and the reset gives the first start back", () => {
    SVGElement.prototype.setPointerCapture = () => {};
    render(<MountainDemo />);
    fireEvent.pointerDown(chart());
    expect(screen.getByText(/Arrivée dans le creux le plus profond/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Réinitialiser" }));
    expect(screen.getByText(/creux le moins profond/i)).toBeInTheDocument();
  });
});
