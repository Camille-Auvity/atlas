import type { JSX } from "react";
import { Legend } from "../../components/lab/lossCharts";
import { PairBars } from "../../components/lab/PairBars";
import { ColumnStrip, SeenRatios } from "../../components/lab/scaleCharts";
import { AMBER, CORAL, MINT, MUTED, SKY } from "../../components/lab/view";
import { ARRIVING, EXTREME, RISE, type ScalingChallenge, type ScalingKnobs } from "../../lib/challenges/scaling";
import { batch, column, methods, TEST, TYPICAL, type Source, type Unit, type Writing } from "../../lib/demos/scaling";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { counted, euros, grouped, METHODS, percent, recipe, WRITTEN_AS } from "./settings";

export function Incomes({ writing, extreme }: { writing: Writing; extreme: number }): JSX.Element {
  const written = column(writing, extreme);
  return (
    <>
      <p className="hint">{recipe(writing, extreme)}</p>
      <ColumnStrip written={written} name={(v) => (writing === "raw" ? euros(v) : num(v, 2))}
        label={tr(`Les revenus des ${written.values.length} clients, ${WRITTEN_AS[writing]}, du plus bas au plus haut`, `The incomes of the ${written.values.length} clients, ${WRITTEN_AS[writing]}, from lowest to highest`)} />
      <Legend entries={[
        [SKY, "clients"], [MINT, tr("les 9 sur 10 du milieu", "the middle 9 in 10")], [AMBER, tr(`un revenu de ${euros(TYPICAL)}`, `an income of ${euros(TYPICAL)}`)],
        ...(extreme ? [[CORAL, tr("le client hors norme", "the outlier client")] as [string, string]] : []),
      ]} />
    </>
  );
}

export function Arrivals({ rise, n, source }: { rise: number; n: number; source: Source }): JSX.Element {
  return (
    <>
      <p className="hint">{counted(n, source)}</p>
      <SeenRatios batch={batch(rise, n, source)} label={tr("Le taux d’endettement des clients de l’entraînement, puis des nouveaux, tels que le modèle les lit", "The debt ratio of the training clients, then of the new ones, as the model reads them")} />
      <Legend entries={[[MUTED, tr("entraînement", "training")], [AMBER, tr("nouveaux clients", "new clients")]]} />
    </>
  );
}

export function Weights({ unit, standard }: { unit: Unit; standard: boolean }): JSX.Element {
  const found = methods(unit, standard);
  return (
    <>
      <p className="hint">{tr("Ce qu’ajoute au risque de défaut un changement de chaque colonne, selon la droite. Barres : la taille de l’effet.", "What a change in each column adds to the risk of default, according to the line. Bars: the size of the effect.")}</p>
      <PairBars label={tr("Les poids avec et sans pénalité", "The weights with and without the penalty")} names={[tr("avec pénalité", "with penalty"), tr("sans", "without")]} most={0.25}
        rows={[[tr("10 000 € de revenu en plus", "€10,000 more income"), found.ridge[0], found.ols[0]], [tr("10 points d’endettement en plus", "10 more points of debt ratio"), found.ridge[1], found.ols[1]]]}
        format={(v) => `${v < 0 ? "−" : "+"}${num(Math.abs(v) * 100, 1)} pt`} />
    </>
  );
}

export function Challenged({ challenge, knobs }: { challenge: ScalingChallenge; knobs: ScalingKnobs }): JSX.Element {
  if (challenge.id === "far") return <Incomes writing={knobs.writing} extreme={EXTREME} />;
  if (challenge.id === "unit") return <Weights unit={knobs.unit} standard={knobs.standard} />;
  return <Arrivals rise={RISE} n={ARRIVING} source={knobs.source} />;
}


/** The error of the four methods with the income written in this unit, against the same methods on standardized columns. */
export function Sensitivity({ unit, standard }: { unit: Unit; standard: boolean }): JSX.Element {
  const found = methods(unit, standard);
  const reference = methods(unit, true);
  return (
    <>
      <p className="hint">{tr(<>Part des {grouped(TEST.length)} clients de test mal prévus. Plus la barre est courte, mieux c’est.</>, <>Share of the {grouped(TEST.length)} test clients predicted wrongly. The shorter the bar, the better.</>)}</p>
      <PairBars label={tr("Les erreurs des quatre méthodes, ici et sur colonnes standardisées", "The errors of the four methods, here and on standardized columns")} names={[tr("ici", "here"), tr("standardisé", "standardized")]} most={0.35}
        rows={METHODS.map(([method, name]) => [name, found.errors[method], reference.errors[method]])} format={percent} />
    </>
  );
}
