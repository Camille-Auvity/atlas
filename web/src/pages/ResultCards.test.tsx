import { readFileSync } from "node:fs";
import Activations from "./Activations";
import Backprop from "./Backprop";
import ConfusionMatrix from "./ConfusionMatrix";
import Scaling from "./Scaling";
import Encoding from "./Encoding";
import Mixture from "./Mixture";
import ModelLab from "./ModelLab";
import Boundaries from "./Boundaries";
import { readDigits } from "../lib/demos/confusion";
import { offerReading } from "../lib/digitReadingStore";
import Bagging from "./Bagging";
import { gunzipSync } from "node:zlib";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentType } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import BiasVariance from "./BiasVariance";
import CrossValidation from "./CrossValidation";
import Boosting from "./Boosting";
import DecisionTree from "./DecisionTree";
import DescentLab from "./DescentLab";
import ElasticNet from "./ElasticNet";
import Lasso from "./Lasso";
import LinearRegression from "./LinearRegression";
import Discriminant from "./Discriminant";
import ExtraTrees from "./ExtraTrees";
import IsolationForest from "./IsolationForest";
import AnomalyDetection from "./AnomalyDetection";
import GradientBoosting from "./GradientBoosting";
import KernelSvm from "./KernelSvm";
import GaussianProcess from "./GaussianProcess";
import SpectralClustering from "./SpectralClustering";
import Nmf from "./Nmf";
import Poisson from "./Poisson";
import Quantile from "./Quantile";
import Splines from "./Splines";
import LogisticRegression from "./LogisticRegression";
import NaiveBayes from "./NaiveBayes";
import NearestNeighbours from "./NearestNeighbours";
import Dbscan from "./Dbscan";
import Tsne from "./Tsne";
import Umap from "./Umap";
import Perceptron from "./Perceptron";
import Neuron from "./Neuron";
import Forward from "./Forward";
import Convolution from "./Convolution";
import ConvNet from "./ConvNet";
import Attention from "./Attention";
import Digits from "./Digits";
import Losses from "./Losses";
import Optimizers from "./Optimizers";
import Embeddings from "./Embeddings";
import { course, parseDigits } from "../lib/demos/digits";
import { offerDigits } from "../lib/digitsStore";
import Hierarchy from "./Hierarchy";
import Multiclass from "./Multiclass";
import SupportVectors from "./SupportVectors";
import Autoencoder from "./Autoencoder";
import PrecisionRecall from "./PrecisionRecall";
import RocCurve from "./RocCurve";
import NeuralNet from "./NeuralNet";
import PcaLab from "./PcaLab";
import RandomForest from "./RandomForest";
import RegimeLab from "./RegimeLab";
import Ridge from "./Ridge";
import TrainTest from "./TrainTest";

// The digits are handed over already learnt, from a handful of them: these pages are not about how well.
const digits = parseDigits(gunzipSync(readFileSync("public/data/mnist.bin")));
const taught = course({ train: digits.train.slice(0, 200), test: digits.test.slice(0, 100) });
taught.finish();
offerDigits(taught);
offerReading(readDigits({ train: digits.train.slice(0, 200), test: digits.test.slice(0, 100) }));

type Fiche = {
  name: string;
  Page: ComponentType;
  headline: RegExp;
  /** Where the page opens, for a fiche in layers: its workshop has the settings. */
  route?: string;
  /** What leads to the part of the fiche that has the settings. */
  first?: () => Promise<void>;
  /** Settings, asked in plain words. */
  sliders: string[];
  /** A change of setting, and what the sentence must say after it. */
  act: () => Promise<void> | void;
  says: RegExp;
};

const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, value: number) => {
  fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
};
const card = () => screen.getByRole("region", { name: "Résultat" });
const sentence = () => card().querySelector("p")!.textContent!;

