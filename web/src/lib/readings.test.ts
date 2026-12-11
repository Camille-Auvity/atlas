import { describe, expect, test } from "vitest";
import {
  alertReading, adaReading, angleReading, boostReading, bottleneckReading, batchReading, biasReading, componentsReading, cutReading, f1Reading, flaggedReading, foldsReading, forestReading, industryReading, lineReading, networkReading, parabolaReading, penaltyReading, thresholdCostReading,
  planeReading, rankingReading, returnReading, rateReading, seedsReading, sharpeReading, spellReading, testReading, treeReading, walkReading, momentumReading, noiseReading, unevenReading,
} from "./readings";
import { computeReading, slopeReading, trainingReading } from "./readings";
import { blendReading, collapseReading, criterionReading, stepReading } from "./readings";
import { hiddenReading, passReading, analogyReading, appliedReading, chainReading, filtersReading, nearWordReading, passesReading, piecesReading, viewReading, sizeReading, slideReading } from "./readings";
import { followReading, replyReading, senseReading } from "./readings";
import { digitReading, leadReading, schoolReading } from "./readings";
import { linkReading, mergeReading, stockReading } from "./readings";
import { kindReading, radiusReading, spreadReading } from "./readings";
import { bellReading, mapReading, unfoldReading } from "./readings";
import { retouchReading } from "./readings";
import { groundReading, landingReading, reliefReading } from "./readings";
import { baselineReading, columnsReading, encodingReading, familyReading, handReading, leakReading, predictReading, rareReading } from "./readings";
import { duelReading, graphReading, layoutReading } from "./readings";
import { correctionReading, corridorReading, mingleReading } from "./readings";
import { chooseReading, dimensionReading, neighbourReading } from "./readings";
import { bellsReading, repeatReading, wordsReading } from "./readings";
import { kernelReading, marginReading, softReading } from "./readings";
import { learnReading, restReading, scoresReading } from "./readings";
import { leadLossReading, lineLossReading, probaLossReading } from "./readings";
import { cellReading, directionReading, groupReading } from "./readings";
import { activationSlopeReading, depthReading, layersReading } from "./readings";
import { COURSE_NET } from "./demos/net";
import { walk } from "./demos/backprop";
import { backwardReading, costReading, weightReading } from "./readings";
import { averageReading, biasVarianceReading, resampleReading } from "./readings";
import { arrivalReading, columnReading, unitReading } from "./readings";
import { boundaryReading, farReading, pairReading } from "./readings";
import { alertsReading, evidenceReading, processReading, uncertaintyReading, shapeReading, similarityReading, gridReading, lossReading, shrinkReading, stopReading, isolationReading, kReading, lofReading, bandReading, countReading, discriminantReading, extraReading, noiseTreesReading, pointsReading, priorsReading, curveReading, dispersionReading, exposureReading, quantileReading, linksReading, spectrumReading, partitionReading, partsReading, versusReading, rankReading } from "./readings";

describe("train and test", () => {
  test("a gap inside the uncertainty proves nothing; beyond it, it is named with its direction", () => {
    expect(testReading(0.05, 0.05)).toMatch(/reste dans l’incertitude/);
    expect(testReading(0.2, 0.05)).toMatch(/nettement plus dur/);
    expect(testReading(-0.2, 0.05)).toMatch(/nettement plus facile/);
  });
});

describe("bias and variance", () => {
  test("names the part that weighs most", () => {
    expect(biasReading(60, 0.01, 0.01, 0.07)).toMatch(/vient du bruit/);
    expect(biasReading(60, 0.2, 0.01, 0.07)).toMatch(/biais domine/);
    expect(biasReading(60, 0.01, 0.2, 0.07)).toMatch(/variance domine/);
  });
  test("one sample cannot show any variance", () => {
    expect(biasReading(1, 0.2, 0, 0.07)).toMatch(/Un seul tirage/);
  });
});

describe("cross-validation", () => {
  const curve = [
    { degree: 1, mean: 0.5, se: 0.02, training: 0 },
    { degree: 2, mean: 0.11, se: 0.02, training: 0 },
    { degree: 3, mean: 0.1, se: 0.02, training: 0 },
    { degree: 4, mean: Number.NaN, se: Number.NaN, training: 0 },
  ];
  test("places the chosen degree against the best score and its standard error", () => {
    expect(foldsReading(3, curve)).toMatch(/obtient le meilleur score/);
    expect(foldsReading(2, curve)).toMatch(/moins d’une erreur type.*degré 3/);
    expect(foldsReading(1, curve)).toMatch(/Plus d’une erreur type.*degré 3/);
  });
  test("says when no fold could be scored", () => {
    expect(foldsReading(4, curve)).toMatch(/assez de points/);
  });
});

describe("a line placed by hand", () => {
  test("says how far its loss is from the smallest possible", () => {
    expect(lineReading(0.1, 0.1)).toMatch(/perte minimale : aucune droite/);
    expect(lineReading(0.105, 0.1)).toMatch(/moins de 10 %/);
    expect(lineReading(0.35, 0.1)).toMatch(/3,5 fois/);
  });
  test("does not divide by a loss of zero", () => {
    expect(lineReading(0.2, 0)).toMatch(/passe exactement/);
    expect(lineReading(0, 0)).toMatch(/aucune droite/);
  });
});

describe("an alert threshold", () => {
  const at = (caught: number, missed: number, accuracy: number) => alertReading({ caught, missed, accuracy, baseline: 0.9 });
  test("sets the recessions caught against never sounding the alarm", () => {
    expect(at(0, 8, 0.9)).toMatch(/aucune des 8 récessions/);
    expect(at(5, 3, 0.85)).toMatch(/^5 récessions détectées sur 8.*moins de bonnes réponses/);
    expect(at(1, 7, 0.9)).toMatch(/^1 récession détectée sur 8.*pas plus de bonnes réponses/);
    expect(at(6, 2, 0.95)).toMatch(/^6 récessions détectées sur 8.*plus de bonnes réponses/);
  });
  test("says when there is nothing to catch", () => {
    expect(at(0, 0, 0.9)).toMatch(/rien à détecter/);
  });
});

describe("a penalty strength", () => {
  const grid = [{ lambda: 0.001, test: 0.4 }, { lambda: 0.1, test: 0.1 }, { lambda: 10, test: 0.5 }];
  test("is placed against the λ that does best on the test points", () => {
    expect(penaltyReading(0.001, 0.4, 0, 9, grid)).toMatch(/Trop peu de pénalité/);
    expect(penaltyReading(0.09, 0.105, 2, 9, grid)).toMatch(/Près du meilleur λ.*validation croisée/);
    expect(penaltyReading(10, 0.5, 3, 9, grid)).toMatch(/Trop de pénalité/);
  });
  test("says when nothing is left of the curve", () => {
    expect(penaltyReading(10, 0.5, 9, 9, grid)).toMatch(/Tous les coefficients sont nuls/);
  });
});

describe("a cut placed by hand", () => {
  test("is set against the best cut of the same data", () => {
    expect(cutReading(0.2, 0.2)).toMatch(/meilleure coupe possible/);
    expect(cutReading(0.05, 0.2)).toMatch(/25 % du gain de la meilleure/);
    expect(cutReading(0, 0.2)).toMatch(/ne sépare rien/);
    expect(cutReading(0.3, 0.2)).toMatch(/meilleure coupe autorisée/);
  });
});

describe("a decision tree", () => {
  test("compares its mistakes on new clients and on its own", () => {
    expect(treeReading(0, 0.18, 40)).toMatch(/^18,0 points.*appris le bruit/);
    expect(treeReading(0.1, 0.15, 8)).toMatch(/^5,0 points d’erreur en plus/);
    expect(treeReading(0.12, 0.13, 4)).toMatch(/Presque autant/);
    expect(treeReading(0.3, 0.3, 1)).toMatch(/Aucune question/);
  });
});

describe("a random forest", () => {
  test("is set against one tree on its own", () => {
    expect(forestReading(1, 0.2, 0.2)).toMatch(/Un seul arbre/);
    expect(forestReading(100, 0.12, 0.18)).toMatch(/6,0 points d’erreur de moins/);
    expect(forestReading(3, 0.22, 0.18)).toMatch(/moins bien/);
    expect(forestReading(100, 0.18, 0.181)).toMatch(/pas mieux/);
  });
});

describe("a descent", () => {
  test("step by step, says which way the next step goes and how far", () => {
    expect(walkReading(0, 0, 0.1)).toBe("Au départ, la pente vaut −6,00 : le premier pas avancera de 0,60 vers la droite.");
    expect(walkReading(2, 5, 0.1)).toBe("La pente vaut 4,00 : le prochain pas avance de 0,40 vers la gauche.");
    expect(walkReading(30, 2.996, 0.1)).toMatch(/Presque arrivé/);
    expect(walkReading(0, 3, 0.1)).toMatch(/Presque arrivé/);
  });
  test("on a parabola, says whether the step lands, approaches or runs away", () => {
    expect(parabolaReading(40, -1.2)).toMatch(/de plus en plus loin/);
    expect(parabolaReading(6, -1)).toMatch(/sans jamais se rapprocher/);
    expect(parabolaReading(3.001, 0.8)).toMatch(/Arrivé/);
    expect(parabolaReading(1, 0.8)).toMatch(/même côté/);
    expect(parabolaReading(4, -0.5)).toMatch(/de part et d’autre/);
  });
  test("with two coefficients, names the ceiling before the distance left", () => {
    expect(planeReading(0.6, 0.5, 9, 3)).toMatch(/dépasse le plafond/);
    expect(planeReading(0.4, 0.5, 0.001, 3)).toMatch(/mille fois plus près/);
    expect(planeReading(0.4, 0.5, 0.75, 3)).toMatch(/25 % de la distance de départ/);
  });
  test("by batches, is set against the descent on all the rows", () => {
    expect(batchReading(0, 1, 0.5, 0.5)).toMatch(/Pas encore/);
    expect(batchReading(2, 400, 0.5, 0.5)).toMatch(/descente complète/);
    expect(batchReading(2, 1, Number.POSITIVE_INFINITY, 0.5)).toMatch(/explose/);
    expect(batchReading(1, 1, 0.1, 0.5)).toMatch(/^Après 1 époque, les paquets sont plus près/);
    expect(batchReading(3, 32, 0.9, 0.5)).toMatch(/^Après 3 époques, les paquets sont plus loin/);
    expect(batchReading(3, 32, 0.5, 0.5)).toMatch(/à peu près à la même distance/);
  });
});

describe("a network in training", () => {
  const valid = [1, 0.5, 0.2, 0.3, 0.4];
  const train = [1, 0.5, 0.2, 0.1, 0.05];
  test("places the epoch shown against the best validation loss of the run", () => {
    expect(networkReading(0, train, valid)).toMatch(/rien appris/);
    expect(networkReading(1, train, valid)).toMatch(/vient plus tard, à l’époque 2/);
    expect(networkReading(2, train, valid)).toMatch(/Proche de la meilleure/);
    expect(networkReading(4, train, valid)).toMatch(/à l’époque 2.*apprend maintenant le bruit/);
  });
  test("does not blame the noise when the training loss rose too", () => {
    expect(networkReading(4, [1, 0.5, 0.2, 0.3, 0.6], valid)).toMatch(/entraînement est instable/);
  });
  test("says when training blew up", () => {
    expect(networkReading(4, train, [1, 0.5, 0.2, 0.3, Number.NaN])).toMatch(/explosé/);
  });
  test("over ten seeds, gives the spread and what averaging does", () => {
    expect(seedsReading([0.1, 0.2], 0.12)).toMatch(/entre 10,0 % et 20,0 %.*fait mieux qu’un réseau en moyenne/);
    expect(seedsReading([0.1, 0.1], 0.1)).toMatch(/ne fait pas mieux/);
    expect(seedsReading([0.16, 0.22], 0.15)).toMatch(/fait mieux que le meilleur d’entre eux/);
  });
});

describe("principal components", () => {
  test("a direction is set against the first component", () => {
    expect(angleReading(0.9, 0.9, 0.1)).toMatch(/sur PC1/);
    expect(angleReading(0.1, 0.9, 0.1)).toMatch(/celle de PC2/);
    expect(angleReading(0.45, 0.9, 0.1)).toMatch(/50 % de ce que porte PC1/);
  });
  test("a rebuilt curve says what is left over", () => {
    expect(componentsReading(0, 12.4, 12.4, false)).toMatch(/moyenne seule/);
    expect(componentsReading(1, 4.25, 12.4, false)).toMatch(/^Avec 1 composante, il reste 4,3 pb.*12,4 pb/);
    expect(componentsReading(3, 2, 12.4, true)).toMatch(/^Avec les poids appris avant et 3 composantes/);
  });
});

describe("market regimes", () => {
  test("one return on its own leans to a regime, or cannot tell", () => {
    expect(returnReading(0.9)).toMatch(/régime agité/);
    expect(returnReading(0.1)).toMatch(/régime calme/);
    expect(returnReading(0.5)).toMatch(/ne permet pas de trancher/);
  });
  test("a month is named by its filtered probability, and says when hindsight disagrees", () => {
    expect(spellReading(0.8, 0.9)).toBe("À la fin de ce mois, l’agitation est le régime le plus probable.");
    expect(spellReading(0.2, 0.7)).toMatch(/le calme est le régime le plus probable ; avec la suite connue, c’est l’inverse/);
    expect(spellReading(0.2, null)).not.toMatch(/inverse/);
  });
  test("the strategy that could really be followed is set against staying invested", () => {
    expect(sharpeReading(0.7, 0.5)).toMatch(/fait mieux que/);
    expect(sharpeReading(0.3, 0.5)).toMatch(/fait moins bien que/);
    expect(sharpeReading(0.5, 0.502)).toMatch(/jeu égal/);
  });
});

