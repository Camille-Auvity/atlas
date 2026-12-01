type ConstraintRegionDiagramProps = {
  method: "ridge" | "lasso";
};

// Static illustration: loss contours (ellipses) centred on the OLS solution,
// and the constraint region centred on the origin. Lasso uses an L1 diamond,
// whose corners sit on the axes; ridge uses an L2 circle, which has none.
const ORIGIN = { x: 100, y: 100 };
const OLS = { x: 150, y: 60 };
const CONTOUR_RADII = [
  { rx: 30, ry: 18 },
  { rx: 55, ry: 33 },
  { rx: 80, ry: 48 },
];
const RADIUS = 60;

export function ConstraintRegionDiagram({ method }: ConstraintRegionDiagramProps) {
  const diamondPoints = [
    [ORIGIN.x, ORIGIN.y - RADIUS],
    [ORIGIN.x + RADIUS, ORIGIN.y],
    [ORIGIN.x, ORIGIN.y + RADIUS],
    [ORIGIN.x - RADIUS, ORIGIN.y],
  ]
    .map(([x, y]) => `${x},${y}`)
    .join(" ");

  return (
    <svg
      viewBox="0 0 200 200"
      // Without an explicit size, this SVG stretches to the full width of
      // its container (~1126px, the page's #root width) since it has no
      // intrinsic width/height — pushing the path chart below the fold
      // (Finding I6). Bound it to a sensible fixed-ish square instead.
      style={{ width: "100%", maxWidth: "340px", height: "auto", flexShrink: 0 }}
      role="img"
      aria-label={
        method === "lasso"
          ? "L1 constraint region (diamond): corners lie on the axes"
          : "L2 constraint region (circle): no corners"
      }
    >
      <line x1="10" y1={ORIGIN.y} x2="190" y2={ORIGIN.y} stroke="currentColor" strokeOpacity="0.3" />
      <line x1={ORIGIN.x} y1="10" x2={ORIGIN.x} y2="190" stroke="currentColor" strokeOpacity="0.3" />

      {CONTOUR_RADII.map(({ rx, ry }) => (
        <ellipse
          key={rx}
          cx={OLS.x}
          cy={OLS.y}
          rx={rx}
          ry={ry}
          transform={`rotate(-25 ${OLS.x} ${OLS.y})`}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.35"
        />
      ))}

      {method === "lasso" ? (
        <polygon
          data-testid="constraint-diamond"
          points={diamondPoints}
          fill="currentColor"
          fillOpacity="0.12"
          stroke="currentColor"
          strokeWidth="2"
        />
      ) : (
        <circle
          data-testid="constraint-circle"
          cx={ORIGIN.x}
          cy={ORIGIN.y}
          r={RADIUS}
          fill="currentColor"
          fillOpacity="0.12"
          stroke="currentColor"
          strokeWidth="2"
        />
      )}

      <circle cx={OLS.x} cy={OLS.y} r="3" fill="currentColor" />
    </svg>
  );
}
