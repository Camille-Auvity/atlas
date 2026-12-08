import { shortStory, type Kind } from "../../lib/challenges/regimes";
import { duration, type Params } from "../../lib/demos/regimes";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { returnReading } from "../../lib/readings";

export const KINDS: [Kind, string][] = [["model", tr("simulées par le modèle", "simulated by the model")], ["fat", tr("un seul régime, queues épaisses", "a single regime, fat tails")], ["short", tr("dix ans seulement", "only ten years")]];
export const KIND_QUESTION = tr("Quelles données ?", "Which data?");
export const RETURN_QUESTION = tr("Quel rendement ce mois-ci ?", "What return this month?");
export const STAY_QUESTION = tr("Quelle chance de rester agité ?", "How likely to stay turbulent?");
export const HINDSIGHT_QUESTION = tr("Montrer les probabilités lissées ?", "Show the smoothed probabilities?");
export const HINDSIGHT_OPTIONS: [boolean, string][] = [[true, tr("montrer", "show")], [false, tr("cacher", "hide")]];

/** A percentage as the language writes it: a space before the sign in French, none in English. */
export const pc = (v: number | string) => tr(`${v} %`, `${v}%`);

export const when = (t: number) => tr(`année ${Math.floor(t / 12)}, mois ${(t % 12) + 1}`, `year ${Math.floor(t / 12)}, month ${(t % 12) + 1}`);

/** What the data are, when they are not the ordinary two regimes. */
export function mixReading(kind: Kind, estimate: Params, alone: number): string {
  return kind === "fat"
    ? tr(`Un seul régime, mais des queues épaisses : le modèle en « trouve » deux, d’écarts-types ${num(estimate.sigma[0], 1)} % et ${num(estimate.sigma[1], 1)} %, le second ne durant que ${num(duration(estimate.stay[1]), 1)} mois en moyenne. Le nombre de régimes est une hypothèse, pas une découverte.`,
      `A single regime, but fat tails: the model “finds” two, with standard deviations of ${num(estimate.sigma[0], 1)}% and ${num(estimate.sigma[1], 1)}%, the second lasting only ${num(duration(estimate.stay[1]), 1)} months on average. The number of regimes is an assumption, not a discovery.`)
    : kind === "short"
      ? shortStory(estimate)
      : returnReading(alone);
}
