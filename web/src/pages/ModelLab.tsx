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
import { MODEL_CHALLENGES, type ModelChallenge, type ModelKnobs } from "../lib/challenges/model";
import {
  bestLine, DEGREES, FAMILY_NAMES, INPUT_NAMES, knobs as knobCount, lineError, lineOf, newHomes, NOISE, predict, PREDICT_RANGE, SIZES, SLOPE_RANGE,
  START_RANGE, trainHomes, trial, truth, view, type Degree, type Input, type Line,
} from "../lib/demos/model";
import { euros, fr, missedBy } from "../lib/format";
import { baselineReading, familyReading, handReading, predictReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "hand", name: "Une règle à boutons" }, { id: "family", name: "Des boutons et des réglages" },
  { id: "predict", name: "Un logement jamais vu" }, { id: "simplest", name: "La réponse la plus simple" },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  hand: "Quatorze logements, leur surface et leur loyer. Une droite a deux boutons, la pente et le départ : réglez-les à la main pour qu’elle passe au plus près des loyers, puis regardez ce que trouve l’ordinateur.",
  family: "Une droite n’est qu’une famille de règles. Une constante, une parabole, une courbe à huit boutons : vous choisissez la famille, l’ordinateur trouve ses boutons. Voyez ce que chaque choix donne sur les logements vus et sur des logements nouveaux.",
  predict: "Une fois ses boutons trouvés, la règle répond pour n’importe quelle surface. Demandez-lui un loyer près des logements vus, puis loin d’eux, et comparez à ce que ces logements se louent vraiment.",
  simplest: "Une règle ne vaut que ce qu’elle gagne sur la réponse la plus simple : toujours donner le loyer moyen. Donnez-lui la surface, ou le numéro de la rue, et voyez ce qu’elle gagne.",
};

const SLOPE_Q = "Quelle pente ?";
const START_Q = "Quel départ ?";
const SHOWN_Q = "Voir le meilleur réglage de l’ordinateur ?";
const FAMILY_Q = "Quelle famille de règles ?";
const SIZE_Q = "Pour quelle surface ?";
const INPUT_Q = "Que regarde la règle ?";
const NOISE_Q = "De combien les loyers varient-ils au hasard ?";

const FAMILIES: [Degree, string][] = DEGREES.map((d) => [d, FAMILY_NAMES[d]]);
const RULES: [Degree, string][] = FAMILIES.filter(([d]) => d !== 0);
const INPUTS: [Input, string][] = [["size", "la surface"], ["street", "le numéro de la rue"]];
const SHOWN: [boolean, string][] = [[false, "non"], [true, "oui, le montrer"]];

const OPENING = { line: { slope: 10, start: 200 } as Line, shown: false, family: 1 as Degree, predicted: 1 as Degree, size: 60, input: "size" as Input, rule: 1 as Degree, noise: NOISE };

const percent = (v: number) => `${fr(v * 100, 0)} %`;
const range = `${SIZES[0]} à ${SIZES[1]} m²`;
const LEGEND_RULE: [string, string][] = [[SKY, "logements vus"], [CORAL, "la règle"], [MINT, "loyer moyen réel"]];

function Hand({ line, shown }: { line: Line; shown: boolean }): JSX.Element {
  const seen = view(trainHomes());
  const best = bestLine(seen);
  return (
    <>
      <p className="hint">{`Les 14 logements : la surface en abscisse, le loyer en ordonnée. Trait corail : votre droite${shown ? ". Trait vert : celle de l’ordinateur" : ""}.`}</p>
      <RentPlot homes={seen} rules={[{ f: lineOf(line), color: CORAL }, ...(shown ? [{ f: lineOf(best), color: MINT, dashed: true }] : [])]}
        label="Les loyers de 14 logements selon leur surface, et la droite réglée à la main" />
      <Legend entries={shown ? [[SKY, "logements vus"], [CORAL, "votre droite"], [MINT, "droite de l’ordinateur"]] : [[SKY, "logements vus"], [CORAL, "votre droite"]]} />
      <p className="hint">{`Chaque case de la carte est un réglage de la pente et du départ : plus elle est corail, plus la droite se trompe ; les bons réglages forment la vallée sombre. Rond : votre réglage.${shown ? " Losange : le meilleur." : ""}`}</p>
      <ErrorMap line={line} best={shown ? best : undefined} label="L’erreur de la droite selon sa pente et son départ" />
    </>
  );
}

