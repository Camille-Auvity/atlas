import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import Trees from "./Trees";

describe("Trees page", () => {
  test("renders the course heading and an accessible diagram", () => {
    render(<Trees />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("img")).toBeInTheDocument();
  });

  test("changing the max depth recomputes the displayed accuracy", async () => {
    render(<Trees />);
    const before = screen.getByTestId("trees-accuracy").textContent;
    const user = userEvent.setup();
    const depthControl = screen.getByLabelText(/profondeur/i);
    await user.selectOptions(depthControl, "0");
    expect(screen.getByTestId("trees-accuracy").textContent).not.toEqual(before);
  });

  // Regression guard: the demo dataset must not be perfectly separable by a
  // single split. Previously depths 1 through 5 produced the identical tree
  // (100% accuracy either way), so the depth control did nothing past depth
  // 1 — the test accuracy at depth 1 must now genuinely differ from depth 5.
  test("test accuracy genuinely differs between a shallow and a deep tree", async () => {
    render(<Trees />);
    const user = userEvent.setup();
    const depthControl = screen.getByLabelText(/profondeur/i);

    await user.selectOptions(depthControl, "1");
    const atDepth1 = screen.getByTestId("trees-test-accuracy").textContent;

    await user.selectOptions(depthControl, "5");
    const atDepth5 = screen.getByTestId("trees-test-accuracy").textContent;

    expect(atDepth5).not.toEqual(atDepth1);
  });
});
