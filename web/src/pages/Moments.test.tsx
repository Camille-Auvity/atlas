import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentType } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import Activations from "./Activations";
import Backprop from "./Backprop";
import ConfusionMatrix from "./ConfusionMatrix";
import Scaling from "./Scaling";
import Encoding from "./Encoding";
import Mixture from "./Mixture";
import ModelLab from "./ModelLab";
import Boundaries from "./Boundaries";
import Mountain from "./Mountain";
import { readDigits } from "../lib/demos/confusion";
import { offerReading } from "../lib/digitReadingStore";
import Bagging from "./Bagging";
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
import NaiveBayes from "./NaiveBayes";
import Dbscan from "./Dbscan";
import Tsne from "./Tsne";
import Umap from "./Umap";
import Hierarchy from "./Hierarchy";
import Multiclass from "./Multiclass";
import SupportVectors from "./SupportVectors";
import NearestNeighbours from "./NearestNeighbours";
import KMeansLab from "./KMeansLab";
import LogisticRegression from "./LogisticRegression";
import Autoencoder from "./Autoencoder";
import PrecisionRecall from "./PrecisionRecall";
import RocCurve from "./RocCurve";
import NeuralNet from "./NeuralNet";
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

const tab = (name: string | RegExp) => userEvent.setup().click(screen.getByRole("tab", { name }));

afterEach(cleanup);

// The fiches remade in three layers: a lesson to follow, a workshop (free, then challenges) and a memo.
const LAYERED: [name: string, Page: ComponentType][] = [
  ["gradient descent", DescentLab],
  ["gradient mountain", Mountain],
  ["optimisers", Optimizers],
  ["perceptron", Perceptron],
  ["single neuron", Neuron],
  ["activation functions", Activations],
  ["forward pass", Forward],
  ["backpropagation", Backprop],
  ["neural network", NeuralNet],
  ["convolution", Convolution],
  ["convolutional network", ConvNet],
  ["handwritten digits", Digits],
  ["what is a model", ModelLab],
  ["k-means", KMeansLab],
  ["principal components", PcaLab],
  ["t-SNE", Tsne],
  ["UMAP", Umap],
  ["gaussian mixtures", Mixture],
  ["DBSCAN", Dbscan],
  ["hierarchical clustering", Hierarchy],
  ["regime detection", RegimeLab],
  ["autoencoder", Autoencoder],
  ["word embeddings", Embeddings],
  ["attention and transformers", Attention],
  ["train / test", TrainTest],
  ["bias and variance", BiasVariance],
  ["cross-validation", CrossValidation],
  ["feature scaling", Scaling],
  ["categorical encoding", Encoding],
  ["loss functions", Losses],
  ["linear regression", LinearRegression],
  ["polynomial regression and splines", Splines],
  ["quantile regression", Quantile],
  ["poisson regression", Poisson],
  ["discriminant analysis", Discriminant],
  ["extra-trees", ExtraTrees],
  ["isolation forest", IsolationForest],
  ["anomaly detection", AnomalyDetection],
  ["gradient boosting", GradientBoosting],
  ["kernel svm", KernelSvm],
  ["gaussian process", GaussianProcess],
  ["spectral clustering", SpectralClustering],
  ["nmf", Nmf],
  ["logistic regression", LogisticRegression],
  ["confusion matrix", ConfusionMatrix],
  ["precision, recall and F1", PrecisionRecall],
  ["ROC curve and AUC", RocCurve],
  ["ridge", Ridge],
  ["lasso", Lasso],
  ["elastic net", ElasticNet],
  ["decision tree", DecisionTree],
  ["bagging", Bagging],
  ["random forest", RandomForest],
  ["boosting", Boosting],
  ["nearest neighbours", NearestNeighbours],
  ["naive Bayes", NaiveBayes],
  ["support vectors", SupportVectors],
  ["softmax", Multiclass],
  ["decision boundaries", Boundaries],
];

describe("every remade fiche comes in three layers", () => {
  test.each(LAYERED)("%s", async (_, Page) => {
    render(<MemoryRouter><Page /></MemoryRouter>);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { name: "À la fin, vous saurez" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Vérifiez-vous" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "À retenir" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Résultat" })).not.toBeInTheDocument();

    await tab(/^Atelier/);
    expect(screen.getByRole("region", { name: "Résultat" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Défis" })).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Défis" }));
    expect(screen.getByRole("group", { name: "Défis" })).toBeInTheDocument();
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();

    await tab(/^Mémo/);
    expect(screen.getByRole("heading", { name: "En une phrase" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ce qui peut mal tourner" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Résultat" })).not.toBeInTheDocument();
  });

  test("the old links still lead somewhere: ?moment=casser opens the challenges, ?moment=cours the memo", () => {
    render(<MemoryRouter initialEntries={["/?moment=casser"]}><DescentLab /></MemoryRouter>);
    expect(screen.getByRole("group", { name: "Défis" })).toBeInTheDocument();
    cleanup();
    render(<MemoryRouter initialEntries={["/?moment=cours"]}><DescentLab /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "En une phrase" })).toBeInTheDocument();
  });
});
