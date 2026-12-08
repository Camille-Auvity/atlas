import type { JSX } from "react";
import { Legend } from "../../components/lab/lossCharts";
import { ErrorMap, RentPlot } from "../../components/lab/modelCharts";
import { PairBars } from "../../components/lab/PairBars";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { FAMILY_NAMES, INPUT_NAMES, range, type ModelChallenge, type ModelKnobs } from "../../lib/challenges/model";
import {
  bestLine, knobs as knobCount, lineOf, newHomes, NOISE, predict, SIZES,
  trainHomes, trial, truth, view, type Degree, type Input, type Line,
} from "../../lib/demos/model";
import { euros } from "../../lib/format";
import { tr } from "../../lib/i18n";

// The charts of the "what is a model" fiche, shared by its lesson, its workshop and its challenges.

import { LEGEND_RULE } from "./settings";

export function Hand({ line, shown }: { line: Line; shown: boolean }): JSX.Element {
  const seen = view(trainHomes());
  const best = bestLine(seen);
  return (
    <>
      <p className="hint">{tr(`Les 14 logements : la surface en abscisse, le loyer en ordonnée. Trait corail : votre droite${shown ? ". Trait vert : celle de l’ordinateur" : ""}.`, `The 14 apartments: area on the x-axis, rent on the y-axis. Coral line: your line${shown ? ". Green line: the computer’s" : ""}.`)}</p>
      <RentPlot homes={seen} rules={[{ f: lineOf(line), color: CORAL }, ...(shown ? [{ f: lineOf(best), color: MINT, dashed: true }] : [])]}
        label={tr("Les loyers de 14 logements selon leur surface, et la droite réglée à la main", "The rents of 14 apartments by area, and the line set by hand")} />
      <Legend entries={shown ? [[SKY, tr("logements vus", "apartments seen")], [CORAL, tr("votre droite", "your line")], [MINT, tr("droite de l’ordinateur", "the computer’s line")]] : [[SKY, tr("logements vus", "apartments seen")], [CORAL, tr("votre droite", "your line")]]} />
      <p className="hint">{tr(`Chaque case de la carte est un réglage de la pente et du départ : plus elle est corail, plus la droite se trompe ; les bons réglages forment la vallée sombre. Rond : votre réglage.${shown ? " Losange : le meilleur." : ""}`, `Each cell of the map is a setting of the slope and the intercept: the more coral it is, the more the line is off; the good settings form the dark valley. Circle: your setting.${shown ? " Diamond: the best one." : ""}`)}</p>
      <ErrorMap line={line} best={shown ? best : undefined} label={tr("L’erreur de la droite selon sa pente et son départ", "The line’s error by slope and intercept")} />
    </>
  );
}

export function Families({ degree }: { degree: Degree }): JSX.Element {
  const t = trial(degree);
  return (
    <>
      <p className="hint">{tr(`${FAMILY_NAMES[degree][0].toUpperCase()}${FAMILY_NAMES[degree].slice(1)} (${knobCount(degree)} bouton${degree === 0 ? "" : "s"}), ajustée aux 14 logements vus. Points bleus : les logements vus. Points ambre : 300 logements nouveaux.`,
        `${FAMILY_NAMES[degree][0].toUpperCase()}${FAMILY_NAMES[degree].slice(1)} (${knobCount(degree)} knob${degree === 0 ? "" : "s"}), fitted to the 14 apartments seen. Blue points: the apartments seen. Amber points: 300 new apartments.`)}</p>
      <RentPlot homes={view(trainHomes())} fresh={view(newHomes())} rules={[{ f: truth, color: MINT, dashed: true, width: 1.8 }, { f: t.rule, color: CORAL }]}
        label={tr(`Les loyers de 14 logements, de 300 logements nouveaux, et ${FAMILY_NAMES[degree]} ajustée`, `The rents of 14 apartments, of 300 new apartments, and ${FAMILY_NAMES[degree]} fitted`)} />
      <Legend entries={[[SKY, tr("logements vus", "apartments seen")], [AMBER, tr("logements nouveaux", "new apartments")], [CORAL, tr("la règle", "the rule")], [MINT, tr("loyer moyen réel", "real average rent")]]} />
    </>
  );
}

export function Predicted({ degree, size }: { degree: Degree; size: number }): JSX.Element {
  const rule = trial(degree).rule;
  const p = predict(degree, size);
  return (
    <>
      <p className="hint">{tr(`Zone verte : les surfaces vues (${range}). Pointillé : le logement demandé. Rond corail : ce que dit la règle. Rond vert : le loyer moyen réel, que l’on connaît ici parce que les loyers sont simulés.`, `Green zone: the areas seen (${range}). Dotted line: the apartment asked about. Coral circle: what the rule says. Green circle: the real average rent, which we know here because the rents are simulated.`)}</p>
      <RentPlot homes={view(trainHomes())} rules={[{ f: truth, color: MINT, dashed: true, width: 1.8 }, { f: rule, color: CORAL }]} x={[0, 200]} top={2200} shade={SIZES} at={size}
        marks={[{ x: size, y: p.real, color: MINT }, { x: size, y: p.said, color: CORAL }]}
        label={tr(`Le loyer annoncé et le loyer réel d’un logement de ${size} m²`, `The announced rent and the real rent of a ${size} m² apartment`)} />
      <Legend entries={LEGEND_RULE} />
    </>
  );
}

export function Gain({ input, degree, noise }: { input: Input; degree: Degree; noise: number }): JSX.Element {
  const t = trial(degree, input, noise);
  return (
    <>
      <p className="hint">{tr(`Erreur de la règle, qui regarde ${INPUT_NAMES[input]}, et de la réponse la plus simple (le loyer moyen). Plus la barre est courte, mieux c’est.`, `Error of the rule, which looks at ${INPUT_NAMES[input]}, and of the simplest answer (the average rent). The shorter the bar, the better.`)}</p>
      <PairBars label={tr("L’erreur de la règle et celle de la réponse la plus simple", "The rule’s error and the simplest answer’s error")} names={[tr("règle", "rule"), tr("moyenne", "average")]} most={500}
        rows={[[tr("sur les 14 logements vus", "on the 14 apartments seen"), t.train, t.baselineTrain], [tr("sur 300 logements nouveaux", "on 300 new apartments"), t.fresh, t.baseline]]} format={euros} />
    </>
  );
}

export function Challenged({ challenge, knobs }: { challenge: ModelChallenge; knobs: ModelKnobs }): JSX.Element {
  if (challenge.id === "hand") return <Hand line={knobs} shown={false} />;
  if (challenge.id === "worse") return <Gain input={knobs.input} degree={knobs.degree} noise={NOISE} />;
  return <Predicted degree={knobs.degree} size={knobs.size} />;
}

