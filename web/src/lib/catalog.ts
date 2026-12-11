import { tr } from "./i18n.ts"; // with its extension: vite.config.ts reads this file too

export type Theme = "Fondations" | "Régression" | "Pénalisation" | "Arbres" | "Classification" | "Réseaux" | "Non supervisé" | "Texte";
export type Level = "Débutant" | "Intermédiaire" | "Avancé";
export type ThumbKind =
  | "split" | "ushape" | "folds" | "loss" | "knn" | "bayes" | "svm" | "softmax" | "hierarchy" | "dbscan" | "tsne" | "umap" | "perceptron" | "neuron" | "forward" | "backprop" | "conv" | "cnn" | "words" | "attention" | "digit" | "line" | "sigmoid" | "precision" | "confusion" | "roc" | "ridge" | "lasso" | "elastic"
  | "spline" | "kernel" | "gp" | "spectral" | "nmf" | "quantile" | "poisson" | "discriminant" | "model" | "scale" | "encoding" | "boundary" | "tree" | "bagging" | "forest" | "extra" | "isolation" | "lof" | "boosting" | "gradient" | "descent" | "optim" | "activation" | "net" | "mountain" | "pca" | "kmeans" | "mixture" | "regimes" | "autoencoder";

/**
 * "nouvelle": the full interactive fiche. "classique": the method is covered
 * by an earlier page, not yet rebuilt. "bientot": nothing to open yet.
 */
export type Fiche = {
  name: string;
  theme: Theme;
  level: Level;
  blurb: string;
  thumb: ThumbKind;
} & ({ status: "nouvelle" | "classique"; to: string } | { status: "bientot" });

export const THEME_COLORS: Record<Theme, string> = {
  "Fondations": "var(--mint)",
  "Régression": "var(--sky)",
  "Pénalisation": "var(--coral)",
  "Arbres": "var(--lime)",
  "Classification": "var(--violet)",
  "Réseaux": "var(--pink)",
  "Non supervisé": "var(--amber)",
  "Texte": "var(--sand)",
};

export const THEMES = Object.keys(THEME_COLORS) as Theme[];
export const LEVELS: Level[] = ["Débutant", "Intermédiaire", "Avancé"];

// A territory and a level are known by their French name (it is what the address and the map hold);
// these are the names the reader is shown.
export const THEME_NAMES: Record<Theme, string> = {
  "Fondations": tr("Fondations", "Foundations"),
  "Régression": tr("Régression", "Regression"),
  "Pénalisation": tr("Pénalisation", "Regularization"),
  "Arbres": tr("Arbres", "Trees"),
  "Classification": tr("Classification", "Classification"),
  "Réseaux": tr("Réseaux", "Networks"),
  "Non supervisé": tr("Non supervisé", "Unsupervised"),
  "Texte": tr("Texte", "Text"),
};
export const LEVEL_NAMES: Record<Level | "Tous niveaux", string> = {
  "Débutant": tr("Débutant", "Beginner"),
  "Intermédiaire": tr("Intermédiaire", "Intermediate"),
  "Avancé": tr("Avancé", "Advanced"),
  "Tous niveaux": tr("Tous niveaux", "All levels"),
};

/** The part of its address that names a territory. */
export const THEME_SLUGS: Record<Theme, string> = {
  "Fondations": "fondations",
  "Régression": "regression",
  "Pénalisation": "penalisation",
  "Arbres": "arbres",
  "Classification": "classification",
  "Réseaux": "reseaux",
  "Non supervisé": "non-supervise",
  "Texte": "texte",
};
export const territoryPath = (theme: Theme): string => `/carte/${THEME_SLUGS[theme]}`;
export const themeOfSlug = (slug: string | undefined): Theme | undefined => THEMES.find((t) => THEME_SLUGS[t] === slug);

