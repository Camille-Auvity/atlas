import { useState, type JSX } from "react";
import { LabHead } from "../components/lab/LabHead";
import { Moments } from "../components/lab/Moments";
import { useMoment } from "../components/lab/useMoment";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { Break } from "./descent/Break";
import { Course } from "./descent/Course";
import { Manipulate } from "./descent/Manipulate";
import { START, UNTOUCHED } from "./descent/settings";

export default function DescentLab(): JSX.Element {
  useDocumentTitle("Atlas — Descente de gradient");
  const [moment, setMoment] = useMoment();
  // Kept here, so that leaving a moment and coming back loses nothing.
  const [settings, setSettings] = useState(START);
  const [broken, setBroken] = useState(UNTOUCHED);

  return (
    <>
      <LabHead compact to="/descente-de-gradient" title="Descente de gradient"
        lead="Pas de formule pour le minimum : on descend la pente, un pas à la fois. Réglez la taille du pas et regardez-le converger, osciller ou exploser." />
      <Moments value={moment} onChange={setMoment}>
        {moment === "manipuler" && <Manipulate settings={settings} onSettings={setSettings} onBreak={() => setMoment("casser")} />}
        {moment === "casser" && <Break state={broken} onState={setBroken} />}
        {moment === "cours" && <Course settings={settings} />}
      </Moments>
    </>
  );
}
