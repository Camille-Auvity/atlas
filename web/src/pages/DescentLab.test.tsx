import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { LogLines } from "../components/lab/descentCharts";
import DescentLab from "./DescentLab";

// jsdom draws nothing, so it cannot turn a pointer position into chart units: the click lands where we say.
vi.mock("../lib/svg", () => ({ svgPoint: () => [600, 200] }));

describe("moving the starting point", () => {
  test("in the first part, the walk starts again from the new point", () => {
    SVGElement.prototype.setPointerCapture = () => {};
    render(<MemoryRouter><DescentLab /></MemoryRouter>);
    fireEvent.pointerDown(screen.getByRole("img", { name: "La perte selon b et les pas de la descente" }));
    expect(screen.getByText("pas 0 / 30")).toBeInTheDocument();
    expect(screen.queryByText("b après 0 pas")!.nextElementSibling).not.toHaveTextContent("0,000");
  });
});

describe("a level to stay under", () => {
  test("stays on the chart even when every value is far above it", () => {
    const { container } = render(
      <LogLines label="écart" xName="époque" span={2} count={2} goal={0.2} series={[{ name: "run", color: "red", values: [50, 30, 20] }]} />,
    );
    const ticks = [...container.querySelectorAll("text tspan")].map((t) => Number(t.textContent));
    expect(Math.min(...ticks)).toBeLessThanOrEqual(-1);
  });
});
