import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { SelfCheck } from "../../components/fiche/Quiz";
import { Choice, Slider } from "../../components/lab/Controls";
import type { Layer } from "../../components/fiche/useLayer";
import { percent, perM2, range } from "../../lib/challenges/model";
import {
  bestLine, knobs as knobCount, lineError, NOISE, predict, PREDICT_RANGE, SLOPE_RANGE, START_RANGE, trainHomes, trial, view, type Degree, type Input, type Line,
} from "../../lib/demos/model";
import { euros } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { baselineReading, familyReading, handReading, predictReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { FAMILIES, FAMILY_Q, INPUT_Q, INPUTS, OPENING, RULES, SHOWN, SHOWN_Q, SIZE_Q, SLOPE_Q, START_Q } from "./settings";
import { Families, Gain, Hand, Predicted } from "./views";

/** The lesson "what is a model": a line with two knobs, then more knobs, then a rent never seen, then the simplest answer. */
export function ModelLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [line, setLine] = useState<Line>(OPENING.line);
  const [shown, setShown] = useState(false);
  const [family, setFamily] = useState<Degree>(OPENING.family);
  const [predicted, setPredicted] = useState<Degree>(OPENING.predicted);
  const [size, setSize] = useState(OPENING.size);
  const [input, setInput] = useState<Input>(OPENING.input);
  const [rule, setRule] = useState<Degree>(OPENING.rule);

  const found = bestLine(view(trainHomes()));
  const best = lineError(found);
  const error = lineError(line);
  const fit = trial(family);
  const said = predict(predicted, size);
  const gain = trial(rule, input, NOISE);
  const line1 = trial(1);
  const eight = trial(7);
  const street = trial(1, "street");

  const stage = (active: number) => (
    <>
      {active <= 1 && <Hand line={line} shown={shown} />}
      {active === 2 && <Families degree={family} />}
      {active === 3 && <Predicted degree={predicted} size={size} />}
      {active >= 4 && <Gain input={input} degree={rule} noise={NOISE} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Une règle à deux boutons", "A rule with two knobs")}
          keep={tr("un modèle, c’est une forme de règle fixée à l’avance, et des boutons que l’on règle pour qu’elle colle aux cas connus.", "a model is a form of rule fixed in advance, and knobs you set so that it fits the known cases.")}>
          <p>{tr("Voici 14 logements : la surface et le loyer. Pour prévoir un loyer, on écrit une règle. La plus simple est une droite : un loyer de départ, plus un nombre d’euros par mètre carré. Deux boutons : le départ et la pente.",
            "Here are 14 apartments: area and rent. To predict a rent, you write a rule. The simplest is a line: a starting rent, plus a number of euros per square meter. Two knobs: the intercept and the slope.")}</p>
          <Do>
            <Slider question={SLOPE_Q} value={line.slope} output={perM2(line.slope)} {...SLOPE_RANGE} ends={["0", euros(20)]} onChange={(slope) => setLine({ ...line, slope })} />
            <Slider question={START_Q} value={line.start} output={euros(line.start)} {...START_RANGE} ends={["0", euros(1000)]} onChange={(start) => setLine({ ...line, start })} />
          </Do>
          <See>{tr(`Votre droite se trompe de ${euros(error)} en moyenne sur ces 14 logements. Sur la carte en dessous, chaque case est un réglage : plus elle est corail, plus la droite se trompe.`,
            `Your line is off by ${euros(error)} on average on these 14 apartments. On the map below, each cell is a setting: the more coral it is, the more the line is off.`)}</See>
        </Step>

        <Step title={tr("Et si l’ordinateur règle les boutons ?", "What if the computer sets the knobs?")}
          keep={tr("l’ordinateur trouve les boutons qui rendent l’erreur la plus petite sur les cas connus : ce sont les paramètres.", "the computer finds the knobs that make the error smallest on the known cases: those are the parameters.")}>
          <p>{tr("Les deux boutons se tiennent : changer la pente oblige à changer le départ. À la main, c’est un tâtonnement ; l’ordinateur le règle par un calcul.", "The two knobs depend on each other: changing the slope means changing the intercept. By hand it is trial and error; the computer sets them by a calculation.")}</p>
          <Do>
            <Choice question={SHOWN_Q} value={shown} options={SHOWN} onChange={setShown} />
          </Do>
          <See>{handReading({ error, best, shown, found })}</See>
        </Step>

        <Step title={tr("Plus de boutons, est-ce mieux ?", "Are more knobs better?")}
          keep={tr("ce que vous choisissez avant (la famille, le nombre de boutons) est un réglage ; ce que l’ordinateur trouve est un paramètre. Un réglage se juge sur des cas nouveaux.", "what you choose beforehand (the family, the number of knobs) is a setting; what the computer finds is a parameter. A setting is judged on new cases.")}>
          <p>{tr("Une droite n’est qu’une famille de règles. Une parabole en a trois boutons, une courbe souple huit. L’ordinateur règle les boutons de la famille que vous choisissez, sur les 14 logements vus. Comparez avec 300 logements nouveaux.",
            "A line is only one family of rules. A parabola has three knobs, a flexible curve eight. The computer sets the knobs of the family you choose, on the 14 apartments seen. Compare with 300 new apartments.")}</p>
          <Do><Choice question={FAMILY_Q} value={family} options={FAMILIES} onChange={setFamily} /></Do>
          <See>{familyReading({ degree: family, train: fit.train, fresh: fit.fresh, line: line1.fresh, noise: NOISE })} <span className="muted">({tr(`${knobCount(family)} bouton${family === 0 ? "" : "s"}`, `${knobCount(family)} knob${family === 0 ? "" : "s"}`)})</span></See>
        </Step>

        <Step title={tr("Et pour un logement jamais vu ?", "And for an apartment never seen?")}
          keep={tr(`une règle ne répond bien que près de ce qu’elle a vu (${range}). Plus loin, elle prolonge sans garantie.`, `a rule only answers well near what it has seen (${range}). Further out, it extends with no guarantee.`)}>
          <p>{tr(`Les logements vus vont de ${range}. Demandez un loyer pour 10 m², puis pour 190 m², avec la droite, puis avec la courbe à huit boutons.`, `The apartments seen run from ${range}. Ask for a rent at 10 m², then at 190 m², with the line, then with the eight-knob curve.`)}</p>
          <Do>
            <Slider question={SIZE_Q} value={size} output={`${size} m²`} {...PREDICT_RANGE} ends={["10 m²", "200 m²"]} onChange={setSize} />
            <Choice question={FAMILY_Q} value={predicted} options={FAMILIES} onChange={setPredicted} />
          </Do>
          <See>{predictReading({ degree: predicted, size, said: said.said, real: said.real })}</See>
        </Step>

        <Step title={tr("Que vaut la règle, face à ne rien faire ?", "What is the rule worth, against doing nothing?")}
          keep={tr("un modèle ne vaut que ce qu’il gagne sur la réponse la plus simple : toujours donner la moyenne.", "a model is only worth what it gains over the simplest answer: always give the average.")}>
          <p>{tr("La réponse la plus simple ne regarde rien : elle donne toujours le loyer moyen. Donnez à la règle la surface, puis le numéro de la rue, et voyez ce qu’elle gagne.", "The simplest answer looks at nothing: it always gives the average rent. Give the rule the area, then the street number, and see what it gains.")}</p>
          <Do>
            <Choice question={INPUT_Q} value={input} options={INPUTS} onChange={setInput} />
            <Choice question={FAMILY_Q} value={rule} options={RULES} onChange={setRule} />
          </Do>
          <See>{baselineReading({ input, fresh: gain.fresh, baseline: gain.baseline, train: gain.train })} <span className="muted">({percent(gain.fresh / gain.baseline)})</span></See>
          <div className="row-actions">
            <button type="button" className="btn" onClick={() => onGo("atelier")}>{tr("Tout régler dans l’atelier", "Set everything in the workshop")}</button>
          </div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr(`Une courbe à huit boutons se trompe de ${euros(eight.train)} sur les 14 logements vus. Faut-il s’en réjouir ?`, `An eight-knob curve is off by ${euros(eight.train)} on the 14 apartments seen. Is that good news?`),
          options: [tr("Oui, elle les a très bien appris", "Yes, it learned them very well"), tr("Non : ça ne dit rien du prochain logement", "No: it says nothing about the next apartment")], right: 1,
          why: tr(`Sur 300 logements nouveaux, elle se trompe de ${euros(eight.fresh)}, contre ${euros(line1.fresh)} pour la droite. Avec assez de boutons, on colle aux cas vus, et au hasard qu’ils contiennent.`,
            `On 300 new apartments, it is off by ${euros(eight.fresh)}, against ${euros(line1.fresh)} for the line. With enough knobs, you fit the cases seen, and the chance they contain.`),
        },
        {
          question: tr("La pente de la droite est…", "The slope of the line is…"),
          options: [tr("un paramètre, trouvé par l’ordinateur", "a parameter, found by the computer"), tr("un réglage, choisi par vous", "a setting, chosen by you")], right: 0,
          why: tr("La pente et le départ sont trouvés en rendant l’erreur petite sur les cas connus. Choisir une droite plutôt qu’une parabole, voilà un réglage.", "The slope and the intercept are found by making the error small on the known cases. Choosing a line rather than a parabola is a setting."),
        },
        {
          question: tr(`Une règle qui regarde le numéro de la rue se trompe de ${euros(street.fresh)} sur des logements nouveaux. La moyenne, de ${euros(street.baseline)}. La règle…`, `A rule that looks at the street number is off by ${euros(street.fresh)} on new apartments. The average, by ${euros(street.baseline)}. The rule…`),
          options: [tr("a trouvé quelque chose d’utile", "found something useful"), tr("n’a rien appris de plus que la moyenne", "learned nothing beyond the average")], right: 1,
          why: tr("Elle ne gagne rien sur la réponse la plus simple : le numéro de la rue ne dit rien du loyer. Une règle sans gain n’est pas un modèle utile.", "It gains nothing over the simplest answer: the street number says nothing about the rent. A rule with no gain is not a useful model."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Un modèle est une règle qui transforme ce que l’on sait (la surface) en une réponse (le loyer), avec des boutons : les paramètres.", "A model is a rule that turns what you know (the area) into an answer (the rent), with knobs: the parameters.")}</li>
          <li>{tr("Les boutons se trouvent en rendant l’erreur petite sur des cas connus. Ce que l’on choisit avant, la famille et le nombre de boutons, est un réglage : il se juge sur des cas nouveaux.", "The knobs are found by making the error small on known cases. What you choose beforehand, the family and the number of knobs, is a setting: it is judged on new cases.")}</li>
          <li>{tr("Une règle ne répond bien que près de ce qu’elle a vu, et ne vaut que ce qu’elle gagne sur la réponse la plus simple.", "A rule only answers well near what it has seen, and is only worth what it gains over the simplest answer.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("La formule en direct, les quatre familles côte à côte, et les tableaux de comparaison", "The formula live, the four families side by side, and the comparison tables")}</summary>
          <Deeper />
        </details>
      </div>
    </>
  );
}

