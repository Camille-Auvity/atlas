import { useEffect, useRef, type JSX } from "react";
import { leafCount, share, type Tree } from "../../lib/demos/cart";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { NAMES, tint } from "./featureView";
import { LINE, MUTED, SURFACE, TEXT } from "./view";

const W = 760;
const ROW = 76;
const SHOWN = 4;

type Placed = { node: Tree; x: number; depth: number; parent: Placed | null; side: "oui" | "non" | null };

const visibleLeaves = (t: Tree, depth: number): number =>
  t.split && depth < SHOWN ? visibleLeaves(t.split.left, depth + 1) + visibleLeaves(t.split.right, depth + 1) : 1;

function layout(tree: Tree): Placed[] {
  const total = visibleLeaves(tree, 0);
  const placed: Placed[] = [];
  let next = 0;
  const visit = (node: Tree, depth: number, parent: Placed | null, side: Placed["side"]): Placed => {
    const here: Placed = { node, depth, parent, side, x: 0 };
    placed.push(here);
    if (node.split && depth < SHOWN) {
      const left = visit(node.split.left, depth + 1, here, "oui");
      const right = visit(node.split.right, depth + 1, here, "non");
      here.x = (left.x + right.x) / 2;
    } else {
      here.x = ((next++ + 0.5) / total) * W;
    }
    return here;
  };
  visit(tree, 0, null, null);
  return placed;
}

/** The tree as a list of questions; only the first levels are drawn. */
export function TreeDiagram({ tree }: { tree: Tree }): JSX.Element {
  // On narrow screens the diagram keeps a readable size and scrolls, starting on the root.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);
  const nodes = layout(tree);
  const height = (Math.max(...nodes.map((n) => n.depth)) + 1) * ROW;
  const room = W / visibleLeaves(tree, 0);
  const wide = Math.min(104, room - 5);

  return (
    <div className="tree-scroll" ref={box}>
      <svg className="viz" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={tr(`Arbre à ${leafCount(tree)} feuilles`, `Tree with ${leafCount(tree)} ${leafCount(tree) === 1 ? "leaf" : "leaves"}`)}>
        {nodes.map((n, i) => n.parent && (
          <g key={`edge-${i}`}>
            <line x1={n.parent.x} y1={n.parent.depth * ROW + 44} x2={n.x} y2={n.depth * ROW + 10} stroke={LINE} strokeWidth={1.5} />
            {room > 70 && <text x={(n.parent.x + n.x) / 2} y={n.depth * ROW - 2} fill={MUTED} fontSize={11} textAnchor="middle">{n.side === "oui" ? tr("oui", "yes") : tr("non", "no")}</text>}
          </g>
        ))}
        {nodes.map((n, i) => {
          const asks = n.node.split && n.depth < SHOWN;
          const hidden = !asks && n.node.split !== null;
          const title = asks ? `${NAMES[n.node.split!.feature]} ≤ ${num(n.node.split!.threshold, 2)}` : hidden ? `… ${leafCount(n.node)}` : percentOf(Math.round(share(n.node) * 100) / 100);
          const detail = hidden ? tr("feuilles", "leaves") : `n = ${n.node.n}`;
          const size = wide < 56 ? 10 : 12;
          return (
            <g key={i} transform={`translate(${n.x} ${n.depth * ROW + 10})`}>
              <rect x={-wide / 2} width={wide} height={34} rx={7} fill={SURFACE} stroke={LINE} />
              {!n.node.split && <rect x={-wide / 2} width={wide} height={34} rx={7} {...tint(share(n.node))} />}
              <text y={15} fill={TEXT} fontSize={size} textAnchor="middle">{title}</text>
              {wide >= 44 && <text y={28} fill={MUTED} fontSize={10} textAnchor="middle">{detail}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
