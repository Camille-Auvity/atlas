import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { Slider } from "./Controls";

describe("a slider read by a screen reader", () => {
  test("announces the value that is displayed, not the position of the handle", () => {
    // A slider that walks a list of values has the number of the value under its handle, not the value.
    const steps = ["0,01", "0,1", "1", "10"];
    const { rerender } = render(<Slider question="Taille du pas" value={2} output={steps[2]} min={0} max={3} onChange={() => {}} />);
    expect(screen.getByRole("slider", { name: "Taille du pas" })).toHaveAttribute("aria-valuetext", "1");
    rerender(<Slider question="Taille du pas" value={3} output={steps[3]} min={0} max={3} onChange={() => {}} />);
    expect(screen.getByRole("slider", { name: "Taille du pas" })).toHaveAttribute("aria-valuetext", "10");
  });

  test("reads a displayed value that is more than text, with its unit", () => {
    render(<Slider question="Tourner la vue" value={30} output={<span>30<small> °</small></span>} min={0} max={90} onChange={() => {}} />);
    expect(screen.getByRole("slider", { name: "Tourner la vue" })).toHaveAttribute("aria-valuetext", "30 °");
  });
});
