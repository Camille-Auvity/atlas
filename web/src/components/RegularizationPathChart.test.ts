import { describe, it, expect } from "vitest";
import { buildPathChartOption } from "./RegularizationPathChart";

describe("buildPathChartOption", () => {
  it("creates one series per feature, including coefficients that are exactly zero", () => {
    const option = buildPathChartOption({
      alphas: [0.1, 1.0, 10.0],
      coefs: [[1.0, 0.0], [0.5, 0.0], [0.0, 0.0]],
      featureNames: ["a", "b"],
      activeAlpha: 1.0,
    });
    expect(option.series).toHaveLength(2);
    expect(option.series[0].data).toEqual([1.0, 0.5, 0.0]);
    expect(option.series[1].data).toEqual([0.0, 0.0, 0.0]);
    expect(option.xAxis.data).toEqual([0.1, 1.0, 10.0]);
  });
});
