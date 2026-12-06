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

const FICHES: [name: string, Page: ComponentType][] = [
  ["train / test", TrainTest],
  ["bias and variance", BiasVariance],
  ["cross-validation", CrossValidation],
  ["gradient descent", DescentLab],
  ["linear regression", LinearRegression],
  ["logistic regression", LogisticRegression],
  ["precision, recall and F1", PrecisionRecall],
  ["autoencoder", Autoencoder],
  ["ROC curve and AUC", RocCurve],
  ["decision tree", DecisionTree],
  ["random forest", RandomForest],
  ["boosting", Boosting],
  ["nearest neighbours", NearestNeighbours],
  ["naive Bayes", NaiveBayes],
  ["support vectors", SupportVectors],
  ["softmax", Multiclass],
  ["hierarchical clustering", Hierarchy],
  ["DBSCAN", Dbscan],
  ["t-SNE", Tsne],
  ["UMAP", Umap],
  ["neural network", NeuralNet],
  ["perceptron", Perceptron],
  ["single neuron", Neuron],
  ["forward pass", Forward],
  ["convolution", Convolution],
  ["convolutional network", ConvNet],
  ["word embeddings", Embeddings],
  ["attention", Attention],
  ["handwritten digits", Digits],
  ["loss functions", Losses],
  ["optimisers", Optimizers],
  ["activation functions", Activations],
  ["backpropagation", Backprop],
  ["bagging", Bagging],
  ["confusion matrix", ConfusionMatrix],
  ["feature scaling", Scaling],
  ["categorical encoding", Encoding],
  ["what is a model", ModelLab],
  ["gaussian mixtures", Mixture],
  ["decision boundaries", Boundaries],
  ["principal components", PcaLab],
  ["k-means", KMeansLab],
  ["regime detection", RegimeLab],
  ["ridge", Ridge],
  ["lasso", Lasso],
  ["elastic net", ElasticNet],
];

const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));

afterEach(cleanup);

describe("every fiche comes in three moments", () => {
  test.each(FICHES)("%s", async (_, Page) => {
    render(<MemoryRouter><Page /></MemoryRouter>);
    expect(screen.getByRole("tab", { name: "Manipuler" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Résultat" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Défis" })).not.toBeInTheDocument();
    expect(screen.queryByRole("table", { name: /./ })).not.toBeInTheDocument();

    await tab("Casser");
    expect(screen.getByRole("group", { name: "Défis" })).toBeInTheDocument();
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();

    await tab("Cours");
    expect(screen.getByRole("heading", { name: "L'idée en mots simples" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "À retenir" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Résultat" })).not.toBeInTheDocument();
  });
});
