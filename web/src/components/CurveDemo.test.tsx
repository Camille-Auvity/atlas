import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { CurveDemo } from "./CurveDemo";

// jsdom has no SVG geometry: pointer positions are taken as already being in viewBox units.
vi.mock("../lib/svg", () => ({ svgPoint: (_: unknown, e: { clientX: number; clientY: number }) => [e.clientX, e.clientY] }));

const chart = () => screen.getByRole("img", { name: /régression polynomiale/i });
const dots = () => document.querySelectorAll("circle.seen");
const value = (label: RegExp) => screen.getByText(label).querySelector("b")!.textContent;
const setDegree = (d: number) => fireEvent.change(screen.getByRole("slider", { name: /degré/i }), { target: { value: String(d) } });

describe("CurveDemo", () => {
  test("raising the degree lowers the error on the points and ends up too flexible", () => {
    render(<CurveDemo />);
    setDegree(1);
    expect(screen.getByText(/trop rigide/i)).toBeInTheDocument();
    const straight = value(/sur vos points/i);
    setDegree(12);
    expect(screen.getByText(/trop souple/i)).toBeInTheDocument();
    expect(value(/sur vos points/i)).not.toBe(straight);
    // A very small error is said in words, not in exponent notation.
    expect(value(/sur vos points/i)).toBe("< 0,001");
  });

  test("clicking adds a point, dragging one moves it, reset brings the start back", async () => {
    render(<CurveDemo />);
    const start = dots().length;
    const before = value(/sur vos points/i);
    fireEvent.pointerDown(chart(), { clientX: 20, clientY: 20 });
    fireEvent.pointerUp(chart());
    expect(dots()).toHaveLength(start + 1);
    expect(value(/sur vos points/i)).not.toBe(before);

    fireEvent.pointerDown(chart(), { clientX: 20, clientY: 20 });
    fireEvent.pointerMove(chart(), { clientX: 300, clientY: 360 });
    fireEvent.pointerUp(chart());
    expect(dots()).toHaveLength(start + 1);
    const moved = dots()[start];
    expect(Number(moved.getAttribute("cx"))).toBeCloseTo(300);
    expect(Number(moved.getAttribute("cy"))).toBeCloseTo(360);

    await userEvent.setup().click(screen.getByRole("button", { name: /réinitialiser/i }));
    expect(dots()).toHaveLength(start);
    expect(value(/sur vos points/i)).toBe(before);
  });

  test("the unseen points behind the second error can be shown", async () => {
    render(<CurveDemo />);
    expect(document.querySelectorAll("circle.unseen")).toHaveLength(0);
    await userEvent.setup().click(screen.getByRole("button", { name: /montrer les nouveaux points/i }));
    expect(document.querySelectorAll("circle.unseen")).toHaveLength(60);
  });
});
