import { createRng, gaussian } from "../rng";
import { squaredDistances, type Cloud } from "./tsne";
import { dmath } from "../dmath";

// UMAP (McInnes, Healy and Melville, 2018; beyond the course slides): a map in
// the plane built in two steps. First a graph: every point is linked to its
// nearest neighbours, each link weighed on the point's own scale. Then a layout:
// linked points pull each other, and points drawn at random push each other
// away, in the order and with the rules of the reference library.

export type Scale = {
  /** The distance to the closest neighbour: within it, nothing is penalised. */
  rho: number;
  /** How fast the weights fall beyond it. */
  sigma: number;
};

const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);

// Logarithms, exponentials and powers may differ in their last bit from one machine to another,
// and the descent blows such a difference up into another map. What they give is therefore
// rounded to a shorter number, so that the map tested is the map every reader sees.
const settled = Math.fround;
const normal = (rng: () => number) => settled(gaussian(rng));

/** The width is sought so that the weights of the neighbours add up to `target`. */
export function localScale(distances: number[], target: number): Scale {
  const rho = Math.min(...distances.filter((d) => d > 0), Infinity);
  const near = Number.isFinite(rho) ? rho : 0;
  let low = 0;
  let high = Infinity;
  let sigma = 1;
  for (let round = 0; round < 64; round++) {
    const found = sum(distances.map((d) => dmath.exp(-Math.max(0, d - near) / sigma)));
    if (Math.abs(found - target) < 1e-7) break;
    if (found > target) high = sigma;
    else low = sigma;
    sigma = high === Infinity ? sigma * 2 : (low + high) / 2;
  }
  return { rho: near, sigma: settled(sigma) };
}

export type Graph = {
  /** The weight of the link between two points, the same both ways; zero without a link. */
  weights: number[][];
  /** For each point, the neighbours it reaches itself, the closest first. */
  reached: number[][];
  scales: Scale[];
};

/** `neighbours` counts the point itself, as the reference library does. */
export function fuzzyGraph(rows: number[][], neighbours: number): Graph {
  const d = squaredDistances(rows).map((row) => row.map((v) => settled(Math.sqrt(v))));
  const reached = d.map((row, i) => row.map((_, j) => j).filter((j) => j !== i).sort((a, b) => row[a] - row[b]).slice(0, neighbours - 1));
  const scales = d.map((row, i) => localScale(reached[i].map((j) => row[j]), dmath.log2(neighbours)));
  const given = d.map((row) => row.map(() => 0));
  reached.forEach((near, i) => near.forEach((j) => { given[i][j] = settled(dmath.exp(-Math.max(0, d[i][j] - scales[i].rho) / scales[i].sigma)); }));
  // Linked when either point says so: the union of two uncertain statements.
  const weights = given.map((row, i) => row.map((a, j) => a + given[j][i] - a * given[j][i]));
  return { weights, reached, scales };
}

/** The piece of the graph each point belongs to, numbered in the order of the points. */
export function components(weights: number[][]): number[] {
  const piece = weights.map(() => -1);
  let pieces = 0;
  weights.forEach((_, start) => {
    if (piece[start] >= 0) return;
    const waiting = [start];
    piece[start] = pieces;
    while (waiting.length) {
      const i = waiting.pop()!;
      weights[i].forEach((w, j) => {
        if (w > 0 && piece[j] < 0) {
          piece[j] = pieces;
          waiting.push(j);
        }
      });
    }
    pieces++;
  });
  return piece;
}

export type Curve = { a: number; b: number };

/** On the map two points are linked with the weight 1 / (1 + a d^2b), fitted to stay near one up to the minimal distance. */
export function fitCurve(minDist: number, spread = 1): Curve {
  const xs = Array.from({ length: 300 }, (_, i) => (3 * spread * i) / 299);
  const goal = xs.map((x) => (x <= minDist ? 1 : dmath.exp(-(x - minDist) / spread)));
  const miss = (a: number, b: number) => xs.reduce((t, x, i) => t + dmath.pow(1 / (1 + a * dmath.pow(x, 2 * b)) - goal[i], 2), 0);
  let a = 1;
  let b = 1;
  let damping = 1e-3;
  // Least squares with two unknowns, by damped Gauss–Newton steps.
  for (let round = 0; round < 200; round++) {
    let [aa, ab, bb, ra, rb] = [0, 0, 0, 0, 0];
    xs.forEach((x, i) => {
      if (x === 0) return;
      const power = dmath.pow(x, 2 * b);
      const f = 1 / (1 + a * power);
      const da = -power * f * f;
      const db = -a * power * 2 * dmath.log(x) * f * f;
      const r = goal[i] - f;
      aa += da * da; ab += da * db; bb += db * db; ra += da * r; rb += db * r;
    });
    const [m, n] = [aa * (1 + damping), bb * (1 + damping)];
    const det = m * n - ab * ab;
    const stepA = (n * ra - ab * rb) / det;
    const stepB = (m * rb - ab * ra) / det;
    if (a + stepA > 0 && b + stepB > 0 && miss(a + stepA, b + stepB) < miss(a, b)) {
      a += stepA;
      b += stepB;
      damping /= 10;
      if (Math.abs(stepA) + Math.abs(stepB) < 1e-10) break;
    } else damping *= 10;
  }
  // The last steps of the fit depend on the machine too, further than the digits kept.
  const kept = (v: number) => Math.round(v * 1e4) / 1e4;
  return { a: kept(a), b: kept(b) };
}