describe("industries grouped by k-means", () => {
  test("the best grouping is read through its correlations", () => {
    expect(industryReading(null, 100, 100, 0.6, 0.4)).toMatch(/bougent plus ensemble qu’entre groupes/);
    expect(industryReading(null, 100, 100, 0.4, 0.4)).toMatch(/ne bougent pas plus ensemble/);
  });
  test("a single start is set against the best of a hundred", () => {
    expect(industryReading(3, 100, 100, 0.6, 0.4)).toBe("Le lancement 3 arrive aussi bas que le meilleur de 100 départs.");
    expect(industryReading(3, 112.5, 100, 0.6, 0.4)).toBe("Le lancement 3 s’arrête 12,5 % au-dessus du meilleur de 100 départs.");
    expect(industryReading(3, 100.01, 100, 0.6, 0.4)).toMatch(/à peine au-dessus/);
  });
});

describe("a ranking and its AUC", () => {
  test("below one half the ranking is upside down, near one half it is a coin toss", () => {
    expect(rankingReading(0.4)).toMatch(/à l’envers/);
    expect(rankingReading(0.52)).toMatch(/tirage au sort/);
  });
  test("otherwise it names the share of pairs ranked the right way, and doubts a near-perfect one", () => {
    expect(rankingReading(0.76)).toMatch(/76,0 % des paires/);
    expect(rankingReading(0.76)).not.toMatch(/soupçon/);
    expect(rankingReading(0.99)).toMatch(/soupçon/);
  });
});

describe("a threshold and its cost", () => {
  const at = (threshold: number, cost: number) => thresholdCostReading({ threshold, rule: 1 / 6, cost, cheapest: 1000 });
  test("the cheapest threshold is named, one close to it is too", () => {
    expect(at(0.17, 1000)).toMatch(/moins coûteux/);
    expect(at(0.17, 1040)).toMatch(/moins de 5 %/);
  });
  test("a threshold far from the cheapest says on which side it errs", () => {
    expect(at(0.5, 1500)).toMatch(/manqués/);
    expect(at(0.05, 1500)).toMatch(/refusés/);
  });
});

describe("precision, recall and their F1", () => {
  const at = (precision: number, recall: number, flagged = 100) => f1Reading({ precision, recall, flagged });
  test("says when nobody is flagged", () => {
    expect(at(0, 0, 0)).toMatch(/Personne n’est refusé/);
  });
  test("names the weaker of the two, which holds the F1 down", () => {
    expect(at(0.3, 0.9)).toMatch(/F1 reste tiré vers la précision/);
    expect(at(0.9, 0.2)).toMatch(/F1 reste tiré vers le rappel/);
    expect(at(0.5, 0.55)).toMatch(/du même ordre/);
  });
  test("reads precision as a count out of a hundred refusals", () => {
    expect(flaggedReading(0.463, 120)).toMatch(/Sur 100 clients refusés, environ 46 font/);
    expect(flaggedReading(0.002, 120)).toMatch(/moins d’un/);
    expect(flaggedReading(0, 0)).toMatch(/n’est pas définie/);
  });
});

describe("an autoencoder against PCA", () => {
  test("says which rebuilds better, or that they are level", () => {
    expect(bottleneckReading(0.05, 0.2)).toMatch(/nettement mieux/);
    expect(bottleneckReading(0.2, 0.2)).toMatch(/jeu égal/);
    expect(bottleneckReading(0.039, 0.035)).toMatch(/jeu égal/);
    expect(bottleneckReading(0.4, 0.2)).toMatch(/moins bien/);
  });
  test("tells a gain on the training months from a gain on new ones", () => {
    const pca = { train: 2.6, test: 2.7 };
    expect(rateReading(pca, [{ train: 2.5, test: 3.1 }, { train: 2.55, test: 3 }])).toMatch(/moins bon sur de nouveaux mois/);
    expect(rateReading(pca, [{ train: 2, test: 2.2 }])).toMatch(/fait mieux sur de nouveaux mois/);
    expect(rateReading(pca, [{ train: 2.5, test: 3.1 }, { train: 2.7, test: 2.6 }])).toMatch(/dépend du point de départ/);
  });
});

describe("boosting readings", () => {
  test("says where the number of trees stands against the best of the recipe", () => {
    expect(boostReading({ count: 0, best: 30, error: 0.33, lowest: 0.11 })).toMatch(/la moyenne partout/);
    expect(boostReading({ count: 3, best: 30, error: 0.2, lowest: 0.11 })).toMatch(/Trop peu/);
    expect(boostReading({ count: 30, best: 30, error: 0.11, lowest: 0.11 })).toMatch(/Proche du meilleur/);
    expect(boostReading({ count: 100, best: 30, error: 0.16, lowest: 0.11 })).toMatch(/apprend maintenant le bruit/);
  });
  test("follows AdaBoost from equal weights to a vote", () => {
    expect(adaReading({ count: 0, train: 0.3 })).toMatch(/pèsent autant/);
    expect(adaReading({ count: 1, train: 0.3 })).toMatch(/Une seule souche/);
    expect(adaReading({ count: 10, train: 0.05 })).toMatch(/que les précédentes rataient/);
    expect(adaReading({ count: 80, train: 0 })).toMatch(/Plus aucune erreur d’entraînement/);
  });
  test("weighs what lambda and gamma bring against the untouched trees", () => {
    expect(retouchReading({ lambda: 0, gamma: 0, error: 0.16, untouched: 0.16 })).toMatch(/Aucune retouche/);
    expect(retouchReading({ lambda: 1, gamma: 0.1, error: 0.11, untouched: 0.16 })).toMatch(/La retouche paie/);
    expect(retouchReading({ lambda: 0, gamma: 2, error: 0.23, untouched: 0.16 })).toMatch(/Trop sévère/);
    expect(retouchReading({ lambda: 1, gamma: 0, error: 0.15, untouched: 0.16 })).toMatch(/Peu d’effet/);
  });
});

describe("nearest-neighbour readings", () => {
  test("says how the neighbours vote", () => {
    expect(neighbourReading({ share: 0.8, k: 5 })).toMatch(/classe ce client « défaut »/);
    expect(neighbourReading({ share: 0.2, k: 5 })).toMatch(/classe ce client « sans défaut »/);
    expect(neighbourReading({ share: 0.5, k: 4 })).toMatch(/à égalité/);
    expect(neighbourReading({ share: 1, k: 1 })).toMatch(/Un seul voisin/);
  });
  test("places a k against the one cross-validation picks", () => {
    expect(chooseReading({ k: 15, best: 15, error: 0.17, reference: 0.17 })).toMatch(/Proche/);
    expect(chooseReading({ k: 1, best: 15, error: 0.25, reference: 0.17 })).toMatch(/trop petit/);
    expect(chooseReading({ k: 99, best: 15, error: 0.28, reference: 0.17 })).toMatch(/trop grand/);
  });
  test("follows the neighbours as they drift away", () => {
    expect(dimensionReading({ extra: 0, near: 0.07 })).toMatch(/vraiment proches/);
    expect(dimensionReading({ extra: 3, near: 0.3 })).toMatch(/s’éloignent/);
    expect(dimensionReading({ extra: 50, near: 0.78 })).toMatch(/presque aussi loin/);
  });
});

describe("naive Bayes readings", () => {
  test("says what the words of a headline lean towards", () => {
    expect(wordsReading({ words: 0, p: 0.4 })).toMatch(/que l’a priori/);
    expect(wordsReading({ words: 2, p: 0.9 })).toMatch(/vers la mauvaise nouvelle/);
    expect(wordsReading({ words: 2, p: 0.1 })).toMatch(/vers la bonne nouvelle/);
    expect(wordsReading({ words: 4, p: 0 })).toMatch(/comptage nul/);
    expect(wordsReading({ words: 4, p: NaN })).toMatch(/exclues/);
  });
  test("says which class explains a client better", () => {
    expect(bellsReading({ p: 0.8 })).toMatch(/le défaut/);
    expect(bellsReading({ p: 0.1 })).toMatch(/le remboursement/);
    expect(bellsReading({ p: 0.52 })).toMatch(/presque aussi bien/);
  });
  test("follows how sure repeated clues make the model", () => {
    expect(repeatReading({ columns: 1, gap: 0.014 })).toMatch(/tiennent parole/);
    expect(repeatReading({ columns: 2, gap: 0.08 })).toMatch(/trop sûr/);
    expect(repeatReading({ columns: 12, gap: 0.2 })).toMatch(/quasi-certitudes/);
  });
});

describe("support vector machine readings", () => {
  test("says what the reader's client did to the boundary", () => {
    expect(marginReading({ own: false, wrong: false })).toMatch(/ne bouge pas/);
    expect(marginReading({ own: true, wrong: false })).toMatch(/vecteur de support/);
    expect(marginReading({ own: true, wrong: true })).toMatch(/chez l’autre classe/);
  });
  test("says how many clients the strip leans on", () => {
    expect(softReading({ supports: 110, n: 120 })).toMatch(/Marge large/);
    expect(softReading({ supports: 21, n: 120 })).toMatch(/Marge étroite/);
  });
  test("says what each kernel does with the disk", () => {
    expect(kernelReading({ kind: "linear", train: 0.365, test: 0.367 })).toMatch(/Aucune droite/);
    expect(kernelReading({ kind: "poly", train: 0.155, test: 0.157 })).toMatch(/courbe la frontière/);
    expect(kernelReading({ kind: "rbf", train: 0, test: 0.27 })).toMatch(/chaque client/);
    expect(kernelReading({ kind: "rbf", train: 0.365, test: 0.367 })).toMatch(/trop large/);
    expect(kernelReading({ kind: "rbf", train: 0.145, test: 0.156 })).toMatch(/courbe la frontière/);
  });
});

describe("softmax readings", () => {
  test("says what was done to the three scores", () => {
    expect(scoresReading({ done: "shift", top: 0.6 })).toMatch(/seuls les écarts comptent/);
    expect(scoresReading({ done: "double", top: 0.9 })).toMatch(/plus tranché/);
    expect(scoresReading({ done: "none", top: 0.95 })).toMatch(/écrase les autres/);
    expect(scoresReading({ done: "none", top: 0.4 })).toMatch(/hésite/);
    expect(scoresReading({ done: "none", top: 0.67 })).toMatch(/sans effacer/);
  });
  test("says where the training and the client stand", () => {
    expect(learnReading({ steps: 0, top: 1 / 3 })).toMatch(/un tiers/);
    expect(learnReading({ steps: 50, top: 0.45 })).toMatch(/entre plusieurs classes/);
    expect(learnReading({ steps: 50, top: 0.9 })).toMatch(/penche nettement/);
  });
  test("says what the three separate answers add up to", () => {
    expect(restReading({ sum: 0.6 })).toMatch(/laissent un trou/);
    expect(restReading({ sum: 1.7 })).toMatch(/dépassent 100 %/);
    expect(restReading({ sum: 1.02 })).toMatch(/à peu près ensemble/);
  });
});

describe("hierarchical clustering readings", () => {
  test("says where the merging stands", () => {
    expect(mergeReading({ done: 0, groups: 14, last: 0, next: 0.05 })).toMatch(/son propre groupe/);
    expect(mergeReading({ done: 13, groups: 1, last: 0.6, next: null })).toMatch(/arbre est complet/);
    expect(mergeReading({ done: 11, groups: 3, last: 0.15, next: 0.45 })).toMatch(/bien plus cher/);
    expect(mergeReading({ done: 4, groups: 10, last: 0.07, next: 0.08 })).toMatch(/les plus proches/);
  });
  test("says what a linkage makes of a shape", () => {
    expect(linkReading({ linkage: "single", found: 1 })).toMatch(/retrouve/);
    expect(linkReading({ linkage: "single", found: 0.5 })).toMatch(/de proche en proche/);
    expect(linkReading({ linkage: "ward", found: 0.65 })).toMatch(/compacts/);
  });
  test("says what a cut makes of the stocks", () => {
    expect(stockReading({ groups: 12, stocks: 12, sectors: false })).toMatch(/Aucun titre/);
    expect(stockReading({ groups: 1, stocks: 12, sectors: false })).toMatch(/Un seul groupe/);
    expect(stockReading({ groups: 4, stocks: 12, sectors: true })).toMatch(/quatre secteurs/);
    expect(stockReading({ groups: 7, stocks: 12, sectors: false })).toMatch(/en morceaux/);
    expect(stockReading({ groups: 2, stocks: 12, sectors: false })).toMatch(/se retrouvent ensemble/);
  });
});

describe("DBSCAN readings", () => {
  test("says why a point is of its kind", () => {
    expect(kindReading({ kind: "core", near: 12, min: 8 })).toMatch(/au cœur/);
    expect(kindReading({ kind: "border", near: 4, min: 8 })).toMatch(/au bord/);
    expect(kindReading({ kind: "noise", near: 1, min: 8 })).toMatch(/c’est du bruit/);
  });
  test("says where the spreading stands", () => {
    expect(spreadReading({ done: 0, total: 68, groups: 0 })).toMatch(/premier point au cœur/);
    expect(spreadReading({ done: 20, total: 68, groups: 1 })).toMatch(/de proche en proche/);
    expect(spreadReading({ done: 68, total: 68, groups: 2 })).toMatch(/finie : 2 groupes/);
  });
  test("says what a radius makes of a shape", () => {
    expect(radiusReading({ found: 1, groups: 2, truth: 2, uneven: false })).toMatch(/retrouve/);
    expect(radiusReading({ found: 0.3, groups: 11, truth: 2, uneven: false })).toMatch(/trop court/);
    expect(radiusReading({ found: 0.5, groups: 1, truth: 2, uneven: false })).toMatch(/trop long/);
    expect(radiusReading({ found: 0.6, groups: 2, truth: 3, uneven: true })).toMatch(/Aucun rayon/);
  });
});

