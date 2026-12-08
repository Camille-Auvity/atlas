import { tr } from "../lib/i18n";
import { PenaltyPage, type LabConfig } from "./penalty/PenaltyPage";
import { ElasticLesson } from "./penalty/ElasticLesson";
import { ElasticMemo } from "./penalty/Memo";

const CONFIG: LabConfig = {
  kind: "elastic",
  name: "Elastic Net",
  title: "Elastic Net",
  lead: tr(
    "Elastic Net mélange les deux factures. La part L1 sélectionne, la part L2 stabilise.",
    "Elastic Net blends the two bills. The L1 part selects, the L2 part stabilizes.",
  ),
  geometryTitle: tr("Pourquoi des coins arrondis ?", "Why rounded corners?"),
  geometryText: tr(
    "Vue réduite à deux variables (x et x³). Faites glisser α : la zone autorisée passe du cercle au losange.",
    "A reduced view with two features (x and x³). Drag α: the allowed region goes from the circle to the diamond.",
  ),
  goals: [
    tr("Voir comment un seul curseur α passe de Ridge à LASSO.", "See how a single slider α goes from Ridge to LASSO."),
    tr("Lire ce que la part L1 sélectionne et ce que la part L2 stabilise.", "Read what the L1 part selects and what the L2 part stabilizes."),
    tr("Choisir le mélange et λ ensemble, sur des données de test.", "Choose the mix and λ together, on test data."),
  ],
  needs: [
    { to: "/ridge", name: tr("Ridge (L2)", "Ridge (L2)") },
    { to: "/lasso", name: tr("LASSO (L1)", "LASSO (L1)") },
  ],
  minutes: 13,
  exponents: [-4, 0.5],
  start: 50,
  Lesson: ElasticLesson,
  Memo: ElasticMemo,
};

export default function ElasticNet() {
  return <PenaltyPage key="elastic" {...CONFIG} />;
}