/** Each axis brought between 0 and 10. */
function boxed(points: number[][]): number[][] {
  const low = [0, 1].map((a) => Math.min(...points.map((p) => p[a])));
  const wide = [0, 1].map((a) => Math.max(...points.map((p) => p[a])) - low[a] || 1);
  return points.map((p) => p.map((v, a) => (10 * (v - low[a])) / wide[a]));
}

/**
 * The two smoothest ways of spreading values over the graph (the eigenvectors of
 * its normalised Laplacian after the constant one), found by repeated averaging.
 */
export function spectralStart(weights: number[][]): number[][] {
  const links = weights.map((row) => row.flatMap((w, j) => (w > 0 ? [[j, w]] : [])));
  const root = weights.map((row) => Math.sqrt(sum(row)) || 1);
  const unit = (v: number[]) => {
    const length = Math.sqrt(sum(v.map((x) => x * x))) || 1;
    return v.map((x) => x / length);
  };
  const found = [unit(root)];
  const rng = createRng(7);
  for (let axis = 0; axis < 2; axis++) {
    let v = root.map(() => normal(rng));
    for (let round = 0; round < 600; round++) {
      v = v.map((x, i) => 0.5 * (x + links[i].reduce((t, [j, w]) => t + (w * v[j]) / (root[i] * root[j]), 0)));
      for (const u of found) {
        const along = v.reduce((t, x, i) => t + x * u[i], 0);
        v = v.map((x, i) => x - along * u[i]);
      }
      v = unit(v);
    }
    found.push(v);
  }
  return root.map((_, i) => [found[1][i], found[2][i]]);
}

export type Start = "spectral" | "random";
export type UmapOptions = {
  neighbours: number;
  /** How close two points may be drawn without being pushed apart. */
  minDist: number;
  epochs: number;
  seed?: number;
  start?: Start;
  /** A frame is kept every so many epochs. */
  every?: number;
};
export type Frame = { epoch: number; points: number[][] };
export type Umap = { frames: Frame[]; points: number[][]; graph: Graph };

const PUSHES = 5;
const clipped = (g: number) => Math.max(-4, Math.min(4, g));

export function umap(rows: number[][], { neighbours, minDist, epochs, seed = 1, start = "spectral", every = epochs }: UmapOptions): Umap {
  const graph = fuzzyGraph(rows, neighbours);
  const { a, b } = fitCurve(minDist);
  const n = rows.length;
  const rng = createRng(seed);
  const first = start === "spectral"
    ? spectralStart(graph.weights)
    : rows.map(() => [rng(), rng()]);
  // A hair of noise parts the points that start at the very same place.
  const Y = boxed(first).map((p) => p.map((v) => v + 1e-4 * normal(rng)));

  const strongest = Math.max(...graph.weights.map((row) => Math.max(...row)));
  // A link is followed as often as its weight says; the weakest never are.
  const edges = graph.weights.flatMap((row, i) => row.flatMap((w, j) => (w > strongest / epochs ? [{ i, j, wait: strongest / w, next: strongest / w }] : [])));
  const frames: Frame[] = [];
  const keep = (epoch: number) => frames.push({ epoch, points: Y.map((p) => [...p]) });
  keep(0);
  for (let epoch = 0; epoch < epochs; epoch++) {
    const rate = 1 - epoch / epochs;
    for (const edge of edges) {
      if (edge.next > epoch) continue;
      edge.next += edge.wait;
      const p = Y[edge.i];
      const q = Y[edge.j];
      let dx = p[0] - q[0];
      let dy = p[1] - q[1];
      let d2 = dx * dx + dy * dy;
      if (d2 > 0) {
        const pull = (-2 * a * b * settled(dmath.pow(d2, b - 1))) / (1 + a * settled(dmath.pow(d2, b)));
        const gx = clipped(pull * dx) * rate;
        const gy = clipped(pull * dy) * rate;
        p[0] += gx; p[1] += gy;
        q[0] -= gx; q[1] -= gy;
      }
      for (let k = 0; k < PUSHES; k++) {
        const other = Math.floor(rng() * n);
        if (other === edge.i) continue;
        dx = p[0] - Y[other][0];
        dy = p[1] - Y[other][1];
        d2 = dx * dx + dy * dy;
        const push = (2 * b) / ((0.001 + d2) * (1 + a * settled(dmath.pow(d2, b))));
        p[0] += clipped(push * dx) * rate;
        p[1] += clipped(push * dy) * rate;
      }
    }
    if ((epoch + 1) % every === 0 || epoch + 1 === epochs) keep(epoch + 1);
  }
  return { frames, points: frames[frames.length - 1].points, graph };
}

export type Nested = Cloud & {
  /** The family each point's group belongs to. */
  family: number[];
};

/** Two families far apart, each of three neighbouring groups, in ten dimensions. */
export function nestedGroups(seed = 4, per = 25): Nested {
  const rng = createRng(seed);
  const draw = (centre: number[], sd: number) => centre.map((v) => v + sd * gaussian(rng));
  const families = [Array<number>(10).fill(0), Array<number>(10).fill(8)];
  const centres = families.flatMap((f) => Array.from({ length: 3 }, () => draw(f, 2)));
  const points = centres.flatMap((c) => Array.from({ length: per }, () => draw(c, 0.8)));
  const truth = centres.flatMap((_, g) => Array<number>(per).fill(g));
  return { points, truth, family: truth.map((g) => Math.floor(g / 3)) };
}
