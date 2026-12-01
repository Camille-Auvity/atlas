import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { EChartsOption } from "echarts";

export type PathChartData = {
  alphas: number[];
  coefs: number[][];
  featureNames: string[];
  activeAlpha: number;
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

export function RegularizationPathChart(props: PathChartData) {
  const domRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!domRef.current) return;
    const instance = echarts.init(domRef.current);
    return () => {
      instance.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!domRef.current) return;
    const instance = echarts.getInstanceByDom(domRef.current);
    // buildPathChartOption's return type is narrower than EChartsOption
    // (fixed-shape series/xAxis instead of ECharts' T | T[] unions) so
    // callers can index into it directly; it remains a valid EChartsOption.
    instance?.setOption(buildPathChartOption(props) as EChartsOption);
  }, [props]);

  return <div ref={domRef} style={{ width: "100%", height: "400px" }} />;
}
