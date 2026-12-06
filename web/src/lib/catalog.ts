export type Theme = "Fondations" | "Régression" | "Pénalisation" | "Arbres" | "Classification" | "Réseaux" | "Non supervisé" | "Texte";
export type Level = "Débutant" | "Intermédiaire" | "Avancé";
export type ThumbKind =
  | "split" | "ushape" | "folds" | "loss" | "knn" | "bayes" | "svm" | "softmax" | "hierarchy" | "dbscan" | "tsne" | "umap" | "perceptron" | "neuron" | "forward" | "backprop" | "conv" | "cnn" | "words" | "attention" | "digit" | "line" | "sigmoid" | "precision" | "confusion" | "roc" | "ridge" | "lasso" | "elastic"
  | "model" | "scale" | "encoding" | "boundary" | "tree" | "bagging" | "forest" | "boosting" | "descent" | "optim" | "activation" | "net" | "mountain" | "pca" | "kmeans" | "mixture" | "regimes" | "autoencoder";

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
  { name: "Qu’est-ce qu’un modèle", theme: "Fondations", level: "Débutant", thumb: "model", status: "nouvelle", to: "/qu-est-ce-qu-un-modele",
    blurb: "Une règle à boutons : les régler à la main, les laisser trouver à l’ordinateur, et voir ce qu’elle vaut face à la moyenne." },
  { name: "Train / test", theme: "Fondations", level: "Débutant", thumb: "split", status: "nouvelle", to: "/train-test",
    blurb: "Garder des données de côté pour mesurer la vraie performance." },
  { name: "Biais et variance", theme: "Fondations", level: "Débutant", thumb: "ushape", status: "nouvelle", to: "/biais-variance",
    blurb: "Voir l'erreur de test remonter quand le modèle se complique." },
  { name: "Validation croisée", theme: "Fondations", level: "Intermédiaire", thumb: "folds", status: "nouvelle", to: "/validation-croisee",
    blurb: "Faire tourner le bloc de validation pour une estimation stable." },
  { name: "Mise à l’échelle des variables", theme: "Fondations", level: "Débutant", thumb: "scale", status: "nouvelle", to: "/mise-a-l-echelle",
    blurb: "Écrire les colonnes dans une même mesure, et savoir quelles méthodes y sont sensibles." },
  { name: "Encodage des variables catégorielles", theme: "Fondations", level: "Débutant", thumb: "encoding", status: "nouvelle", to: "/encodage-categories",
    blurb: "Écrire un quartier en nombres : ce que chaque écriture permet au modèle de dire, et ce qui casse." },
  { name: "Fonctions de perte", theme: "Fondations", level: "Intermédiaire", thumb: "loss", status: "nouvelle", to: "/fonctions-de-perte",
    blurb: "Ce que coûte une erreur, et comment ce prix change le modèle." },
  { name: "Régression linéaire", theme: "Régression", level: "Débutant", thumb: "line", status: "nouvelle", to: "/regression-lineaire",
    blurb: "Tracer la droite qui minimise les erreurs au carré." },
  { name: "Régression logistique", theme: "Régression", level: "Débutant", thumb: "sigmoid", status: "nouvelle", to: "/regression-logistique",
    blurb: "Prédire une probabilité avec une courbe en S." },
  { name: "Matrice de confusion", theme: "Régression", level: "Débutant", thumb: "confusion", status: "nouvelle", to: "/matrice-de-confusion",
    blurb: "Ranger chaque cas selon la réalité et la réponse, puis lire le tableau dans le bon sens." },
  { name: "Précision, rappel et F1", theme: "Régression", level: "Débutant", thumb: "precision", status: "nouvelle", to: "/precision-rappel",
    blurb: "Compter les refus justifiés, les défauts manqués, et les résumer en un chiffre." },
  { name: "Courbe ROC et AUC", theme: "Régression", level: "Intermédiaire", thumb: "roc", status: "nouvelle", to: "/courbe-roc",
    blurb: "Juger un classement de clients, puis choisir le seuil d'après les coûts." },
  { name: "Ridge (L2)", theme: "Pénalisation", level: "Intermédiaire", thumb: "ridge", status: "nouvelle", to: "/ridge",
    blurb: "Resserrer les coefficients pour calmer la variance." },
  { name: "LASSO (L1)", theme: "Pénalisation", level: "Intermédiaire", thumb: "lasso", status: "nouvelle", to: "/lasso",
    blurb: "Annuler des coefficients pour sélectionner les variables." },
  { name: "Elastic Net", theme: "Pénalisation", level: "Avancé", thumb: "elastic", status: "nouvelle", to: "/elastic-net",
    blurb: "Mélanger les pénalités L1 et L2." },
  { name: "Arbre de décision", theme: "Arbres", level: "Débutant", thumb: "tree", status: "nouvelle", to: "/arbre-de-decision",
    blurb: "Découper les données par une suite de questions." },
  { name: "Bagging", theme: "Arbres", level: "Intermédiaire", thumb: "bagging", status: "nouvelle", to: "/bagging",
    blurb: "Tirer de nouveaux échantillons avec remise, apprendre sur chacun, faire la moyenne." },
  { name: "Forêt aléatoire", theme: "Arbres", level: "Intermédiaire", thumb: "forest", status: "nouvelle", to: "/foret-aleatoire",
    blurb: "Faire voter des arbres entraînés sur des tirages différents." },
  { name: "Boosting", theme: "Arbres", level: "Avancé", thumb: "boosting", status: "nouvelle", to: "/boosting",
    blurb: "Ajouter de petits arbres qui corrigent les précédents : AdaBoost, XGBoost." },
  { name: "k plus proches voisins", theme: "Classification", level: "Débutant", thumb: "knn", status: "nouvelle", to: "/k-plus-proches-voisins",
    blurb: "Juger un cas nouveau d'après les cas passés qui lui ressemblent." },
  { name: "Bayes naïf", theme: "Classification", level: "Débutant", thumb: "bayes", status: "nouvelle", to: "/bayes-naif",
    blurb: "Peser chaque indice à part, puis les multiplier avec la règle de Bayes." },
  { name: "Vecteurs de support (SVM)", theme: "Classification", level: "Intermédiaire", thumb: "svm", status: "nouvelle", to: "/svm",
    blurb: "Séparer deux classes par la marge la plus large, puis la courber avec un noyau." },
  { name: "Softmax", theme: "Classification", level: "Intermédiaire", thumb: "softmax", status: "nouvelle", to: "/softmax",
    blurb: "Partager 100 % entre trois classes ou plus, un score pour chacune." },
  { name: "Frontières de décision", theme: "Classification", level: "Intermédiaire", thumb: "boundary", status: "nouvelle", to: "/frontieres-de-decision",
    blurb: "Comparer la forme que trace chaque modèle, leurs désaccords, et ce qu’ils disent loin des données." },
  { name: "Descente de gradient", theme: "Réseaux", level: "Intermédiaire", thumb: "descent", status: "nouvelle", to: "/descente-de-gradient",
    blurb: "Descendre la surface de perte pas à pas." },
  { name: "La montagne du gradient", theme: "Réseaux", level: "Intermédiaire", thumb: "mountain", status: "nouvelle", to: "/montagne-du-gradient",
    blurb: "Sculpter un relief, y poser une bille, et voir où la pente la mène." },
  { name: "Optimiseurs", theme: "Réseaux", level: "Intermédiaire", thumb: "optim", status: "nouvelle", to: "/optimiseurs",
    blurb: "SGD, momentum et Adam : trois façons de descendre la même pente." },
  { name: "Perceptron", theme: "Réseaux", level: "Débutant", thumb: "perceptron", status: "nouvelle", to: "/perceptron",
    blurb: "Une droite corrigée à chaque erreur, l’ancêtre des neurones." },
  { name: "Un neurone seul", theme: "Réseaux", level: "Débutant", thumb: "neuron", status: "nouvelle", to: "/neurone",
    blurb: "Une somme, un biais, une fonction : la brique des réseaux." },
  { name: "Propagation avant", theme: "Réseaux", level: "Intermédiaire", thumb: "forward", status: "nouvelle", to: "/propagation-avant",
    blurb: "De l’observation à la réponse, une couche après l’autre." },
  { name: "Rétropropagation", theme: "Réseaux", level: "Intermédiaire", thumb: "backprop", status: "nouvelle", to: "/retropropagation",
    blurb: "Faire remonter l’erreur, une étape à la fois, jusqu’à la pente de chaque poids." },
  { name: "Réseau de neurones", theme: "Réseaux", level: "Avancé", thumb: "net", status: "nouvelle", to: "/reseau-de-neurones",
    blurb: "Empiler des neurones pour tracer des frontières courbes." },
  { name: "Fonctions d’activation", theme: "Réseaux", level: "Intermédiaire", thumb: "activation", status: "nouvelle", to: "/fonctions-activation",
    blurb: "Sigmoïde, tanh, ReLU : leur forme, leur pente, et ce qu’elles changent en profondeur." },
  { name: "Convolution", theme: "Réseaux", level: "Intermédiaire", thumb: "conv", status: "nouvelle", to: "/convolution",
    blurb: "Un petit filtre promené sur une image pour y repérer un motif." },
  { name: "Réseaux convolutifs", theme: "Réseaux", level: "Avancé", thumb: "cnn", status: "nouvelle", to: "/reseaux-convolutifs",
    blurb: "Des filtres appris et empilés pour reconnaître une forme où qu’elle soit." },
  { name: "Reconnaître un chiffre", theme: "Réseaux", level: "Intermédiaire", thumb: "digit", status: "nouvelle", to: "/chiffre-dessine",
    blurb: "Dessiner un chiffre et regarder un réseau le lire, couche après couche." },
  { name: "Analyse en composantes (PCA)", theme: "Non supervisé", level: "Intermédiaire", thumb: "pca", status: "nouvelle", to: "/acp",
    blurb: "Projeter sur les directions de plus grande variance." },
  { name: "t-SNE", theme: "Non supervisé", level: "Avancé", thumb: "tsne", status: "nouvelle", to: "/t-sne",
    blurb: "Dessiner à plat des données à dix variables en gardant les voisins ensemble." },
  { name: "UMAP", theme: "Non supervisé", level: "Avancé", thumb: "umap", status: "nouvelle", to: "/umap",
    blurb: "Relier les observations à leurs voisines, puis dessiner ce graphe à plat." },
  { name: "k-means", theme: "Non supervisé", level: "Débutant", thumb: "kmeans", status: "nouvelle", to: "/k-means",
    blurb: "Alterner affectation aux centres et déplacement des centres." },
  { name: "Mélanges gaussiens et EM", theme: "Non supervisé", level: "Avancé", thumb: "mixture", status: "nouvelle", to: "/melanges-gaussiens",
    blurb: "Des groupes qui se chevauchent : chaque point reçoit une part de chaque groupe, et EM les refait tour après tour." },
  { name: "DBSCAN", theme: "Non supervisé", level: "Intermédiaire", thumb: "dbscan", status: "nouvelle", to: "/dbscan",
    blurb: "Suivre les zones denses et laisser les points isolés de côté." },
  { name: "Classification hiérarchique", theme: "Non supervisé", level: "Intermédiaire", thumb: "hierarchy", status: "nouvelle", to: "/classification-hierarchique",
    blurb: "Réunir les observations deux à deux et couper l’arbre où l’on veut." },
  { name: "Détection de régimes", theme: "Non supervisé", level: "Avancé", thumb: "regimes", status: "nouvelle", to: "/detection-de-regimes",
    blurb: "Repérer les périodes calmes et agitées d'un marché." },
  { name: "Autoencodeur", theme: "Non supervisé", level: "Avancé", thumb: "autoencoder", status: "nouvelle", to: "/autoencodeur",
    blurb: "Résumer chaque observation en quelques nombres, puis la reconstruire." },
  { name: "Plongements de mots", theme: "Texte", level: "Intermédiaire", thumb: "words", status: "nouvelle", to: "/plongements-de-mots",
    blurb: "Changer les mots en nombres qui rapprochent ceux qu’on emploie pareil." },
  { name: "Attention et transformers", theme: "Texte", level: "Avancé", thumb: "attention", status: "nouvelle", to: "/attention",
    blurb: "Chaque mot regarde les autres et choisit ceux qui comptent." },
];

/** Lowercase, accent-free form used by the gallery search. */
export const plain = (s: string): string => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
