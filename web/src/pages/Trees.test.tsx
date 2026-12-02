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
});
