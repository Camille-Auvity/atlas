import type { JSX } from "react";
import { DesignTable, NeighbourhoodPrices, RareStrip } from "../../components/lab/encodingCharts";
import { Legend } from "../../components/lab/lossCharts";
import { PairBars } from "../../components/lab/PairBars";
import { CORAL, MINT, SKY } from "../../components/lab/view";
import { hood, type EncodingChallenge, type EncodingKnobs } from "../../lib/challenges/encoding";
import { CATEGORIES, DRAWS, RARE, rareEstimates, SALES, targetEncoded, trial, UNSEEN, unseenTrial, type Handling, type Order, type Scheme, type TargetScheme } from "../../lib/demos/encoding";
import { tr } from "../../lib/i18n";
import { k } from "./settings";

export function Prices({ scheme, order }: { scheme: Scheme; order: Order }): JSX.Element {
  const result = trial(scheme, order);
  return (
    <>
      <p className="hint">
        {scheme === "codes"
          ? tr("Chaque quartier est écrit par un nombre, sous son nom : le modèle trace une droite sur ces nombres. Points : les ventes d’entraînement.",
            "Each neighborhood is written as a number, under its name: the model draws a line on these numbers. Dots: the training sales.")
          : tr("Chaque quartier a sa colonne : le modèle peut donner à chacun son prix. Points : les ventes d’entraînement.",
            "Each neighborhood has its own column: the model can give each its own price. Dots: the training sales.")}
      </p>
      <NeighbourhoodPrices result={result} scheme={scheme} order={order} label={tr("Les prix des ventes de chaque quartier, et ce que le modèle en dit", "The sale prices of each neighborhood, and what the model says about them")} />
      <Legend entries={[[SKY, tr("ventes d’entraînement", "training sales")], [MINT, tr("prix moyen réel du quartier", "true mean price of the neighborhood")], [CORAL, tr("ce que dit le modèle", "what the model says")]]} />
    </>
  );
}

export function Unseen({ handling }: { handling: Handling }): JSX.Element {
  const found = unseenTrial(handling);
  return (
    <>
      <p className="hint">{tr(`« ${CATEGORIES[UNSEEN]} » n’a aucune vente d’entraînement : le modèle la lit avec ce qu’il sait des autres. Barres : le prix qu’il annonce, puis le prix réel.`,
        `“${hood(CATEGORIES[UNSEEN])}” has no training sale: the model reads it with what it knows of the others. Bars: the price it announces, then the true price.`)}</p>
      <PairBars label={tr(`Le prix annoncé pour ${CATEGORIES[UNSEEN]}, puis le prix réel`, `The price announced for ${hood(CATEGORIES[UNSEEN])}, then the true price`)}
        names={[tr("annoncé", "announced"), tr("réel", "true")]} most={700}
        rows={[[hood(CATEGORIES[UNSEEN]), found.said, found.truth]]} format={k} />
    </>
  );
}

export function Leak({ target, pull }: { target: TargetScheme; pull: number }): JSX.Element {
  const found = targetEncoded(target, pull);
  return (
    <>
      <p className="hint">{tr(`Erreur sur ${SALES.test.length} ventes nouvelles et sur les ${SALES.train.length} d’entraînement. Plus la barre est courte, mieux c’est.`,
        `Error on ${SALES.test.length} new sales and on the ${SALES.train.length} training ones. The shorter the bar, the better.`)}</p>
      <PairBars label={tr("L’erreur du modèle et celle d’une réponse constante", "The model’s error and that of a constant answer")} names={[tr("modèle", "model"), tr("constante", "constant")]} most={70}
        rows={[[tr("sur les ventes d’entraînement", "on the training sales"), found.train, found.baseline], [tr("sur des ventes nouvelles", "on new sales"), found.test, found.baseline]]} format={k} />
    </>
  );
}

export function Challenged({ challenge, knobs }: { challenge: EncodingChallenge; knobs: EncodingKnobs }): JSX.Element {
  if (challenge.id === "order") return <Prices scheme={knobs.scheme} order={knobs.order} />;
  if (challenge.id === "stranger") return <Unseen handling={knobs.handling} />;
  return <Leak target={knobs.target} pull={knobs.pull} />;
}

export function Design({ scheme, order, move }: { scheme: Scheme; order: Order; move: number }): JSX.Element {
  return (
    <>
      <p className="hint">{tr("Les six quartiers tels que le modèle les reçoit : une ligne par quartier, une colonne par nombre, puis les coefficients qu’il a trouvés.", "The six neighborhoods as the model receives them: one row per neighborhood, one column per number, then the coefficients it found.")}</p>
      <DesignTable result={trial(scheme, order)} scheme={scheme} order={order} move={move} label={tr("Les colonnes de chaque quartier et les coefficients ajustés", "The columns of each neighborhood and the fitted coefficients")} />
    </>
  );
}

export function Rare({ sales, pull }: { sales: number; pull: number }): JSX.Element {
  const r = rareEstimates(sales, pull);
  return (
    <>
      <p className="hint">{tr(`Chaque point est l’estimation du prix de « ${CATEGORIES[RARE]} » faite sur d’autres ventes : ${DRAWS} tirages. Trait vert : le prix réel. Triangle : la moyenne des tirages.`,
        `Each dot is the estimate of the price of “${hood(CATEGORIES[RARE])}” made on other sales: ${DRAWS} draws. Green line: the true price. Triangle: the mean of the draws.`)}</p>
      <RareStrip estimates={r.estimates} label={tr(`Les ${DRAWS} estimations du prix de ${CATEGORIES[RARE]}, autour de son prix réel`, `The ${DRAWS} estimates of the price of ${hood(CATEGORIES[RARE])}, around its true price`)} />
    </>
  );
}
