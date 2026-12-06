import { useEffect, useRef, useSyncExternalStore } from "react";
import * as echarts from "echarts";
import type { EChartsOption } from "echarts";
import { resolveColours } from "../lib/colours";
import { tr } from "../lib/i18n";

// ECharts renders to <canvas>, which cannot resolve CSS custom properties:
// `resolveColours` turns these into the current theme's values before drawing.
const CHART_INK = "var(--muted)";
const CHART_RULE = "var(--line)";
const CHART_LINES = ["var(--coral)", "var(--mint)", "var(--amber)", "var(--sky)", "var(--pink)"];
const CHART_MARK = "var(--text)";
const CHART_FONT_DATA = "'IBM Plex Mono', ui-monospace, monospace";

const inThemeOf = (element: Element, option: PathChartOption) => {
  const style = getComputedStyle(element);
  return resolveColours(option, (name) => style.getPropertyValue(name).trim()) as EChartsOption;
};

/** The appearance painted on the page, so that the canvas is redrawn when it changes. */
function watchAppearance(changed: () => void) {
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme", "data-palette"] });
  return () => observer.disconnect();
}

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
  lineStyle?: { width: number; color?: string };
  // Isobath convention: each line carries its own name at its right-hand
  // end (a depth sounding on its contour), not a top legend chip — read
  // the direction contract's "contour/isobath lines, not a stock line
  // chart" requirement for why.
  endLabel?: { show: boolean; formatter: string; color: string; fontFamily: string; fontSize: number };
  // Two lines whose values converge near the right edge would otherwise
  // stack their endLabels into illegible overlapping text — ECharts' own
  // overlap resolver nudges them apart vertically instead of us hand-rolling
  // collision detection.
  labelLayout?: { moveOverlap: "shiftY" };
  // A graduated depth-tint band under each line (Prussian-blue, increasing
  // opacity for the lower-valued/"deeper" lines) — the contract's
  // "depth tints doing real magnitude-encoding work" line.
  areaStyle?: { color: string; opacity: number };
  markLine?: {
    symbol: string;
    label: { formatter: string; color: string; fontFamily: string };
    lineStyle: { color: string; width: number };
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
  backgroundColor?: string;
  color?: string[];
  textStyle?: { fontFamily: string; color: string };
  grid?: { left: number; right: number; top: number; bottom: number };
  xAxis: {
    type: "category";
    name: string;
    data: number[];
    axisLine?: { lineStyle: { color: string } };
    axisLabel?: { fontFamily: string; color: string };
    splitLine?: { show: boolean; lineStyle: { color: string } };
  };
  yAxis: {
    type: "value";
    name: string;
    axisLine?: { lineStyle: { color: string } };
    axisLabel?: { fontFamily: string; color: string };
    splitLine?: { show: boolean; lineStyle: { color: string } };
  };
  series: PathSeries[];
  // No legend: each series is labeled on its own line (endLabel above), the
  // way a chart labels an isobath directly rather than via a swatch key.
  legend?: { data: string[]; textStyle?: { fontFamily: string; color: string }; icon?: string; top?: number };
  tooltip: { trigger: "axis" };
};

/**
 * Builds the ECharts option for a regularization path chart: one line series
 * per feature, tracing its coefficient value across alphas, plus a vertical
 * marker at the currently active alpha.
 */