describe("t-SNE readings", () => {
  test("says what the width of a point's bell tells about its surroundings", () => {
    expect(bellReading({ sigma: 0.02, typical: 0.05, perplexity: 8 })).toMatch(/Zone serrée/);
    expect(bellReading({ sigma: 0.2, typical: 0.05, perplexity: 8 })).toMatch(/Zone vide/);
    expect(bellReading({ sigma: 0.05, typical: 0.05, perplexity: 8 })).toMatch(/ordinaire/);
    expect(bellReading({ sigma: 0.05, typical: 0.05, perplexity: 8 })).toMatch(/8 voisins/);
  });
  test("says where the unfolding of a map stands", () => {
    expect(unfoldReading({ step: 0, last: 500, early: 100 })).toMatch(/au hasard/);
    expect(unfoldReading({ step: 60, last: 500, early: 100 })).toMatch(/Exagération/);
    expect(unfoldReading({ step: 200, last: 500, early: 100 })).toMatch(/se détend/);
    expect(unfoldReading({ step: 500, last: 500, early: 100 })).toMatch(/fini de bouger/);
  });
  test("says what the two maps of a shape are worth", () => {
    expect(mapReading({ shape: "ten", order: 0.7 })).toMatch(/Dix groupes/);
    expect(mapReading({ shape: "ball", order: null })).toMatch(/boule/);
    expect(mapReading({ shape: "chain", order: 0.99 })).toMatch(/le donnait déjà/);
    expect(mapReading({ shape: "chain", order: 0.4 })).toMatch(/perdu/);
  });
});

describe("UMAP readings", () => {
  test("says whether the graph holds together", () => {
    expect(graphReading({ pieces: 4 })).toMatch(/4 morceaux/);
    expect(graphReading({ pieces: 1 })).toMatch(/d’un seul tenant/);
  });
  test("says where the layout of a map stands", () => {
    expect(layoutReading({ epoch: 0, last: 300 })).toMatch(/graphe lui-même/);
    expect(layoutReading({ epoch: 100, last: 300 })).toMatch(/repoussés/);
    expect(layoutReading({ epoch: 270, last: 300 })).toMatch(/Le pas devient très petit/);
    expect(layoutReading({ epoch: 300, last: 300 })).toMatch(/fini de bouger/);
  });
  test("says what the map of a shape is worth beside that of t-SNE", () => {
    const kept = { umap: 0.7, tsne: 0.8 };
    expect(duelReading({ shape: "ten", kept, order: 0.1 })).toMatch(/t-SNE garde ici plus de voisins/);
    expect(duelReading({ shape: "ten", kept: { umap: 0.8, tsne: 0.8 }, order: 0.1 })).toMatch(/à peu près autant/);
    expect(duelReading({ shape: "ball", kept, order: null })).toMatch(/boule/);
    expect(duelReading({ shape: "chain", kept, order: 0.96 })).toMatch(/dans leur ordre/);
    expect(duelReading({ shape: "chain", kept, order: 0.75 })).toMatch(/en partie/);
    expect(duelReading({ shape: "chain", kept, order: 0.04 })).toMatch(/perdu l’ordre/);
  });
});

describe("perceptron readings", () => {
  test("says where the corrections stand", () => {
    expect(correctionReading({ step: 0, total: 12, left: 40 })).toMatch(/aucune droite/);
    expect(correctionReading({ step: 3, total: 12, left: 9 })).toMatch(/tourne en sa faveur.*9 erreurs/);
    expect(correctionReading({ step: 6, total: 12, left: 1 })).toMatch(/1 erreur\./);
    expect(correctionReading({ step: 12, total: 12, left: 0 })).toMatch(/s’arrête/);
  });
  test("sets the corrections made beside the ceiling", () => {
    expect(corridorReading({ corrections: 8, ceiling: 84 })).toMatch(/8 corrections.*84/);
  });
  test("says whether the line of the moment is worth the best one met", () => {
    expect(mingleReading({ errors: 16, best: 8 })).toMatch(/ne vaut pas/);
    expect(mingleReading({ errors: 9, best: 8 })).toMatch(/proche/);
  });
});

describe("single neuron readings", () => {
  test("says what each function does to the sum", () => {
    expect(computeReading({ g: "identity", z: 1, a: 1 })).toMatch(/régression linéaire/);
    expect(computeReading({ g: "sigmoid", z: 1, a: 0.731 })).toMatch(/entre 0 et 1.*0,73/);
    expect(computeReading({ g: "relu", z: 1, a: 1 })).toMatch(/laisse passer/);
    expect(computeReading({ g: "relu", z: -0.5, a: 0 })).toMatch(/éteint/);
  });
  test("tells a flat slope on a wrong answer from one on a right answer", () => {
    expect(slopeReading({ delta: -0.0003, a: 0.0003 })).toMatch(/presque nulle.*se trompe/);
    expect(slopeReading({ delta: -0.0001, a: 0.99 })).toMatch(/presque nulle.*raison/);
    expect(slopeReading({ delta: -0.99, a: 0.01 })).toMatch(/forte/);
    expect(slopeReading({ delta: -0.2, a: 0.6 })).toMatch(/mesurée/);
    expect(slopeReading({ delta: -0.017, a: 0.018 })).toMatch(/faible alors que le neurone se trompe/);
  });
  test("says where the learning stands", () => {
    expect(trainingReading({ epoch: 0, loss: 0.693, floor: 0.29, rose: false })).toMatch(/Avant le premier pas/);
    expect(trainingReading({ epoch: 4, loss: 0.5, floor: 0.29, rose: false })).toMatch(/descend/);
    expect(trainingReading({ epoch: 4, loss: 1.7, floor: 0.29, rose: true })).toMatch(/remonter/);
    expect(trainingReading({ epoch: 90, loss: 0.291, floor: 0.29, rose: false })).toMatch(/régression logistique/);
  });
});

describe("forward pass readings", () => {
  test("follows the pass neuron after neuron", () => {
    expect(passReading({ step: 0, hidden: [0, 1] })).toMatch(/pas commencé/);
    expect(passReading({ step: 1, hidden: [0, 1] })).toMatch(/neurone 1.*éteint/);
    expect(passReading({ step: 2, hidden: [0, 1] })).toMatch(/neurone 2.*allumé/);
    expect(passReading({ step: 3, hidden: [0, 1] })).toMatch(/Un neurone est éteint/);
    expect(passReading({ step: 3, hidden: [0, 0] })).toMatch(/Les deux neurones sont éteints/);
    expect(passReading({ step: 3, hidden: [2, 1] })).toMatch(/Les deux neurones sont allumés/);
  });
  test("says on which side the cut of the hidden plane is wrong", () => {
    expect(hiddenReading({ errors: 0, threshold: 0.6 })).toMatch(/une seule droite sépare/);
    expect(hiddenReading({ errors: 14, threshold: 0.05 })).toMatch(/trop près/);
    expect(hiddenReading({ errors: 10, threshold: 1.2 })).toMatch(/trop loin/);
  });
  test("says what the pieces of a network are", () => {
    expect(piecesReading({ activation: "relu", count: 13, layers: 3 })).toMatch(/13 morceaux/);
    expect(piecesReading({ activation: "none", count: 1, layers: 3 })).toMatch(/3 couches cachées.*une seule/);
    expect(piecesReading({ activation: "none", count: 1, layers: 1 })).toMatch(/1 couche cachée/);
  });
});

test("a case of the map says which side of the window is the brighter one", () => {
  expect(slideReading({ filter: "vertical", value: 3 })).toMatch(/plus claire à droite/);
  expect(slideReading({ filter: "vertical", value: -3 })).toMatch(/plus claire à gauche/);
  expect(slideReading({ filter: "horizontal", value: 2 })).toMatch(/plus claire en bas/);
  expect(slideReading({ filter: "horizontal", value: -2 })).toMatch(/plus claire en haut/);
  expect(slideReading({ filter: "vertical", value: 0 })).toMatch(/rien à signaler/);
});

test("each filter is told by what it keeps of the drawing", () => {
  expect(appliedReading("vertical")).toMatch(/bords verticaux/);
  expect(appliedReading("horizontal")).toMatch(/bords horizontaux/);
  expect(appliedReading("blur")).toMatch(/moyenne/);
  expect(appliedReading("sharpen")).toMatch(/accentués/);
});

test("the size of the map is explained by the margin, the stride and what is never read", () => {
  expect(sizeReading({ side: 28, stride: 1, unread: 0 })).toMatch(/garde la taille/);
  expect(sizeReading({ side: 26, stride: 1, unread: 0 })).toMatch(/perd 2 cases/);
  expect(sizeReading({ side: 32, stride: 1, unread: 0 })).toMatch(/plus grande que l’image/);
  expect(sizeReading({ side: 14, stride: 2, unread: 0 })).toMatch(/avance de 2 cases/);
  expect(sizeReading({ side: 7, stride: 4, unread: 1 })).toMatch(/dernière colonne n’est jamais lue/);
  expect(sizeReading({ side: 7, stride: 4, unread: 3 })).toMatch(/3 dernières colonnes ne sont jamais lues/);
});

test("the chain says whether the bar drawn is the one read", () => {
  expect(chainReading({ drawn: "barre debout", read: "barre debout" })).toMatch(/bonne forme/);
  expect(chainReading({ drawn: "barre debout", read: "barre penchée" })).toMatch(/se trompe/);
});

test("the filters are told by how far their training has gone", () => {
  expect(filtersReading({ epoch: 0, accuracy: 0.33 })).toMatch(/au hasard/);
  expect(filtersReading({ epoch: 1, accuracy: 0.82 })).toMatch(/encore/);
  expect(filtersReading({ epoch: 30, accuracy: 1 })).toMatch(/réglés/);
});

test("what a cell sees is compared with the whole image", () => {
  expect(viewReading({ view: 3, side: 28 })).toMatch(/petit coin/);
  expect(viewReading({ view: 10, side: 28 })).toMatch(/morceau/);
  expect(viewReading({ view: 46, side: 28 })).toMatch(/toute l’image/);
});

test("the nearest word is said to be of the family or not", () => {
  expect(nearWordReading({ word: "reine", nearest: "princesse", same: true })).toMatch(/même famille/);
  expect(nearWordReading({ word: "reine", nearest: "vache", same: false })).toMatch(/autre famille/);
});

test("the passes are told by how many words have found their family", () => {
  expect(passesReading({ epoch: 0, mates: 3, total: 16 })).toMatch(/au hasard/);
  expect(passesReading({ epoch: 1, mates: 5, total: 16 })).toMatch(/se forment/);
  expect(passesReading({ epoch: 30, mates: 16, total: 16 })).toMatch(/rejoint sa famille/);
});

test("an analogy is told as a step from one word to another", () => {
  expect(analogyReading({ a: "roi", b: "homme", c: "femme", found: "reine", answer: "reine" })).toBe("Le pas qui va de « homme » à « roi » mène aussi de « femme » à « reine ».");
  expect(analogyReading({ a: "roi", b: "homme", c: "femme", found: "fille", answer: "reine" })).toMatch(/au lieu de « reine »/);
});

test("the sense of a word is told by what its question found", () => {
  expect(senseReading({ sense: "juriste", top: null })).toMatch(/à parts égales/);
  expect(senseReading({ sense: "indécis", top: "tribunal" })).toMatch(/indécis/);
  expect(senseReading({ sense: "fruit", top: "salade" })).toMatch(/« salade » pèse le plus et tire « avocat » vers le sens « fruit »/);
});

test("an answer is told with where it was looked for", () => {
  expect(replyReading({ epoch: 0, answer: "fille", expected: "roi", looked: "suit" })).toMatch(/au hasard/);
  expect(replyReading({ epoch: 1, answer: "fille", expected: "roi", looked: "suit" })).toMatch(/il fallait « roi »/);
  expect(replyReading({ epoch: 20, answer: "roi", expected: "roi", looked: "roi" })).toMatch(/regarde surtout « roi »/);
});

test("the next word is told as near certain or still open", () => {
  expect(followReading({ word: "reine", p: 0.99 })).toMatch(/presque sûr/);
  expect(followReading({ word: "roi", p: 0.31 })).toMatch(/encore ouverte.*31 %/);
});

test("a digit is told with how sure the network is, and checked when the truth is known", () => {
  const read = { answer: 7, p: 0.98, second: 1, truth: null, learning: false };
  expect(digitReading(read)).toBe("Le réseau lit un 7 et n’hésite presque pas.");
  expect(digitReading({ ...read, p: 0.7 })).toBe("Le réseau penche pour un 7, sans écarter le 1.");
  expect(digitReading({ ...read, p: 0.45 })).toBe("Le réseau hésite : le 7 et le 1 se disputent la réponse.");
  expect(digitReading({ ...read, truth: 7 })).toBe("C’est bien un 7 : le réseau lui donne 98 %.");
  expect(digitReading({ ...read, truth: 9 })).toBe("Le réseau lit un 7, mais c’est un 9 : il se trompe.");
  expect(digitReading({ ...read, learning: true })).toMatch(/apprend encore/);
});

test("the lead of a digit on the next is told as a ratio of probabilities", () => {
  expect(leadReading({ answer: 7, second: 1, lead: Math.log(4) })).toBe("Le 7 devance le 1 de 1,39 point de score : le softmax le rend 4 fois plus probable.");
  expect(leadReading({ answer: 7, second: 1, lead: 12 })).toMatch(/12,00 points de score.*plus de 1 000 fois/);
  expect(leadReading({ answer: 7, second: 1, lead: 0.05 })).toMatch(/presque à égalité/);
});

test("the learning is told from guessing to naming", () => {
  expect(schoolReading({ seen: 0, accuracy: 0.1 })).toMatch(/au hasard/);
  expect(schoolReading({ seen: 500, accuracy: 0.67 })).toMatch(/se trompe encore souvent/);
  expect(schoolReading({ seen: 15000, accuracy: 0.95 })).toMatch(/la plupart des chiffres/);
});

