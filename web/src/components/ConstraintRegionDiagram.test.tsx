import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ConstraintRegionDiagram } from "./ConstraintRegionDiagram";

describe("ConstraintRegionDiagram", () => {
  it("shows a diamond for lasso and no circle", () => {
    render(<ConstraintRegionDiagram method="lasso" />);
    expect(screen.getByTestId("constraint-diamond")).toBeInTheDocument();
    expect(screen.queryByTestId("constraint-circle")).not.toBeInTheDocument();
  });

  it("shows a circle for ridge and no diamond", () => {
    render(<ConstraintRegionDiagram method="ridge" />);
    expect(screen.getByTestId("constraint-circle")).toBeInTheDocument();
    expect(screen.queryByTestId("constraint-diamond")).not.toBeInTheDocument();
  });
});
