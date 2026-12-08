import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { untouched } from "../lib/challenge";
import { CHALLENGES } from "../lib/demos/descentChallenges";
import { tr } from "../lib/i18n";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { Break } from "./descent/Break";
import { DescentLesson } from "./descent/Lesson";
import { Manipulate } from "./descent/Manipulate";
import { DescentMemo } from "./descent/Memo";
import { START } from "./descent/settings";

export default function DescentLab(): JSX.Element {
  useDocumentTitle(tr("Atlas — Descente de gradient", "Atlas — Gradient descent"));
  // Kept here, so that leaving a layer and coming back loses nothing.
  const [settings, setSettings] = useState(START);
  const [broken, setBroken] = useState(() => untouched(CHALLENGES));

  return (
    <FicheLayers to="/descente-de-gradient" title={tr("Descente de gradient", "Gradient descent")} minutes={10}
      lead={tr("Comment un modèle trouve, tout seul, ses bons réglages : en descendant une pente, un pas à la fois.", "How a model finds its own best settings: by going down a slope, one step at a time.")}
      goals={[
        tr("dire dans quel sens la descente avance, et de combien ;", "say which way the descent moves, and by how much;"),
        tr("prévoir si un pas η converge, oscille ou diverge.", "predict whether a step η converges, oscillates or diverges."),
      ]}
      needs={[{ to: "/fonctions-de-perte", name: tr("Fonctions de perte", "Loss functions") }]}
      lesson={(go) => <DescentLesson settings={settings} onGo={go} />}
      free={(toChallenges) => <Manipulate settings={settings} onSettings={setSettings} onBreak={toChallenges} />}
      challenges={() => <Break state={broken} onState={setBroken} />}
      memo={() => <DescentMemo />} />
  );
}