describe("loss functions", () => {
  test("the three lines are compared by how far each has turned", () => {
    expect(lineLossReading({ squared: 0.01, absolute: 0.03, huber: 0.01, miss: 0.03 })).toMatch(/presque la même chose/);
    expect(lineLossReading({ squared: 0.37, absolute: 0.03, huber: 0.08, miss: -1.37 })).toBe(
      "La pente au carré est à 0,37 de celle des autres points, l’absolue à 0,03 et celle de Huber à 0,08.");
    expect(lineLossReading({ squared: 0.37, absolute: 0.03, huber: 0.37, miss: -1.37 })).toMatch(/Huber ne protège pas plus que le carré/);
  });

  test("a point far off in the middle turns nothing, but it is not among the others", () => {
    const said = lineLossReading({ squared: 0.01, absolute: 0.03, huber: 0.01, miss: 2.04 });
    expect(said).toMatch(/sans presque faire pivoter/);
    expect(said).not.toMatch(/alignement/);
  });

  test("a margin is read by its side and its lead", () => {
    expect(leadLossReading(-0.5)).toMatch(/mauvais côté/);
    expect(leadLossReading(0)).toMatch(/frontière/);
    expect(leadLossReading(0.5)).toMatch(/de peu/);
    expect(leadLossReading(1)).toMatch(/Marge de 1/);
    expect(leadLossReading(2)).toMatch(/tire le point en arrière/);
  });

  test("the two slopes are compared where the model stands", () => {
    expect(probaLossReading({ p: 0.018, cross: 0.982, squared: 0.035 })).toBe(
      "Sûr de lui et dans l’erreur : l’entropie croisée corrige 28 fois plus fort que l’erreur au carré.");
    expect(probaLossReading({ p: 0.5, cross: 0.5, squared: 0.25 })).toBe("Les deux pertes corrigent, l’entropie croisée 2,0 fois plus fort.");
    expect(probaLossReading({ p: 0.18, cross: 0.82, squared: 0.242 })).not.toMatch(/Sûr de lui/);
    expect(probaLossReading({ p: 0.98, cross: 0.02, squared: 0.0008 })).toMatch(/Juste et sûr/);
    expect(probaLossReading({ p: 0.82, cross: 0.18, squared: 0.053 })).not.toMatch(/Juste et sûr/);
  });
});

describe("optimisers", () => {
  const N = Infinity;

  test("momentum is read against the same walk without it", () => {
    expect(momentumReading({ mu: 0, with: 119, without: 119 })).toMatch(/descente du cours/);
    expect(momentumReading({ mu: 0.7, with: 32, without: 119 })).toMatch(/3,7 fois plus vite/);
    expect(momentumReading({ mu: 0.9, with: 104, without: 57 })).toMatch(/ralentit/);
    expect(momentumReading({ mu: 0.7, with: 29, without: 31 })).toMatch(/change peu/);
    expect(momentumReading({ mu: 0.99, with: N, without: 119 })).toMatch(/Trop de momentum/);
    expect(momentumReading({ mu: 0.7, with: 173, without: N })).toBe("Sans momentum, 500 pas ne suffisent pas ; avec, 173 suffisent.");
    expect(momentumReading({ mu: 0.99, with: N, without: N })).toMatch(/Ni avec ni sans/);
  });

  test("unequal slopes: who arrives first with only its step to choose", () => {
    expect(unevenReading({ ratio: 1, sgd: 1, momentum: 85, adam: 92, both: 1 })).toMatch(/Pentes égales/);
    expect(unevenReading({ ratio: 10, sgd: 36, momentum: 93, adam: 92, both: 40 })).toBe(
      "À cet écart des pentes, la descente simple bien réglée arrive avant le momentum à 0,9 et avant Adam.");
    expect(unevenReading({ ratio: 100, sgd: 376, momentum: 100, adam: 92, both: 95 })).toMatch(/^Adam arrive avant les deux autres/);
    expect(unevenReading({ ratio: 1000, sgd: N, momentum: 213, adam: 92, both: 213 })).toMatch(/n’arrive plus en 500 pas/);
    expect(unevenReading({ ratio: 100, sgd: 376, momentum: 80, adam: 92, both: 80 })).toMatch(/momentum à 0,9 arrive le premier/);
  });

  test("it says so when the momentum, choosing its share too, beats all three", () => {
    expect(unevenReading({ ratio: 100, sgd: 376, momentum: 100, adam: 92, both: 47 })).toMatch(/En réglant aussi sa part de vitesse, le momentum fait mieux encore : 47 pas\.$/);
    expect(unevenReading({ ratio: 1, sgd: 1, momentum: 85, adam: 92, both: 1 })).not.toMatch(/En réglant aussi/);
  });

  test("in the noise, each at its best step: close together, or one clearly behind", () => {
    expect(noiseReading({ sgd: 0.0045, momentum: 0.0017, adam: 0.0048 })).toBe(
      "Chacun à son meilleur pas, les trois restent proches : au pire, un facteur 2,8 entre le premier et le dernier.");
    expect(noiseReading({ sgd: 0.0149, momentum: 0.0027, adam: 0.0023 })).toBe(
      "Chacun à son meilleur pas, la descente simple reste nettement derrière : au pire, 6,5 fois plus loin qu’Adam.");
    expect(noiseReading({ sgd: 0.002, momentum: 0.02, adam: 0.003 })).toMatch(/le momentum reste nettement derrière : au pire, 10,0 fois plus loin que la descente simple/);
  });
});

describe("activation functions", () => {
  test("what a neuron lets back, from its slope where it stands", () => {
    expect(activationSlopeReading({ fn: "sigmoid", z: 2, slope: 0.105 })).toBe("L’erreur qui remonte par ce neurone est multipliée par 0,105 : plus de la moitié se perd.");
    expect(activationSlopeReading({ fn: "sigmoid", z: 0, slope: 0.25 })).toMatch(/plus de la moitié se perd/);
    expect(activationSlopeReading({ fn: "tanh", z: 0.5, slope: 0.786 })).toMatch(/une partie se perd/);
    expect(activationSlopeReading({ fn: "tanh", z: 6, slope: 1 / 40689 })).toMatch(/divisée par 40\s689\./);
    expect(activationSlopeReading({ fn: "sigmoid", z: 6, slope: 0.002466 })).toBe("Presque plate : l’erreur qui remonte par ce neurone est divisée par 406.");
    expect(activationSlopeReading({ fn: "relu", z: -1, slope: 0 })).toMatch(/^Éteinte/);
    expect(activationSlopeReading({ fn: "leaky", z: -1, slope: 0.01 })).toMatch(/1 % de l’erreur remonte encore/);
    expect(activationSlopeReading({ fn: "leaky", z: 0, slope: 0.01 })).not.toMatch(/Sous zéro/);
    expect(activationSlopeReading({ fn: "relu", z: 1, slope: 1 })).toMatch(/sans être réduite/);
  });

  test("how the slope holds from the last hidden layer to the first", () => {
    expect(layersReading({ first: 1.4e-6, last: 4.9e-4 })).toMatch(/^Le signal s’éteint en remontant/);
    expect(layersReading({ first: 3.4e-4, last: 5.6e-3 })).toBe("La première couche reçoit une pente 16 fois plus petite que la dernière : elle apprend bien plus lentement.");
    expect(layersReading({ first: 1e-3, last: 8e-3 })).toBe("La première couche reçoit une pente 8,0 fois plus petite que la dernière : elle apprend plus lentement.");
    expect(layersReading({ first: 9.8e-3, last: 1.6e-2 })).toBe("Les pentes de la première et de la dernière couche sont comparables : moins d’un facteur 3 les sépare.");
    expect(layersReading({ first: 3.9e-5, last: 3.6e-5 })).toMatch(/pentes minuscules/);
    expect(layersReading({ first: 1.9, last: 2.7 })).toMatch(/pentes sont très grandes/);
    expect(layersReading({ first: NaN, last: NaN })).toMatch(/pentes sont très grandes/);
    expect(layersReading({ first: 6.8e-2, last: 1e-2 })).toBe("La première couche reçoit une pente 6,8 fois plus grande que la dernière : le signal grossit en remontant.");
  });

  test("which functions stay behind in a deep network", () => {
    expect(depthReading({ behind: [] })).toBe("À cette profondeur et à ce pas, les quatre fonctions apprennent.");
    expect(depthReading({ behind: ["sigmoid"] })).toBe("En fin d’entraînement, la sigmoïde reste sous 80 % de points bien classés.");
    expect(depthReading({ behind: ["sigmoid", "relu", "leaky"] })).toBe("En fin d’entraînement, la sigmoïde, la ReLU et la ReLU à fuite restent sous 80 % de points bien classés.");
    expect(depthReading({ behind: ["sigmoid", "tanh", "relu", "leaky"] })).toBe("À cette profondeur et à ce pas, aucune des quatre n’atteint 80 % de points bien classés en fin d’entraînement.");
  });
});

describe("backpropagation", () => {
  const course = walk(COURSE_NET, [1, 2], 2);
  const exact = walk(COURSE_NET, [1, 2], 2.5);

  test("each step of the course's backward pass says what happens there", () => {
    expect(backwardReading({ step: 0, pass: course })).toBe("Le passage avant calcule et garde les sommes et les sorties : le retour s’en servira. Le neurone 1 est éteint.");
    expect(backwardReading({ step: 1, pass: course })).toBe("La réponse est trop haute : l’erreur est positive.");
    expect(backwardReading({ step: 1, pass: walk(COURSE_NET, [1, 2], 4) })).toBe("La réponse est trop basse : l’erreur est négative.");
    expect(backwardReading({ step: 2, pass: course })).toBe("Chaque poids de sortie reçoit l’erreur multipliée par ce qui est entré par lui. Celui du neurone 1, éteint, ne reçoit rien.");
    expect(backwardReading({ step: 3, pass: course })).toBe("Le neurone 2 reçoit l’erreur multipliée par v₂ ; le neurone 1, éteint, ne reçoit rien.");
    expect(backwardReading({ step: 4, pass: course })).toBe("Le retour est fini : les neuf pentes sont connues, dont 4 nulles.");
  });

  test("a right answer sends nothing back, and two silent neurons let nothing through", () => {
    expect(backwardReading({ step: 1, pass: exact })).toBe("La réponse est juste : il n’y a rien à corriger.");
    for (const step of [2, 3, 4]) expect(backwardReading({ step, pass: exact }), String(step)).toBe("Sans erreur, il n’y a rien à faire remonter : les neuf pentes sont nulles.");
    const silent = walk(COURSE_NET, [-1, 1], 2);
    expect(silent.h).toEqual([0, 0]);
    expect(backwardReading({ step: 0, pass: silent })).toMatch(/Les deux neurones sont éteints\./);
    expect(backwardReading({ step: 2, pass: silent })).toMatch(/Aucun poids venant des neurones cachés ne reçoit rien/);
    expect(backwardReading({ step: 3, pass: silent })).toBe("Les deux neurones sont éteints : aucune erreur ne leur arrive.");
    const both = walk(COURSE_NET, [2, 0], 0);
    expect(both.h.every((h) => h > 0)).toBe(true);
    expect(backwardReading({ step: 3, pass: both })).toBe("Chaque neurone reçoit l’erreur multipliée par son poids de sortie.");
  });

  test("one weight: which way its slope sends it, and the corner of a ReLU", () => {
    expect(weightReading({ slope: 2, measured: 2 })).toBe("Augmenter ce poids fait monter la perte : la descente le diminuera.");
    expect(weightReading({ slope: -1, measured: -1 })).toBe("Augmenter ce poids fait baisser la perte : la descente l’augmentera.");
    expect(weightReading({ slope: 0, measured: 0 })).toBe("La perte ne bouge pas quand on bouge à peine ce poids : le retour ne lui envoie rien.");
    expect(weightReading({ slope: 0, measured: 0.25 })).toBe("Au coude : un neurone passe juste par 0. La rétropropagation prend la pente d’un côté, la mesure fait la moyenne des deux.");
  });

  test("what the two ways of getting every slope cost", () => {
    expect(costReading({ ratio: 105.07 })).toBe("Pour obtenir toutes les pentes, un poids à la fois demande 105 fois plus de multiplications que la rétropropagation.");
    expect(costReading({ ratio: 620123 })).toMatch(/demande 620\s123 fois plus/);
  });
});

describe("bagging", () => {
  test("the spread of the draws beside the formula", () => {
    expect(resampleReading({ spread: 0.041, formula: 0.0414, draws: 1000 })).toBe("Les tirages retrouvent l’écart-type de la formule, sans l’utiliser.");
    expect(resampleReading({ spread: 0.057, formula: 0.0414, draws: 10 })).toBe("Avec 10 tirages, l’écart-type mesuré reste incertain : ici 138 % de celui de la formule.");
    // So few draws may land on the formula by luck: the sentence does not praise them for it.
    expect(resampleReading({ spread: 0.0413, formula: 0.0414, draws: 10 })).toMatch(/^Avec 10 tirages, l’écart-type mesuré reste incertain/);
    expect(resampleReading({ spread: 0.03, formula: 0.0414, draws: 1000 })).toBe("L’écart-type des tirages vaut 72 % de celui de la formule.");
  });

  test("the average beside the model fitted once", () => {
    expect(averageReading({ count: 1, average: 0.25, single: 0.19 })).toBe("Un seul modèle, appris sur un tirage : il n’y a encore rien à moyenner.");
    expect(averageReading({ count: 50, average: 0.133, single: 0.19 })).toMatch(/^La moyenne se trompe moins que/);
    expect(averageReading({ count: 2, average: 0.25, single: 0.19 })).toMatch(/^La moyenne se trompe encore plus que/);
    expect(averageReading({ count: 50, average: 0.193, single: 0.194 })).toMatch(/^La moyenne fait à peu près comme/);
  });

  test("what averaging does to variance and bias", () => {
    expect(biasVarianceReading({ one: { bias2: 0.0008, variance: 0.0923 }, bag: { bias2: 0.0019, variance: 0.0453 } }))
      .toBe("La moyenne divise la variance par 2,0 et en retire 0,047. Le biais² reste petit : 0,002.");
    expect(biasVarianceReading({ one: { bias2: 0.047, variance: 0.0273 }, bag: { bias2: 0.045, variance: 0.0144 } }))
      .toBe("La moyenne divise la variance par 1,9 et en retire 0,013. Le biais², lui, reste grand : 0,045.");
    expect(biasVarianceReading({ one: { bias2: 0.112, variance: 0.0077 }, bag: { bias2: 0.113, variance: 0.008 } }))
      .toBe("La moyenne change peu la variance : ce modèle variait déjà peu d’un échantillon à l’autre.");
  });
});

