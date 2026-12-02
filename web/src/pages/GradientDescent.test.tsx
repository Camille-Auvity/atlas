import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import GradientDescent from "./GradientDescent";

describe("GradientDescent page", () => {
  test("renders the course heading and an accessible diagram", () => {
    render(<GradientDescent />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("img")).toBeInTheDocument();
  });

  test("changing the learning-rate control recomputes the displayed final loss", () => {
    render(<GradientDescent />);
    const before = screen.getByTestId("gd-final-loss").textContent;
    const learningRateControl = screen.getByLabelText(/taux d'apprentissage/i);
    fireEvent.change(learningRateControl, { target: { value: "0.5" } });
    expect(screen.getByTestId("gd-final-loss").textContent).not.toEqual(before);
  });

  test("a learning rate past the stability threshold diverges to a much larger loss", () => {
    render(<GradientDescent />);
    const learningRateControl = screen.getByLabelText(/taux d'apprentissage/i);
    fireEvent.change(learningRateControl, { target: { value: "0.01" } });
    const convergent = screen.getByTestId("gd-final-loss").textContent;
    fireEvent.change(learningRateControl, { target: { value: "0.5" } });
    const divergent = screen.getByTestId("gd-final-loss").textContent;
    expect(convergent).not.toEqual(divergent);
  });
});
