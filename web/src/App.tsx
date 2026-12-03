import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useChartWidth } from "./components/lab/frame";
import { Layout } from "./components/Layout";

const Home = lazy(() => import("./pages/Home"));
const TrainTest = lazy(() => import("./pages/TrainTest"));
const BiasVariance = lazy(() => import("./pages/BiasVariance"));
const CrossValidation = lazy(() => import("./pages/CrossValidation"));
const LinearRegression = lazy(() => import("./pages/LinearRegression"));
const LogisticRegression = lazy(() => import("./pages/LogisticRegression"));
const DecisionTree = lazy(() => import("./pages/DecisionTree"));
const RandomForest = lazy(() => import("./pages/RandomForest"));
const DescentLab = lazy(() => import("./pages/DescentLab"));
const NeuralNet = lazy(() => import("./pages/NeuralNet"));
const PcaLab = lazy(() => import("./pages/PcaLab"));
const KMeansLab = lazy(() => import("./pages/KMeansLab"));
const RegimeLab = lazy(() => import("./pages/RegimeLab"));
const Ridge = lazy(() => import("./pages/Ridge"));
const Lasso = lazy(() => import("./pages/Lasso"));
const ElasticNet = lazy(() => import("./pages/ElasticNet"));
const Pipeline = lazy(() => import("./pages/Pipeline"));
const Regression = lazy(() => import("./pages/Regression"));
const LassoRidge = lazy(() => import("./pages/LassoRidge"));
const Trees = lazy(() => import("./pages/Trees"));
const GradientDescent = lazy(() => import("./pages/GradientDescent"));
const Unsupervised = lazy(() => import("./pages/Unsupervised"));

export function App() {
  useChartWidth();
  return (
    <Layout>
      <Suspense fallback={<p>Chargement…</p>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/train-test" element={<TrainTest />} />
          <Route path="/biais-variance" element={<BiasVariance />} />
          <Route path="/validation-croisee" element={<CrossValidation />} />
          <Route path="/regression-lineaire" element={<LinearRegression />} />
          <Route path="/regression-logistique" element={<LogisticRegression />} />
          <Route path="/arbre-de-decision" element={<DecisionTree />} />
          <Route path="/foret-aleatoire" element={<RandomForest />} />
          <Route path="/ridge" element={<Ridge />} />
          <Route path="/lasso" element={<Lasso />} />
          <Route path="/elastic-net" element={<ElasticNet />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="/regression" element={<Regression />} />
          <Route path="/ridge-lasso" element={<LassoRidge />} />
          <Route path="/arbres" element={<Trees />} />
          <Route path="/descente-de-gradient" element={<DescentLab />} />
          <Route path="/reseau-de-neurones" element={<NeuralNet />} />
          <Route path="/gradient-et-neurones" element={<GradientDescent />} />
          <Route path="/acp" element={<PcaLab />} />
          <Route path="/k-means" element={<KMeansLab />} />
          <Route path="/detection-de-regimes" element={<RegimeLab />} />
          <Route path="/non-supervise" element={<Unsupervised />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}

export default App;
