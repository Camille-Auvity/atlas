import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { Curves } from "./Curves";
import { LogLines } from "./descentCharts";
import { Legend } from "./lossCharts";
import { SemiLog } from "./SemiLog";

const dashes = (container: HTMLElement) => [...container.querySelectorAll("polyline")].map((p) => p.getAttribute("stroke-dasharray"));

describe("lines drawn in one chart differ by more than their colour", () => {
  test("Curves", () => {
    const { container } = render(<Curves xs={[1, 2, 3]} xName="x" label="c" format={String}
      lines={[1, 2, 3].map((k) => ({ name: `l${k}`, color: `var(--c${k})`, values: [k, k + 1, k + 2] }))} />);
    expect(new Set(dashes(container)).size).toBe(3);
  });

  test("a chart with one line keeps it solid", () => {
    const { container } = render(<Curves xs={[1, 2, 3]} xName="x" label="c" format={String} lines={[{ name: "a", color: "red", values: [1, 2, 3] }]} />);
    expect(dashes(container)).toEqual([null]);
  });

  test("SemiLog", () => {
    const { container } = render(<SemiLog degrees={[1, 2, 3]} selected={2} label="s"
      series={[{ name: "a", color: "red", values: [1, 2, 3] }, { name: "b", color: "blue", values: [2, 3, 4] }]} />);
    expect(new Set(dashes(container)).size).toBe(2);
  });

  test("LogLines", () => {
    const { container } = render(<LogLines xName="x" label="l" span={2}
      series={[1, 2, 3].map((k) => ({ name: `l${k}`, color: `var(--c${k})`, values: [k, k * 2, k * 4] }))} />);
    expect(new Set(dashes(container)).size).toBe(3);
  });

  test("a legend swatch carries the pattern of its line", () => {
    const { container } = render(<Legend entries={[["red", "a"], ["blue", "b", "dashed"], ["green", "c", "dotted"]]} />);
    expect([...container.querySelectorAll("i")].map((i) => i.className)).toEqual(["", "dashed", "dotted"]);
  });
});