export const FICHES: Fiche[] = [
  { name: tr("Qu’est-ce qu’un modèle", "What is a model"), theme: "Fondations", level: "Débutant", thumb: "model", status: "nouvelle", to: "/qu-est-ce-qu-un-modele",
    blurb: tr("Une règle à boutons : les régler à la main, les laisser trouver à l’ordinateur, et voir ce qu’elle vaut face à la moyenne.", "A rule with knobs: set them by hand, let the computer find them, and see what the rule is worth against the average.") },
  { name: tr("Train / test", "Train / test"), theme: "Fondations", level: "Débutant", thumb: "split", status: "nouvelle", to: "/train-test",
    blurb: tr("Garder des données de côté pour mesurer la vraie performance.", "Keep some data aside to measure the real performance.") },
  { name: tr("Biais et variance", "Bias and variance"), theme: "Fondations", level: "Débutant", thumb: "ushape", status: "nouvelle", to: "/biais-variance",
    blurb: tr("Voir l'erreur de test remonter quand le modèle se complique.", "Watch the test error climb back up as the model gets more complicated.") },
  { name: tr("Validation croisée", "Cross-validation"), theme: "Fondations", level: "Intermédiaire", thumb: "folds", status: "nouvelle", to: "/validation-croisee",
    blurb: tr("Faire tourner le bloc de validation pour une estimation stable.", "Rotate the validation block for a steadier estimate.") },
  { name: tr("Mise à l’échelle des variables", "Feature scaling"), theme: "Fondations", level: "Débutant", thumb: "scale", status: "nouvelle", to: "/mise-a-l-echelle",
    blurb: tr("Écrire les colonnes dans une même mesure, et savoir quelles méthodes y sont sensibles.", "Write the columns in a common unit, and know which methods are sensitive to it.") },
  { name: tr("Encodage des variables catégorielles", "Categorical encoding"), theme: "Fondations", level: "Débutant", thumb: "encoding", status: "nouvelle", to: "/encodage-categories",
    blurb: tr("Écrire un quartier en nombres : ce que chaque écriture permet au modèle de dire, et ce qui casse.", "Write a neighborhood as numbers: what each way of writing lets the model say, and what breaks.") },
  { name: tr("Fonctions de perte", "Loss functions"), theme: "Fondations", level: "Intermédiaire", thumb: "loss", status: "nouvelle", to: "/fonctions-de-perte",
    blurb: tr("Ce que coûte une erreur, et comment ce prix change le modèle.", "What an error costs, and how that price changes the model.") },
  { name: tr("Régression linéaire", "Linear regression"), theme: "Régression", level: "Débutant", thumb: "line", status: "nouvelle", to: "/regression-lineaire",
    blurb: tr("Tracer la droite qui minimise les erreurs au carré.", "Draw the line that minimizes the squared errors.") },
  { name: tr("Régression polynomiale et splines", "Polynomial regression and splines"), theme: "Régression", level: "Intermédiaire", thumb: "spline", status: "nouvelle", to: "/regression-polynomiale",
    blurb: tr("Plier une courbe sur des points : trop raide, trop souple, ou des morceaux de cubiques raccordés.", "Bend a curve onto points: too stiff, too supple, or pieces of cubics joined together.") },
  { name: tr("Régression quantile", "Quantile regression"), theme: "Régression", level: "Intermédiaire", thumb: "quantile", status: "nouvelle", to: "/regression-quantile",
    blurb: tr("Ajuster un quantile plutôt que la moyenne : une médiane qui résiste aux points aberrants, et une bande qui suit le bruit.", "Fit a quantile rather than the mean: a median that resists outliers, and a band that follows the noise.") },
  { name: tr("Régression de Poisson", "Poisson regression"), theme: "Régression", level: "Intermédiaire", thumb: "poisson", status: "nouvelle", to: "/regression-poisson",
    blurb: tr("Modéliser un compte : une moyenne toujours positive, un taux multiplié à chaque pas, des comptes plus dispersés que prévu.", "Model a count: an always positive mean, a rate multiplied at each step, counts more dispersed than expected.") },
  { name: tr("Processus gaussien", "Gaussian process"), theme: "Régression", level: "Avancé", thumb: "gp", status: "nouvelle", to: "/processus-gaussien",
    blurb: tr("Une loi sur toutes les courbes qui vont avec les points : une prédiction, et la confiance qu’on peut lui accorder, qui s’effondre hors des données.", "A distribution over all the curves that go with the points: a prediction, and how far it can be trusted, which collapses outside the data.") },
  { name: tr("Régression logistique", "Logistic regression"), theme: "Régression", level: "Débutant", thumb: "sigmoid", status: "nouvelle", to: "/regression-logistique",
    blurb: tr("Prédire une probabilité avec une courbe en S.", "Predict a probability with an S-shaped curve.") },
  { name: tr("Matrice de confusion", "Confusion matrix"), theme: "Régression", level: "Débutant", thumb: "confusion", status: "nouvelle", to: "/matrice-de-confusion",
    blurb: tr("Ranger chaque cas selon la réalité et la réponse, puis lire le tableau dans le bon sens.", "Sort every case by reality and by answer, then read the table the right way round.") },
  { name: tr("Précision, rappel et F1", "Precision, recall and F1"), theme: "Régression", level: "Débutant", thumb: "precision", status: "nouvelle", to: "/precision-rappel",
    blurb: tr("Compter les refus justifiés, les défauts manqués, et les résumer en un chiffre.", "Count the justified refusals and the missed defaults, and sum them up in one number.") },
  { name: tr("Courbe ROC et AUC", "ROC curve and AUC"), theme: "Régression", level: "Intermédiaire", thumb: "roc", status: "nouvelle", to: "/courbe-roc",
    blurb: tr("Juger un classement de clients, puis choisir le seuil d'après les coûts.", "Judge a ranking of customers, then pick the threshold from the costs.") },
  { name: tr("Ridge (L2)", "Ridge (L2)"), theme: "Pénalisation", level: "Intermédiaire", thumb: "ridge", status: "nouvelle", to: "/ridge",
    blurb: tr("Resserrer les coefficients pour calmer la variance.", "Squeeze the coefficients to calm the variance.") },
  { name: tr("LASSO (L1)", "LASSO (L1)"), theme: "Pénalisation", level: "Intermédiaire", thumb: "lasso", status: "nouvelle", to: "/lasso",
    blurb: tr("Annuler des coefficients pour sélectionner les variables.", "Cancel coefficients to select the variables.") },
  { name: tr("Elastic Net", "Elastic Net"), theme: "Pénalisation", level: "Avancé", thumb: "elastic", status: "nouvelle", to: "/elastic-net",
    blurb: tr("Mélanger les pénalités L1 et L2.", "Blend the L1 and L2 penalties.") },
  { name: tr("Arbre de décision", "Decision tree"), theme: "Arbres", level: "Débutant", thumb: "tree", status: "nouvelle", to: "/arbre-de-decision",
    blurb: tr("Découper les données par une suite de questions.", "Split the data with a series of questions.") },
  { name: tr("Bagging", "Bagging"), theme: "Arbres", level: "Intermédiaire", thumb: "bagging", status: "nouvelle", to: "/bagging",
    blurb: tr("Tirer de nouveaux échantillons avec remise, apprendre sur chacun, faire la moyenne.", "Draw new samples with replacement, learn on each, take the average.") },
  { name: tr("Forêt aléatoire", "Random forest"), theme: "Arbres", level: "Intermédiaire", thumb: "forest", status: "nouvelle", to: "/foret-aleatoire",
    blurb: tr("Faire voter des arbres entraînés sur des tirages différents.", "Have trees trained on different draws vote.") },
  { name: tr("Extra-trees", "Extra-trees"), theme: "Arbres", level: "Intermédiaire", thumb: "extra", status: "nouvelle", to: "/extra-trees",
    blurb: tr("Tirer chaque coupe au hasard au lieu de la chercher : bien moins de calcul, une moyenne qui rattrape.", "Draw each cut at random instead of searching for it: far less work, an average that makes up.") },
  { name: tr("Isolation forest", "Isolation forest"), theme: "Arbres", level: "Avancé", thumb: "isolation", status: "nouvelle", to: "/isolation-forest",
    blurb: tr("Repérer les points inhabituels : ceux que quelques coupes au hasard suffisent à isoler.", "Spot unusual points: those that a few random cuts are enough to isolate.") },
  { name: tr("Boosting", "Boosting"), theme: "Arbres", level: "Avancé", thumb: "boosting", status: "nouvelle", to: "/boosting",
    blurb: tr("Ajouter de petits arbres qui corrigent les précédents : AdaBoost, XGBoost.", "Add small trees that correct the previous ones: AdaBoost, XGBoost.") },
  { name: tr("Gradient boosting", "Gradient boosting"), theme: "Arbres", level: "Avancé", thumb: "gradient", status: "nouvelle", to: "/gradient-boosting",
    blurb: tr("Chaque arbre apprend la pente de la perte : changer de perte, de pas, ou s’arrêter à temps.", "Each tree learns the slope of the loss: change the loss, the step, or stop in time.") },
  { name: tr("k plus proches voisins", "k-nearest neighbors"), theme: "Classification", level: "Débutant", thumb: "knn", status: "nouvelle", to: "/k-plus-proches-voisins",
    blurb: tr("Juger un cas nouveau d'après les cas passés qui lui ressemblent.", "Judge a new case by the past cases that look like it.") },
  { name: tr("Bayes naïf", "Naive Bayes"), theme: "Classification", level: "Débutant", thumb: "bayes", status: "nouvelle", to: "/bayes-naif",
    blurb: tr("Peser chaque indice à part, puis les multiplier avec la règle de Bayes.", "Weigh each clue on its own, then multiply them with Bayes’ rule.") },
  { name: tr("Analyse discriminante (LDA et QDA)", "Discriminant analysis (LDA and QDA)"), theme: "Classification", level: "Intermédiaire", thumb: "discriminant", status: "nouvelle", to: "/analyse-discriminante",
    blurb: tr("Résumer chaque classe par un nuage gaussien : une droite quand ils ont la même forme, une courbe quand ils diffèrent.", "Sum up each class as a Gaussian cloud: a line when they share a shape, a curve when they differ.") },
  { name: tr("Vecteurs de support (SVM)", "Support vector machines (SVM)"), theme: "Classification", level: "Intermédiaire", thumb: "svm", status: "nouvelle", to: "/svm",
    blurb: tr("Séparer deux classes par la marge la plus large, puis la courber avec un noyau.", "Separate two classes with the widest margin, then bend it with a kernel.") },
  { name: tr("SVM à noyau", "Kernel SVM"), theme: "Classification", level: "Avancé", thumb: "kernel", status: "nouvelle", to: "/svm-noyau",
    blurb: tr("Mesurer autrement la ressemblance de deux points, pour courber la frontière sans écrire de colonnes de plus.", "Measure how alike two points are in another way, to bend the boundary without writing more columns.") },
  { name: tr("Softmax", "Softmax"), theme: "Classification", level: "Intermédiaire", thumb: "softmax", status: "nouvelle", to: "/softmax",
    blurb: tr("Partager 100 % entre trois classes ou plus, un score pour chacune.", "Share 100% among three or more classes, one score for each.") },
  { name: tr("Frontières de décision", "Decision boundaries"), theme: "Classification", level: "Intermédiaire", thumb: "boundary", status: "nouvelle", to: "/frontieres-de-decision",
    blurb: tr("Comparer la forme que trace chaque modèle, leurs désaccords, et ce qu’ils disent loin des données.", "Compare the shape each model draws, where they disagree, and what they say far from the data.") },
  { name: tr("Descente de gradient", "Gradient descent"), theme: "Réseaux", level: "Intermédiaire", thumb: "descent", status: "nouvelle", to: "/descente-de-gradient",
    blurb: tr("Descendre la surface de perte pas à pas.", "Go down the loss surface one step at a time.") },
  { name: tr("La montagne du gradient", "The gradient mountain"), theme: "Réseaux", level: "Intermédiaire", thumb: "mountain", status: "nouvelle", to: "/montagne-du-gradient",
    blurb: tr("Sculpter un relief, y poser une bille, et voir où la pente la mène.", "Sculpt a relief, set a ball on it, and see where the slope takes it.") },
  { name: tr("Optimiseurs", "Optimizers"), theme: "Réseaux", level: "Intermédiaire", thumb: "optim", status: "nouvelle", to: "/optimiseurs",
    blurb: tr("SGD, momentum et Adam : trois façons de descendre la même pente.", "SGD, momentum and Adam: three ways down the same slope.") },
  { name: tr("Perceptron", "Perceptron"), theme: "Réseaux", level: "Débutant", thumb: "perceptron", status: "nouvelle", to: "/perceptron",
    blurb: tr("Une droite corrigée à chaque erreur, l’ancêtre des neurones.", "A line corrected at each mistake, the ancestor of neurons.") },
  { name: tr("Un neurone seul", "A single neuron"), theme: "Réseaux", level: "Débutant", thumb: "neuron", status: "nouvelle", to: "/neurone",
    blurb: tr("Une somme, un biais, une fonction : la brique des réseaux.", "A sum, a bias, a function: the building block of networks.") },
  { name: tr("Propagation avant", "Forward pass"), theme: "Réseaux", level: "Intermédiaire", thumb: "forward", status: "nouvelle", to: "/propagation-avant",
    blurb: tr("De l’observation à la réponse, une couche après l’autre.", "From the observation to the answer, one layer after the other.") },
  { name: tr("Rétropropagation", "Backpropagation"), theme: "Réseaux", level: "Intermédiaire", thumb: "backprop", status: "nouvelle", to: "/retropropagation",
    blurb: tr("Faire remonter l’erreur, une étape à la fois, jusqu’à la pente de chaque poids.", "Send the error back, one step at a time, down to the slope of each weight.") },
  { name: tr("Réseau de neurones", "Neural network"), theme: "Réseaux", level: "Avancé", thumb: "net", status: "nouvelle", to: "/reseau-de-neurones",
    blurb: tr("Empiler des neurones pour tracer des frontières courbes.", "Stack neurons to draw curved boundaries.") },
  { name: tr("Fonctions d’activation", "Activation functions"), theme: "Réseaux", level: "Intermédiaire", thumb: "activation", status: "nouvelle", to: "/fonctions-activation",
    blurb: tr("Sigmoïde, tanh, ReLU : leur forme, leur pente, et ce qu’elles changent en profondeur.", "Sigmoid, tanh, ReLU: their shape, their slope, and what they change with depth.") },
  { name: tr("Convolution", "Convolution"), theme: "Réseaux", level: "Intermédiaire", thumb: "conv", status: "nouvelle", to: "/convolution",
    blurb: tr("Un petit filtre promené sur une image pour y repérer un motif.", "A small filter slid over an image to spot a pattern.") },
  { name: tr("Réseaux convolutifs", "Convolutional networks"), theme: "Réseaux", level: "Avancé", thumb: "cnn", status: "nouvelle", to: "/reseaux-convolutifs",
    blurb: tr("Des filtres appris et empilés pour reconnaître une forme où qu’elle soit.", "Learned filters, stacked, to recognize a shape wherever it is.") },
  { name: tr("Reconnaître un chiffre", "Recognizing a digit"), theme: "Réseaux", level: "Intermédiaire", thumb: "digit", status: "nouvelle", to: "/chiffre-dessine",
    blurb: tr("Dessiner un chiffre et regarder un réseau le lire, couche après couche.", "Draw a digit and watch a network read it, layer after layer.") },
  { name: tr("Analyse en composantes (PCA)", "Principal component analysis (PCA)"), theme: "Non supervisé", level: "Intermédiaire", thumb: "pca", status: "nouvelle", to: "/acp",
    blurb: tr("Projeter sur les directions de plus grande variance.", "Project onto the directions of greatest variance.") },
  { name: tr("NMF", "NMF"), theme: "Non supervisé", level: "Avancé", thumb: "nmf", status: "nouvelle", to: "/nmf",
    blurb: tr("Une table positive écrite comme une somme de parties positives : des composantes que l’on peut lire, où celles de PCA se compensent.", "A positive table written as a sum of positive parts: components that can be read, where those of PCA cancel each other out.") },
  { name: tr("t-SNE", "t-SNE"), theme: "Non supervisé", level: "Avancé", thumb: "tsne", status: "nouvelle", to: "/t-sne",
    blurb: tr("Dessiner à plat des données à dix variables en gardant les voisins ensemble.", "Draw ten-variable data flat while keeping neighbors together.") },
  { name: tr("UMAP", "UMAP"), theme: "Non supervisé", level: "Avancé", thumb: "umap", status: "nouvelle", to: "/umap",
    blurb: tr("Relier les observations à leurs voisines, puis dessiner ce graphe à plat.", "Link each observation to its neighbors, then draw that graph flat.") },
  { name: tr("k-means", "k-means"), theme: "Non supervisé", level: "Débutant", thumb: "kmeans", status: "nouvelle", to: "/k-means",
    blurb: tr("Alterner affectation aux centres et déplacement des centres.", "Alternate between assigning to the centers and moving the centers.") },
  { name: tr("Mélanges gaussiens et EM", "Gaussian mixtures and EM"), theme: "Non supervisé", level: "Avancé", thumb: "mixture", status: "nouvelle", to: "/melanges-gaussiens",
    blurb: tr("Des groupes qui se chevauchent : chaque point reçoit une part de chaque groupe, et EM les refait tour après tour.", "Overlapping groups: each point gets a share of every group, and EM redoes them round after round.") },
  { name: tr("DBSCAN", "DBSCAN"), theme: "Non supervisé", level: "Intermédiaire", thumb: "dbscan", status: "nouvelle", to: "/dbscan",
    blurb: tr("Suivre les zones denses et laisser les points isolés de côté.", "Follow the dense areas and leave isolated points aside.") },
  { name: tr("Clustering spectral", "Spectral clustering"), theme: "Non supervisé", level: "Avancé", thumb: "spectral", status: "nouvelle", to: "/clustering-spectral",
    blurb: tr("Des groupes reconnus de voisin en voisin plutôt qu’à la distance d’un centre : un graphe, coupé là où il tient le moins.", "Groups recognised from neighbour to neighbour rather than by the distance to a centre: a graph, cut where it holds the least.") },
  { name: tr("Détection d’anomalies (LOF)", "Anomaly detection (LOF)"), theme: "Non supervisé", level: "Avancé", thumb: "lof", status: "nouvelle", to: "/detection-anomalies",
    blurb: tr("Juger un point contre son voisinage : le facteur local d’anomalie reste juste quand une partie des données est plus clairsemée.", "Judge a point against its neighbourhood: the local outlier factor stays right when part of the data is looser.") },
  { name: tr("Classification hiérarchique", "Hierarchical clustering"), theme: "Non supervisé", level: "Intermédiaire", thumb: "hierarchy", status: "nouvelle", to: "/classification-hierarchique",
    blurb: tr("Réunir les observations deux à deux et couper l’arbre où l’on veut.", "Merge the observations two by two and cut the tree wherever you like.") },
  { name: tr("Détection de régimes", "Regime detection"), theme: "Non supervisé", level: "Avancé", thumb: "regimes", status: "nouvelle", to: "/detection-de-regimes",
    blurb: tr("Repérer les périodes calmes et agitées d'un marché.", "Spot the calm and the agitated periods of a market.") },
  { name: tr("Autoencodeur", "Autoencoder"), theme: "Non supervisé", level: "Avancé", thumb: "autoencoder", status: "nouvelle", to: "/autoencodeur",
    blurb: tr("Résumer chaque observation en quelques nombres, puis la reconstruire.", "Sum up each observation in a few numbers, then rebuild it.") },
  { name: tr("Plongements de mots", "Word embeddings"), theme: "Texte", level: "Intermédiaire", thumb: "words", status: "nouvelle", to: "/plongements-de-mots",
    blurb: tr("Changer les mots en nombres qui rapprochent ceux qu’on emploie pareil.", "Turn words into numbers that bring together the ones used alike.") },
  { name: tr("Attention et transformers", "Attention and transformers"), theme: "Texte", level: "Avancé", thumb: "attention", status: "nouvelle", to: "/attention",
    blurb: tr("Chaque mot regarde les autres et choisit ceux qui comptent.", "Each word looks at the others and picks the ones that matter.") },
];

/** Lowercase, accent-free form used by the gallery search. */
export const plain = (s: string): string => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
