import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import Pipeline from "./Pipeline";

describe("Pipeline page", () => {
  test("renders the course heading and an accessible diagram", () => {
    render(<Pipeline />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("img")).toBeInTheDocument();
  });

  test("changing the polynomial degree recomputes the displayed test error", async () => {
    render(<Pipeline />);
    const before = screen.getByTestId("test-mse").textContent;
    const user = userEvent.setup();
    const degreeControl = screen.getByLabelText(/degré/i);
    await user.selectOptions(degreeControl, "9");
    expect(screen.getByTestId("test-mse").textContent).not.toEqual(before);
  });
});
