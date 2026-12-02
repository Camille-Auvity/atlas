import { describe, it, expect } from "vitest";
import { buildPathChartOption, buildErrorChartOption } from "./RegularizationPathChart";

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

describe("buildErrorChartOption", () => {
  it("creates a single MSE series with a marker at the active alpha index", () => {
    const option = buildErrorChartOption({
      alphas: [0.1, 1.0, 10.0],
      mse: [5.2, 1.8, 9.4],
      activeAlpha: 1,
    });
    expect(option.series).toHaveLength(1);
    expect(option.series[0].name).toBe("MSE");
    expect(option.series[0].data).toEqual([5.2, 1.8, 9.4]);
    expect(option.series[0].markLine?.data).toEqual([{ xAxis: 1 }]);
    expect(option.xAxis.data).toEqual([0.1, 1.0, 10.0]);
  });

  it("does not flatten or zero out varying mse values", () => {
    const option = buildErrorChartOption({
      alphas: [0.1, 1.0, 10.0],
      mse: [2.0, 7.5, 3.0],
      activeAlpha: 0,
    });
    const data = option.series[0].data;
    expect(new Set(data).size).toBeGreaterThan(1);
    expect(data.some((v) => v !== 0)).toBe(true);
  });
});
