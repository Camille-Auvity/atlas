import { vi } from "vitest";

// Imports are hoisted, so the choice is stored first: every module reads the page in English as it loads.
vi.hoisted(() => localStorage.setItem("atlas-lang", "en"));

import { describe, expect, test } from "vitest";
import * as readings from "./readings";
import { LANG } from "./i18n";
import { walk } from "./demos/backprop";
import { COURSE_NET } from "./demos/net";
import { SIZES } from "./demos/model";

// The readings, read in English: no French left, no number that failed to be written, and the numbers in the English way.

const WORDS = [
  "le", "la", "les", "des", "une", "est", "sont", "pour", "avec", "dans", "vous", "votre", "vos", "nous", "cette", "ces", "mais",
  "donc", "comme", "quand", "chaque", "entre", "sans", "sous", "aussi", "très", "être", "où", "puis", "alors", "ainsi", "leur", "leurs",
];
const FRENCH = new RegExp(`[éèêëàâùûüîïôçœ]|(?:^|[^\\p{L}'’-])(?:${WORDS.join("|")})(?![\\p{L}'’-])`, "iu");
const BROKEN = /NaN|undefined|\[object|Infinity/;
// A decimal comma, a euro sign after the figure, or a percent sign after a space: what French writes and English does not.
const FRENCH_FIGURES = /\d,\d{1,2}(?!\d)|\d €|\d k€|\d %/;

const { alertReading, adaReading, angleReading, activationSlopeReading, analogyReading, appliedReading, arrivalReading, averageReading } = readings;

const ALL: [string, string][] = [];
/** Records one reading, to be checked below. */
const say = (name: string, text: string) => {
  ALL.push([name, text]);
  return text;
};

const curve = [
  { degree: 1, mean: 0.5, se: 0.02, training: 0 },
  { degree: 2, mean: 0.11, se: 0.02, training: 0 },
  { degree: 3, mean: 0.1, se: 0.02, training: 0 },
  { degree: 4, mean: Number.NaN, se: Number.NaN, training: 0 },
];
const grid = [{ lambda: 0.001, test: 0.4 }, { lambda: 0.1, test: 0.1 }, { lambda: 10, test: 0.5 }];
const valid = [1, 0.5, 0.2, 0.3, 0.4];
const train = [1, 0.5, 0.2, 0.1, 0.05];
const kept = { umap: 0.7, tsne: 0.8 };
const SHAPES = ["ten", "ball", "chain"] as const;
const MODELS = ["line", "knn", "tree", "forest", "kernel", "net"] as const;
const reference = { knn: 0.2, ridge: 0.2, ols: 0.2, tree: 0.2 };
const errors = (knn: number, ridge: number) => ({ knn, ridge, ols: 0.2, tree: 0.2 });
const group = (falsePositive: number, falseNegative: number) => ({ falsePositive, falseNegative });

// Each entry is one reading called with a few realistic sets of arguments, taken to cover its branches.
function every(): void {
  // Foundations and regression
  say("test", readings.testReading(0.05, 0.05));
  say("test", readings.testReading(0.2, 0.05));
  say("test", readings.testReading(-0.2, 0.05));
  say("bias", readings.biasReading(1, 0.2, 0, 0.07));
  say("bias", readings.biasReading(60, 0.01, 0.01, 0.07));
  say("bias", readings.biasReading(60, 0.2, 0.01, 0.07));
  say("bias", readings.biasReading(60, 0.01, 0.2, 0.07));
  for (const degree of [1, 2, 3, 4]) say("folds", readings.foldsReading(degree, curve));
  for (const [loss, floor] of [[0.1, 0.1], [0.2, 0], [0.105, 0.1], [0.35, 0.1]]) say("line", readings.lineReading(loss, floor));
  for (const [caught, missed, accuracy] of [[0, 8, 0.9], [5, 3, 0.85], [1, 7, 0.9], [6, 2, 0.95], [0, 0, 0.9]]) say("alert", alertReading({ caught, missed, accuracy, baseline: 0.9 }));
  say("penalty", readings.penaltyReading(0.001, 0.4, 0, 9, grid));
  say("penalty", readings.penaltyReading(0.09, 0.105, 2, 9, grid));
  say("penalty", readings.penaltyReading(10, 0.5, 3, 9, grid));
  say("penalty", readings.penaltyReading(10, 0.5, 9, 9, grid));
  for (const [gain, best] of [[0.2, 0.2], [0.05, 0.2], [0, 0.2], [0.3, 0.2]]) say("cut", readings.cutReading(gain, best));
  for (const [training, testing, leaves] of [[0, 0.18, 40], [0.1, 0.15, 8], [0.12, 0.13, 4], [0.3, 0.3, 1], [0.2, 0.1, 6]]) say("tree", readings.treeReading(training, testing, leaves));
  for (const [size, test, alone] of [[1, 0.2, 0.2], [100, 0.12, 0.18], [3, 0.22, 0.18], [100, 0.18, 0.181]]) say("forest", readings.forestReading(size, test, alone));

  // Descent
  say("walk", readings.walkReading(0, 0, 0.1));
  say("walk", readings.walkReading(2, 5, 0.1));
  say("walk", readings.walkReading(30, 2.996, 0.1));
  for (const [b, factor] of [[40, -1.2], [6, -1], [3.001, 0.8], [1, 0.8], [4, -0.5]]) say("parabola", readings.parabolaReading(b, factor));
  for (const [eta, distance] of [[0.6, 9], [0.4, 0.001], [0.4, 0.75], [0.4, 0.05]]) say("plane", readings.planeReading(eta, 0.5, distance, 3));
  say("plane", readings.planeReading(0.4, 0.5, 0, 0));
  say("batch", readings.batchReading(0, 1, 0.5, 0.5));
  say("batch", readings.batchReading(2, 400, 0.5, 0.5));
  say("batch", readings.batchReading(2, 1, Number.POSITIVE_INFINITY, 0.5));
  say("batch", readings.batchReading(1, 1, 0.1, 0.5));
  say("batch", readings.batchReading(3, 32, 0.9, 0.5));
  say("batch", readings.batchReading(3, 32, 0.5, 0.5));
  for (const epoch of [0, 1, 2, 4]) say("network", readings.networkReading(epoch, train, valid));
  say("network", readings.networkReading(4, [1, 0.5, 0.2, 0.3, 0.6], valid));
  say("network", readings.networkReading(4, train, [1, 0.5, 0.2, 0.3, Number.NaN]));
  say("seeds", readings.seedsReading([0.1, 0.2], 0.12));
  say("seeds", readings.seedsReading([0.1, 0.1], 0.1));
  say("seeds", readings.seedsReading([0.16, 0.22], 0.15));

  // Unsupervised and finance
  for (const [share] of [[0.9], [0.1], [0.45]]) say("angle", angleReading(share, 0.9, 0.1));
  say("components", readings.componentsReading(0, 12.4, 12.4, false));
  say("components", readings.componentsReading(1, 4.25, 12.4, false));
  say("components", readings.componentsReading(3, 2, 12.4, true));
  for (const turbulent of [0.9, 0.1, 0.5]) say("return", readings.returnReading(turbulent));
  say("spell", readings.spellReading(0.8, 0.9));
  say("spell", readings.spellReading(0.2, 0.7));
  say("spell", readings.spellReading(0.2, null));
  for (const live of [0.7, 0.3, 0.5]) say("sharpe", readings.sharpeReading(live, 0.5));
  say("industry", readings.industryReading(null, 100, 100, 0.6, 0.4));
  say("industry", readings.industryReading(null, 100, 100, 0.4, 0.4));
  for (const wcss of [100, 112.5, 100.01]) say("industry", readings.industryReading(3, wcss, 100, 0.6, 0.4));
  for (const area of [0.4, 0.52, 0.76, 0.99]) say("ranking", readings.rankingReading(area));
  for (const [threshold, cost] of [[0.17, 1000], [0.17, 1040], [0.5, 1500], [0.05, 1500]]) say("cost", readings.thresholdCostReading({ threshold, rule: 1 / 6, cost, cheapest: 1000 }));
  for (const [precision, recall, flagged] of [[0, 0, 0], [0.3, 0.9, 100], [0.9, 0.2, 100], [0.5, 0.55, 100]]) say("f1", readings.f1Reading({ precision, recall, flagged }));
  for (const [precision, flagged] of [[0.463, 120], [0.002, 120], [0, 0], [0.01, 120]]) say("flagged", readings.flaggedReading(precision, flagged));
  for (const [network, ref] of [[0.05, 0.2], [0.2, 0.2], [0.4, 0.2]]) say("bottleneck", readings.bottleneckReading(network, ref));
  const pca = { train: 2.6, test: 2.7 };
  say("rate", readings.rateReading(pca, [{ train: 2.5, test: 3.1 }, { train: 2.55, test: 3 }]));
  say("rate", readings.rateReading(pca, [{ train: 2, test: 2.2 }]));
  say("rate", readings.rateReading(pca, [{ train: 2.5, test: 3.1 }, { train: 2.7, test: 2.6 }]));

  // Boosting, neighbors, Bayes, margins, softmax
  for (const [count, error] of [[0, 0.33], [3, 0.2], [30, 0.11], [100, 0.16]]) say("boost", readings.boostReading({ count, best: 30, error, lowest: 0.11 }));
  for (const [count, trainError] of [[0, 0.3], [1, 0.3], [10, 0.05], [80, 0]]) say("ada", adaReading({ count, train: trainError }));
  for (const [lambda, gamma, error] of [[0, 0, 0.16], [1, 0.1, 0.11], [0, 2, 0.23], [1, 0, 0.15]]) say("retouch", readings.retouchReading({ lambda, gamma, error, untouched: 0.16 }));
  for (const [share, k] of [[0.8, 5], [0.2, 5], [0.5, 4], [1, 1]]) say("neighbour", readings.neighbourReading({ share, k }));
  for (const [k, error] of [[15, 0.17], [1, 0.25], [99, 0.28]]) say("choose", readings.chooseReading({ k, best: 15, error, reference: 0.17 }));
  for (const [extra, near] of [[0, 0.07], [3, 0.3], [50, 0.78]]) say("dimension", readings.dimensionReading({ extra, near }));
  for (const [words, p] of [[0, 0.4], [2, 0.9], [2, 0.1], [4, 0], [4, NaN]]) say("words", readings.wordsReading({ words, p }));
  for (const p of [0.8, 0.1, 0.52]) say("bells", readings.bellsReading({ p }));
  for (const [columns, gap] of [[1, 0.014], [2, 0.08], [12, 0.2]]) say("repeat", readings.repeatReading({ columns, gap }));
  for (const [own, wrong] of [[false, false], [true, false], [true, true]]) say("margin", readings.marginReading({ own, wrong }));
  for (const supports of [110, 21]) say("soft", readings.softReading({ supports, n: 120 }));
  for (const [kind, trainError, test] of [["linear", 0.365, 0.367], ["poly", 0.155, 0.157], ["rbf", 0, 0.27], ["rbf", 0.365, 0.367]] as const) say("kernel", readings.kernelReading({ kind, train: trainError, test }));
  for (const [done, top] of [["shift", 0.6], ["double", 0.9], ["none", 0.95], ["none", 0.4], ["none", 0.67]] as const) say("scores", readings.scoresReading({ done, top }));
  for (const [steps, top] of [[0, 1 / 3], [50, 0.45], [50, 0.9]]) say("learn", readings.learnReading({ steps, top }));
  for (const sum of [0.6, 1.7, 1.02]) say("rest", readings.restReading({ sum }));

  // Hierarchy, DBSCAN, t-SNE, UMAP
  say("merge", readings.mergeReading({ done: 0, groups: 14, last: 0, next: 0.05 }));
  say("merge", readings.mergeReading({ done: 13, groups: 1, last: 0.6, next: null }));
  say("merge", readings.mergeReading({ done: 11, groups: 3, last: 0.15, next: 0.45 }));
  say("merge", readings.mergeReading({ done: 4, groups: 10, last: 0.07, next: 0.08 }));
  for (const [linkage, found] of [["single", 1], ["single", 0.5], ["ward", 0.65]] as const) say("link", readings.linkReading({ linkage, found }));
  for (const [groups, sectors] of [[12, false], [1, false], [4, true], [7, false], [2, false]] as const) say("stock", readings.stockReading({ groups, stocks: 12, sectors }));
  for (const [kind, near] of [["core", 12], ["border", 4], ["noise", 1], ["noise", 3]] as const) say("kind", readings.kindReading({ kind, near, min: 8 }));
  for (const [done, groups] of [[0, 0], [20, 1], [68, 1], [68, 2]]) say("spread", readings.spreadReading({ done, total: 68, groups }));
  for (const [found, groups, truth, uneven] of [[1, 2, 2, false], [0.3, 11, 2, false], [0.5, 1, 2, false], [0.6, 2, 3, true]] as const) say("radius", readings.radiusReading({ found, groups, truth, uneven }));
  for (const sigma of [0.02, 0.2, 0.05]) say("bell", readings.bellReading({ sigma, typical: 0.05, perplexity: 8 }));
  for (const step of [0, 60, 200, 500]) say("unfold", readings.unfoldReading({ step, last: 500, early: 100 }));
  for (const [shape, order] of [["ten", 0.1], ["ball", null], ["chain", 0.96], ["chain", 0.1]] as const) say("map", readings.mapReading({ shape, order }));
  say("graph", readings.graphReading({ pieces: 4 }));
  say("graph", readings.graphReading({ pieces: 1 }));
  for (const epoch of [0, 100, 270, 300]) say("layout", readings.layoutReading({ epoch, last: 300 }));
  say("duel", readings.duelReading({ shape: "ten", kept, order: 0.1 }));
  say("duel", readings.duelReading({ shape: "ten", kept: { umap: 0.8, tsne: 0.8 }, order: 0.1 }));
  say("duel", readings.duelReading({ shape: "ball", kept, order: null }));
  for (const order of [0.96, 0.75, 0.04]) say("duel", readings.duelReading({ shape: "chain", kept, order }));
  void SHAPES;

  // Polynomials and splines
  for (const [size, train, fresh] of [[2, 0.22, 0.3], [18, 0.003, 3.2], [20, 0.002, 739], [6, 0.016, 0.058], [12, 0.01, 0.09]]) say("curve", readings.curveReading({ size, points: 24, train, fresh, floor: 0.04 }));

  // Quantile regression
  for (const [tau, under, slope, meanSlope] of [[0.9, 0.9, 1.03, 0.56], [0.5, 0.5, 0.55, 0.56]]) say("quantile", readings.quantileReading({ tau, under, slope, meanSlope }));
  for (const [method, shares] of [["quantile", [0.85, 0.77, 0.78]], ["mean", [0.98, 0.8, 0.65]], ["quantile", [0.55, 0.84, 0.93]]] as const) say("band", readings.bandReading({ method, target: 0.8, shares: [...shares] as [number, number, number] }));

  // Poisson regression
  for (const [model, lowest, slope, error] of [["linear", -0.5, 1.2, 3], ["linear", 0.3, 1.2, 3], ["poisson", 0.4, 1.29, 2.6], ["poisson", 0.4, 1.29, 3.4]] as const) say("count", readings.countReading({ model, lowest, slope, error, lineError: 3.2 }));
  for (const phi of [1.05, 3.2]) say("dispersion", readings.dispersionReading({ phi, se: 0.1, seScaled: 0.18 }));
  for (const [offset, slope] of [[false, 1.8], [false, 1.35], [true, 1.35], [true, 1.8]] as const) say("exposure", readings.exposureReading({ offset, slope, truth: 1.3 }));

  // Discriminant analysis
  for (const [kind, world, error, other] of [["qda", "different", 0.18, 0.33], ["lda", "different", 0.33, 0.18], ["lda", "shared", 0.13, 0.15], ["qda", "shared", 0.19, 0.15], ["qda", "shared", 0.11, 0.115], ["qda", "shared", 0.1, 0.12], ["lda", "shared", 0.13, 0.11]] as const) say("discriminant", readings.discriminantReading({ kind, world, n: 8, error, other }));
  for (const [lda, qda] of [[0.15, 0.19], [0.112, 0.113], [0.37, 0.28]]) say("points", readings.pointsReading({ n: 6, lda, qda }));

  for (const [priors, error, recall] of [["equal", 0.13, 0.89], ["equal", 0.08, 0.95], ["estimated", 0.054, 0.64], ["estimated", 0.11, 0.5]] as const) say("priors", readings.priorsReading({ priors, error, always: 0.1, recall }));

  // Extra-trees
  for (const [recipe, error, other, leaves, cuts, otherCuts] of [["extra", 0.152, 0.16, 29, 2843, 71068], ["extra", 0.225, 0.185, 83, 8205, 74229], ["extra", 0.22, 0.17, 29, 8205, 74229], ["forest", 0.16, 0.152, 21, 71068, 2843]] as const) say("extra", readings.extraReading({ recipe, error, other, leaves, cuts, otherCuts, n: 150 }));
  for (const [noise, tries, error, clean] of [[false, 1, 0.22, 0.22], [true, 1, 0.247, 0.225], [true, 2, 0.28, 0.22], [true, 4, 0.2, 0.195]] as const) say("noise trees", readings.noiseTreesReading({ noise, tries, error, clean }));

  for (const [score, meanPath, average, trees] of [[0.74, 3.1, 10.2, 100], [0.38, 14.5, 10.2, 100], [0.5, 10.2, 10.2, 100], [0.6, 7, 10.2, 1], [0.6, 7, 10.2, 3]] as const) say("isolation", readings.isolationReading({ score, meanPath, average, trees }));
  for (const [alerts, precision, recall] of [[0, 1, 0], [15, 1, 1], [42, 0.36, 1], [6, 1, 0.4], [24, 0.63, 1]] as const) say("alerts", readings.alertsReading({ alerts, precision, recall, planted: 15 }));
  for (const [method, world, k, hits] of [["lof", "densities", 10, 9], ["distance", "densities", 10, 0], ["distance", "densities", 2, 8], ["distance", "round", 10, 9], ["lof", "round", 10, 9], ["lof", "group", 5, 4], ["lof", "group", 10, 5]] as const) say("lof", readings.lofReading({ method, world, k, hits, planted: 10 }));
  for (const [world, k, lofAuc, distanceAuc] of [["densities", 30, 0.998, 0.72], ["group", 5, 0.6, 0.57], ["round", 2, 0.78, 1], ["round", 20, 1, 1]] as const) say("lof k", readings.kReading({ world, k, lofAuc, distanceAuc }));
  for (const [loss, wild] of [["squared", false], ["squared", true], ["absolute", true], ["huber", true]] as const) say("gradient loss", readings.lossReading({ loss, wild, distance: 0.3, clean: 0.04 }));
  for (const [trees, error] of [[0, 1], [100, 0.11], [30, 0.15], [200, 0.17]] as const) say("gradient step", readings.shrinkReading({ eta: 0.03, trees, best: 100, error, lowest: 0.11 }));
  for (const [patience, kept, test] of [[0, 300, 0.16], [5, 30, 0.113], [60, 85, 0.13]] as const) say("gradient stop", readings.stopReading({ patience, kept, best: 25, test, lowest: 0.111 }));
  for (const [kernel, shape, error, train, support] of [["rbf", "ring", 0, 0, 11], ["poly", "xor", 0.01, 0.02, 56], ["linear", "xor", 0.48, 0.36, 116], ["linear", "ring", 0.3, 0.28, 40], ["rbf", "moons", 0.1, 0.01, 30], ["poly", "moons", 0.1, 0.08, 30]] as const) say("shape machine", readings.shapeReading({ kernel, shape, error, train, support, points: 120 }));
  for (const kernel of ["rbf", "linear"] as const) say("similarity", readings.similarityReading({ kernel, near: 0.9, far: 1 }));
  for (const [valid, test, isChosen] of [[0, 0.037, true], [0.1, 0.13, false], [0.03, 0.04, false]] as const) say("grid pair", readings.gridReading({ valid, test, chosenTest: 0.037, bestTest: 0.031, isChosen }));
  for (const [seen, atSeen, inGap, beyond] of [[0, 1.02, 1.02, 1.02], [16, 0.22, 0.48, 0.94], [16, 0.2, 0.3, 0.6]] as const) say("process uncertainty", readings.uncertaintyReading({ seen, atSeen, inGap, beyond, prior: 1.02 }));
  for (const [length, amplitude, noise, rmse, coverage] of [[0.8, 1, 0.2, 0.15, 0.96], [0.8, 1, 0.01, 1.07, 0.04], [0.1, 1, 0.2, 0.52, 0.99], [3.2, 1, 0.2, 0.52, 0.56], [0.8, 0.2, 0.2, 0.36, 0.74], [0.8, 1, 0.2, 0.15, 0.7]] as const) say("process settings", readings.processReading({ length, amplitude, noise, rmse, coverage }));
  for (const [evidence, coverage, rmse, isChosen] of [[-9.3, 0.96, 0.15, true], [-36.3, 0.77, 0.08, false], [-10.1, 1, 0.09, false], [-16.1, 1, 0.3, false]] as const) say("process evidence", readings.evidenceReading({ evidence, best: -9.3, coverage, rmse, isChosen }));
  for (const [neighbours, pieces, cross] of [[3, 12, 0], [10, 2, 0], [40, 1, 0.0438], [10, 1, 0.0016]] as const) say("links", readings.linksReading({ neighbours, pieces, groups: 2, cross }));
  for (const [near, groups, suggested] of [[3, 3, 3], [2, 2, 5], [1, 2, 6]] as const) say("spectrum", readings.spectrumReading({ near, groups, suggested }));
  for (const [right, plain, neighbours, pieces, groups, asked] of [[1, 0.63, 10, 2, 2, 2], [1, 1, 10, 3, 3, 3], [0.59, 0.63, 3, 12, 2, 2], [0.58, 0.63, 40, 1, 2, 2], [0.67, 0.67, 10, 3, 2, 3]] as const) say("partition", readings.partitionReading({ right, plain, neighbours, pieces, groups, asked }));
  for (const [r, readable, recovered, rounds] of [[4, 0, 0, 0], [4, 1, 1, 300], [2, 0, 0, 300], [1, 0, 0, 300], [8, 0.5, 1, 300], [4, 0.5, 0.5, 10]] as const) say("nmf parts", readings.partsReading({ r, parts: 4, readable, recovered, rounds }));
  for (const [nmfError, pcaError, nmfReadable, pcaReadable] of [[0.0616, 0.06, 1, 0], [0.06, 0.06, 0.4, 0]] as const) say("nmf versus", readings.versusReading({ nmfError, pcaError, negative: 0.34, nmfReadable, pcaReadable }));
  for (const [r, error, before, readable] of [[1, 0.53, null, 0], [4, 0.0616, 0.28, 1], [5, 0.0611, 0.0616, 0.8], [5, 0.0611, 0.0616, 1]] as const) say("nmf rank", readings.rankReading({ r, error, before, last: 0.0586, readable }));
  // Perceptron, neuron, forward and backward passes
  for (const [step, left] of [[0, 40], [3, 9], [6, 1], [12, 0]]) say("correction", readings.correctionReading({ step, total: 12, left }));
  say("corridor", readings.corridorReading({ corrections: 8, ceiling: 84 }));
  say("corridor", readings.corridorReading({ corrections: 1, ceiling: 84 }));
  for (const [errorsNow, best] of [[16, 8], [9, 8]]) say("mingle", readings.mingleReading({ errors: errorsNow, best }));
  for (const [g, z, a] of [["identity", 1, 1], ["sigmoid", 1, 0.731], ["relu", 1, 1], ["relu", -1, 0]] as const) say("compute", readings.computeReading({ g, z, a }));
  for (const [delta, a] of [[0.001, 0.1], [0.001, 0.99], [0.03, 0.1], [0.8, 0.1], [0.2, 0.5]]) say("slope", readings.slopeReading({ delta, a }));
  for (const [epoch, loss, rose] of [[0, 0.69, false], [3, 0.5, true], [9, 0.3001, false], [4, 0.5, false]] as const) say("training", readings.trainingReading({ epoch, loss, floor: 0.3, rose }));
  for (const [step, hidden] of [[0, [0, 0]], [1, [2, 0]], [2, [2, 0]], [3, [0, 0]], [3, [2, 0]], [3, [2, 3]]] as const) say("pass", readings.passReading({ step, hidden: [...hidden] }));
  for (const [errorsNow, threshold] of [[0, 0.5], [3, 0.4], [3, 0.8]]) say("hidden", readings.hiddenReading({ errors: errorsNow, threshold }));
  for (const [activation, count, layers] of [["none", 1, 1], ["none", 1, 3], ["relu", 14, 2]] as const) say("pieces", readings.piecesReading({ activation, count, layers }));
  for (const [filter, value] of [["horizontal", 0], ["horizontal", 2], ["horizontal", -2], ["vertical", 2], ["vertical", -2]] as const) say("slide", readings.slideReading({ filter, value }));
  for (const filter of ["vertical", "horizontal", "blur", "sharpen"] as const) say("applied", appliedReading(filter));
  for (const [side, stride, unread] of [[28, 1, 1], [28, 1, 3], [14, 2, 0], [28, 1, 0], [26, 1, 0], [30, 1, 0]]) say("size", readings.sizeReading({ side, stride, unread }));
  say("chain", readings.chainReading({ drawn: "vertical", read: "vertical" }));
  say("chain", readings.chainReading({ drawn: "vertical", read: "horizontal" }));
  for (const [epoch, accuracy] of [[0, 0.1], [3, 0.8], [30, 0.99]]) say("filters", readings.filtersReading({ epoch, accuracy }));
  for (const view of [28, 4, 12]) say("view", readings.viewReading({ view, side: 28 }));
  say("nearWord", readings.nearWordReading({ word: "king", nearest: "queen", same: true }));
  say("nearWord", readings.nearWordReading({ word: "king", nearest: "dog", same: false }));
  for (const [epoch, mates] of [[0, 3], [5, 3], [30, 8]]) say("passes", readings.passesReading({ epoch, mates, total: 8 }));
  say("analogy", analogyReading({ a: "king", b: "man", c: "queen", found: "woman", answer: "woman" }));
  say("analogy", analogyReading({ a: "king", b: "man", c: "queen", found: "dog", answer: "woman" }));
  say("sense", readings.senseReading({ sense: "lawyer", top: null }));
  say("sense", readings.senseReading({ sense: "indécis", top: "court" }));
  say("sense", readings.senseReading({ sense: "lawyer", top: "court" }));
  say("reply", readings.replyReading({ epoch: 0, answer: "a", expected: "a", looked: "b" }));
  say("reply", readings.replyReading({ epoch: 4, answer: "a", expected: "a", looked: "b" }));
  say("reply", readings.replyReading({ epoch: 4, answer: "c", expected: "a", looked: "b" }));
  say("follow", readings.followReading({ word: "bank", p: 0.95 }));
  say("follow", readings.followReading({ word: "bank", p: 0.3 }));
  for (const p of [0.999, 0.001, 0.42]) say("chance", readings.chance(p));
  for (const [answer, p, truth, learning] of [[3, 0.95, null, true], [3, 0.95, 3, false], [8, 0.95, 8, false], [3, 0.95, 5, false], [8, 0.95, null, false], [3, 0.7, null, false], [3, 0.4, null, false]] as const) {
    say("digit", readings.digitReading({ answer, p, second: 8, truth, learning }));
  }
  for (const lead of [0.05, 1, 1.5, 3, 8]) say("lead", readings.leadReading({ answer: 3, second: 8, lead }));
  say("lead", readings.leadReading({ answer: 3, second: 8, lead: 12 }));
  for (const seen of [0, 100]) say("school", readings.schoolReading({ seen, accuracy: 0.5 }));
  say("school", readings.schoolReading({ seen: 1000, accuracy: 0.95 }));

  // Losses and optimizers
  for (const [squared, huber, miss] of [[0.01, 0.01, 0.1], [0.01, 0.01, 1], [0.5, 0.49, 1], [0.5, 0.2, 1]]) say("lineLoss", readings.lineLossReading({ squared, absolute: 0.3, huber, miss }));
  for (const margin of [-1, 0, 0.5, 1, 2]) say("leadLoss", readings.leadLossReading(margin));
  for (const [p, cross, squared] of [[0.95, 0.1, 0.1], [0.05, 3, 0.3], [0.5, 1.4, 0.5]]) say("probaLoss", readings.probaLossReading({ p, cross, squared }));
  for (const [mu, withMomentum, without] of [[0, 80, 80], [0.9, Infinity, 90], [0.9, Infinity, Infinity], [0.9, 40, Infinity], [0.9, 40, 160], [0.9, 160, 40], [0.9, 80, 82]]) say("momentum", readings.momentumReading({ mu, with: withMomentum, without }));
  for (const [ratio, sgd, momentum, adam, both] of [[1, 80, 80, 80, 80], [10, Infinity, 90, 60, 50], [10, 40, 80, 60, 40], [10, 80, 90, 60, 50], [10, 80, 40, 60, 30]]) say("uneven", readings.unevenReading({ ratio, sgd, momentum, adam, both }));
  say("noise", readings.noiseReading({ sgd: 0.1, momentum: 0.11, adam: 0.12 }));
  say("noise", readings.noiseReading({ sgd: 0.1, momentum: 0.3, adam: 0.9 }));
  say("noise", readings.noiseReading({ sgd: 0.9, momentum: 0.3, adam: 0.1 }));
  for (const [fn, z, slope] of [["relu", -1, 0], ["leaky", -1, 0.01], ["relu", 1, 1], ["sigmoid", 8, 0.0003], ["tanh", 1, 0.42], ["tanh", 0.2, 0.96], ["sigmoid", 5, 0.007]] as const) say("activationSlope", activationSlopeReading({ fn, z, slope }));
  for (const [first, last] of [[0.6, 1], [1e-4, 0.4], [0.01, 0.1], [1e-5, 1e-5], [0.2, 0.01], [0.1, 0.1], [0, 0.4], [1e-9, 0.4]]) say("layers", readings.layersReading({ first, last }));
  say("depth", readings.depthReading({ behind: [] }));
  say("depth", readings.depthReading({ behind: ["sigmoid"] }));
  say("depth", readings.depthReading({ behind: ["sigmoid", "tanh"] }));
  say("depth", readings.depthReading({ behind: ["sigmoid", "tanh", "leaky"] }));
  say("depth", readings.depthReading({ behind: ["sigmoid", "tanh", "relu", "leaky"] }));
  for (const [x, y] of [[[1, 2], 2], [[1, 2], 2.5], [[1, 2], 4], [[-1, 1], 2], [[2, 0], 0], [[-3, -3], 0]] as const) {
    const pass = walk(COURSE_NET, [...x], y);
    for (const step of [0, 1, 2, 3, 4]) say("backward", readings.backwardReading({ step, pass }));
  }
  for (const [slope, measured] of [[0.5, 0.5], [0, 0], [-0.5, -0.5], [0.5, 0.25]]) say("weight", readings.weightReading({ slope, measured }));
  say("cost", readings.costReading({ ratio: 1234567 }));
  say("cost", readings.costReading({ ratio: 9 }));

  // Bagging and confusion
  for (const draws of [10, 200]) for (const spread of [0.05, 0.1, 0.12]) say("resample", readings.resampleReading({ spread, formula: 0.1, draws }));
  for (const [count, average, single] of [[1, 1, 1], [20, 0.8, 1], [20, 1.2, 1], [20, 1, 1]]) say("average", averageReading({ count, average, single }));
  say("biasVariance", readings.biasVarianceReading({ one: { bias2: 0.001, variance: 0.01 }, bag: { bias2: 0.001, variance: 0.01 } }));
  say("biasVariance", readings.biasVarianceReading({ one: { bias2: 0.001, variance: 0.1 }, bag: { bias2: 0.05, variance: 0.01 } }));
  say("biasVariance", readings.biasVarianceReading({ one: { bias2: 0.001, variance: 0.1 }, bag: { bias2: 0.0004, variance: 0.01 } }));
  for (const [tp, fn, fp, tn] of [[0, 10, 0, 90], [1, 9, 1, 89], [8, 2, 20, 70], [0, 0, 0, 100], [10, 0, 90, 0], [0, 10, 90, 0], [1, 0, 0, 99], [3, 7, 4, 86]]) {
    for (const direction of ["row", "column", "total"] as const) say("direction", readings.directionReading(direction, { tp, fn, fp, tn }));
  }
  for (const [truth, answered, count, row, column] of [[7, 7, 0, 0, 0], [7, 7, 1, 0.1, 0.2], [8, 8, 12, 0.9, 0.8], [7, 3, 0, 0, 0], [7, 3, 1, 0.1, 0.2], [8, 3, 6, 0.12, 0.3]]) say("cell", readings.cellReading({ truth, answered, count, row, column }));
  say("group", readings.groupReading(group(0.1, 0.1), group(0.11, 0.1)));
  say("group", readings.groupReading(group(0.1, 0.2), group(0.1, 0.1)));
  say("group", readings.groupReading(group(0.1, 0.1), group(0.1, 0.2)));
  say("group", readings.groupReading(group(0.2, 0.1), group(0.1, 0.1)));
  say("group", readings.groupReading(group(0.1, 0.1), group(0.2, 0.1)));
  say("group", readings.groupReading(group(0.2, 0.2), group(0.1, 0.1)));
  say("group", readings.groupReading(group(0.2, 0.1), group(0.1, 0.2)));

  // Scaling
  for (const writing of ["raw", "zscore", "minmax", "clipped"] as const) {
    for (const far of [false, true]) for (const share of [0.004, 0.45, 0.8]) say("column", readings.columnReading({ writing, share, far }));
  }
  for (const unit of [1, 1000, 1000000] as const) {
    say("unit", readings.unitReading({ unit, standard: true, errors: reference, reference }));
    say("unit", readings.unitReading({ unit, standard: false, errors: errors(0.28, 0.26), reference }));
    say("unit", readings.unitReading({ unit, standard: false, errors: errors(0.2, 0.28), reference }));
    say("unit", readings.unitReading({ unit, standard: false, errors: errors(0.28, 0.2), reference }));
    say("unit", readings.unitReading({ unit, standard: false, errors: errors(0.2, 0.2), reference }));
  }
  for (const source of ["train", "own", "both"] as const) {
    for (const n of [1, 500]) {
      for (const rise of [0, 0.1]) {
        for (const [announced, real] of [[0.2, 0.2], [0.1, 0.3], [0.4, 0.2], [0.3, 0.3]]) say("arrival", arrivalReading({ source, n, rise, announced, real }));
      }
    }
  }

  // Boundaries
  for (const model of MODELS) {
    for (const [error, best, trainError] of [[0.12, 0.116, 0.1], [0.2, 0.116, 0.19], [0.35, 0.116, 0.1]]) say("boundary", readings.boundaryReading({ model, error, best, train: trainError }));
  }
  say("boundary", readings.boundaryReading({ model: "line", error: 0.351, best: 0.116, train: 0.345, alone: "repaid" }));
  say("boundary", readings.boundaryReading({ model: "line", error: 0.351, best: 0.116, train: 0.345, alone: "default" }));
  for (const a of MODELS) {
    for (const b of MODELS) {
      for (const [apart, clients, errs] of [[0.005, 10, [0.1, 0.1]], [0.1, 200, [0.12, 0.121]], [0.15, 300, [0.12, 0.2]], [0.15, 300, [0.2, 0.12]]] as const) {
        say("pair", readings.pairReading({ a, b, apart, clients, errors: [...errs], firstRight: 0.5 }));
      }
    }
  }
  say("far", readings.farReading({ limit: 1, far: 0.3, best: 0.1 }));
  say("far", readings.farReading({ limit: 0.5, far: undefined, best: 0.1 }));
  say("far", readings.farReading({ limit: 0.5, far: 0.3, best: 0.1 }));
  say("far", readings.farReading({ limit: 0.5, far: 0.11, best: 0.1 }));

  // The mountain
  for (const steep of [0.2, 1, 2]) say("ground", readings.groundReading({ steep, up: "the north-east", down: "the south-west", spot: null }));
  for (const spot of ["sommet", "creux", "col", "plat"] as const) say("ground", readings.groundReading({ steep: 0, up: "none", down: "none", spot }));
  const base = { steps: 40, altitude: -0.9, floor: -0.92, slope: 0.001, edge: false, spot: null };
  say("landing", readings.landingReading({ ...base, steps: 0 }));
  say("landing", readings.landingReading({ ...base, slope: 1.2 }));
  say("landing", readings.landingReading({ ...base, slope: 1.2, edge: true }));
  say("landing", readings.landingReading({ ...base, steps: 1, slope: 1.2 }));
  say("landing", readings.landingReading(base));
  say("landing", readings.landingReading({ ...base, altitude: -0.6 }));
  say("landing", readings.landingReading({ ...base, altitude: 1, spot: "sommet" }));
  say("landing", readings.landingReading({ ...base, altitude: 0.2, spot: "col" }));
  for (const [summits, basins, altitude] of [[2, 1, -0.9], [1, 0, 0], [3, 2, -0.9], [3, 2, 0.1]]) say("relief", readings.reliefReading({ summits, basins, floor: -0.9, altitude }));

  // Encoding
  for (const [scheme, order] of [["codes", "price"], ["codes", "alphabetical"], ["onehot", "price"]] as const) say("encoding", readings.encodingReading({ scheme, order, test: 45, noise: 30 }));
  for (const scheme of ["onehot", "drop", "trap", "codes"] as const) say("columns", readings.columnsReading({ scheme, rank: 11, columns: 12 }));
  for (const [n, pull, bias] of [[2, 0, 0], [1, 5, -20], [12, 5, 20]]) say("rare", readings.rareReading({ n, pull, bias, spread: 40 }));
  for (const scheme of ["naive", "folds", "smooth"] as const) say("leak", readings.leakReading({ scheme, train: 12, test: 31.5, baseline: 60 }));

  // Gaussian mixtures
  for (const [phase, loglik, unsure, finished] of [["start", null, 0, false], ["expect", -20, 0, false], ["expect", -20, 1, false], ["expect", -20, 5, false], ["maximise", -20, 2, false], ["maximise", -12.5, 0, true], ["maximise", -12.5, 1, true], ["maximise", -40, 3, true]] as const) {
    say("step", readings.stepReading({ phase, loglik, unsure, finished, top: -12.5 }));
  }
  for (const kind of ["spherical", "full"] as const) say("blend", readings.blendReading({ shape: "long", kind, mixture: 0.98, kmeans: 0.6, unsure: 0 }));
  say("blend", readings.blendReading({ shape: "unequal", kind: "full", mixture: 0.98, kmeans: 0.8, unsure: 0 }));
  for (const [mixture, unsure] of [[0.9, 0], [0.9, 1], [0.9, 7]]) say("blend", readings.blendReading({ shape: "mixed", kind: "full", mixture, kmeans: 0.8, unsure }));
  say("blend", readings.blendReading({ shape: "mixed", kind: "full", mixture: 0.8, kmeans: 0.8, unsure: 2 }));
  for (const k of [1, 2, 3, 5]) say("criterion", readings.criterionReading({ k, best: 3, loglik: -100.5, bic: 250, bestBic: 240 }));
  say("criterion", readings.criterionReading({ k: 2, best: 1, loglik: -100.5, bic: 250, bestBic: 240 }));
  for (const [stuck, found] of [[1, 0.5], [0, 0.99], [0, 0.7]]) say("collapse", readings.collapseReading({ stuck, narrow: 0.0002, floor: "0.01", found, loglik: 120.4 }));

  // A model
  for (const [error, shown] of [[41, false], [42, true], [48, true], [80, false]] as const) say("hand", readings.handReading({ error, best: 40, shown, found: { slope: 11.6, start: 150 } }));
  for (const degree of [0, 1, 2, 7] as const) {
    for (const [trainError, fresh] of [[30, 60], [10, 70], [45, 35]]) say("family", readings.familyReading({ degree, train: trainError, fresh, line: 50, noise: 45 }));
  }
  for (const degree of [0, 1, 7] as const) for (const [size, said, real] of [[10, 300, 400], [60, 700, 720], [120, 1500, 900], [60, 800, 80]]) say("predict", readings.predictReading({ degree, size, said, real }));
  for (const input of ["size", "street"] as const) {
    for (const fresh of [45, 62, 59, 70]) say("baseline", readings.baselineReading({ input, fresh, baseline: 60, train: 20 }));
  }
  void SIZES;
}

every();

describe("the readings, in English", () => {
  test("the page is in English", () => {
    expect(LANG).toBe("en");
  });

  test("every reading is called with enough arguments to reach its branches", () => {
    expect(ALL.length).toBeGreaterThan(500);
  });

  test("none of them holds French", () => {
    const french = ALL.filter(([, text]) => FRENCH.test(text));
    expect(french).toEqual([]);
  });

  test("none of them holds a number that failed to be written", () => {
    const broken = ALL.filter(([, text]) => BROKEN.test(text));
    expect(broken).toEqual([]);
  });

  test("none of them writes a number the French way", () => {
    const french = ALL.filter(([, text]) => FRENCH_FIGURES.test(text));
    expect(french).toEqual([]);
  });

  test("the names the readings export are in English too", () => {
    for (const text of [...Object.values(readings.MODEL_NAMES), ...Object.values(readings.ALONE_WORDS), ...Object.values(readings.UNIT_WORDS)]) {
      expect(FRENCH.test(text)).toBe(false);
    }
  });

  test("percentages and amounts follow the English style", () => {
    expect(readings.lineReading(0.105, 0.1)).toBe("Very close: within 10% of the minimum loss.");
    expect(readings.walkReading(0, 0, 0.1)).toBe("At the start, the slope is −6.00: the first step will move 0.60 to the right.");
    expect(alertReading({ caught: 1, missed: 7, accuracy: 0.9, baseline: 0.9 })).toMatch(/^1 recession detected out of 8/);
    expect(readings.handReading({ error: 40.5, best: 40, shown: false, found: { slope: 11.6, start: 150 } })).toBe(
      "Your rule is about as good as the best setting: €41 of average error on the 14 apartments, against €40.",
    );
    expect(readings.chance(0.42)).toBe("42%");
    expect(readings.directionReading("row", { tp: 1, fn: 9, fp: 0, tn: 90 })).toBe("Of the 10 clients who defaulted, 1 is turned down; of the 90 good clients, none is.");
  });
});