describe("confusion matrix", () => {
  const cells = { tp: 28, fn: 16, fp: 29, tn: 127 };

  test("the same four cells say three things, one for each direction", () => {
    expect(directionReading("row", cells)).toBe("Sur les 44 clients qui ont fait défaut, 28 sont refusés ; sur les 156 bons clients, 29 le sont aussi.");
    expect(directionReading("column", cells)).toBe("Sur les 57 clients refusés, 28 font défaut ; sur les 143 acceptés, 16 font défaut.");
    expect(directionReading("total", cells)).toBe("155 clients sur 200 sont dans les bonnes cases. Accepter tout le monde en mettrait 156, davantage que le modèle.");
    expect(directionReading("total", { tp: 40, fn: 4, fp: 6, tn: 150 })).toBe("190 clients sur 200 sont dans les bonnes cases. Accepter tout le monde en mettrait 156, moins que le modèle.");
    expect(directionReading("total", { tp: 0, fn: 44, fp: 0, tn: 156 })).toBe("156 clients sur 200 sont dans les bonnes cases. Accepter tout le monde en mettrait autant.");
  });

  test("with one client, none, or an empty column, the sentence still holds", () => {
    expect(directionReading("row", { tp: 1, fn: 43, fp: 0, tn: 156 })).toBe("Sur les 44 clients qui ont fait défaut, 1 est refusé ; sur les 156 bons clients, aucun ne l’est.");
    expect(directionReading("column", { tp: 0, fn: 44, fp: 0, tn: 156 })).toBe("Aucun client n’est refusé : la colonne des refus est vide, et la précision n’est pas définie.");
    expect(directionReading("column", { tp: 44, fn: 0, fp: 156, tn: 0 })).toBe("Tous les clients sont refusés : sur les 200, 44 font défaut.");
    expect(directionReading("column", { tp: 1, fn: 43, fp: 0, tn: 156 })).toBe("Sur le seul client refusé, 1 fait défaut ; sur les 199 acceptés, 43 font défaut.");
    expect(directionReading("column", { tp: 0, fn: 44, fp: 2, tn: 154 })).toBe("Sur les 2 clients refusés, aucun ne fait défaut ; sur les 198 acceptés, 44 font défaut.");
  });

  test("a cell of the ten-class matrix, read along its line and its column", () => {
    expect(cellReading({ truth: 8, answered: 3, count: 11, row: 0.11, column: 0.102 }))
      .toBe("11 images de 8 sont prises pour des 3 : 11,0 % des 8, et 10,2 % de tout ce qui est appelé 3.");
    expect(cellReading({ truth: 0, answered: 3, count: 1, row: 0.01, column: 0.009 }))
      .toBe("Une image de 0 est prise pour un 3 : 1,0 % des 0, et 0,9 % de tout ce qui est appelé 3.");
    expect(cellReading({ truth: 0, answered: 1, count: 0, row: 0, column: 0 })).toBe("Aucun 0 n’est pris pour un 1.");
    expect(cellReading({ truth: 1, answered: 1, count: 96, row: 0.96, column: 0.696 }))
      .toBe("96 images de 1 sont bien lues : le rappel du 1 est de 96,0 %, sa précision de 69,6 %.");
  });

  test("two groups under the same threshold, whoever bears more of each error", () => {
    const rates = (falsePositive: number, falseNegative: number) => ({ falsePositive, falseNegative });
    expect(groupReading(rates(0.435, 0.189), rates(0.166, 0.435)))
      .toBe("Les bons clients du groupe A sont refusés plus souvent (43,5 % contre 16,6 %), et ses défauts passent moins souvent (18,9 % contre 43,5 %).");
    expect(groupReading(rates(0.1, 0.5), rates(0.2, 0.3)))
      .toBe("Les bons clients du groupe B sont refusés plus souvent (20,0 % contre 10,0 %), et ses défauts passent moins souvent (30,0 % contre 50,0 %).");
    expect(groupReading(rates(0.3, 0.4), rates(0.1, 0.405)))
      .toBe("Les bons clients du groupe A sont refusés plus souvent (30,0 % contre 10,0 %), pour des défauts manqués à peu près égaux.");
    expect(groupReading(rates(0.3, 0.5), rates(0.1, 0.3)))
      .toBe("Les bons clients du groupe A sont refusés plus souvent (30,0 % contre 10,0 %), et ses défauts passent aussi plus souvent (50,0 % contre 30,0 %).");
    expect(groupReading(rates(0.2, 0.5), rates(0.21, 0.3)))
      .toBe("Les bons clients des deux groupes sont refusés à peu près autant, mais les défauts passent plus souvent dans le groupe A (50,0 % contre 30,0 %).");
    expect(groupReading(rates(0.001, 0.99), rates(0, 1))).toBe("Les deux groupes subissent à peu près les mêmes erreurs : les écarts restent sous 2 points.");
  });
});

describe("rewriting columns", () => {
  const percentOf = (text: string) => text.replace(/\s/g, " ");

  test("the picture a writing draws", () => {
    expect(percentOf(columnReading({ writing: "raw", share: 0.45, far: false }))).toBe("En euros, les 9 clients sur 10 du milieu tiennent sur 45,0 % de l’axe.");
    expect(columnReading({ writing: "zscore", share: 0.45, far: false })).toMatch(/^Centrer et réduire change les nombres, pas le dessin : .*comme en euros\.$/);
    expect(columnReading({ writing: "minmax", share: 0.004, far: true })).toMatch(/^Ramener entre 0 et 1 change les nombres, pas le dessin : .*0,4 % de l’axe, comme en euros\. Le client hors norme prend l’essentiel de la place\.$/);
    expect(columnReading({ writing: "clipped", share: 0.8, far: false })).toMatch(/^Rognée puis centrée-réduite, la colonne remplit l’axe : .*80,0 %\.$/);
    expect(columnReading({ writing: "clipped", share: 0.8, far: true })).toMatch(/Le client hors norme est ramené au repère des 99 %\.$/);
  });

  const errors = (knn: number, ridge: number) => ({ knn, ridge, ols: 0.16, tree: 0.18 });
  const reference = errors(0.17, 0.164);

  test("which methods the unit hurts", () => {
    expect(percentOf(unitReading({ unit: 1, standard: true, errors: reference, reference })))
      .toBe("Chaque colonne comptée en écarts-types, l’unité n’a plus d’effet : les quatre méthodes se trompent sur 16,0 % à 18,0 % des clients.");
    expect(unitReading({ unit: 1, standard: false, errors: errors(0.28, 0.26), reference }))
      .toBe("Avec le revenu en euros, sans standardiser, les plus proches voisins et la régression ridge se trompent nettement plus qu’avec des colonnes standardisées. La droite sans pénalité et l’arbre ne changent pas.");
    expect(unitReading({ unit: 1_000_000, standard: false, errors: errors(0.169, 0.28), reference }))
      .toBe("Avec le revenu en millions d’euros, sans standardiser, la régression ridge se trompe nettement plus qu’avec des colonnes standardisées. Les voisins y perdent peu : dans leurs distances, le revenu compte alors moins que l’endettement, sans disparaître ; la droite sans pénalité et l’arbre ne changent pas.");
  });

  const say = (source: "train" | "own" | "both", announced: number, real: number, { n = 500, rise = 0.1 } = {}) => arrivalReading({ source, n, rise, announced, real });

  test("new clients written with their own numbers lose what sets them apart", () => {
    expect(say("own", 0.276, 0.538)).toMatch(/paraissent aussi peu endettés que d’habitude : le modèle annonce moins de défauts/);
    expect(say("own", 0.5, 0.3)).toMatch(/le modèle annonce plus de défauts/);
    expect(say("own", 0.35, 0.381, { n: 5, rise: 0.04 })).toBe("Écrits avec leurs propres chiffres, les nouveaux clients perdent leur hausse d’endettement. L’annonce tombe ici près de leur risque réel par hasard : elle serait la même sans hausse.");
    // With no rise there is nothing to hide: only the chance of this batch is erased.
    expect(say("own", 0.266, 0.343, { n: 20, rise: 0 })).toBe("Écrits avec leurs propres chiffres, les nouveaux clients sont ramenés à la moyenne : le modèle annonce moins de défauts que leur risque réel, car ce lot est, par hasard, plus risqué que d’habitude.");
    expect(say("own", 0.28, 0.3, { rise: 0 })).toBe("Aucune hausse ici : écrits avec leurs propres chiffres, les nouveaux clients reçoivent une annonce proche de leur risque réel.");
    expect(say("own", 0.4, 0.3, { n: 5, rise: 0 })).toMatch(/le modèle annonce plus de défauts que leur risque réel, car ce lot est, par hasard, moins risqué/);
  });

  test("with the numbers of the training rows, or of both", () => {
    expect(say("train", 0.55, 0.538)).toBe("Écrits avec les nombres de l’entraînement, les nouveaux clients gardent leur endettement : l’annonce est proche de leur risque réel.");
    expect(say("train", 0.9, 0.5)).toMatch(/l’annonce s’écarte de leur risque réel/);
    expect(say("both", 0.358, 0.538)).toBe("Mêlés à l’entraînement, les nouveaux clients tirent la moyenne vers eux : une partie de la hausse disparaît.");
    expect(say("both", 0.28, 0.3)).toBe("Mêlés à l’entraînement, les nouveaux clients reçoivent ici une annonce proche de leur risque réel.");
    expect(say("both", 0.5, 0.3)).toMatch(/l’annonce s’écarte/);
    expect(say("both", 0.2, 0.3, { rise: 0 })).toMatch(/l’annonce s’écarte/);
    // 500 clients up by 2 points: 4.5 points short is most of their rise, so "close" would hide it.
    expect(say("both", 0.301, 0.346, { rise: 0.02 })).toMatch(/une partie de la hausse disparaît/);
    expect(say("both", 0.365, 0.394, { n: 100, rise: 0.04 })).toMatch(/une annonce proche/);
  });

  test("a client alone is spoken of in the singular", () => {
    expect(say("own", 0.108, 0.9, { n: 1 })).toBe("Seul, ce client est sa propre moyenne : écrit avec ses propres chiffres, il devient un client ordinaire, quel que soit son endettement.");
    expect(say("train", 0.93, 0.885, { n: 1 })).toBe("Écrit avec les nombres de l’entraînement, ce client garde son endettement : le risque annoncé est proche de son risque réel.");
    expect(say("both", 0.92, 0.885, { n: 1 })).toBe("Mêlé à l’entraînement, ce client déplace à peine la moyenne : le risque annoncé est proche de son risque réel.");
    expect(say("train", 0.9, 0.5, { n: 1 })).toMatch(/le risque annoncé s’écarte de son risque réel/);
  });
});

describe("decision boundaries", () => {
  const shape = (model: "line" | "knn" | "tree" | "forest" | "kernel" | "net", error: number, { best = 0.1, train = error } = {}) =>
    boundaryReading({ model, error, best, train }).replace(/\s/g, " ");

  test("the shape of each model is told, then how far from the true rule it stays", () => {
    expect(shape("line", 0.35, { best: 0.116 })).toBe("La frontière est une droite, quoi qu’il arrive. Ici, cette forme ne convient pas : la vraie règle ferait mieux de 23,4 points.");
    expect(shape("net", 0.063, { best: 0.053 })).toBe("La frontière est faite de morceaux droits mis bout à bout, par des neurones ReLU. Ici, le modèle fait presque aussi bien que la vraie règle.");
    expect(shape("tree", 0.139, { best: 0.053, train: 0.13 })).toMatch(/marches parallèles aux axes.*Ici, la vraie règle ferait mieux de 8,6 points\.$/);
  });

  test("a model much better on its own clients has learnt their chance", () => {
    expect(shape("forest", 0.19, { best: 0.165, train: 0.095 })).toMatch(/Sur ses propres clients, il ne se trompe que sur 9,5 % : il en a aussi appris le hasard\.$/);
    expect(shape("forest", 0.19, { best: 0.165, train: 0.18 })).not.toMatch(/hasard/);
  });

  test("a boundary outside the square is said to be so", () => {
    expect(boundaryReading({ model: "line", error: 0.351, best: 0.116, train: 0.345, alone: "repaid" }).replace(/\s/g, " "))
      .toBe("La frontière est une droite, quoi qu’il arrive. Ici, elle ne traverse même pas le carré : le modèle répond « remboursé » partout, et la vraie règle ferait mieux de 23,5 points.");
  });

  const pair = (a: "forest" | "line", b: "kernel" | "forest" | "line", p: { apart: number; clients: number; errors: [number, number]; firstRight: number }) =>
    pairReading({ a, b, ...p }).replace(/\s/g, " ");

  test("two models with the same grade may still disagree", () => {
    expect(pair("forest", "kernel", { apart: 0.062, clients: 124, errors: [0.1645, 0.1645], firstRight: 0.5 }))
      .toBe("Presque la même erreur, mais 124 clients sur 2 000 sont jugés différemment : la note ne dit pas lesquels.");
  });

  test("where they differ, the weaker model is sometimes the right one", () => {
    expect(pair("line", "forest", { apart: 0.254, clients: 508, errors: [0.35, 0.16], firstRight: 0.13 }))
      .toBe("Les deux diffèrent sur 508 des 2 000 clients. Pour 13 % d’entre eux, c’est pourtant le modèle qui se trompe le plus au total qui a raison : droite (logistique).");
    expect(pair("forest", "line", { apart: 0.254, clients: 508, errors: [0.16, 0.35], firstRight: 0.87 })).toMatch(/Pour 13 % .* qui a raison : droite \(logistique\)\./);
  });

  test("two models that nearly always agree, or one model twice", () => {
    expect(pair("forest", "kernel", { apart: 0.004, clients: 8, errors: [0.1, 0.101], firstRight: 0.6 })).toBe("Les deux modèles répondent presque toujours pareil : 8 clients sur 2 000 seulement les séparent.");
    expect(pair("line", "line", { apart: 0, clients: 0, errors: [0.3, 0.3], firstRight: 0 })).toBe("C’est deux fois le même modèle : choisissez-en deux différents.");
  });

  test("far from the data", () => {
    expect(farReading({ limit: 1, far: undefined, best: undefined })).toBe("Les clients d’entraînement couvrent tout le carré : aucune zone n’est inconnue du modèle.");
    expect(farReading({ limit: 0.6, far: 0.349, best: 0.11 })).toBe("Là où il n’a vu aucun client, le modèle fait 23,9 points d’erreur de plus que la vraie règle : il y prolonge sa forme, sans rien pour la corriger.");
    // Ten points short of the true rule is not "as good", whatever the error is elsewhere.
    expect(farReading({ limit: 0.4, far: 0.155, best: 0.055 })).toMatch(/10,0 points d’erreur de plus que la vraie règle/);
    expect(farReading({ limit: 0.8, far: 0.224, best: 0.224 })).toBe("Ici, la forme prolongée fait à peu près aussi bien que la vraie règle. Rien ne le garantissait : le modèle n’a vu aucun client là-bas.");
  });
});

