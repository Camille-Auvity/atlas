import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { Legend } from "../components/lab/lossCharts";
import { ErrorMap, RentPlot } from "../components/lab/modelCharts";
import { PairBars } from "../components/lab/PairBars";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, SKY } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { FAMILY_NAMES, INPUT_NAMES, MODEL_CHALLENGES, percent, perM2, range, type ModelChallenge, type ModelKnobs } from "../lib/challenges/model";
import {
  bestLine, DEGREES, knobs as knobCount, lineError, lineOf, newHomes, NOISE, predict, PREDICT_RANGE, SIZES, SLOPE_RANGE,
  START_RANGE, trainHomes, trial, truth, view, type Degree, type Input, type Line,
} from "../lib/demos/model";
import { euros, missedBy } from "../lib/format";
import { tr } from "../lib/i18n";
import { baselineReading, familyReading, handReading, predictReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "hand", name: tr("Une règle à boutons", "A rule with knobs") }, { id: "family", name: tr("Des boutons et des réglages", "Knobs and settings") },
  { id: "predict", name: tr("Un logement jamais vu", "An apartment never seen") }, { id: "simplest", name: tr("La réponse la plus simple", "The simplest answer") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  hand: tr("Quatorze logements, leur surface et leur loyer. Une droite a deux boutons, la pente et le départ : réglez-les à la main pour qu’elle passe au plus près des loyers, puis regardez ce que trouve l’ordinateur.",
    "Fourteen apartments, their area and their rent. A line has two knobs, the slope and the intercept: set them by hand so it passes as close as possible to the rents, then see what the computer finds."),
  family: tr("Une droite n’est qu’une famille de règles. Une constante, une parabole, une courbe à huit boutons : vous choisissez la famille, l’ordinateur trouve ses boutons. Voyez ce que chaque choix donne sur les logements vus et sur des logements nouveaux.",
    "A line is only one family of rules. A constant, a parabola, an eight-knob curve: you choose the family, the computer finds its knobs. See what each choice gives on the apartments seen and on new apartments."),
  predict: tr("Une fois ses boutons trouvés, la règle répond pour n’importe quelle surface. Demandez-lui un loyer près des logements vus, puis loin d’eux, et comparez à ce que ces logements se louent vraiment.",
    "Once its knobs are found, the rule answers for any area. Ask it for a rent near the apartments seen, then far from them, and compare with what such apartments really rent for."),
  simplest: tr("Une règle ne vaut que ce qu’elle gagne sur la réponse la plus simple : toujours donner le loyer moyen. Donnez-lui la surface, ou le numéro de la rue, et voyez ce qu’elle gagne.",
    "A rule is only worth what it gains over the simplest answer: always give the average rent. Give it the area, or the street number, and see what it gains."),
};

const SLOPE_Q = tr("Quelle pente ?", "What slope?");
const START_Q = tr("Quel départ ?", "What intercept?");
const SHOWN_Q = tr("Voir le meilleur réglage de l’ordinateur ?", "See the computer’s best setting?");
const FAMILY_Q = tr("Quelle famille de règles ?", "Which family of rules?");
const SIZE_Q = tr("Pour quelle surface ?", "For what area?");
const INPUT_Q = tr("Que regarde la règle ?", "What does the rule look at?");
const NOISE_Q = tr("De combien les loyers varient-ils au hasard ?", "How much do rents vary at random?");

const FAMILIES: [Degree, string][] = DEGREES.map((d) => [d, FAMILY_NAMES[d]]);
const RULES: [Degree, string][] = FAMILIES.filter(([d]) => d !== 0);
const INPUTS: [Input, string][] = [["size", INPUT_NAMES.size], ["street", INPUT_NAMES.street]];
const SHOWN: [boolean, string][] = [[false, tr("non", "no")], [true, tr("oui, le montrer", "yes, show it")]];

const OPENING = { line: { slope: 10, start: 200 } as Line, shown: false, family: 1 as Degree, predicted: 1 as Degree, size: 60, input: "size" as Input, rule: 1 as Degree, noise: NOISE };

const LEGEND_RULE: [string, string][] = [[SKY, tr("logements vus", "apartments seen")], [CORAL, tr("la règle", "the rule")], [MINT, tr("loyer moyen réel", "real average rent")]];

