import type { JSX, ReactNode } from "react";
import type { ThumbKind } from "../lib/catalog";
import { createRng } from "../lib/rng";
import { dmath } from "../lib/dmath";

const SKY = "var(--sky)";
const AMBER = "var(--amber)";
const MINT = "var(--mint)";
const MUTED = "var(--muted)";
const LINE = "var(--line)";
const TEXT = "var(--text)";

/** A small schematic drawing of a method, for its gallery card. Decorative. */
export function Thumb({ kind, color }: { kind: ThumbKind; color: string }): JSX.Element {
  const rng = createRng(kind.length * 97 + kind.charCodeAt(0));

  const dot = (x: number, y: number, fill = SKY, r = 3.2): ReactNode => (
    <circle key={`d${x}-${y}`} cx={x} cy={y} r={r} fill={fill} />
  );
  const stroke = (d: string, color_ = color, width = 2.6): ReactNode => (
    <path key={d} className="draw" d={d} fill="none" stroke={color_} strokeWidth={width} strokeLinecap="round" />
  );
  const box = (x: number, y: number, w: number, h: number, fill: string, opacity = 1): ReactNode => (
    <rect key={`r${x}-${y}`} x={x} y={y} width={w} height={h} rx={2} fill={fill} opacity={opacity} />
  );
  const scatter = (n: number, fn: (x: number) => number): ReactNode[] =>
    Array.from({ length: n }, (_, i) => {
      const x = 14 + (132 * (i + rng())) / n;
      return dot(x, fn(x) + (rng() - 0.5) * 15);
    });

  const drawings: Record<ThumbKind, () => ReactNode> = {
    split: () => Array.from({ length: 10 }, (_, i) => box(15 + i * 13, 35, 11, 20, i < 7 ? SKY : color)),
    encoding: () => [0, 1, 2].flatMap((row) => [0, 1, 2, 3].map((col) => box(44 + col * 18, 16 + row * 22, 15, 17, (row + col * 2) % 4 === 0 ? color : LINE))).concat(
      [0, 1, 2].map((row) => dot(24, 24 + row * 22, SKY, 4.2)),
      [stroke("M30 24H38M30 46H38M30 68H38", MUTED, 1.4)],
    ),
    mixture: () => [
      [[52, 54, 34, 14, -30], [100, 36, 24, 10, 20], [96, 66, 28, 9, -8]].map(([x, y, rx, ry, a]) => (
        <ellipse key={`${x}${y}`} cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${a} ${x} ${y})`} fill={color} fillOpacity={0.14} stroke={color} strokeWidth={1.8} />
      )),
      [[40, 60], [52, 52], [62, 46], [96, 34], [106, 40], [88, 64], [100, 68], [110, 62]].map(([x, y]) => dot(x, y, SKY, 3.2)),
    ],
    spline: () => [
      [[18, 60], [30, 46], [44, 22], [58, 28], [72, 52], [88, 66], [102, 56], [116, 30], [130, 24]].map(([x, y]) => dot(x, y, SKY, 3.2)),
      [stroke("M14 62C34 54 40 20 58 26S84 74 104 60S122 22 146 22")],
      [[58, 84], [88, 84], [116, 84]].map(([x, y]) => <path key={`k${x}`} d={`M${x} ${y - 5}V${y + 5}`} stroke={AMBER} strokeWidth={2.4} strokeLinecap="round" />),
    ],
    quantile: () => [
      [[20, 60], [28, 52], [38, 58], [46, 44], [56, 50], [66, 34], [78, 46], [88, 22], [100, 40], [112, 14], [124, 44], [136, 18]].map(([x, y]) => dot(x, y, SKY, 3.2)),
      [stroke("M16 56L144 8")],
      [stroke("M16 62L144 46", MUTED, 2)],
      [stroke("M16 68L144 82", AMBER, 2)],
    ],
    poisson: () => [
      [[24, 84, 4], [40, 80, 6], [56, 74, 8], [72, 66, 12], [88, 54, 20], [104, 38, 30], [120, 26, 44]].map(([x, y, h]) => <rect key={`b${x}`} x={x - 6} y={y} width={12} height={h} rx={2} fill={SKY} fillOpacity={0.5} />),
      [stroke("M16 86C50 84 76 74 100 54S130 22 146 12")],
      [stroke("M16 92H146", MUTED, 1.4)],
    ],
    nmf: () => [
      [[16, 26], [62, 26], [108, 26]].map(([x, y]) => <rect key={`n${x}`} x={x} y={y} width={38} height={38} rx={4} fill="none" stroke={MUTED} strokeWidth={1.6} />),
      stroke("M22 38H48M22 54H48", color, 5),
      stroke("M81 32V58", SKY, 5),
      stroke("M114 44H140", AMBER, 5),
      stroke("M55 45h6M58 42v6M101 45h6M104 42v6", MUTED, 1.8),
    ],
    spectral: () => [
      stroke("M26 70C30 50 46 36 66 34M26 70L34 58L46 46L66 34M34 58L40 70M46 46L56 54M66 34L76 30", MUTED, 1.2),
      [[26, 70], [34, 58], [46, 46], [66, 34], [40, 70], [56, 54], [76, 30]].map(([x, y]) => dot(x, y, color, 4.5)),
      stroke("M120 20C116 40 100 54 80 56M120 20L112 32L100 44L80 56M112 32L106 20M100 44L90 36M80 56L70 60", MUTED, 1.2),
      [[120, 20], [112, 32], [100, 44], [80, 56], [106, 20], [90, 36], [70, 60]].map(([x, y]) => dot(x, y, SKY, 4.5)),
    ],
    gp: () => [
      <path key="band" d="M14 60C34 40 50 36 66 56C78 72 92 70 104 44C118 18 132 30 146 22L146 54C132 62 118 46 104 74C92 98 78 96 66 82C50 62 34 66 14 84Z" fill={SKY} fillOpacity={0.22} />,
      stroke("M14 72C34 52 50 50 66 69C78 84 92 83 104 59C118 33 132 40 146 38"),
      [[22, 62], [44, 55], [60, 66], [96, 62], [112, 38]].map(([x, y]) => dot(x, y, AMBER, 4)),
    ],
    discriminant: () => [
      [[44, 62, 26, 10, -28, SKY], [104, 40, 26, 10, -28, AMBER]].map(([x, y, rx, ry, a, c]) => (
        <ellipse key={`${x}${y}`} cx={x as number} cy={y as number} rx={rx as number} ry={ry as number} transform={`rotate(${a} ${x} ${y})`} fill={c as string} fillOpacity={0.14} stroke={c as string} strokeWidth={1.8} />
      )),
      [[34, 68], [46, 58], [56, 64], [94, 36], [106, 44], [116, 34]].map(([x, y], i) => dot(x, y, i < 3 ? SKY : AMBER, 3.2)),
      [stroke("M44 14L108 88", TEXT, 2.4)],
    ],
    model: () => [
      [[26, 70], [38, 62], [50, 66], [64, 50], [78, 52], [92, 40], [106, 38], [120, 26]].map(([x, y]) => dot(x, y, SKY, 3.2)),
      [stroke("M16 76L134 24")],
      [[100, 84], [128, 84]].flatMap(([x, y]) => [
        <circle key={`k${x}`} cx={x} cy={y} r={8} fill="none" stroke={MUTED} strokeWidth={1.6} />,
        <path key={`t${x}`} d={`M${x} ${y}L${x + 4} ${y - 6}`} stroke={TEXT} strokeWidth={1.8} strokeLinecap="round" />,
      ]),
    ],
    ushape: () => [stroke("M15 20C40 65 65 72 85 70S125 55 145 18"), stroke("M15 24C45 62 90 74 145 80", SKY)],
    folds: () => [0, 1, 2, 3].flatMap((k) => [0, 1, 2, 3].map((i) => box(28 + i * 27, 14 + k * 17, 24, 12, i === k ? color : LINE))),
    scale: () => [
      stroke("M16 28H144", LINE, 1.4), stroke("M16 66H144", LINE, 1.4),
      [20, 24, 29, 33, 38].map((x) => dot(x, 28, SKY, 3.6)), dot(138, 28, AMBER, 5),
      [28, 54, 80, 104, 132].map((x) => dot(x, 66, color, 4.2)),
      stroke("M80 38V55M74 49L80 56L86 49", MUTED, 1.8),
    ],
    loss: () => [stroke("M44 12C62 92 98 92 116 12"), stroke("M18 22L80 76L142 22", SKY), stroke("M14 76H146", LINE, 1.4), dot(80, 76, TEXT, 5)],
    activation: () => [
      stroke("M14 76H146", LINE, 1.4),
      stroke("M80 12V84", LINE, 1.4),
      stroke("M14 70C56 70 66 62 80 48S104 26 146 26", SKY),
      stroke("M14 76H80L128 14"),
      dot(80, 76, TEXT, 4.5),
    ],
    optim: () => [
      stroke("M18 48C18 18 142 18 142 48S18 78 18 48Z", LINE, 1.4),
      stroke("M46 48C46 32 114 32 114 48S46 64 46 48Z", LINE, 1.4),
      stroke("M24 30L40 66L52 36L62 58L72 44L80 50", SKY),
      stroke("M24 70C46 36 62 62 80 50"),
      dot(80, 49, TEXT, 5),
    ],
    knn: () => [
      stroke("M80 46L58 32M80 46L98 30M80 46L66 68", MUTED, 1.5),
      [[24, 22], [40, 40], [58, 32], [34, 62], [66, 68]].map(([x, y]) => dot(x, y, SKY, 4.5)),
      [[98, 30], [118, 48], [132, 22], [112, 72], [140, 64]].map(([x, y]) => dot(x, y, AMBER, 4.5)),
      dot(80, 46, color, 8),
    ],
    bayes: () => [
      stroke("M14 76C36 76 40 20 60 20S84 76 112 76", SKY),
      stroke("M48 76C76 76 80 32 100 32S124 76 146 76"),
      stroke("M82 14V80", MUTED, 1.5),
      dot(82, 55, AMBER, 5),
    ],
    svm: () => [
      stroke("M46 84L122 8", MUTED, 1.2), stroke("M26 76L102 0", LINE, 1.2), stroke("M66 92L142 16", LINE, 1.2),
      [[24, 22], [44, 16], [26, 46]].map(([x, y]) => dot(x, y, SKY, 4.5)),
      [[122, 68], [136, 50], [106, 80]].map(([x, y]) => dot(x, y, AMBER, 4.5)),
      dot(58, 44, SKY, 6), dot(104, 54, AMBER, 6), stroke("M58 36a8 8 0 1 0 .1 0M104 46a8 8 0 1 0 .1 0", color, 1.8),
    ],
    kernel: () => [
      [[28, 26], [42, 18], [34, 38], [122, 70], [134, 60], [114, 80]].map(([x, y]) => dot(x, y, SKY, 4.5)),
      [[124, 24], [136, 34], [112, 20], [30, 72], [44, 82], [22, 62]].map(([x, y]) => dot(x, y, AMBER, 4.5)),
      stroke("M12 50C48 50 62 18 80 18C98 18 112 50 148 50M12 50C48 50 62 82 80 82C98 82 112 50 148 50", color, 2),
    ],
    tsne: () => [
      [[30, 30], [40, 22], [44, 36], [30, 42]].map(([x, y]) => dot(x, y, color, 5)),
      [[108, 26], [120, 32], [110, 42], [124, 20]].map(([x, y]) => dot(x, y, SKY, 5)),
      [[66, 66], [78, 72], [70, 80], [86, 62]].map(([x, y]) => dot(x, y, AMBER, 5)),
    ],
    umap: () => [
      [[26, 30, 42, 20], [42, 20, 48, 40], [26, 30, 48, 40], [106, 28, 122, 20], [122, 20, 128, 40], [60, 68, 76, 62], [76, 62, 86, 76], [48, 40, 60, 68]]
        .map(([a, b, c, d]) => stroke(`M${a} ${b}L${c} ${d}`, color, 1.5)),
      [[26, 30], [42, 20], [48, 40]].map(([x, y]) => dot(x, y, color, 5)),
      [[106, 28], [122, 20], [128, 40]].map(([x, y]) => dot(x, y, SKY, 5)),
      [[60, 68], [76, 62], [86, 76]].map(([x, y]) => dot(x, y, AMBER, 5)),
    ],
    dbscan: () => [
      [[22, 62], [32, 48], [44, 38], [58, 34], [72, 38], [84, 48]].map(([x, y]) => dot(x, y, color, 5)),
      [[76, 56], [88, 66], [102, 70], [116, 64], [128, 52], [136, 40]].map(([x, y]) => dot(x, y, SKY, 5)),
      stroke("M26 14l8 8M34 14l-8 8M126 76l8 8M134 76l-8 8", MUTED, 2),
    ],
    hierarchy: () => [
      stroke("M24 72V52H52V72M68 72V58H96V72M38 52V30H82V58", color, 2.5),
      stroke("M112 72V46H140V72", MUTED, 2.5),
      stroke("M60 30V14H126V46", MUTED, 2.5),
      ...[24, 52, 68, 96, 112, 140].map((x, i) => dot(x, 76, i < 4 ? color : SKY, 4)),
    ],
    softmax: () => [
      [[30, 62, SKY], [78, 30, AMBER], [126, 50, color]].flatMap(([x, h, fill]) => [
        box(x as number - 14, 80 - (h as number), 28, h as number, fill as string),
      ]),
      stroke("M10 80H150", MUTED, 1.5),
    ],
    boundary: () => [
      stroke("M20 84C34 40 62 20 92 30S128 62 146 50", TEXT, 3),
      stroke("M14 62H48V44H78V26H112V12", color, 2),
      [[30, 24], [48, 18], [44, 34], [66, 14]].map(([x, y]) => dot(x, y, AMBER, 4.2)),
      [[62, 66], [90, 52], [106, 72], [132, 76], [84, 78]].map(([x, y]) => dot(x, y, SKY, 4.2)),
    ],
    line: () => [scatter(14, (x) => 75 - x * 0.38), stroke("M14 70L146 20")],
    sigmoid: () => [
      stroke("M14 72C70 72 74 66 80 45S92 18 146 18"),
      [20, 32, 44, 58].map((x) => dot(x, 72)),
      [100, 114, 126, 138].map((x) => dot(x, 18, AMBER)),
    ],
    ridge: () => [stroke("M14 14C70 16 90 42 146 44"), stroke("M14 78C60 76 90 50 146 47", SKY), stroke("M14 30C60 32 100 45 146 45", MINT)],
    lasso: () => [stroke("M14 14L110 45H146"), stroke("M14 78L80 45H146", SKY), stroke("M14 30L52 45H146", MINT)],
    elastic: () => [stroke("M14 14C60 20 90 45 120 45H146"), stroke("M14 78C45 70 70 45 96 45H146", SKY)],
    tree: () => [
      stroke("M80 18L45 46M80 18L115 46M45 46L28 72M45 46L62 72", MUTED, 1.5),
      dot(80, 18, color, 8), dot(45, 46, color, 7), dot(115, 46, SKY, 7), dot(62, 72, SKY, 7), dot(28, 72, AMBER, 7),
    ],
    bagging: () => [
      [26, 46, 66].map((y, i) => stroke(`M16 ${y}h14V${y - 12 + i * 4}h18v8h16`, SKY, 1.6)),
      stroke("M72 45H88", LINE, 1.6),
      stroke("M98 62q12 -4 18 -18t30 -22", color, 3),
    ],
    forest: () => [35, 80, 125].flatMap((x) => [
      stroke(`M${x} 28L${x - 15} 62M${x} 28L${x + 15} 62`, MUTED, 1.5),
      dot(x, 28, color, 7), dot(x - 15, 62, SKY, 5), dot(x + 15, 62, AMBER, 5),
    ]),
    extra: () => [
      [[30, 30], [52, 60], [74, 40], [96, 66], [120, 30], [132, 58], [60, 78], [108, 80]].map(([x, y], i) => dot(x, y, i % 2 ? AMBER : SKY, 3.4)),
      [stroke("M20 18H140V90H20Z", MUTED, 1.4), stroke("M62 18V90", TEXT, 2), stroke("M20 54H62", TEXT, 2), stroke("M62 36H140", TEXT, 2), stroke("M104 36V90", TEXT, 2), stroke("M104 66H140", TEXT, 2)],
    ],
    isolation: () => [
      [[70, 56], [82, 62], [76, 70], [90, 52], [64, 66], [86, 72], [78, 48], [96, 64], [68, 76]].map(([x, y]) => dot(x, y, SKY, 3.4)),
      [stroke("M20 18H140V90H20Z", MUTED, 1.4), stroke("M44 18V90", TEXT, 2), stroke("M44 40H140", TEXT, 2), stroke("M118 40V90", TEXT, 2)],
      dot(30, 28, AMBER, 6),
    ],
    lof: () => [
      [[40, 66], [48, 60], [54, 70], [46, 76], [60, 62]].map(([x, y]) => dot(x, y, SKY, 3)),
      [[98, 30], [116, 50], [126, 28], [108, 70], [132, 62], [90, 52], [120, 80], [104, 42]].map(([x, y]) => dot(x, y, SKY, 3.4)),
      <circle key="ring" cx={70} cy={48} r={15} fill="none" stroke={MUTED} strokeWidth={1.4} strokeDasharray="3 3" />,
      dot(70, 48, AMBER, 6),
    ],
    boosting: () => [
      scatter(16, (x) => 70 - 40 * dmath.sin(x / 40)),
      stroke("M14 52H80V36H146", MUTED, 1.5), stroke("M14 62H46V38H80V30H112V44H146", SKY, 1.8),
      stroke("M14 66H30V50H46V32H66V28H90V34H112V46H128V58H146"),
    ],
    gradient: () => [
      scatter(16, (x) => 66 - 30 * dmath.sin(x / 40)),
      stroke("M14 66H46V52H80V38H112V46H146", MUTED, 1.5),
      stroke("M14 62H30V56H46V46H62V40H80V34H96V32H112V38H128V44H146", SKY, 1.8),
      stroke("M14 70L60 60L100 44L146 34"),
      dot(120, 22, AMBER, 4.5),
    ],
    descent: () => [
      stroke("M18 16Q80 130 142 16", MUTED, 2),
      [[30, 33], [44, 50], [57, 63], [69, 70], [80, 73]].map(([x, y], i) => dot(x, y, color, 3 + i * 0.8)),
    ],
    mountain: () => [
      [[80, 46, 62, 34], [80, 46, 42, 22], [80, 46, 22, 10]].map(([x, y, rx, ry]) => (
        <ellipse key={rx} cx={x} cy={y} rx={rx} ry={ry} fill="none" stroke={MUTED} strokeWidth={1.4} />
      )),
      stroke("M26 22Q44 20 52 34T76 44", color, 2.4),
      [[26, 22], [40, 24], [52, 34], [64, 40], [76, 44]].map(([x, y], i) => dot(x, y, color, 2.4 + i * 0.5)),
    ],
    perceptron: () => [
      stroke("M52 82L112 12", LINE, 1.4),
      stroke("M40 70L124 22", color),
      [[34, 26], [52, 18], [48, 42], [70, 26]].map(([x, y]) => dot(x, y, color, 5)),
      [[92, 64], [112, 52], [100, 80], [126, 68]].map(([x, y]) => box(x - 4.5, y - 4.5, 9, 9, SKY)),
    ],
    neuron: () => [
      [18, 45, 72].map((y) => stroke(`M30 ${y}L74 45`, LINE, 1.4)),
      stroke("M98 45H130", LINE, 1.4),
      [18, 45, 72].map((y) => dot(30, y, SKY, 5)),
      dot(86, 45, color, 13),
      dot(132, 45, color, 5),
    ],
    forward: () => [
      [30, 60].flatMap((from) => [30, 60].map((to) => stroke(`M26 ${from}L78 ${to}`, LINE, 1.4))),
      [30, 60].map((from) => stroke(`M78 ${from}L128 45`, LINE, 1.4)),
      stroke("M26 14H122", color, 2),
      stroke("M114 8L124 14L114 20", color, 2),
      [30, 60].map((y) => dot(26, y, SKY, 6)),
      [30, 60].map((y) => dot(78, y, color, 8)),
      dot(128, 45, color, 8),
    ],
    backprop: () => [
      [30, 60].flatMap((from) => [30, 60].map((to) => stroke(`M26 ${from}L78 ${to}`, LINE, 1.4))),
      [30, 60].map((from) => stroke(`M78 ${from}L128 45`, LINE, 1.4)),
      stroke("M134 76H30", color, 2.4),
      stroke("M42 70L28 76L42 82", color, 2.4),
      [30, 60].map((y) => dot(26, y, SKY, 6)),
      [30, 60].map((y) => dot(78, y, color, 8)),
      dot(128, 45, TEXT, 8),
    ],
    conv: () => [
      [0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3].map((r) => dot(30 + c * 17, 20 + r * 17, c >= 2 ? color : SKY, c >= 2 ? 5 : 3))),
      stroke("M21 11H55V45H21Z", color, 2),
      stroke("M96 45H110", LINE, 1.6),
      [0, 1].flatMap((c) => [0, 1].map((r) => dot(124 + c * 15, 37 + r * 15, color, 5))),
    ],
    cnn: () => [
      [0, 1, 2].map((i) => stroke(`M${20 + i * 8} ${14 + i * 6}h34v34h-34Z`, i === 2 ? color : SKY, 1.8)),
      stroke("M82 33H94", LINE, 1.6),
      [0, 1].map((i) => stroke(`M${100 + i * 7} ${23 + i * 6}h18v18h-18Z`, i === 1 ? color : SKY, 1.8)),
      [0, 1, 2].map((r) => dot(148, 18 + r * 15, r === 1 ? color : SKY, r === 1 ? 5 : 3.5)),
    ],
    words: () => [
      stroke("M34 44L74 20M92 48L132 24", color, 2),
      [[34, 44], [74, 20], [92, 48], [132, 24]].map(([x, y], i) => dot(x, y, i % 2 ? color : SKY, 5)),
    ],
    digit: () => [
      stroke("M34 20H66L48 52", color, 3.5),
      stroke("M84 36H96", LINE, 1.6),
      [10, 16, 30, 12, 38].map((h, i) => stroke(`M${108 + i * 10} 52v${-h}`, i === 4 ? color : SKY, 5)),
    ],
    attention: () => [
      stroke("M138 52Q108 8 78 52", color, 3),
      stroke("M138 52Q93 -6 48 52", color, 1),
      stroke("M138 52Q123 32 108 52", color, 1),
      [48, 78, 108].map((x, i) => dot(x, 52, SKY, i === 1 ? 7 : 5)),
      dot(138, 52, color, 7),
    ],
    net: () => {
      const layers: [number, number[]][] = [[28, [25, 45, 65]], [80, [15, 35, 55, 75]], [132, [45]]];
      return [
        layers.slice(1).flatMap(([x2, ys2], i) =>
          layers[i][1].flatMap((y1) => ys2.map((y2) => stroke(`M${layers[i][0]} ${y1}L${x2} ${y2}`, LINE, 1)))),
        layers.flatMap(([x, ys]) => ys.map((y) => dot(x, y, color, 5))),
      ];
    },
    pca: () => [scatter(34, (x) => 78 - x * 0.42), stroke("M18 72L142 20"), stroke("M68 30L92 62", MINT)],
    kmeans: () => ([[40, 30, SKY], [110, 28, AMBER], [78, 66, color]] as [number, number, string][]).flatMap(([x, y, fill]) => [
      Array.from({ length: 9 }, () => dot(x + (rng() - 0.5) * 30, y + (rng() - 0.5) * 22, fill)),
      stroke(`M${x - 4} ${y - 4}l8 8m0 -8l-8 8`, TEXT, 2),
    ]),
    // A matrix of four classes: the right answers on the diagonal, a few errors beside it.
    confusion: () => [0, 1, 2, 3].flatMap((row) => [0, 1, 2, 3].map((col) => {
      const error = (row === 1 && col === 2) || (row === 3 && col === 1);
      return box(46 + col * 18, 9 + row * 19, 16, 17, row === col ? color : error ? AMBER : MUTED, row === col ? 0.85 : error ? 0.7 : 0.2);
    })),
    precision: () => [[0, 1].flatMap((row) => [0, 1].map((col) => box(40 + col * 42, 12 + row * 35, 38, 31, (row + col) % 2 === 0 ? color : MUTED, (row + col) % 2 === 0 ? 0.85 : 0.28)))],
    roc: () => [stroke("M20 74L142 14", LINE, 1.4), stroke("M20 74Q26 20 142 14"), dot(42, 38, TEXT, 4.5)],
    autoencoder: () => {
      const layers: [number, number[]][] = [[24, [15, 35, 55, 75]], [52, [30, 60]], [80, [45]], [108, [30, 60]], [136, [15, 35, 55, 75]]];
      return [
        layers.slice(1).flatMap(([x2, ys2], i) =>
          layers[i][1].flatMap((y1) => ys2.map((y2) => stroke(`M${layers[i][0]} ${y1}L${x2} ${y2}`, LINE, 1)))),
        layers.flatMap(([x, ys]) => ys.map((y) => dot(x, y, x === 80 ? AMBER : x < 80 ? SKY : color, x === 80 ? 7 : 4.5))),
      ];
    },
    regimes: () => [box(62, 8, 40, 74, color, 0.2), stroke("M12 56l10-5 9 3 11-7 10 2 10-6 6 22 7-34 8 40 8-28 11 12 10-5 11-6 10 3 13-8", TEXT, 1.8)],
  };

  return (
    <svg className="thumb" viewBox="0 0 160 90" aria-hidden="true">
      {drawings[kind]()}
    </svg>
  );
}
