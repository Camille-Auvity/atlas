import { Suspense, lazy, type ComponentType } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useChartWidth } from "./components/lab/frame";
import { Layout } from "./components/Layout";
import { PAGE_PATHS, type PagePath } from "./lib/paths";

const Home = lazy(() => import("./pages/Home"));

// The type makes this table list exactly the paths that the build writes a file for.
const PAGES: Record<PagePath, ComponentType> = {
  "/fiches": lazy(() => import("./pages/Fiches")),
  "/train-test": lazy(() => import("./pages/TrainTest")),
  "/biais-variance": lazy(() => import("./pages/BiasVariance")),
  "/validation-croisee": lazy(() => import("./pages/CrossValidation")),
  "/k-plus-proches-voisins": lazy(() => import("./pages/NearestNeighbours")),
  "/bayes-naif": lazy(() => import("./pages/NaiveBayes")),
  "/svm": lazy(() => import("./pages/SupportVectors")),
  "/softmax": lazy(() => import("./pages/Multiclass")),
  "/classification-hierarchique": lazy(() => import("./pages/Hierarchy")),
  "/dbscan": lazy(() => import("./pages/Dbscan")),
  "/t-sne": lazy(() => import("./pages/Tsne")),
  "/umap": lazy(() => import("./pages/Umap")),
  "/regression-lineaire": lazy(() => import("./pages/LinearRegression")),
  "/regression-logistique": lazy(() => import("./pages/LogisticRegression")),
  "/precision-rappel": lazy(() => import("./pages/PrecisionRecall")),
  "/courbe-roc": lazy(() => import("./pages/RocCurve")),
  "/arbre-de-decision": lazy(() => import("./pages/DecisionTree")),
  "/foret-aleatoire": lazy(() => import("./pages/RandomForest")),
  "/boosting": lazy(() => import("./pages/Boosting")),
  "/ridge": lazy(() => import("./pages/Ridge")),
  "/lasso": lazy(() => import("./pages/Lasso")),
  "/elastic-net": lazy(() => import("./pages/ElasticNet")),
  "/pipeline": lazy(() => import("./pages/Pipeline")),
  "/regression": lazy(() => import("./pages/Regression")),
  "/ridge-lasso": lazy(() => import("./pages/LassoRidge")),
  "/arbres": lazy(() => import("./pages/Trees")),
  "/descente-de-gradient": lazy(() => import("./pages/DescentLab")),
  "/perceptron": lazy(() => import("./pages/Perceptron")),
  "/neurone": lazy(() => import("./pages/Neuron")),
  "/convolution": lazy(() => import("./pages/Convolution")),
  "/reseaux-convolutifs": lazy(() => import("./pages/ConvNet")),
  "/chiffre-dessine": lazy(() => import("./pages/Digits")),
  "/attention": lazy(() => import("./pages/Attention")),
  "/plongements-de-mots": lazy(() => import("./pages/Embeddings")),
  "/propagation-avant": lazy(() => import("./pages/Forward")),
  "/reseau-de-neurones": lazy(() => import("./pages/NeuralNet")),
  "/gradient-et-neurones": lazy(() => import("./pages/GradientDescent")),
  "/acp": lazy(() => import("./pages/PcaLab")),
  "/k-means": lazy(() => import("./pages/KMeansLab")),
  "/detection-de-regimes": lazy(() => import("./pages/RegimeLab")),
  "/autoencodeur": lazy(() => import("./pages/Autoencoder")),
  "/non-supervise": lazy(() => import("./pages/Unsupervised")),
};

export function App() {
  useChartWidth();
  return (
    <Layout>
      <Suspense fallback={<p>Chargement…</p>}>
        <Routes>
          <Route path="/" element={<Home />} />
          {PAGE_PATHS.map((path) => {
            const Page = PAGES[path];
            return <Route key={path} path={path} element={<Page />} />;
          })}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}

export default App;
