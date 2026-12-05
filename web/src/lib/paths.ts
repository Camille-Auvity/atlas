/**
 * Every page of the app besides the home page. App.tsx must give each one a component, and the build writes
 * one HTML file for each, so that GitHub Pages answers its direct link with a 200 instead of a 404.
 */
export const PAGE_PATHS = [
  "/fiches",
  "/train-test", "/biais-variance", "/validation-croisee",
  "/regression-lineaire", "/regression-logistique", "/precision-rappel", "/courbe-roc",
  "/ridge", "/lasso", "/elastic-net",
  "/arbre-de-decision", "/foret-aleatoire", "/boosting",
  "/k-plus-proches-voisins", "/bayes-naif", "/svm", "/softmax", "/classification-hierarchique", "/dbscan", "/t-sne", "/umap",
  "/descente-de-gradient", "/perceptron", "/neurone", "/propagation-avant", "/convolution", "/reseaux-convolutifs", "/plongements-de-mots", "/attention", "/chiffre-dessine", "/reseau-de-neurones",
  "/acp", "/k-means", "/detection-de-regimes", "/autoencodeur",
  // Earlier pages, still reachable by their address.
  "/pipeline", "/regression", "/ridge-lasso", "/arbres", "/gradient-et-neurones", "/non-supervise",
] as const;

export type PagePath = (typeof PAGE_PATHS)[number];