function Families({ degree }: { degree: Degree }): JSX.Element {
  const t = trial(degree);
  return (
    <>
      <p className="hint">{`${FAMILY_NAMES[degree][0].toUpperCase()}${FAMILY_NAMES[degree].slice(1)} (${knobCount(degree)} bouton${degree === 0 ? "" : "s"}), ajustée aux 14 logements vus. Points bleus : les logements vus. Points ambre : 300 logements nouveaux.`}</p>
      <RentPlot homes={view(trainHomes())} fresh={view(newHomes())} rules={[{ f: truth, color: MINT, dashed: true, width: 1.8 }, { f: t.rule, color: CORAL }]}
        label={`Les loyers de 14 logements, de 300 logements nouveaux, et ${FAMILY_NAMES[degree]} ajustée`} />
      <Legend entries={[[SKY, "logements vus"], [AMBER, "logements nouveaux"], [CORAL, "la règle"], [MINT, "loyer moyen réel"]]} />
    </>
  );
}

function Predicted({ degree, size }: { degree: Degree; size: number }): JSX.Element {
  const rule = trial(degree).rule;
  const p = predict(degree, size);
  return (
    <>
      <p className="hint">{`Zone verte : les surfaces vues (${range}). Pointillé : le logement demandé. Rond corail : ce que dit la règle. Rond vert : le loyer moyen réel, que l’on connaît ici parce que les loyers sont simulés.`}</p>
      <RentPlot homes={view(trainHomes())} rules={[{ f: truth, color: MINT, dashed: true, width: 1.8 }, { f: rule, color: CORAL }]} x={[0, 200]} top={2200} shade={SIZES} at={size}
        marks={[{ x: size, y: p.real, color: MINT }, { x: size, y: p.said, color: CORAL }]}
        label={`Le loyer annoncé et le loyer réel d’un logement de ${size} m²`} />
      <Legend entries={LEGEND_RULE} />
    </>
  );
}

function Gain({ input, degree, noise }: { input: Input; degree: Degree; noise: number }): JSX.Element {
  const t = trial(degree, input, noise);
  return (
    <>
      <p className="hint">{`Erreur de la règle, qui regarde ${INPUT_NAMES[input]}, et de la réponse la plus simple (le loyer moyen). Plus la barre est courte, mieux c’est.`}</p>
      <PairBars label="L’erreur de la règle et celle de la réponse la plus simple" names={["règle", "moyenne"]} most={500}
        rows={[["sur les 14 logements vus", t.train, t.baselineTrain], ["sur 300 logements nouveaux", t.fresh, t.baseline]]} format={euros} />
    </>
  );
}

function Challenged({ challenge, knobs }: { challenge: ModelChallenge; knobs: ModelKnobs }): JSX.Element {
  if (challenge.id === "hand") return <Hand line={knobs} shown={false} />;
  if (challenge.id === "worse") return <Gain input={knobs.input} degree={knobs.degree} noise={NOISE} />;
  return <Predicted degree={knobs.degree} size={knobs.size} />;
}