describe("the readings of the mountain", () => {
  test("the ground under the walker: a slope, or the kind of flat spot", () => {
    expect(groundReading({ steep: 2, up: "le nord-est", down: "le sud-ouest", spot: null })).toBe("Le sol monte vers le nord-est, d’une pente raide. Le pas de la descente part à l’opposé, vers le sud-ouest.");
    expect(groundReading({ steep: 0.2, up: "l’est", down: "l’ouest", spot: null })).toMatch(/pente douce/);
    expect(groundReading({ steep: 1, up: "l’est", down: "l’ouest", spot: null })).toMatch(/pente marquée/);
    expect(groundReading({ steep: 0, up: "aucune", down: "aucune", spot: "sommet" })).toMatch(/un sommet n’est pas un minimum/);
    expect(groundReading({ steep: 0, up: "aucune", down: "aucune", spot: "creux" })).toMatch(/un minimum/);
    expect(groundReading({ steep: 0, up: "aucune", down: "aucune", spot: "col" })).toMatch(/un col/);
    expect(groundReading({ steep: 0, up: "aucune", down: "aucune", spot: "plat" })).toMatch(/aucune raison de bouger/);
  });

  test("where a walk has got to", () => {
    const base = { steps: 40, altitude: -0.9, floor: -0.92, slope: 0.001, edge: false, spot: null as null };
    expect(landingReading({ ...base, steps: 0 })).toMatch(/encore au départ/);
    expect(landingReading({ ...base, slope: 1.2 })).toBe("Après 40 pas, la pente est encore de 1,20 : la descente n’a pas fini.");
    expect(landingReading({ ...base, slope: 1.2, edge: true })).toMatch(/bord de la carte/);
    expect(landingReading(base)).toBe("Arrivée au creux le plus profond du relief, à l’altitude −0,90.");
    expect(landingReading({ ...base, altitude: -0.6 })).toMatch(/alors que le point le plus bas du relief est à −0,92/);
    expect(landingReading({ ...base, altitude: 1, spot: "sommet" })).toMatch(/sur un sommet/);
    expect(landingReading({ ...base, altitude: 0.2, spot: "col" })).toMatch(/sur un col/);
  });

  test("a sculpted relief, and whether the walk reaches its lowest point", () => {
    expect(reliefReading({ summits: 2, basins: 1, floor: -0.9, altitude: -0.9 })).toBe("2 sommets et 1 creux. La descente depuis votre départ arrive au point le plus bas.");
    expect(reliefReading({ summits: 1, basins: 2, floor: -0.9, altitude: -0.5 })).toMatch(/s’arrête à −0,50, au-dessus du point le plus bas \(−0,90\)/);
    expect(reliefReading({ summits: 3, basins: 0, floor: 0, altitude: 0 })).toMatch(/aucun creux à creuser/);
  });
});

describe("the readings of the encoding", () => {
  test("a neighbourhood written as numbers, in an order that carries nothing, then ranked by price, then as columns", () => {
    expect(encodingReading({ scheme: "codes", order: "alphabetical", test: 131, noise: 45 })).toBe("Le modèle ne connaît qu’un nombre par quartier : il trace une droite sur les codes, comme si chaque quartier valait le précédent plus un. Il se trompe de 131 k€, soit 2,9 fois le hasard.");
    expect(encodingReading({ scheme: "codes", order: "price", test: 43, noise: 45 })).toMatch(/il a fallu connaître les prix/);
    expect(encodingReading({ scheme: "onehot", order: "alphabetical", test: 43, noise: 45 })).toMatch(/tout près du hasard \(45 k€\)/);
  });

  test("the columns: the three ways, and the trap's missing rank", () => {
    expect(columnsReading({ scheme: "onehot", rank: 6, columns: 6 })).toMatch(/prix moyen de son quartier/);
    expect(columnsReading({ scheme: "drop", rank: 6, columns: 6 })).toMatch(/quartier laissé de côté/);
    expect(columnsReading({ scheme: "trap", rank: 6, columns: 7 })).toMatch(/Il n’y a que 6 colonnes indépendantes sur 7/);
  });

  test("a rare neighbourhood: noisy when raw, calmer and biased when pulled", () => {
    expect(rareReading({ n: 1, pull: 0, bias: -2, spread: 47 })).toBe("Avec 1 vente, l’estimation du prix du quartier change de 47 k€ environ d’un tirage à l’autre, et reste juste en moyenne.");
    expect(rareReading({ n: 3, pull: 6, bias: -80, spread: 12 })).toMatch(/penche : le quartier paraît 80 k€ plus bas qu’il n’est/);
    expect(rareReading({ n: 3, pull: 6, bias: 80, spread: 12 })).toMatch(/plus haut/);
  });

  test("a mean that contains the sale, one that leaves it out, and one pulled toward the average", () => {
    expect(leakReading({ scheme: "naive", train: 31, test: 58, baseline: 59 })).toMatch(/tombe à 31 k€ sur les ventes vues, puis remonte à 58 k€/);
    expect(leakReading({ scheme: "folds", train: 52, test: 54, baseline: 59 })).toMatch(/reste proche de celle sur des ventes nouvelles/);
    expect(leakReading({ scheme: "smooth", train: 34, test: 55, baseline: 59 })).toMatch(/se réduit, sans disparaître/);
  });
});

describe("the readings of the mixtures", () => {
  test("the steps: nothing yet, the shares, the refit, arrival, and an unlucky arrival", () => {
    expect(stepReading({ phase: "start", loglik: null, unsure: 0, finished: false, top: 300 })).toMatch(/^Les composantes sont posées, rondes et de même poids/);
    expect(stepReading({ phase: "expect", loglik: 250, unsure: 5, finished: false, top: 300 })).toBe("Chaque point reçoit une part de chaque composante, jamais un tout ou rien : 5 points sont partagés, aucune composante n’en ayant 90 %.");
    expect(stepReading({ phase: "expect", loglik: 250, unsure: 1, finished: false, top: 300 })).toMatch(/un point est partagé/);
    expect(stepReading({ phase: "maximise", loglik: 250, unsure: 5, finished: false, top: 300 })).toMatch(/^Chaque composante est refaite avec ses parts/);
    expect(stepReading({ phase: "maximise", loglik: 306.5, unsure: 0, finished: true, top: 306.5 })).toBe("L’algorithme s’est arrêté : la log-vraisemblance (307) ne monte plus, et aucun point n’est partagé.");
    expect(stepReading({ phase: "maximise", loglik: 270, unsure: 0, finished: true, top: 306.5 })).toMatch(/moins bon que les 307 du meilleur de dix départs/);
  });

  test("soft against hard: bands cut across by round components, shapes that fit, a big group beside a small one", () => {
    expect(blendReading({ shape: "long", kind: "spherical", mixture: 0.55, kmeans: 0.55, unsure: 80 })).toMatch(/coupe lui aussi les bandes en travers : 55 % .* comme k-means \(55 %\)/);
    expect(blendReading({ shape: "long", kind: "full", mixture: 1, kmeans: 0.55, unsure: 0 })).toMatch(/chaque bande est une composante : 100 % .* contre 55 % pour k-means/);
    expect(blendReading({ shape: "unequal", kind: "full", mixture: 1, kmeans: 0.83, unsure: 0 })).toMatch(/mord sur le grand groupe/);
    expect(blendReading({ shape: "mixed", kind: "full", mixture: 0.98, kmeans: 0.87, unsure: 5 })).toMatch(/98 % .*contre 87 % pour k-means.*5 points restent partagés/);
    expect(blendReading({ shape: "mixed", kind: "full", mixture: 0.98, kmeans: 0.98, unsure: 1 })).toMatch(/autant que k-means \(98 %\).*un point reste partagé entre/);
  });

  test("the criterion: at its lowest, too few components, too many", () => {
    expect(criterionReading({ k: 3, best: 3, loglik: 306.5, bic: -524, bestBic: -524 })).toMatch(/BIC est à son plus bas \(−524\)/);
    expect(criterionReading({ k: 2, best: 3, loglik: 248, bic: -470, bestBic: -524 })).toMatch(/Avec 2 composantes, des groupes sont fondus en un/);
    expect(criterionReading({ k: 1, best: 3, loglik: 80, bic: -300, bestBic: -524 })).toMatch(/Avec 1 composante, des groupes/);
    expect(criterionReading({ k: 7, best: 3, loglik: 368.5, bic: -444, bestBic: -524 })).toMatch(/plus haute qu’avec 3.*BIC \(−444\) remonte, parce que chacune coûte 5 paramètres/);
  });

  test("a component on a point: collapsed, held up, held up too hard", () => {
    expect(collapseReading({ stuck: 1, narrow: 0.001, floor: "0,000001", found: 0.975, loglik: 124.1 })).toMatch(/son écart-type tombe à 0,001.*monte à 124/);
    expect(collapseReading({ stuck: 0, narrow: 0.032, floor: "0,001", found: 0.975, loglik: 112 })).toMatch(/Avec 0,001 ajouté aux variances.*largeur de 0,032.*restent distincts/);
    expect(collapseReading({ stuck: 0, narrow: 0.1, floor: "0,01", found: 0.95, loglik: 71 })).toMatch(/élargis : 95 % des points bien rangés/);
  });
});

describe("what a model is", () => {
  test("a line set by hand: close to the best, or far, with the computer's setting when it is shown", () => {
    const found = { slope: 8, start: 430 };
    expect(handReading({ error: 45.4, best: 45.2, shown: false, found })).toMatch(/^Votre règle est à peu près aussi bonne que le meilleur réglage : 45 € d’erreur moyenne sur les 14 logements, contre 45 €/);
    expect(handReading({ error: 49, best: 45, shown: false, found })).toMatch(/soit 9 % de plus\. Les deux boutons ne se règlent pas seuls/);
    expect(handReading({ error: 141, best: 45, shown: false, found })).toMatch(/Monter la pente corrige les grandes surfaces mais gâte les petites/);
    expect(handReading({ error: 141, best: 45, shown: true, found })).toMatch(/L’ordinateur a trouvé une pente de 8,0 € par m² et un départ de 430 €/);
    expect(handReading({ error: 141, best: 45, shown: false, found })).not.toMatch(/L’ordinateur a trouvé/);
  });

  test("each family says how many knobs it has and what they cost on new flats", () => {
    expect(familyReading({ degree: 0, train: 169, fresh: 171, line: 64, noise: 60 })).toMatch(/Une constante n’a qu’un bouton.*171 € sur des logements nouveaux, quand le hasard seul en coûte 60 €/);
    expect(familyReading({ degree: 1, train: 45, fresh: 64, line: 64, noise: 60 })).toMatch(/deux boutons.*tout près des 60 €/);
    expect(familyReading({ degree: 1, train: 45, fresh: 90, line: 90, noise: 60 })).toMatch(/au-dessus des 60 €/);
    expect(familyReading({ degree: 2, train: 44, fresh: 66, line: 64, noise: 60 })).toMatch(/trois boutons.*pas mieux que la droite/);
    expect(familyReading({ degree: 2, train: 44, fresh: 50, line: 64, noise: 60 })).toMatch(/mieux que la droite/);
    expect(familyReading({ degree: 7, train: 23, fresh: 80, line: 64, noise: 60 })).toMatch(/Huit boutons pour quatorze logements.*23 € d’erreur sur eux, mais 80 €.*plus que la droite \(64 €\)/);
  });

  test("a prediction is said fair inside the surfaces seen and unfounded outside them", () => {
    expect(predictReading({ degree: 1, size: 60, said: 915, real: 930 })).toMatch(/^Dans les surfaces vues \(25 à 95 m²\), la règle annonce 915 € pour 60 m²/);
    expect(predictReading({ degree: 1, size: 160, said: 1717, real: 1518 })).toMatch(/^160 m² est au-delà des surfaces vues .*13 % d’écart\. Elle prolonge ce qu’elle a appris, sans rien qui l’y autorise/);
    expect(predictReading({ degree: 1, size: 10, said: 400, real: 380 })).toMatch(/^10 m² est en dessous des surfaces vues/);
    expect(predictReading({ degree: 0, size: 160, said: 918, real: 1518 })).toMatch(/^Une constante répond 918 € à toute surface/);
    expect(predictReading({ degree: 7, size: 160, said: 4208076, real: 1518 })).toMatch(/plus de 10 000 €.*plus de 1000 % d’écart/);
  });

  test("against the simplest answer: a gain, no gain, or worse than none", () => {
    expect(baselineReading({ input: "size", fresh: 64, baseline: 171, train: 45 })).toMatch(/Avec la surface.*soit 37 % de l’erreur de la réponse la plus simple \(171 €\)/);
    expect(baselineReading({ input: "size", fresh: 400, baseline: 443, train: 380 })).toMatch(/La surface n’aide presque pas ici/);
    expect(baselineReading({ input: "street", fresh: 172, baseline: 171, train: 167 })).toMatch(/Elle n’a rien gagné/);
    expect(baselineReading({ input: "street", fresh: 381, baseline: 171, train: 124 })).toMatch(/124 € d’erreur sur les logements vus, mais 381 €.*Pire que ne rien faire/);
  });
});