const FICHES: Fiche[] = [
  {
    name: "train / test", Page: TrainTest, route: "/?moment=atelier", headline: /^Erreur test$/,
    sliders: ["Quel degré pour la courbe ?"],
    act: () => set("Quel degré pour la courbe ?", 12), says: /nettement plus dur|reste dans l’incertitude/,
  },
  {
    name: "bias and variance", Page: BiasVariance, route: "/?moment=atelier", headline: /^Erreur attendue en x₀$/,
    sliders: ["Quel degré pour la courbe ?"],
    act: () => set("Quel degré pour la courbe ?", 1), says: /biais domine/,
  },
  {
    name: "cross-validation", Page: CrossValidation, route: "/?moment=atelier", headline: /^Score sur 5 blocs$/,
    sliders: ["En combien de blocs ?", "Quel degré pour la courbe ?"],
    act: () => set("Quel degré pour la courbe ?", 1), says: /Plus d’une erreur type/,
  },
  {
    name: "linear regression", Page: LinearRegression, route: "/?moment=atelier", headline: /^Perte de votre droite$/,
    sliders: ["Quelle hauteur en zéro (α) ?", "Quelle pente (β) ?"],
    act: () => press("Placer sur les moindres carrés"), says: /perte minimale : aucune droite/,
  },
  {
    name: "polynomial regression and splines", Page: Splines, route: "/?moment=atelier", headline: /^Erreur sur des points neufs$/,
    sliders: ["Combien de coefficients ?"],
    act: () => set("Combien de coefficients ?", 18), says: /Trop souple/,
  },
  {
    name: "quantile regression", Page: Quantile, route: "/?moment=atelier", headline: /^Part des points neufs sous la droite$/,
    sliders: ["Quelle part des points sous la droite (τ) ?"],
    act: () => set("Quelle part des points sous la droite (τ) ?", 0.5), says: /La droite laisse/,
  },
  {
    name: "poisson regression", Page: Poisson, route: "/?moment=atelier", headline: /^Plus petite valeur prédite$/,
    sliders: [],
    act: () => press("droite"), says: /Une droite prévoit jusqu’à/,
  },
  {
    name: "discriminant analysis", Page: Discriminant, route: "/?moment=atelier", headline: /^Erreur sur des points neufs$/,
    sliders: [],
    act: () => press("QDA (une forme par classe)"), says: /QDA se trompe/,
  },
  {
    name: "extra-trees", Page: ExtraTrees, route: "/?moment=atelier", headline: /^Erreur sur des clients neufs$/,
    sliders: ["Combien d’arbres (B) ?"],
    act: () => set("Combien d’arbres (B) ?", 100), says: /Les extra-trees se trompent/,
  },
  {
    name: "isolation forest", Page: IsolationForest, route: "/?moment=atelier", headline: /^Score du point$/,
    sliders: ["Combien d’arbres (B) ?"],
    act: () => press("au centre du nuage"), says: /au cœur du nuage/,
  },
  {
    name: "anomaly detection", Page: AnomalyDetection, route: "/?moment=atelier", headline: /^Anomalies parmi les scores les plus hauts$/,
    sliders: ["Combien de voisins (k) ?"],
    act: () => press("facteur local (LOF)"), says: /chaque point est jugé contre ses voisins/,
  },
  {
    name: "gradient boosting", Page: GradientBoosting, route: "/?moment=atelier", headline: /^Distance à la vraie courbe$/,
    sliders: ["Combien d’arbres ajouter ?"],
    act: () => press("absolue"), says: /La perte absolue donne le même tirage/,
  },
  {
    name: "nmf", Page: Nmf, route: "/?moment=atelier", headline: /^Composantes lisibles$/,
    sliders: ["Combien de composantes ?", "Combien de mises à jour ?"],
    act: () => press("NMF ou PCA"), says: /PCA reconstruit un peu mieux/,
  },
  {
    name: "spectral clustering", Page: SpectralClustering, route: "/?moment=atelier", headline: /^Poids qui relie deux groupes$/,
    sliders: ["Combien de voisins ?"],
    act: () => press("Les valeurs propres"), says: /valeurs propres sont presque nulles/,
  },
  {
    name: "gaussian process", Page: GaussianProcess, route: "/?moment=atelier", headline: /^Incertitude dans le trou$/,
    sliders: ["Combien de points a-t-on vus ?", "Quelle portée (ℓ) ?"],
    act: () => press("Les trois réglages"), says: /La courbe suit la vraie à/,
  },
  {
    name: "kernel svm", Page: KernelSvm, route: "/?moment=atelier", headline: /^Erreur sur de nouveaux points$/,
    sliders: ["Quelle portée (γ) ?"],
    act: () => press("linéaire"), says: /Une droite ne peut pas séparer cette forme/,
  },
  {
    name: "logistic regression", Page: LogisticRegression, route: "/?moment=atelier", headline: /^Exactitude$/,
    sliders: ["Combien d’alertes en général (β₀) ?", "Quelle raideur pour le S (β₁) ?"],
    act: async () => {
      await press("Le seuil d’alerte");
      set("À partir de quelle probabilité alerter ?", 0.98);
    }, says: /aucune des \d+ récessions/,
  },
  {
    name: "precision and recall", Page: PrecisionRecall, route: "/?moment=atelier", headline: /^F1$/,
    sliders: ["À partir de quelle probabilité refuser le client ?"],
    act: () => set("À partir de quelle probabilité refuser le client ?", 0.98), says: /Personne n’est refusé/,
  },
  {
    name: "autoencoder", Page: Autoencoder, route: "/?moment=atelier", headline: /^Erreur sur de nouveaux points$/,
    sliders: [],
    act: () => press("non : tout est linéaire"), says: /jeu égal/,
  },
  {
    name: "ROC curve", Page: RocCurve, route: "/?moment=atelier", headline: /^AUC$/,
    sliders: ["À quel point les défauts se distinguent-ils des bons clients ?", "À partir de quelle probabilité refuser le client ?"],
    act: () => set("À quel point les défauts se distinguent-ils des bons clients ?", 0), says: /tirage au sort/,
  },
  {
    name: "ridge", Page: Ridge, route: "/?moment=atelier", headline: /^Erreur test$/,
    sliders: ["Quelle force de pénalité (λ) ?"],
    act: () => set("Quelle force de pénalité (λ) ?", 0), says: /Trop peu de pénalité/,
  },
  {
    name: "lasso", Page: Lasso, route: "/?moment=atelier", headline: /^Erreur test$/,
    sliders: ["Quelle force de pénalité (λ) ?"],
    act: () => set("Quelle force de pénalité (λ) ?", 100), says: /Tous les coefficients sont nuls/,
  },
  {
    name: "elastic net", Page: ElasticNet, route: "/?moment=atelier", headline: /^Erreur test$/,
    sliders: ["Quelle force de pénalité (λ) ?", "Quelle part pour L1 (α) ?"],
    act: () => set("Quelle force de pénalité (λ) ?", 100), says: /Tous les coefficients sont nuls|Trop de pénalité/,
  },
  {
    name: "decision tree", Page: DecisionTree, route: "/?moment=atelier", headline: /^Erreur test$/,
    sliders: ["Jusqu’à combien de questions d’affilée ?"],
    act: () => set("Jusqu’à combien de questions d’affilée ?", 15), says: /appris le bruit/,
  },
  {
    name: "random forest", Page: RandomForest, route: "/?moment=atelier", headline: /^Erreur sur du neuf$/,
    sliders: ["Combien d’arbres (B) ?", "Combien d’observations par feuille, au moins ?"],
    act: () => set("Combien d’arbres (B) ?", 100), says: /points d’erreur de moins/,
  },
  {
    name: "boosting", Page: Boosting, route: "/?moment=atelier", headline: /^Erreur sur de nouveaux points$/,
    sliders: ["Quelle part de chaque arbre garder (η) ?"],
    act: () => press("La retouche de XGBoost"), says: /Aucune retouche/,
  },
  {
    name: "nearest neighbours", Page: NearestNeighbours, route: "/?moment=atelier", headline: /^Probabilité de défaut estimée$/,
    sliders: ["Combien de voisins consulter (k) ?"],
    act: () => press("Choisir k"), says: /Proche de ce que fait/,
  },
  {
    name: "naive Bayes", Page: NaiveBayes, route: "/?moment=atelier", headline: /^Probabilité de mauvaise nouvelle$/,
    sliders: ["Combien de comptages ajouter à chaque mot (α) ?"],
    act: () => press("Deux mesures"), says: /explication la plus probable|presque aussi bien/,
  },
  {
    name: "support vectors", Page: SupportVectors, route: "/?moment=atelier", headline: /^Largeur de la marge$/,
    sliders: ["Première caractéristique de votre client (x₁)", "Seconde caractéristique (x₂)"],
    act: () => press("La souplesse (C)"), says: /Marge large|Marge étroite/,
  },
  {
    name: "softmax", Page: Multiclass, route: "/?moment=atelier", headline: /^Probabilité de la classe en tête$/,
    sliders: ["Score « remboursé » (z₁)", "Score « défaut » (z₃)"],
    act: () => press("+ 10 à chacun"), says: /seuls les écarts comptent/,
  },
  {
    name: "hierarchical clustering", Page: Hierarchy, route: "/?moment=atelier", headline: /^Groupes restants$/,
    sliders: [],
    act: () => press("Réinitialiser"), says: /son propre groupe/,
  },
  {
    name: "DBSCAN", Page: Dbscan, route: "/?moment=atelier", headline: /^Voisins dans son cercle$/,
    sliders: ["Quel point regarder ?", "Quel rayon autour de chaque point (ε) ?"],
    act: () => set("Quel rayon autour de chaque point (ε) ?", 0.02), says: /c’est du bruit/,
  },
  {
    name: "t-SNE", Page: Tsne, route: "/?moment=atelier", headline: /^Largeur de sa cloche/,
    sliders: ["Quel point regarder ?", "Combien de voisins un point doit-il écouter (perplexité) ?"],
    act: () => set("Quel point regarder ?", 55), says: /Zone vide/,
  },
  {
    name: "UMAP", Page: Umap, route: "/?moment=atelier", headline: /^Morceaux du graphe/,
    sliders: ["Quel point regarder ?", "Combien de voisins compter pour chaque point ?"],
    act: () => set("Combien de voisins compter pour chaque point ?", 3), says: /morceaux : rien/,
  },
  {
    name: "perceptron", Page: Perceptron, route: "/?moment=atelier", headline: /^Observations mal classées/,
    sliders: ["Quel ordre de visite ?"],
    act: () => set("Quel ordre de visite ?", 7), says: /Il reste 24 erreurs/,
  },
  {
    name: "single neuron", Page: Neuron, route: "/?moment=atelier", headline: /^Sortie pour x = 1/,
    sliders: ["Quel poids donner à l’entrée ?", "Quel biais ajouter ?"],
    act: () => set("Quel biais ajouter ?", -3), says: /répond 0,27/,
  },
  {
    name: "forward pass", Page: Forward, route: "/?moment=atelier", headline: /^Sortie ŷ/,
    sliders: ["Que vaut la première entrée ?", "Que vaut la seconde entrée ?"],
    act: () => set("Que vaut la première entrée ?", 3), says: /Les deux neurones sont allumés/,
  },
  {
    name: "convolution", Page: Convolution, route: "/?moment=atelier", headline: /^Valeur de la case$/,
    first: () => press("Taille, pas et marge"),
    sliders: ["Quelle taille de filtre ?", "De combien avance-t-il à chaque pas ?", "Quelle marge autour de l’image ?"],
    act: () => set("Quelle marge autour de l’image ?", 1), says: /garde la taille/,
  },
  {
    name: "convolutional network", Page: ConvNet, route: "/?moment=atelier", headline: /^Forme reconnue$/,
    first: () => press("Ce que voit une case"),
    sliders: ["Combien de couches de filtres ?"],
    act: () => set("Combien de couches de filtres ?", 1), says: /petit coin/,
  },
  {
    name: "word embeddings", Page: Embeddings, route: "/?moment=atelier", headline: /^Mot le plus proche$/,
    sliders: ["Combien de mots de chaque côté ?"],
    act: () => press("chat"), says: /« chat » et « chien »/,
  },
  {
    name: "attention", Page: Attention, route: "/?moment=atelier", headline: /^Sens retenu$/,
    sliders: ["Avec quelle insistance chercher des indices ?"],
    act: () => press("ajoute l’avocat à la salade"), says: /« salade » pèse le plus/,
  },
  {
    name: "handwritten digits", Page: Digits, route: "/?moment=atelier", headline: /^Chiffre reconnu$/,
    sliders: [],
    act: () => press("Une image jamais vue"), says: /C’est bien un|il se trompe/,
  },
  {
    name: "loss functions", Page: Losses, route: "/?moment=atelier", headline: /^Pente, perte au carré$/,
    sliders: ["À quelle hauteur placer le point à l’écart ?", "À partir de quel écart Huber cesse-t-il d’élever au carré ?"],
    act: () => set("À quelle hauteur placer le point à l’écart ?", 0.8), says: /presque la même chose/,
  },
  {
    name: "optimisers", Page: Optimizers, route: "/?moment=atelier", headline: /^Pas pour arriver, avec momentum$/,
    sliders: ["Les variables sont-elles corrélées ?", "Quelle part de vitesse garder ?"],
    act: () => set("Quelle part de vitesse garder ?", 0.99), says: /Trop de momentum/,
  },
  {
    name: "activation functions", Page: Activations, route: "/?moment=atelier", headline: /^La pente en ce point$/,
    sliders: ["Quelle somme reçoit le neurone ?"],
    act: () => set("Quelle somme reçoit le neurone ?", 6), says: /Presque plate/,
  },
  {
    name: "bagging", Page: Bagging, route: "/?moment=atelier", headline: /^Écart-type des tirages$/,
    sliders: ["Combien de clients dans l’échantillon ?", "Combien de tirages ?", "Quel tirage regarder ?"],
    act: () => set("Combien de tirages ?", 0), says: /Avec 10 tirages/,
  },
  {
    name: "confusion matrix", Page: ConfusionMatrix, route: "/?moment=atelier", headline: /^Défauts détectés \(rappel\)$/,
    sliders: ["À partir de quelle probabilité refuser le client ?"],
    act: () => set("À partir de quelle probabilité refuser le client ?", 0.98), says: /aucun n’est refusé/,
  },
  {
    name: "feature scaling", Page: Scaling, route: "/?moment=atelier", headline: /^Place des 9 clients sur 10 du milieu sur l’axe$/,
    sliders: ["Quel revenu déclare un client hors norme ?"],
    act: () => set("Quel revenu déclare un client hors norme ?", 4), says: /prend l’essentiel de la place/,
  },
  {
    name: "categorical encoding", Page: Encoding, route: "/?moment=atelier", headline: /^Erreur sur 600 ventes nouvelles$/,
    sliders: [],
    act: () => userEvent.setup().click(screen.getByRole("button", { name: "une colonne par quartier" })), says: /Chaque quartier a sa colonne/,
  },
  {
    name: "what is a model", Page: ModelLab, route: "/?moment=atelier", headline: /^Erreur sur les 14 logements$/,
    sliders: ["Quelle pente ?", "Quel départ ?"],
    act: () => userEvent.setup().click(screen.getByRole("button", { name: "oui, le montrer" })), says: /L’ordinateur a trouvé une pente de 8,0 € par m²/,
  },
  {
    name: "gaussian mixtures", Page: Mixture, route: "/?moment=atelier", headline: /^Log-vraisemblance$/,
    sliders: ["Combien de composantes ?", "Quel départ au hasard ?"],
    act: () => { fireEvent.click(screen.getByRole("button", { name: "Étape suivante" })); }, says: /^Chaque point reçoit une part de chaque composante/,
  },
  {
    name: "decision boundaries", Page: Boundaries, route: "/?moment=atelier", headline: /^Erreur sur 2.000 clients de test$/,
    sliders: [],
    act: () => userEvent.setup().click(screen.getByRole("button", { name: "réseau" })), says: /morceaux droits/,
  },
  {
    name: "backpropagation", Page: Backprop, route: "/?moment=atelier", headline: /^La réponse du réseau, ŷ$/,
    sliders: ["À quelle étape en est le calcul ?", "Que vaut x₁ ?", "Que vaut x₂ ?", "Quelle réponse attendait-on ?"],
    act: () => set("À quelle étape en est le calcul ?", 1), says: /trop haute/,
  },
  {
    name: "gradient descent", Page: DescentLab, route: "/?moment=atelier", headline: /^b après \d+ pas$/,
    first: () => press("Choisir le pas"),
    sliders: ["Quelle taille de pas (η) ?"],
    act: () => set("Quelle taille de pas (η) ?", 1.1), says: /de plus en plus loin/,
  },
  {
    name: "neural network", Page: NeuralNet, route: "/?moment=atelier", headline: /^Perte validation$/,
    sliders: ["Combien de neurones par couche ?", "Quelle taille de pas (η, Adam) ?", "Quelle pénalité sur les poids (α) ?"],
    act: () => set("Quelle taille de pas (η, Adam) ?", 0), says: /La validation était meilleure à l’époque/,
  },
  {
    name: "principal components", Page: PcaLab, route: "/?moment=atelier", headline: /^Part de la variance totale$/,
    sliders: ["Dans quelle direction regarder ?"],
    act: () => press("Aller sur PC1"), says: /sur PC1/,
  },
  {
    name: "market regimes", Page: RegimeLab, route: "/?moment=atelier", headline: /^Agité, ce rendement seul$/,
    sliders: ["Quel rendement ce mois-ci ?"],
    act: () => set("Quel rendement ce mois-ci ?", 1), says: /régime calme/,
  },
];

afterEach(cleanup);

describe("every fiche asks its settings in plain words and says its result", () => {
  test.each(FICHES)("$name", async ({ Page, route, headline, first, sliders, act, says }) => {
    render(<MemoryRouter initialEntries={[route ?? "/"]}><Page /></MemoryRouter>);
    expect(within(card()).getByText(headline, { selector: "dt" })).toBeInTheDocument();
    expect(sentence()).toMatch(/\.$/);
    await first?.();
    for (const name of sliders) {
      const slider = screen.getByRole("slider", { name });
      // The question is also written on screen, above the slider.
      expect(slider.closest("label")).toHaveTextContent(name);
    }
    await act();
    expect(sentence()).toMatch(says);
  });
});
