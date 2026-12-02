import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import Regression from "./Regression";

describe("Regression page", () => {
  test("renders the course heading and an accessible diagram", () => {
    render(<Regression />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("img")).toBeInTheDocument();
  });

  test("changing the OLS noise control recomputes the displayed slope estimate", () => {
    render(<Regression />);
    const before = screen.getByTestId("ols-slope").textContent;
    const noiseControl = screen.getByLabelText(/bruit/i);
    fireEvent.change(noiseControl, { target: { value: "1.8" } });
    expect(screen.getByTestId("ols-slope").textContent).not.toEqual(before);
  });

  test("changing the logistic learning-rate control recomputes the displayed coefficients", () => {
    render(<Regression />);
    const before = screen.getByTestId("logistic-slope").textContent;
    const learningRateControl = screen.getByLabelText(/taux d'apprentissage/i);
    fireEvent.change(learningRateControl, { target: { value: "0.01" } });
    expect(screen.getByTestId("logistic-slope").textContent).not.toEqual(before);
  });

  // Regression guard: the logistic demo's default dataset must have genuine
  // class overlap (not the lib's well-separated ±5 clusters), so the
  // displayed test accuracy is a real, sub-100% number — not every slider
  // setting silently reporting a perfect, uninformative 100%.
  test("the default logistic demo accuracy is below 100% (classes genuinely overlap)", () => {
    render(<Regression />);
    const accuracyText = screen.getByTestId("logistic-accuracy").textContent ?? "";
    const accuracy = parseFloat(accuracyText);
    expect(accuracy).toBeLessThan(100);
  });
});