describe("a fitted curve", () => {
  const floor = 0.04;
  test("too few coefficients: stiff, wrong on its own points", () => {
    expect(curveReading({ size: 2, points: 24, train: 0.22, fresh: 0.3, floor })).toMatch(/^Trop raide : avec 2 coefficients.*7,5 fois l’erreur du bruit seul\.$/);
  });
  test("too many: it hugs the points and twists, and a runaway error is said in words", () => {
    expect(curveReading({ size: 18, points: 24, train: 0.003, fresh: 3.2, floor })).toMatch(/^Trop souple : 18 coefficients pour 24 points.*3,200, soit plus de mille fois plus\.$/);
    expect(curveReading({ size: 20, points: 24, train: 0.002, fresh: 739, floor })).toMatch(/Sur des points neufs : 740, soit plus de mille fois plus\.$/);
    expect(curveReading({ size: 16, points: 24, train: 0.01, fresh: 2.7, floor })).toMatch(/soit des centaines de fois plus\.$/);
  });
  test("close to the floor of the noise, the curve is just right; a little above, it is fine but not the best", () => {
    expect(curveReading({ size: 6, points: 24, train: 0.016, fresh: 0.058, floor })).toMatch(/^Juste : la courbe suit la forme sans suivre le bruit/);
    expect(curveReading({ size: 12, points: 24, train: 0.01, fresh: 0.09, floor })).toMatch(/^Correct, pas optimal : .* vaut 2,3 fois le plancher du bruit \(0,040\)\.$/);
  });
});

describe("a quantile line", () => {
  test("it says the share left under it, and whether its slope differs from the least squares one", () => {
    expect(quantileReading({ tau: 0.9, under: 0.9, slope: 1.03, meanSlope: 0.56 })).toBe(
      "La droite laisse 90 % des points en dessous d’elle, pour 90 % visés. Sa pente (1,03) s’écarte de celle des moindres carrés (0,56) : le bruit n’est pas le même partout.");
    expect(quantileReading({ tau: 0.5, under: 0.5, slope: 0.55, meanSlope: 0.56 })).toMatch(/Sa pente \(0,55\) ressemble à celle des moindres carrés \(0,56\)\.$/);
  });
});

describe("a band", () => {
  test("close to the share aimed at everywhere, constant width that misses at the ends, or quantile lines that move", () => {
    expect(bandReading({ method: "quantile", target: 0.8, shares: [0.85, 0.77, 0.78] })).toMatch(/^La bande tient 85 %, 77 % et 78 % des points neufs, de gauche à droite : près des 80 % visés partout\.$/);
    expect(bandReading({ method: "mean", target: 0.8, shares: [0.98, 0.8, 0.65] })).toMatch(/^Largeur constante : 98 % des points neufs à gauche et 65 % à droite, pour 80 % visés\. Trop large/);
    expect(bandReading({ method: "quantile", target: 0.8, shares: [0.55, 0.84, 0.93] })).toMatch(/^Les deux droites suivent le bruit, mais elles bougent/);
  });
});

describe("a count model", () => {
  test("a line that goes negative, a line that happens to stay positive, a Poisson fit with its factor", () => {
    expect(countReading({ model: "linear", lowest: -0.5, slope: 1.2, error: 3, lineError: 3 })).toMatch(/^Une droite prévoit jusqu’à −0,50 au bord gauche : un compte négatif/);
    expect(countReading({ model: "linear", lowest: 0.3, slope: 1.2, error: 3, lineError: 3 })).toMatch(/^Cette droite reste positive sur le graphique \(0,30 au plus bas\)/);
    expect(countReading({ model: "poisson", lowest: 0.4, slope: 1.29, error: 2.6, lineError: 3.2 })).toBe(
      "La moyenne reste positive, 0,40 au plus bas. Chaque unité de x multiplie le taux par 3,63 (e à la puissance 1,29). Sur des comptes neufs, l’erreur est 2,60, contre 3,20 pour une droite.");
    expect(countReading({ model: "poisson", lowest: 0.4, slope: 1.29, error: 3.4, lineError: 3.2 })).toMatch(/pas mieux qu’une droite \(3,20\)\.$/);
  });
});

describe("the dispersion", () => {
  test("close to 1 the classic interval is right; above 1 it is too narrow and the scaled one is given", () => {
    expect(dispersionReading({ phi: 1.05, se: 0.1, seScaled: 0.102 })).toMatch(/^Dispersion 1,1 : les comptes varient comme leur moyenne/);
    expect(dispersionReading({ phi: 3.2, se: 0.1, seScaled: 0.18 })).toBe(
      "Dispersion 3,2 : les comptes varient 3,2 fois plus que leur moyenne. L’intervalle classique (± 0,20) est trop étroit ; corrigé, il devient ± 0,35.");
  });
});

describe("the observation time", () => {
  test("ignored, it tilts the slope; as an offset it gives it back", () => {
    expect(exposureReading({ offset: false, slope: 1.8, truth: 1.3 })).toMatch(/^Les durées sont ignorées : la pente lue \(1,80\) est plus forte que la vraie \(1,30\)/);
    expect(exposureReading({ offset: false, slope: 1.35, truth: 1.3 })).toMatch(/reste proche de la vraie/);
    expect(exposureReading({ offset: true, slope: 1.35, truth: 1.3 })).toMatch(/^Avec la durée en décalage, la pente lue \(1,35\) est proche de la vraie/);
    expect(exposureReading({ offset: true, slope: 1.8, truth: 1.3 })).toMatch(/^Même avec la durée en décalage/);
  });
});

describe("a discriminant model", () => {
  test("it says who is wrong less often, and why", () => {
    expect(discriminantReading({ kind: "qda", world: "different", n: 60, error: 0.18, other: 0.33 })).toBe(
      "QDA se trompe 18 % du temps sur des points neufs, LDA 33 %. Les nuages n’ont pas la même forme : une frontière courbe les sépare, une droite non.");
    expect(discriminantReading({ kind: "lda", world: "different", n: 60, error: 0.33, other: 0.18 })).toMatch(/Une droite ne peut pas séparer un petit nuage/);
    expect(discriminantReading({ kind: "lda", world: "shared", n: 8, error: 0.13, other: 0.15 })).toMatch(/Avec 8 points par classe, une seule covariance/);
    expect(discriminantReading({ kind: "qda", world: "shared", n: 8, error: 0.19, other: 0.15 })).toMatch(/six nombres de plus à tirer de 8 points par classe/);
    expect(discriminantReading({ kind: "qda", world: "shared", n: 60, error: 0.11, other: 0.115 })).toMatch(/à peu près autant\. Ici, la forme commune suffit/);
    expect(discriminantReading({ kind: "qda", world: "shared", n: 60, error: 0.1, other: 0.12 })).toMatch(/c’est surtout du hasard\.$/);
    expect(discriminantReading({ kind: "lda", world: "shared", n: 60, error: 0.13, other: 0.11 })).toMatch(/Une droite est un peu moins bonne|une droite est un peu moins bonne/);
  });

  test("the number of points: too few for QDA, enough, or shapes different enough", () => {
    expect(pointsReading({ n: 6, lda: 0.15, qda: 0.19 })).toMatch(/^Avec 6 points par classe, LDA se trompe 15 % du temps, QDA 19 %\. QDA estime une covariance par classe/);
    expect(pointsReading({ n: 100, lda: 0.112, qda: 0.113 })).toMatch(/à peu près autant\./);
    expect(pointsReading({ n: 6, lda: 0.37, qda: 0.28 })).toMatch(/même avec 6 points\.$/);
  });
});

describe("the priors of the classes", () => {
  test("equal priors on a rare class, or estimated ones", () => {
    expect(priorsReading({ priors: "equal", error: 0.13, always: 0.1, recall: 0.89 })).toBe(
      "Erreur 13 %, contre 10 % pour une réponse toujours « grande classe » ; la petite classe est reconnue 89 % du temps. Avec des classes supposées également probables, la frontière est trop proche de la grande classe : on répond « petite classe » bien trop souvent.");
    expect(priorsReading({ priors: "equal", error: 0.08, always: 0.1, recall: 0.95 })).toMatch(/fausses alertes sur la grande\.$/);
    expect(priorsReading({ priors: "estimated", error: 0.054, always: 0.1, recall: 0.64 })).toMatch(/une part de la petite classe est manquée/);
    expect(priorsReading({ priors: "estimated", error: 0.11, always: 0.1, recall: 0.5 })).toMatch(/qu’une réponse constante\.$/);
  });
});

describe("extra-trees", () => {
  test("a recipe against the other: the leaves, the error and the cuts compared", () => {
    expect(extraReading({ recipe: "extra", error: 0.152, other: 0.16, leaves: 29, cuts: 2843, otherCuts: 71068, n: 150 })).toBe(
      "Les extra-trees se trompent 15 % du temps, la forêt aléatoire 16 %, avec 25 fois moins de coupes comparées : autant d’erreur pour bien moins de calcul, les coupes tirées au hasard se compensent dans la moyenne.");
    expect(extraReading({ recipe: "extra", error: 0.225, other: 0.185, leaves: 83, cuts: 8205, otherCuts: 74229, n: 150 })).toMatch(/Mais 83 feuilles par arbre pour 150 clients : presque une par client/);
    expect(extraReading({ recipe: "extra", error: 0.22, other: 0.17, leaves: 29, cuts: 8205, otherCuts: 74229, n: 150 })).toMatch(/que la moyenne ne rattrape pas tout à fait\.$/);
    expect(extraReading({ recipe: "forest", error: 0.16, other: 0.152, leaves: 21, cuts: 71068, otherCuts: 2843, n: 150 })).toBe(
      "La forêt aléatoire se trompe 16 % du temps, les extra-trees 15 %. Elle compare 25 fois plus de coupes : à chaque nœud, toutes celles de la variable tirée.");
  });

  test("two columns of chance, by the number of features drawn", () => {
    expect(noiseTreesReading({ noise: false, tries: 1, error: 0.22, clean: 0.22 })).toMatch(/^Sans colonne de hasard, les extra-trees se trompent 22 % du temps/);
    expect(noiseTreesReading({ noise: true, tries: 1, error: 0.247, clean: 0.225 })).toMatch(/passe de 23 % à 25 %\. Une seule variable tirée à chaque nœud/);
    expect(noiseTreesReading({ noise: true, tries: 2, error: 0.28, clean: 0.22 })).toMatch(/Plusieurs variables tirées aident/);
    expect(noiseTreesReading({ noise: true, tries: 4, error: 0.2, clean: 0.195 })).toMatch(/à peine un changement/);
  });
});

describe("isolation forest readings", () => {
  test("the score of a point says whether a few cuts isolate it", () => {
    expect(isolationReading({ score: 0.74, meanPath: 3.1, average: 10.2, trees: 100 })).toBe(
      "Il faut en moyenne 3,1 coupes pour l’isoler, contre 10,2 pour un point moyen : score 0,74 : quelques coupes au hasard suffisent, c’est ce qui fait une anomalie.");
    expect(isolationReading({ score: 0.38, meanPath: 14.5, average: 10.2, trees: 100 })).toMatch(/score 0,38 : il est au cœur du nuage/);
    expect(isolationReading({ score: 0.5, meanPath: 10.2, average: 10.2, trees: 100 })).toMatch(/ni isolé ni enfoui/);
    expect(isolationReading({ score: 0.6, meanPath: 7, average: 10.2, trees: 1 })).toMatch(/Avec un seul arbre, ce chiffre bouge encore beaucoup/);
    expect(isolationReading({ score: 0.6, meanPath: 7, average: 10.2, trees: 3 })).toMatch(/Avec 3 arbres/);
  });
  test("the alerts are judged by what they catch", () => {
    expect(alertsReading({ alerts: 0, precision: 1, recall: 0, planted: 15 })).toBe("Aucune alerte : les 15 anomalies passent toutes inaperçues.");
    expect(alertsReading({ alerts: 15, precision: 1, recall: 1, planted: 15 })).toBe(
      "15 alertes pour 15 vraies anomalies : 100 % sont justes, 100 % des anomalies sont retrouvées. Le seuil colle au nombre d’anomalies : presque rien de raté, presque rien de faux.");
    expect(alertsReading({ alerts: 42, precision: 0.36, recall: 1, planted: 15 })).toMatch(/noyées : seule une alerte sur 3 est juste\.$/);
    expect(alertsReading({ alerts: 6, precision: 1, recall: 0.4, planted: 15 })).toMatch(/la moitié des anomalies passe sans alerte\.$/);
    expect(alertsReading({ alerts: 24, precision: 0.63, recall: 1, planted: 15 })).toMatch(/Ni trop, ni trop peu/);
  });
});

