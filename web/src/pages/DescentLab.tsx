import { useState, type JSX } from "react";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { untouched } from "../lib/challenge";
import { CHALLENGES } from "../lib/demos/descentChallenges";
import { tr } from "../lib/i18n";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { Break } from "./descent/Break";
import { Course } from "./descent/Course";
import { Manipulate } from "./descent/Manipulate";
import { START } from "./descent/settings";

export default function DescentLab(): JSX.Element {
  useDocumentTitle(tr("Atlas — Descente de gradient", "Atlas — Gradient descent"));
  // Kept here, so that leaving a moment and coming back loses nothing.
  const [settings, setSettings] = useState(START);
  const [broken, setBroken] = useState(() => untouched(CHALLENGES));

  return (
    <ThreeMoments to="/descente-de-gradient" title={tr("Descente de gradient", "Gradient descent")}
      lead={tr("Pas de formule pour le minimum : on descend la pente, un pas à la fois. Réglez la taille du pas et regardez-le converger, osciller ou exploser.", "No formula for the minimum: you go down the slope, one step at a time. Set the step size and watch it converge, oscillate or blow up.")}
      manipulate={(toBreak) => <Manipulate settings={settings} onSettings={setSettings} onBreak={toBreak} />}
      breaking={() => <Break state={broken} onState={setBroken} />}
      course={() => <Course settings={settings} />} />
  );
}
