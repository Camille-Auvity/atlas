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
});