export function buildPathChartOption(data: PathChartData): PathChartOption {
  const { alphas, coefs, featureNames, activeAlpha } = data;

  // Isobath convention: each line is labeled at its own end (like a depth
  // sounding on a contour) and carries a graduated depth-tint fill, deeper
  // (lower-valued) lines reading darker — a stock legend-of-swatches would
  // be the "generic line chart" grammar the direction contract explicitly
  // rules out by name.
  const series: PathSeries[] = featureNames.map((name, i) => {
    const lineColor = CHART_LINES[i % CHART_LINES.length];
    return {
      name,
      type: "line",
      data: coefs.map((row) => row[i]),
      showSymbol: false,
      lineStyle: { width: 2, color: lineColor },
      endLabel: { show: true, formatter: "{a}", color: CHART_INK, fontFamily: CHART_FONT_DATA, fontSize: 11 },
      areaStyle: { color: lineColor, opacity: 0.05 },
      labelLayout: { moveOverlap: "shiftY" },
    };
  });

  if (series.length > 0) {
    series[0] = {
      ...series[0],
      markLine: {
        symbol: "none",
        label: { formatter: tr("alpha sélectionné", "selected alpha"), color: CHART_MARK, fontFamily: CHART_FONT_DATA },
        lineStyle: { color: CHART_MARK, width: 2 },
        data: [{ xAxis: activeAlpha }],
      },
    };
  }

  return {
    backgroundColor: "transparent",
    color: CHART_LINES,
    textStyle: { fontFamily: CHART_FONT_DATA, color: CHART_INK },
    grid: { left: 56, right: 72, top: 20, bottom: 44 },
    xAxis: {
      type: "category",
      name: "alpha",
      data: alphas,
      axisLine: { lineStyle: { color: CHART_INK } },
      axisLabel: { fontFamily: CHART_FONT_DATA, color: CHART_INK },
      splitLine: { show: true, lineStyle: { color: CHART_RULE } },
    },
    yAxis: {
      type: "value",
      name: "coefficient",
      axisLine: { lineStyle: { color: CHART_INK } },
      axisLabel: { fontFamily: CHART_FONT_DATA, color: CHART_INK },
      splitLine: { show: true, lineStyle: { color: CHART_RULE } },
    },
    series,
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
      lineStyle: { width: 2, color: CHART_LINES[1] },
      endLabel: { show: true, formatter: "{a}", color: CHART_INK, fontFamily: CHART_FONT_DATA, fontSize: 11 },
      areaStyle: { color: CHART_LINES[1], opacity: 0.08 },
      markLine: {
        symbol: "none",
        label: { formatter: tr("alpha sélectionné", "selected alpha"), color: CHART_MARK, fontFamily: CHART_FONT_DATA },
        lineStyle: { color: CHART_MARK, width: 2 },
        data: [{ xAxis: activeAlpha }],
      },
    },
  ];

  return {
    backgroundColor: "transparent",
    color: [CHART_LINES[1]],
    textStyle: { fontFamily: CHART_FONT_DATA, color: CHART_INK },
    grid: { left: 56, right: 60, top: 20, bottom: 44 },
    xAxis: {
      type: "category",
      name: "alpha",
      data: alphas,
      axisLine: { lineStyle: { color: CHART_INK } },
      axisLabel: { fontFamily: CHART_FONT_DATA, color: CHART_INK },
      splitLine: { show: true, lineStyle: { color: CHART_RULE } },
    },
    yAxis: {
      type: "value",
      name: "mse",
      axisLine: { lineStyle: { color: CHART_INK } },
      axisLabel: { fontFamily: CHART_FONT_DATA, color: CHART_INK },
      splitLine: { show: true, lineStyle: { color: CHART_RULE } },
    },
    series,
    tooltip: { trigger: "axis" },
  };
}

export function RegularizationPathChart(props: PathChartData) {
  const coefRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const hasMse = props.mse !== undefined;
  const appearance = useSyncExternalStore(watchAppearance, () => document.documentElement.dataset.theme);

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
    instance?.setOption(inThemeOf(coefRef.current, buildPathChartOption(props)));
  }, [props, appearance]);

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
      inThemeOf(errorRef.current, buildErrorChartOption({
        alphas: props.alphas,
        mse: props.mse,
        activeAlpha: props.activeAlpha,
      })),
    );
  }, [hasMse, props.alphas, props.mse, props.activeAlpha, appearance]);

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
      <div ref={coefRef} style={{ width: "560px", height: "400px" }} />
      {hasMse && (
        <div
          ref={errorRef}
          role="img"
          aria-label={tr("Erreur quadratique moyenne en fonction de alpha", "Mean squared error as a function of alpha")}
          style={{ width: "460px", height: "300px" }}
        />
      )}
    </div>
  );
}
