import { Suspense, lazy, type ComponentType } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useChartWidth } from "./components/lab/frame";
import { Layout } from "./components/Layout";
import { tr } from "./lib/i18n";
import { REDIRECTS } from "./lib/paths";

const Home = lazy(() => import("./pages/Home"));
const Territory = lazy(() => import("./pages/Territory"));

// One component per address of lib/paths, besides the territories of the map: App.test holds the two together.
const PAGES: Record<string, ComponentType> = {
  "/fiches": lazy(() => import("./pages/Fiches")),
  "/qu-est-ce-qu-un-modele": lazy(() => import("./pages/ModelLab")),
  "/train-test": lazy(() => import("./pages/TrainTest")),
  "/biais-variance": lazy(() => import("./pages/BiasVariance")),
  "/validation-croisee": lazy(() => import("./pages/CrossValidation")),
  "/fonctions-de-perte": lazy(() => import("./pages/Losses")),
  "/optimiseurs": lazy(() => import("./pages/Optimizers")),
  "/fonctions-activation": lazy(() => import("./pages/Activations")),
  "/k-plus-proches-voisins": lazy(() => import("./pages/NearestNeighbours")),
  "/bayes-naif": lazy(() => import("./pages/NaiveBayes")),
  "/svm": lazy(() => import("./pages/SupportVectors")),
  "/svm-noyau": lazy(() => import("./pages/KernelSvm")),
  "/softmax": lazy(() => import("./pages/Multiclass")),
  "/frontieres-de-decision": lazy(() => import("./pages/Boundaries")),
  "/classification-hierarchique": lazy(() => import("./pages/Hierarchy")),
  "/dbscan": lazy(() => import("./pages/Dbscan")),
  "/nmf": lazy(() => import("./pages/Nmf")),
  "/clustering-spectral": lazy(() => import("./pages/SpectralClustering")),
  "/t-sne": lazy(() => import("./pages/Tsne")),
  "/umap": lazy(() => import("./pages/Umap")),
  "/regression-lineaire": lazy(() => import("./pages/LinearRegression")),
  "/regression-polynomiale": lazy(() => import("./pages/Splines")),
  "/regression-quantile": lazy(() => import("./pages/Quantile")),
  "/processus-gaussien": lazy(() => import("./pages/GaussianProcess")),
  "/regression-poisson": lazy(() => import("./pages/Poisson")),
  "/analyse-discriminante": lazy(() => import("./pages/Discriminant")),
  "/regression-logistique": lazy(() => import("./pages/LogisticRegression")),
  "/matrice-de-confusion": lazy(() => import("./pages/ConfusionMatrix")),
  "/mise-a-l-echelle": lazy(() => import("./pages/Scaling")),
  "/encodage-categories": lazy(() => import("./pages/Encoding")),
  "/precision-rappel": lazy(() => import("./pages/PrecisionRecall")),
  "/courbe-roc": lazy(() => import("./pages/RocCurve")),
  "/arbre-de-decision": lazy(() => import("./pages/DecisionTree")),
  "/bagging": lazy(() => import("./pages/Bagging")),
  "/foret-aleatoire": lazy(() => import("./pages/RandomForest")),
  "/extra-trees": lazy(() => import("./pages/ExtraTrees")),
  "/isolation-forest": lazy(() => import("./pages/IsolationForest")),
  "/detection-anomalies": lazy(() => import("./pages/AnomalyDetection")),
  "/gradient-boosting": lazy(() => import("./pages/GradientBoosting")),
  "/boosting": lazy(() => import("./pages/Boosting")),
  "/ridge": lazy(() => import("./pages/Ridge")),
  "/lasso": lazy(() => import("./pages/Lasso")),
  "/elastic-net": lazy(() => import("./pages/ElasticNet")),
  "/ridge-lasso": lazy(() => import("./pages/LassoRidge")),
  "/descente-de-gradient": lazy(() => import("./pages/DescentLab")),
  "/montagne-du-gradient": lazy(() => import("./pages/Mountain")),
  "/perceptron": lazy(() => import("./pages/Perceptron")),
  "/neurone": lazy(() => import("./pages/Neuron")),
  "/convolution": lazy(() => import("./pages/Convolution")),
  "/reseaux-convolutifs": lazy(() => import("./pages/ConvNet")),
  "/chiffre-dessine": lazy(() => import("./pages/Digits")),
  "/attention": lazy(() => import("./pages/Attention")),
  "/plongements-de-mots": lazy(() => import("./pages/Embeddings")),
  "/propagation-avant": lazy(() => import("./pages/Forward")),
  "/retropropagation": lazy(() => import("./pages/Backprop")),
  "/reseau-de-neurones": lazy(() => import("./pages/NeuralNet")),
  "/acp": lazy(() => import("./pages/PcaLab")),
  "/melanges-gaussiens": lazy(() => import("./pages/Mixture")),
  "/k-means": lazy(() => import("./pages/KMeansLab")),
  "/detection-de-regimes": lazy(() => import("./pages/RegimeLab")),
  "/autoencodeur": lazy(() => import("./pages/Autoencoder")),
};

export function App() {
  useChartWidth();
  return (
    <Layout>
      <Suspense fallback={<p>{tr("Chargement…", "Loading…")}</p>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/carte/:slug" element={<Territory />} />
          <Route path="/carte" element={<Navigate to="/fiches" replace />} />
          {Object.entries(PAGES).map(([path, Page]) => <Route key={path} path={path} element={<Page />} />)}
          {Object.entries(REDIRECTS).map(([from, to]) => <Route key={from} path={from} element={<Navigate to={to} replace />} />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}

export default App;