describe("local outlier factor readings", () => {
  test("a score by method is read against the world it is on", () => {
    expect(lofReading({ method: "lof", world: "densities", k: 10, hits: 9, planted: 10 })).toMatch(/^9 sur 10 parmi les scores les plus hauts : chaque point est jugé contre ses voisins/);
    expect(lofReading({ method: "distance", world: "densities", k: 10, hits: 0, planted: 10 })).toMatch(/^Seulement 0 sur 10 parmi les scores les plus hauts : les bords du nuage clairsemé/);
    expect(lofReading({ method: "distance", world: "densities", k: 2, hits: 8, planted: 10 })).toMatch(/étonnamment/);
    expect(lofReading({ method: "distance", world: "round", k: 10, hits: 9, planted: 10 })).toMatch(/même densité, une distance suffit/);
    expect(lofReading({ method: "lof", world: "round", k: 10, hits: 9, planted: 10 })).toMatch(/à peu près comme la distance/);
    expect(lofReading({ method: "lof", world: "group", k: 5, hits: 4, planted: 10 })).toMatch(/avec k = 5, une anomalie du petit groupe de 6/);
    expect(lofReading({ method: "lof", world: "group", k: 10, hits: 5, planted: 10 })).toBe("Seulement 5 sur 10 parmi les scores les plus hauts. Essayez un autre k, ou l’autre score.");
  });
  test("k is read from the AUC of the two scores", () => {
    expect(kReading({ world: "densities", k: 30, lofAuc: 0.998, distanceAuc: 0.72 })).toMatch(/^À k = 30, AUC 1,00 pour le facteur local, 0,72 pour la distance\. Plus k grandit/);
    expect(kReading({ world: "group", k: 5, lofAuc: 0.6, distanceAuc: 0.57 })).toMatch(/inférieur à la taille du petit groupe/);
    expect(kReading({ world: "round", k: 2, lofAuc: 0.78, distanceAuc: 1 })).toMatch(/pas encore stable/);
    expect(kReading({ world: "round", k: 20, lofAuc: 1, distanceAuc: 1 })).toMatch(/change peu\.$/);
  });
});

describe("gradient boosting readings", () => {
  test("a loss is read with and without wild points", () => {
    expect(lossReading({ loss: "squared", wild: false, distance: 0.04, clean: 0.04 })).toMatch(/^Sans points aberrants, les trois pertes/);
    expect(lossReading({ loss: "squared", wild: true, distance: 0.5, clean: 0.04 })).toMatch(/^La perte au carré apprend les points aberrants.*Distance 0,50, contre 0,04 sans eux\.$/);
    expect(lossReading({ loss: "absolute", wild: true, distance: 0.03, clean: 0.04 })).toMatch(/médianes.*Distance 0,03\.$/);
    expect(lossReading({ loss: "huber", wild: true, distance: 0.27, clean: 0.04 })).toMatch(/borne le tirage des points aberrants à δ/);
  });
  test("a number of trees is read against the best one", () => {
    expect(shrinkReading({ eta: 0.03, trees: 0, best: 100, error: 1, lowest: 0.1 })).toMatch(/répond la moyenne/);
    expect(shrinkReading({ eta: 0.03, trees: 100, best: 100, error: 0.11, lowest: 0.11 })).toMatch(/^Au meilleur point : avec un pas de 0,03, il faut environ 100 arbres/);
    expect(shrinkReading({ eta: 0.03, trees: 30, best: 100, error: 0.15, lowest: 0.11 })).toMatch(/^Il manque des arbres.*vers 100\./);
    expect(shrinkReading({ eta: 0.3, trees: 200, best: 7, error: 0.17, lowest: 0.11 })).toMatch(/Au-delà du meilleur point \(7 arbres\)/);
  });
  test("a patience is read against the best validation point", () => {
    expect(stopReading({ patience: 0, kept: 300, best: 25, test: 0.16, lowest: 0.11 })).toMatch(/^Sans arrêt anticipé.*300 arbres/);
    expect(stopReading({ patience: 5, kept: 30, best: 25, test: 0.113, lowest: 0.111 })).toMatch(/^Arrêté à 30 arbres, près du meilleur point/);
    expect(stopReading({ patience: 60, kept: 85, best: 25, test: 0.13, lowest: 0.111 })).toMatch(/en garder 60 de trop/);
  });
});

describe("kernel readings", () => {
  test("a machine on a shape is read from its error and its kernel", () => {
    expect(shapeReading({ kernel: "rbf", shape: "ring", error: 0, train: 0, support: 11, points: 120 })).toMatch(/^Le noyau gaussien suit la forme/);
    expect(shapeReading({ kernel: "poly", shape: "xor", error: 0.01, train: 0.02, support: 56, points: 120 })).toMatch(/^Ce noyau sait écrire la forme/);
    expect(shapeReading({ kernel: "linear", shape: "xor", error: 0.48, train: 0.36, support: 116, points: 120 })).toMatch(/^Une droite ne peut pas séparer cette forme : presque tous les points/);
    expect(shapeReading({ kernel: "linear", shape: "ring", error: 0.3, train: 0.28, support: 40, points: 120 })).toMatch(/la machine s’en tient à la meilleure droite/);
    expect(shapeReading({ kernel: "rbf", shape: "moons", error: 0.1, train: 0.01, support: 30, points: 120 })).toMatch(/^Bien plus juste sur l’entraînement/);
    expect(shapeReading({ kernel: "poly", shape: "moons", error: 0.1, train: 0.08, support: 30, points: 120 })).toMatch(/^Le bruit des points fixe un plancher/);
  });
  test("the similarity of two points is read for each kind of kernel", () => {
    expect(similarityReading({ kernel: "rbf", near: 0.89, far: 0.89 })).toBe("Ici la ressemblance ne dépend que de la distance : 0,89 près du coin, 0,89 loin du coin, la même.");
    expect(similarityReading({ kernel: "linear", near: 0.9, far: 1 })).toMatch(/dépend aussi de l’endroit : 0,90 près du coin, 1,00 loin du coin/);
  });
  test("a pair of the grid is read against the best of the grid", () => {
    expect(gridReading({ valid: 0, test: 0.037, chosenTest: 0.037, bestTest: 0.031, isChosen: true })).toMatch(/^Le couple que la validation retient : 0 % d’erreur de validation, 3,7 % sur de nouveaux points/);
    expect(gridReading({ valid: 0.1, test: 0.13, chosenTest: 0.037, bestTest: 0.031, isChosen: false })).toMatch(/^Loin du meilleur de la grille.*3,1 %.*3,7 %\./);
    expect(gridReading({ valid: 0.03, test: 0.04, chosenTest: 0.037, bestTest: 0.031, isChosen: false })).toMatch(/^Proche du meilleur de la grille/);
  });
});

describe("Gaussian process readings", () => {
  test("the uncertainty is read on a point seen, in the gap and past the data", () => {
    expect(uncertaintyReading({ seen: 0, atSeen: 1.02, inGap: 1.02, beyond: 1.02, prior: 1.02 })).toBe("Aucun point vu : l’incertitude est la même partout, celle du prior (1,02), et la courbe moyenne reste à zéro.");
    expect(uncertaintyReading({ seen: 16, atSeen: 0.22, inGap: 0.48, beyond: 0.94, prior: 1.02 })).toBe("Sur un point vu, l’incertitude tombe à 0,22 ; dans le trou elle remonte à 0,48 ; au-delà des points elle revient à 0,94, presque celle du prior (1,02).");
    expect(uncertaintyReading({ seen: 16, atSeen: 0.2, inGap: 0.3, beyond: 0.6, prior: 1.02 })).toMatch(/encore sous celle du prior/);
  });
  test("the three settings are read from what they did", () => {
    const fit = { length: 0.8, amplitude: 1, noise: 0.2, rmse: 0.15, coverage: 0.96 };
    expect(processReading(fit)).toMatch(/^La courbe suit la vraie à 0,15 près.*96 %/);
    expect(processReading({ ...fit, noise: 0.01, rmse: 1.07, coverage: 0.04 })).toMatch(/^Le bruit supposé \(0,01\) est trop petit.*4 %/);
    expect(processReading({ ...fit, length: 0.1, rmse: 0.52 })).toMatch(/^La portée \(0,1\) est trop courte/);
    expect(processReading({ ...fit, length: 3.2, rmse: 0.52 })).toMatch(/^La portée \(3,2\) est trop longue/);
    expect(processReading({ ...fit, amplitude: 0.2, rmse: 0.36, coverage: 0.74 })).toMatch(/^L’amplitude \(0,2\) est trop faible/);
    expect(processReading({ ...fit, coverage: 0.7 })).toMatch(/^La bande est trop étroite : 70 %/);
  });
  test("a pair of the grid is read against the evidence", () => {
    expect(evidenceReading({ evidence: -9.3, best: -9.3, coverage: 0.96, rmse: 0.15, isChosen: true })).toMatch(/^Le couple de plus forte vraisemblance, trouvé sans aucun point de validation : 0,15/);
    expect(evidenceReading({ evidence: -36.3, best: -9.3, coverage: 0.77, rmse: 0.08, isChosen: false })).toMatch(/^La bande est trop étroite : 77 %.*−36,3/);
    expect(evidenceReading({ evidence: -10.1, best: -9.3, coverage: 1, rmse: 0.09, isChosen: false })).toMatch(/^Presque aussi vraisemblable/);
    expect(evidenceReading({ evidence: -16.1, best: -9.3, coverage: 1, rmse: 0.3, isChosen: false })).toMatch(/^Bien moins vraisemblable/);
  });
});

describe("spectral clustering readings", () => {
  test("the graph is read by its pieces and by the weight across groups", () => {
    expect(linksReading({ neighbours: 3, pieces: 12, groups: 2, cross: 0 })).toBe("Avec 3 voisins, le graphe se défait en 12 morceaux, pour 2 groupes : des îlots de points sont coupés des leurs.");
    expect(linksReading({ neighbours: 10, pieces: 2, groups: 2, cross: 0 })).toBe("Avec 10 voisins, le graphe forme exactement 2 morceaux, un par groupe : aucun lien ne passe d’un groupe à l’autre.");
    expect(linksReading({ neighbours: 40, pieces: 1, groups: 2, cross: 0.0438 })).toMatch(/^4,4 % du poids relie deux groupes.*40 voisins/);
    expect(linksReading({ neighbours: 10, pieces: 1, groups: 2, cross: 0.0016 })).toMatch(/^Un seul morceau, mais 0,2 % seulement/);
  });
  test("the eigenvalues are read against the number of groups", () => {
    expect(spectrumReading({ near: 3, groups: 3, suggested: 3 })).toMatch(/^3 valeurs propres sont presque nulles, et le plus grand saut vient juste après : 3 groupes/);
    expect(spectrumReading({ near: 2, groups: 2, suggested: 5 })).toMatch(/^2 valeurs propres sont presque nulles : autant que de groupes \(2\).*après les 5 premières/);
    expect(spectrumReading({ near: 1, groups: 2, suggested: 6 })).toMatch(/^Une seule valeur propre est presque nulle, pour 2 groupes.*un indice, pas une règle/);
  });
  test("spectral clustering is read beside k-means", () => {
    const base = { right: 1, plain: 0.63, neighbours: 10, pieces: 2, groups: 2, asked: 2 };
    expect(partitionReading(base)).toMatch(/^Le graphe retrouve 100 % des points, k-means 63 %/);
    expect(partitionReading({ ...base, plain: 1 })).toMatch(/^Les deux retrouvent presque tout.*k-means suffit/);
    expect(partitionReading({ ...base, right: 0.59, neighbours: 3, pieces: 12 })).toMatch(/^59 % seulement : avec 3 voisins le graphe se défait en 12 morceaux/);
    expect(partitionReading({ ...base, right: 0.58, neighbours: 40, pieces: 1 })).toMatch(/^58 % seulement \(k-means : 63 %\) : avec 40 voisins, des liens traversent/);
    expect(partitionReading({ ...base, right: 0.67, asked: 3, groups: 2 })).toMatch(/^On demande 3 groupes pour 2 réels : 67 %/);
  });
});

describe("NMF readings", () => {
  test("the parts found are read against the parts there are", () => {
    expect(partsReading({ r: 4, parts: 4, readable: 0, recovered: 0, rounds: 0 })).toBe("Aucune mise à jour encore : les composantes sont des taches au hasard.");
    expect(partsReading({ r: 4, parts: 4, readable: 1, recovered: 1, rounds: 300 })).toBe("Chaque composante est une barre, lue proprement : les 4 parties sont retrouvées.");
    expect(partsReading({ r: 2, parts: 4, readable: 0, recovered: 0, rounds: 300 })).toMatch(/^2 composantes pour 4 parties : chacune doit en mêler plusieurs, 0 % des parties/);
    expect(partsReading({ r: 1, parts: 4, readable: 0, recovered: 0, rounds: 300 })).toMatch(/^Une seule composante pour 4 parties/);
    expect(partsReading({ r: 8, parts: 4, readable: 0.5, recovered: 1, rounds: 300 })).toMatch(/^50 % des composantes seulement sont une barre : avec 8 pour 4 parties/);
    expect(partsReading({ r: 4, parts: 4, readable: 0.5, recovered: 0.5, rounds: 10 })).toMatch(/^Après 10 mises à jour, 50 % des composantes/);
  });
  test("NMF is read beside PCA", () => {
    expect(versusReading({ nmfError: 0.0616, pcaError: 0.06, negative: 0.34, nmfReadable: 1, pcaReadable: 0 })).toMatch(/^PCA reconstruit un peu mieux \(0,060 contre 0,062\), c’est son rôle, mais 34 % du poids de ses composantes est négatif et aucune n’est une partie/);
    expect(versusReading({ nmfError: 0.06, pcaError: 0.06, negative: 0.3, nmfReadable: 0.4, pcaReadable: 0 })).toMatch(/^Les deux reconstruisent aussi bien \(0,060\) ; 30 %.*40 %/);
  });
  test("the number of components is read on the error", () => {
    expect(rankReading({ r: 1, error: 0.53, before: null, last: 0.06, readable: 0 })).toMatch(/^Une composante : l’erreur est de 0,530/);
    expect(rankReading({ r: 4, error: 0.0616, before: 0.28, last: 0.0586, readable: 1 })).toMatch(/^Passer à 4 composantes fait chuter l’erreur de 0,280 à 0,062/);
    expect(rankReading({ r: 5, error: 0.0611, before: 0.0616, last: 0.0586, readable: 0.8 })).toMatch(/^L’erreur ne baisse presque plus.*80 % des composantes sont lisibles/);
    expect(rankReading({ r: 5, error: 0.0611, before: 0.0616, last: 0.0586, readable: 1 })).toMatch(/^L’erreur \(0,061\) est déjà presque à son plus bas.*le bon nombre/);
  });
});