function Hand({ line, shown }: { line: Line; shown: boolean }): JSX.Element {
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

function Families({ degree }: { degree: Degree }): JSX.Element {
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

function Predicted({ degree, size }: { degree: Degree; size: number }): JSX.Element {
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

function Gain({ input, degree, noise }: { input: Input; degree: Degree; noise: number }): JSX.Element {
  const t = trial(degree, input, noise);
  return (
    <>
      <p className="hint">{tr(`Erreur de la règle, qui regarde ${INPUT_NAMES[input]}, et de la réponse la plus simple (le loyer moyen). Plus la barre est courte, mieux c’est.`, `Error of the rule, which looks at ${INPUT_NAMES[input]}, and of the simplest answer (the average rent). The shorter the bar, the better.`)}</p>
      <PairBars label={tr("L’erreur de la règle et celle de la réponse la plus simple", "The rule’s error and the simplest answer’s error")} names={[tr("règle", "rule"), tr("moyenne", "average")]} most={500}
        rows={[[tr("sur les 14 logements vus", "on the 14 apartments seen"), t.train, t.baselineTrain], [tr("sur 300 logements nouveaux", "on 300 new apartments"), t.fresh, t.baseline]]} format={euros} />
    </>
  );
}

function Challenged({ challenge, knobs }: { challenge: ModelChallenge; knobs: ModelKnobs }): JSX.Element {
  if (challenge.id === "hand") return <Hand line={knobs} shown={false} />;
  if (challenge.id === "worse") return <Gain input={knobs.input} degree={knobs.degree} noise={NOISE} />;
  return <Predicted degree={knobs.degree} size={knobs.size} />;
}

export default function ModelLab(): JSX.Element {
  useDocumentTitle(tr("Atlas — Qu’est-ce qu’un modèle", "Atlas — What is a model"));

  const [part, setPart] = useState<Part>("hand");
  const [line, setLine] = useState<Line>(OPENING.line);
  const [shown, setShown] = useState(OPENING.shown);
  const [family, setFamily] = useState<Degree>(OPENING.family);
  const [predicted, setPredicted] = useState<Degree>(OPENING.predicted);
  const [size, setSize] = useState(OPENING.size);
  const [input, setInput] = useState<Input>(OPENING.input);
  const [rule, setRule] = useState<Degree>(OPENING.rule);
  const [noise, setNoise] = useState(OPENING.noise);
  const [broken, setBroken] = useState(() => untouched(MODEL_CHALLENGES));

  const found = bestLine(view(trainHomes()));
  const best = lineError(found);

  const result = () => {
    if (part === "hand") {
      const error = lineError(line);
      return (
        <ResultCard wide headline={[tr("Erreur sur les 14 logements", "Error on the 14 apartments"), euros(error)]}
          reading={handReading({ error, best, shown, found })}
          figures={[[tr("Meilleur réglage", "Best setting"), shown ? euros(best) : "–"], [tr("Pente", "Slope"), perM2(line.slope)], [tr("Départ", "Intercept"), euros(line.start)]]} />
      );
    }
    if (part === "family") {
      const t = trial(family);
      return (
        <ResultCard wide headline={[tr("Erreur sur 300 logements nouveaux", "Error on 300 new apartments"), euros(t.fresh)]}
          reading={familyReading({ degree: family, train: t.train, fresh: t.fresh, line: trial(1).fresh, noise: NOISE })}
          figures={[[tr("Boutons", "Knobs"), String(knobCount(family))], [tr("Erreur sur les 14 logements vus", "Error on the 14 apartments seen"), euros(t.train)], [tr("Le hasard seul", "Chance alone"), euros(NOISE)]]} />
      );
    }
    if (part === "predict") {
      const p = predict(predicted, size);
      return (
        <ResultCard wide headline={[tr("Loyer annoncé", "Rent announced"), euros(p.said)]}
          reading={predictReading({ degree: predicted, size, said: p.said, real: p.real })}
          figures={[[tr("Loyer moyen réel", "Real average rent"), euros(p.real)], [tr("Écart", "Gap"), missedBy(p.said, p.real)], [tr("Surfaces vues", "Areas seen"), range]]} />
      );
    }
    const t = trial(rule, input, noise);
    return (
      <ResultCard wide headline={[tr("Erreur sur 300 logements nouveaux", "Error on 300 new apartments"), euros(t.fresh)]}
        reading={baselineReading({ input, fresh: t.fresh, baseline: t.baseline, train: t.train })}
        figures={[[tr("Réponse la plus simple", "Simplest answer"), euros(t.baseline)], [tr("Part de l’erreur de la réponse simple", "Share of the simple answer’s error"), percent(t.fresh / t.baseline)], [tr("Erreur sur les 14 logements vus", "Error on the 14 apartments seen"), euros(t.train)]]} />
    );
  };

  const chart = () => {
    if (part === "hand") return <Hand line={line} shown={shown} />;
    if (part === "family") return <Families degree={family} />;
    if (part === "predict") return <Predicted degree={predicted} size={size} />;
    return <Gain input={input} degree={rule} noise={noise} />;
  };

  const controls = () => {
    if (part === "hand") {
      return (
        <>
          <Slider question={SLOPE_Q} value={line.slope} output={perM2(line.slope)} {...SLOPE_RANGE} ends={["0", euros(20)]} onChange={(slope) => setLine({ ...line, slope })} />
          <Slider question={START_Q} value={line.start} output={euros(line.start)} {...START_RANGE} ends={["0", euros(1000)]} onChange={(start) => setLine({ ...line, start })} />
          <Choice question={SHOWN_Q} value={shown} options={SHOWN} onChange={setShown} />
        </>
      );
    }
    if (part === "family") return <Choice question={FAMILY_Q} value={family} options={FAMILIES} onChange={setFamily} />;
    if (part === "predict") {
      return (
        <>
          <Slider question={SIZE_Q} value={size} output={`${size} m²`} {...PREDICT_RANGE} ends={["10 m²", "200 m²"]} onChange={setSize} />
          <Choice question={FAMILY_Q} value={predicted} options={FAMILIES} onChange={setPredicted} />
        </>
      );
    }
    return (
      <>
        <Choice question={INPUT_Q} value={input} options={INPUTS} onChange={setInput} />
        <Choice question={FAMILY_Q} value={rule} options={RULES} onChange={setRule} />
        <Slider question={NOISE_Q} value={noise} output={euros(noise)} min={20} max={400} step={20} ends={[euros(20), euros(400)]} onChange={setNoise} />
      </>
    );
  };

  const fitted = trial(1);
  const at = 60;

  return (
    <ThreeMoments to="/qu-est-ce-qu-un-modele" title={tr("Qu’est-ce qu’un modèle", "What is a model")}
      lead={tr("Une règle à boutons : réglez-les à la main pour suivre des loyers, laissez l’ordinateur trouver les meilleurs, puis voyez ce que la règle répond d’un logement jamais vu, et ce qu’elle vaut face à la réponse la plus simple.",
        "A rule with knobs: set them by hand to follow rents, let the computer find the best ones, then see what the rule answers for an apartment it has never seen, and what it is worth against the simplest answer.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={MODEL_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, k) => <Challenged challenge={challenge} knobs={k} />}
          controls={(challenge, k, set) => {
            if (challenge.id === "hand") {
              return (
                <>
                  <Slider question={SLOPE_Q} value={k.slope} output={perM2(k.slope)} {...SLOPE_RANGE} ends={["0", euros(20)]} onChange={(slope) => set({ slope })} />
                  <Slider question={START_Q} value={k.start} output={euros(k.start)} {...START_RANGE} ends={["0", euros(1000)]} onChange={(start) => set({ start })} />
                </>
              );
            }
            if (challenge.id === "worse") {
              return (
                <>
                  <Choice question={INPUT_Q} value={k.input} options={INPUTS} onChange={(next) => set({ input: next })} />
                  <Choice question={FAMILY_Q} value={k.degree} options={FAMILIES} onChange={(next) => set({ degree: next })} />
                </>
              );
            }
            return (
              <>
                <Slider question={SIZE_Q} value={k.size} output={`${k.size} m²`} {...PREDICT_RANGE} ends={["10 m²", "200 m²"]} onChange={(next) => set({ size: next })} />
                <Choice question={FAMILY_Q} value={k.degree} options={FAMILIES} onChange={(next) => set({ degree: next })} />
              </>
            );
          }} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "Un modèle est une règle qui transforme ce que l’on sait (la surface) en une réponse (le loyer). C’est une famille de règles, avec des boutons : les paramètres.",
            "Les boutons se trouvent en rendant petite l’erreur de la règle sur des cas connus. À la main, deux boutons se règlent déjà difficilement, car ils se tiennent ; l’ordinateur les règle par un calcul ou par des pas répétés.",
            "Ce que l’on choisit avant (la famille de règles, le nombre de boutons) est un réglage, ou hyperparamètre ; ce que l’ordinateur trouve (la pente, le départ) est un paramètre. Le premier se juge sur des cas nouveaux, jamais sur ceux d’où viennent les seconds.",
            "Une règle ne répond bien que près de ce qu’elle a vu. Plus loin, elle prolonge sans garantie : une courbe à beaucoup de boutons peut annoncer n’importe quoi.",
            "Un modèle ne vaut que ce qu’il gagne sur la réponse la plus simple (toujours donner la moyenne). Une règle qui regarde une information sans rapport peut faire pire que ne rien faire.",
          ], [
            "A model is a rule that turns what you know (the area) into an answer (the rent). It is a family of rules, with knobs: the parameters.",
            "The knobs are found by making the rule’s error small on known cases. By hand, even two knobs are hard to set, because they depend on each other; the computer sets them by a calculation or by repeated steps.",
            "What you choose beforehand (the family of rules, the number of knobs) is a setting, or hyperparameter; what the computer finds (the slope, the intercept) is a parameter. The former is judged on new cases, never on the ones the latter come from.",
            "A rule only answers well near what it has seen. Further out, it extends with no guarantee: a curve with many knobs can announce anything.",
            "A model is only worth what it gains over the simplest answer (always give the average). A rule that looks at unrelated information can do worse than doing nothing.",
          ])}
          source={tr(<>Source : Introduction to Machine Learning, séance 1 (apprendre une règle à partir d’exemples, modèles paramétriques ou non, perte et risque empirique), séance 2 (le modèle linéaire dans ses paramètres, les moindres carrés). Les boutons réglés à la main, la carte des erreurs, la distinction entre paramètres et réglages posée sur un même exemple, la prédiction loin des cas vus, la réponse la plus simple comme point de comparaison et les trois défis vont au-delà des diapositives. Loyers simulés, calculs en JavaScript dans votre navigateur. Voir aussi{" "}
            <Link to="/train-test">train / test</Link> · <Link to="/biais-variance">biais et variance</Link> · <Link to="/fonctions-de-perte">les fonctions de perte</Link> · <Link to="/regression-lineaire">la régression linéaire</Link></>,
            <>Source: Introduction to Machine Learning, session 1 (learning a rule from examples, parametric and non-parametric models, loss and empirical risk), session 2 (the model that is linear in its parameters, least squares). The hand-set knobs, the error map, the distinction between parameters and settings drawn on a single example, prediction far from the cases seen, the simplest answer as a point of comparison and the three challenges go beyond the slides. Simulated rents, calculations in JavaScript in your browser. See also{" "}
            <Link to="/train-test">train / test</Link> · <Link to="/biais-variance">bias and variance</Link> · <Link to="/fonctions-de-perte">loss functions</Link> · <Link to="/regression-lineaire">linear regression</Link></>)}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Prévoir un loyer, c’est écrire une règle : « à 60 m², ce logement vaudra tant ». Une règle simple est une droite : le loyer monte d’un certain nombre d’euros par mètre carré, à partir d’un loyer de départ. Deux nombres suffisent : la pente et le départ.",
              "Predicting a rent means writing a rule: “at 60 m², this apartment will be worth this much”. A simple rule is a line: the rent goes up by a certain number of euros per square meter, from a starting rent. Two numbers are enough: the slope and the intercept (the start).")}</p>
            <p>{tr("Ces deux nombres sont les boutons de la règle. Un modèle, c’est cela : une forme de règle fixée à l’avance, et des boutons que l’on règle pour qu’elle colle aux cas connus. Une fois les boutons réglés, la règle sait répondre pour une surface qu’elle n’a jamais vue.",
              "These two numbers are the rule’s knobs. That is what a model is: a form of rule fixed in advance, and knobs you set so that it fits the known cases. Once the knobs are set, the rule can answer for an area it has never seen.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <p>{tr(`La droite ajustée aux 14 logements, et ce qu’elle répond pour un logement de ${at} m².`, `The line fitted to the 14 apartments, and what it answers for a ${at} m² apartment.`)}</p>
            <div className="formula panel">
              <Term expr={<>a</>} name={tr("la pente, trouvée", "the slope, found")} value={perM2(found.slope)} color={CORAL} />
              <span>×</span>
              <Term expr={<>x</>} name={tr("la surface", "the area")} value={`${at} m²`} color={SKY} />
              <span>+</span>
              <Term expr={<>b</>} name={tr("le départ, trouvé", "the intercept, found")} value={euros(found.start)} color={AMBER} />
              <span>=</span>
              <Term expr={<>ŷ</>} name={tr("le loyer annoncé", "the rent announced")} value={euros(found.slope * at + found.start)} color={MINT} />
            </div>
          </section>
          <section>
            <h2>{tr("Plusieurs familles de règles", "Several families of rules")}</h2>
            <p>{tr(`Les mêmes 14 logements, quatre familles de règles, leurs boutons trouvés par l’ordinateur. L’erreur est mesurée sur ces 14 logements, puis sur 300 logements nouveaux ; le hasard seul en coûte ${euros(NOISE)}.`,
              `The same 14 apartments, four families of rules, their knobs found by the computer. The error is measured on these 14 apartments, then on 300 new apartments; chance alone costs ${euros(NOISE)}.`)}</p>
            <div className="panel hand">
              <table aria-label={tr("L’erreur de chaque famille de règles", "The error of each family of rules")}>
                <thead><tr><th scope="col">{tr("Famille", "Family")}</th><th scope="col">{tr("boutons", "knobs")}</th><th scope="col">{tr("sur les 14 vus", "on the 14 seen")}</th><th scope="col">{tr("sur 300 nouveaux", "on 300 new")}</th></tr></thead>
                <tbody>
                  {DEGREES.map((d) => {
                    const t = trial(d);
                    return <tr key={d}><th scope="row">{FAMILY_NAMES[d]}</th><td>{knobCount(d)}</td><td>{euros(t.train)}</td><td>{euros(t.fresh)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            <p>{tr(`Plus la famille a de boutons, plus l’erreur sur les logements vus baisse : elle ne peut que baisser, puisque chaque famille contient les précédentes. Sur des logements nouveaux, elle baisse puis remonte : à huit boutons, la courbe suit le hasard des 14 loyers, et se trompe de ${euros(trial(7).fresh)} contre ${euros(fitted.fresh)} pour la droite.`,
              `The more knobs a family has, the lower the error on the apartments seen: it can only go down, since each family contains the previous ones. On new apartments, it goes down then back up: at eight knobs, the curve follows the chance of the 14 rents, and is off by ${euros(trial(7).fresh)} against ${euros(fitted.fresh)} for the line.`)}</p>
          </section>
          <section>
            <h2>{tr("Ce que l’on règle, et ce que l’ordinateur trouve", "What you set, and what the computer finds")}</h2>
            <div className="panel hand">
              <table aria-label={tr("Paramètres et réglages", "Parameters and settings")}>
                <thead><tr><th scope="col">{tr("Quoi", "What")}</th><th scope="col">{tr("ici", "here")}</th><th scope="col">{tr("qui le fixe", "who sets it")}</th><th scope="col">{tr("comment", "how")}</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("Un paramètre", "A parameter")}</th><td>{tr("la pente, le départ", "the slope, the intercept")}</td><td>{tr("l’ordinateur", "the computer")}</td><td>{tr("en rendant l’erreur petite sur les cas connus", "by making the error small on the known cases")}</td></tr>
                  <tr><th scope="row">{tr("Un réglage (hyperparamètre)", "A setting (hyperparameter)")}</th><td>{tr("la famille, le nombre de boutons", "the family, the number of knobs")}</td><td>{tr("vous, avant", "you, beforehand")}</td><td>{tr("en comparant sur des cas nouveaux", "by comparing on new cases")}</td></tr>
                </tbody>
              </table>
            </div>
            <p>{tr("Les mêmes mots reviennent dans toute la suite : la pénalité de ridge, la profondeur d’un arbre, le nombre de voisins sont des réglages ; les coefficients, les seuils de coupure, les poids d’un réseau sont des paramètres.",
              "The same words come back all the way through: the ridge penalty, the depth of a tree, the number of neighbors are settings; the coefficients, the split thresholds, the weights of a network are parameters.")}</p>
          </section>
          <section>
            <h2>{tr("Ce que vaut une règle", "What a rule is worth")}</h2>
            <p>{tr("La réponse la plus simple ne regarde rien : elle donne toujours le loyer moyen des logements vus. Une règle est utile si elle fait mieux sur des logements nouveaux.",
              "The simplest answer looks at nothing: it always gives the average rent of the apartments seen. A rule is useful if it does better on new apartments.")}</p>
            <div className="panel hand">
              <table aria-label={tr("Une règle face à la réponse la plus simple", "A rule against the simplest answer")}>
                <thead><tr><th scope="col">{tr("Règle", "Rule")}</th><th scope="col">{tr("regarde", "looks at")}</th><th scope="col">{tr("sur 300 nouveaux", "on 300 new")}</th><th scope="col">{tr("part de la réponse simple", "share of the simple answer")}</th></tr></thead>
                <tbody>
                  {([[1, "size"], [7, "size"], [1, "street"], [7, "street"]] as const).map(([d, i]) => {
                    const t = trial(d, i);
                    return <tr key={`${d}${i}`}><th scope="row">{FAMILY_NAMES[d]}</th><td>{INPUT_NAMES[i]}</td><td>{euros(t.fresh)}</td><td>{percent(t.fresh / t.baseline)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            <p>{tr("Avec la surface, la droite enlève plus de la moitié de l’erreur. Avec le numéro de la rue, elle n’enlève rien ; et la courbe à huit boutons, qui s’accroche au hasard des 14 loyers, fait plus de deux fois pire que la moyenne.",
              "With the area, the line removes more than half of the error. With the street number, it removes nothing; and the eight-knob curve, which clings to the chance of the 14 rents, does more than twice as badly as the average.")}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "The pitfalls")}</h2>
            <p>{tr(<>Juger une règle sur les cas d’où viennent ses boutons. Avec assez de boutons, l’erreur sur ces cas tombe presque à zéro : elle ne dit rien de ce qui arrivera au prochain logement. C’est le sujet de <Link to="/train-test">train / test</Link>.</>,
              <>Judging a rule on the cases its knobs come from. With enough knobs, the error on those cases falls almost to zero: it says nothing about what will happen with the next apartment. That is the subject of <Link to="/train-test">train / test</Link>.</>)}</p>
            <p>{tr(<>Croire que plus de boutons, c’est plus de vérité. Un bouton de plus donne de la liberté, pas de l’information : la règle gagne sur les cas vus ce qu’elle perd, souvent, sur les nouveaux (<Link to="/biais-variance">biais et variance</Link>).</>,
              <>Believing that more knobs means more truth. One more knob gives freedom, not information: the rule gains on the cases seen what it often loses on the new ones (<Link to="/biais-variance">bias and variance</Link>).</>)}</p>
            <p>{tr(`Interroger une règle loin de ce qu’elle a vu. Les surfaces vues vont de ${range} : au-delà, la règle prolonge sa courbe sans que rien l’y autorise, et plus la courbe est souple, plus elle s’égare.`,
              `Asking a rule about something far from what it has seen. The areas seen run from ${range}: beyond that, the rule extends its curve with nothing to justify it, and the more flexible the curve, the more it strays.`)}</p>
            <p>{tr(`Oublier la réponse la plus simple. Une erreur de ${euros(fitted.fresh)} ne veut rien dire seule ; elle compte face aux ${euros(fitted.baseline)} de la moyenne. Un modèle qui ne fait pas mieux n’a rien appris.`,
              `Forgetting the simplest answer. An error of ${euros(fitted.fresh)} means nothing on its own; it counts against the ${euros(fitted.baseline)} of the average. A model that does no better has learned nothing.`)}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
