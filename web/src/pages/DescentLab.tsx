import { useState, type JSX } from "react";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { untouched } from "../lib/challenge";
import { CHALLENGES } from "../lib/demos/descentChallenges";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { Break } from "./descent/Break";
import { Course } from "./descent/Course";
import { Manipulate } from "./descent/Manipulate";
import { START } from "./descent/settings";

export default function DescentLab(): JSX.Element {
  useDocumentTitle("Atlas — Descente de gradient");
  // Kept here, so that leaving a moment and coming back loses nothing.
  const [settings, setSettings] = useState(START);
  const [broken, setBroken] = useState(() => untouched(CHALLENGES));

  return (
    <ThreeMoments to="/descente-de-gradient" title="Descente de gradient"
      lead="Pas de formule pour le minimum : on descend la pente, un pas à la fois. Réglez la taille du pas et regardez-le converger, osciller ou exploser."
      manipulate={(toBreak) => <Manipulate settings={settings} onSettings={setSettings} onBreak={toBreak} />}
      breaking={() => <Break state={broken} onState={setBroken} />}
      course={() => <Course settings={settings} />} />
  );
}