export default function ModelLab(): JSX.Element {
  useDocumentTitle("Atlas — Qu’est-ce qu’un modèle");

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
        <ResultCard wide headline={["Erreur sur les 14 logements", euros(error)]}
          reading={handReading({ error, best, shown, found })}
          figures={[["Meilleur réglage", shown ? euros(best) : "–"], ["Pente", `${fr(line.slope, 1)} € par m²`], ["Départ", euros(line.start)]]} />
      );
    }
    if (part === "family") {
      const t = trial(family);
      return (
        <ResultCard wide headline={["Erreur sur 300 logements nouveaux", euros(t.fresh)]}
          reading={familyReading({ degree: family, train: t.train, fresh: t.fresh, line: trial(1).fresh, noise: NOISE })}
          figures={[["Boutons", String(knobCount(family))], ["Erreur sur les 14 logements vus", euros(t.train)], ["Le hasard seul", euros(NOISE)]]} />
      );
    }
    if (part === "predict") {
      const p = predict(predicted, size);
      return (
        <ResultCard wide headline={["Loyer annoncé", euros(p.said)]}
          reading={predictReading({ degree: predicted, size, said: p.said, real: p.real })}
          figures={[["Loyer moyen réel", euros(p.real)], ["Écart", missedBy(p.said, p.real)], ["Surfaces vues", range]]} />
      );
    }
    const t = trial(rule, input, noise);
    return (
      <ResultCard wide headline={["Erreur sur 300 logements nouveaux", euros(t.fresh)]}
        reading={baselineReading({ input, fresh: t.fresh, baseline: t.baseline, train: t.train })}
        figures={[["Réponse la plus simple", euros(t.baseline)], ["Part de l’erreur de la réponse simple", percent(t.fresh / t.baseline)], ["Erreur sur les 14 logements vus", euros(t.train)]]} />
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
          <Slider question={SLOPE_Q} value={line.slope} output={`${fr(line.slope, 1)} € par m²`} {...SLOPE_RANGE} ends={["0", "20 €"]} onChange={(slope) => setLine({ ...line, slope })} />
          <Slider question={START_Q} value={line.start} output={euros(line.start)} {...START_RANGE} ends={["0", "1000 €"]} onChange={(start) => setLine({ ...line, start })} />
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
        <Slider question={NOISE_Q} value={noise} output={euros(noise)} min={20} max={400} step={20} ends={["20 €", "400 €"]} onChange={setNoise} />
      </>
    );
  };

  const fitted = trial(1);
  const at = 60;

  return (
    <ThreeMoments to="/qu-est-ce-qu-un-modele" title="Qu’est-ce qu’un modèle"
      lead="Une règle à boutons : réglez-les à la main pour suivre des loyers, laissez l’ordinateur trouver les meilleurs, puis voyez ce que la règle répond d’un logement jamais vu, et ce qu’elle vaut face à la réponse la plus simple."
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
                  <Slider question={SLOPE_Q} value={k.slope} output={`${fr(k.slope, 1)} € par m²`} {...SLOPE_RANGE} ends={["0", "20 €"]} onChange={(slope) => set({ slope })} />
                  <Slider question={START_Q} value={k.start} output={euros(k.start)} {...START_RANGE} ends={["0", "1000 €"]} onChange={(start) => set({ start })} />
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
          retain={[
            "Un modèle est une règle qui transforme ce que l’on sait (la surface) en une réponse (le loyer). C’est une famille de règles, avec des boutons : les paramètres.",
            "Les boutons se trouvent en rendant petite l’erreur de la règle sur des cas connus. À la main, deux boutons se règlent déjà difficilement, car ils se tiennent ; l’ordinateur les règle par un calcul ou par des pas répétés.",
            "Ce que l’on choisit avant (la famille de règles, le nombre de boutons) est un réglage, ou hyperparamètre ; ce que l’ordinateur trouve (la pente, le départ) est un paramètre. Le premier se juge sur des cas nouveaux, jamais sur ceux d’où viennent les seconds.",
            "Une règle ne répond bien que près de ce qu’elle a vu. Plus loin, elle prolonge sans garantie : une courbe à beaucoup de boutons peut annoncer n’importe quoi.",
            "Un modèle ne vaut que ce qu’il gagne sur la réponse la plus simple (toujours donner la moyenne). Une règle qui regarde une information sans rapport peut faire pire que ne rien faire.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 1 (apprendre une règle à partir d’exemples, modèles paramétriques ou non, perte et risque empirique), séance 2 (le modèle linéaire dans ses paramètres, les moindres carrés). Les boutons réglés à la main, la carte des erreurs, la distinction entre paramètres et réglages posée sur un même exemple, la prédiction loin des cas vus, la réponse la plus simple comme point de comparaison et les trois défis vont au-delà des diapositives. Loyers simulés, calculs en JavaScript dans votre navigateur. Voir aussi{" "}
            <Link to="/train-test">train / test</Link> · <Link to="/biais-variance">biais et variance</Link> · <Link to="/fonctions-de-perte">les fonctions de perte</Link> · <Link to="/regression-lineaire">la régression linéaire</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Prévoir un loyer, c’est écrire une règle : « à 60 m², ce logement vaudra tant ». Une règle simple est une droite : le loyer monte d’un certain nombre d’euros par mètre carré, à partir d’un loyer de départ. Deux nombres suffisent : la pente et le départ.</p>
            <p>Ces deux nombres sont les boutons de la règle. Un modèle, c’est cela : une forme de règle fixée à l’avance, et des boutons que l’on règle pour qu’elle colle aux cas connus. Une fois les boutons réglés, la règle sait répondre pour une surface qu’elle n’a jamais vue.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <p>La droite ajustée aux 14 logements, et ce qu’elle répond pour un logement de {at} m².</p>
            <div className="formula panel">
              <Term expr={<>a</>} name="la pente, trouvée" value={`${fr(found.slope, 1)} € par m²`} color={CORAL} />
              <span>×</span>
              <Term expr={<>x</>} name="la surface" value={`${at} m²`} color={SKY} />
              <span>+</span>
              <Term expr={<>b</>} name="le départ, trouvé" value={euros(found.start)} color={AMBER} />
              <span>=</span>
              <Term expr={<>ŷ</>} name="le loyer annoncé" value={euros(found.slope * at + found.start)} color={MINT} />
            </div>
          </section>
          <section>
            <h2>Plusieurs familles de règles</h2>
            <p>Les mêmes 14 logements, quatre familles de règles, leurs boutons trouvés par l’ordinateur. L’erreur est mesurée sur ces 14 logements, puis sur 300 logements nouveaux ; le hasard seul en coûte {euros(NOISE)}.</p>
            <div className="panel hand">
              <table aria-label="L’erreur de chaque famille de règles">
                <thead><tr><th scope="col">Famille</th><th scope="col">boutons</th><th scope="col">sur les 14 vus</th><th scope="col">sur 300 nouveaux</th></tr></thead>
                <tbody>
                  {DEGREES.map((d) => {
                    const t = trial(d);
                    return <tr key={d}><th scope="row">{FAMILY_NAMES[d]}</th><td>{knobCount(d)}</td><td>{euros(t.train)}</td><td>{euros(t.fresh)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            <p>Plus la famille a de boutons, plus l’erreur sur les logements vus baisse : elle ne peut que baisser, puisque chaque famille contient les précédentes. Sur des logements nouveaux, elle baisse puis remonte : à huit boutons, la courbe suit le hasard des 14 loyers, et se trompe de {euros(trial(7).fresh)} contre {euros(fitted.fresh)} pour la droite.</p>
          </section>
          <section>
            <h2>Ce que l’on règle, et ce que l’ordinateur trouve</h2>
            <div className="panel hand">
              <table aria-label="Paramètres et réglages">
                <thead><tr><th scope="col">Quoi</th><th scope="col">ici</th><th scope="col">qui le fixe</th><th scope="col">comment</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Un paramètre</th><td>la pente, le départ</td><td>l’ordinateur</td><td>en rendant l’erreur petite sur les cas connus</td></tr>
                  <tr><th scope="row">Un réglage (hyperparamètre)</th><td>la famille, le nombre de boutons</td><td>vous, avant</td><td>en comparant sur des cas nouveaux</td></tr>
                </tbody>
              </table>
            </div>
            <p>Les mêmes mots reviennent dans toute la suite : la pénalité de ridge, la profondeur d’un arbre, le nombre de voisins sont des réglages ; les coefficients, les seuils de coupure, les poids d’un réseau sont des paramètres.</p>
          </section>
          <section>
            <h2>Ce que vaut une règle</h2>
            <p>La réponse la plus simple ne regarde rien : elle donne toujours le loyer moyen des logements vus. Une règle est utile si elle fait mieux sur des logements nouveaux.</p>
            <div className="panel hand">
              <table aria-label="Une règle face à la réponse la plus simple">
                <thead><tr><th scope="col">Règle</th><th scope="col">regarde</th><th scope="col">sur 300 nouveaux</th><th scope="col">part de la réponse simple</th></tr></thead>
                <tbody>
                  {([[1, "size"], [7, "size"], [1, "street"], [7, "street"]] as const).map(([d, i]) => {
                    const t = trial(d, i);
                    return <tr key={`${d}${i}`}><th scope="row">{FAMILY_NAMES[d]}</th><td>{INPUT_NAMES[i]}</td><td>{euros(t.fresh)}</td><td>{percent(t.fresh / t.baseline)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            <p>Avec la surface, la droite enlève plus de la moitié de l’erreur. Avec le numéro de la rue, elle n’enlève rien ; et la courbe à huit boutons, qui s’accroche au hasard des 14 loyers, fait plus de deux fois pire que la moyenne.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Juger une règle sur les cas d’où viennent ses boutons. Avec assez de boutons, l’erreur sur ces cas tombe presque à zéro : elle ne dit rien de ce qui arrivera au prochain logement. C’est le sujet de <Link to="/train-test">train / test</Link>.</p>
            <p>Croire que plus de boutons, c’est plus de vérité. Un bouton de plus donne de la liberté, pas de l’information : la règle gagne sur les cas vus ce qu’elle perd, souvent, sur les nouveaux (<Link to="/biais-variance">biais et variance</Link>).</p>
            <p>Interroger une règle loin de ce qu’elle a vu. Les surfaces vues vont de {range} : au-delà, la règle prolonge sa courbe sans que rien l’y autorise, et plus la courbe est souple, plus elle s’égare.</p>
            <p>Oublier la réponse la plus simple. Une erreur de {euros(fitted.fresh)} ne veut rien dire seule ; elle compte face aux {euros(fitted.baseline)} de la moyenne. Un modèle qui ne fait pas mieux n’a rien appris.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
