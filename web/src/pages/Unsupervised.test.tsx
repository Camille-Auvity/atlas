import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import Unsupervised from "./Unsupervised";

describe("Unsupervised page", () => {
  test("renders the course heading and an accessible diagram", () => {
    render(<Unsupervised />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("img")).toBeInTheDocument();
  });

  test("changing the correlation recomputes the displayed explained variance", () => {
    render(<Unsupervised />);
    const before = screen.getByTestId("pca-explained-variance").textContent;
    const correlationControl = screen.getByLabelText(/corrélation/i);
    // Move the range control from its default index down to 0 (correlation 0).
    fireEvent.change(correlationControl, { target: { value: "0" } });
    expect(screen.getByTestId("pca-explained-variance").textContent).not.toEqual(before);
  });

  test("changing k recomputes the displayed WCSS and cluster count", async () => {
    render(<Unsupervised />);
    const before = screen.getByTestId("kmeans-wcss").textContent;
    const user = userEvent.setup();
    const kControl = screen.getByLabelText(/nombre de groupes/i);
    await user.selectOptions(kControl, "2");
    expect(screen.getByTestId("kmeans-wcss").textContent).not.toEqual(before);
    expect(screen.getByTestId("kmeans-k").textContent).toEqual("2");
  });
});
