import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { EChartsOption } from "echarts";

export type PathChartData = {
  alphas: number[];
  coefs: number[][];
  featureNames: string[];
  activeAlpha: number;
  // Per-alpha MSE from compute_path (Task 10c): optional because older
  // callers (and the pure buildPathChartOption tests) don't need it — when
  // present, the component also renders a small error-vs-alpha chart next
  // to the coefficients chart.
  mse?: number[];
};

type PathSeries = {
  name: string;
  type: "line";
  data: number[];
  showSymbol: boolean;
  markLine?: {
    symbol: string;
    label: { formatter: string };
    data: { xAxis: number }[];
  };
};

// Narrower than EChartsOption: series is always an array and xAxis is a
// single category axis with `data`, matching what buildPathChartOption
// actually constructs. This shape is still a valid EChartsOption (see the
// cast where it's passed to `setOption` in RegularizationPathChart below),
// but keeping it precise here lets callers (and the test) index into
// `series[i]` and `xAxis.data` without fighting ECharts' `T | T[]` unions.
export type PathChartOption = {
  xAxis: { type: "category"; name: string; data: number[] };
  yAxis: { type: "value"; name: string };
  series: PathSeries[];
  legend: { data: string[] };
  tooltip: { trigger: "axis" };
};

/**
 * Builds the ECharts option for a regularization path chart: one line series
 * per feature, tracing its coefficient value across alphas, plus a vertical
 * marker at the currently active alpha.
 */
export function buildPathChartOption(data: PathChartData): PathChartOption {
  const { alphas, coefs, featureNames, activeAlpha } = data;

  const series: PathSeries[] = featureNames.map((name, i) => ({
    name,
    type: "line",
    data: coefs.map((row) => row[i]),
    showSymbol: false,
  }));

  if (series.length > 0) {
    series[0] = {
      ...series[0],
      markLine: {
        symbol: "none",
        label: { formatter: "selected alpha" },
        data: [{ xAxis: activeAlpha }],
      },
    };
  }

  return {
    xAxis: {
      type: "category",
      name: "alpha",
      data: alphas,
    },
    yAxis: {
      type: "value",
      name: "coefficient",
    },
    series,
    legend: { data: featureNames },
    tooltip: { trigger: "axis" },
  };
}

/**
 * Builds the ECharts option for an MSE-vs-alpha error curve: a single
 * series tracing `mse` across alphas, plus the same vertical marker at the
 * currently active alpha used by the coefficients chart. Mirrors
 * `buildPathChartOption`'s shape so both charts share rendering code.
 */
export function buildErrorChartOption(data: {
  alphas: number[];
  mse: number[];
  activeAlpha: number;
}): PathChartOption {
  const { alphas, mse, activeAlpha } = data;

  const series: PathSeries[] = [
    {
      name: "MSE",
      type: "line",
      data: mse,
      showSymbol: false,
      markLine: {
        symbol: "none",
        label: { formatter: "selected alpha" },
        data: [{ xAxis: activeAlpha }],
      },
    },
  ];

  return {
    xAxis: {
      type: "category",
      name: "alpha",
      data: alphas,
    },
    yAxis: {
      type: "value",
      name: "mse",
    },
    series,
    legend: { data: ["MSE"] },
    tooltip: { trigger: "axis" },
  };
}

export function RegularizationPathChart(props: PathChartData) {
  const coefRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const hasMse = props.mse !== undefined;

  useEffect(() => {
    if (!coefRef.current) return;
    const instance = echarts.init(coefRef.current);
    return () => {
      instance.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!coefRef.current) return;
    const instance = echarts.getInstanceByDom(coefRef.current);
    // buildPathChartOption's return type is narrower than EChartsOption
    // (fixed-shape series/xAxis instead of ECharts' T | T[] unions) so
    // callers can index into it directly; it remains a valid EChartsOption.
    instance?.setOption(buildPathChartOption(props) as EChartsOption);
  }, [props]);

  // Error chart: only mounted (and its echarts instance only created) when
  // `mse` is actually supplied, so callers that don't pass it (none today,
  // but keeps the component backward-compatible) never pay for a second
  // chart instance.
  useEffect(() => {
    if (!hasMse || !errorRef.current) return;
    const instance = echarts.init(errorRef.current);
    return () => {
      instance.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMse]);

  useEffect(() => {
    if (!hasMse || !errorRef.current || !props.mse) return;
    const instance = echarts.getInstanceByDom(errorRef.current);
    instance?.setOption(
      buildErrorChartOption({
        alphas: props.alphas,
        mse: props.mse,
        activeAlpha: props.activeAlpha,
      }) as EChartsOption,
    );
  }, [hasMse, props.alphas, props.mse, props.activeAlpha]);

  return (
    // Fixed pixel widths on the two chart divs, not percentages: this
    // wrapper is itself a flex item one level down from
    // LassoRidge.tsx's outer flex row (which also holds
    // ConstraintRegionDiagram), and a flex item with no explicit
    // width/flex-basis sizes itself from its children's content — a
    // percentage-width child then has nothing concrete to resolve
    // against, which collapses both the wrapper and its children to a
    // few px. Fixed widths give the wrapper a real content size to report
    // upward, so it (and the charts inside it) render at their intended
    // size instead of collapsing.
    <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", alignItems: "flex-start" }}>
      <div ref={coefRef} style={{ width: "500px", height: "400px" }} />
      {hasMse && (
        <div
          ref={errorRef}
          role="img"
          aria-label="Erreur quadratique moyenne en fonction de alpha"
          style={{ width: "400px", height: "300px" }}
        />
      )}
    </div>
  );
}
