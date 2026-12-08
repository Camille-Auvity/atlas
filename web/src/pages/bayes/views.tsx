import type { JSX } from "react";
import { BellChart, EvidenceChart, ReliabilityChart } from "../../components/lab/bayesCharts";
import { NeighbourChart } from "../../components/lab/knnCharts";
import { AMBER, CORAL, SKY, TEXT } from "../../components/lab/view";
import { bayesRun, HEADLINE, TRAINING, type BayesChallenge, type BayesKnobs } from "../../lib/challenges/bayes";
import { BORROWERS } from "../../lib/challenges/knn";
import { type Verdict, WORDS_PER_HEADLINE } from "../../lib/demos/bayes";
import { tr } from "../../lib/i18n";
import { BELL_CELLS, BELLS, headline, NAMES } from "./settings";

export function Reliability({ bins }: { bins: Parameters<typeof ReliabilityChart>[0]["bins"] }): JSX.Element {
  return (
    <>
      <ReliabilityChart bins={bins} />
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr("un groupe de clients, aussi gros que son effectif", "a group of clients, as large as its size")}</b></span>
        <span><i style={{ background: AMBER }} /><b>{tr("l’écart avec la promesse, la diagonale en pointillés", "the gap from the promise, the dashed diagonal")}</b></span>
      </div>
    </>
  );
}

/** What each word of a headline does to the odds of bad news. */
export function Words({ words, verdict }: { words: number[]; verdict: Verdict }): JSX.Element {
  return (
    <>
      <EvidenceChart words={headline(words)} verdict={verdict} />
      <p className="muted small-text">{tr(`Appris sur ${TRAINING.length} titres simulés de ${WORDS_PER_HEADLINE} mots. Chaque barre multiplie (×) ou divise (÷) la cote d’une mauvaise nouvelle, le rapport entre ses chances et celles d’une bonne.`,
        `Learned from ${TRAINING.length} simulated headlines of ${WORDS_PER_HEADLINE} words. Each bar multiplies (×) or divides (÷) the odds of bad news, the ratio between its chances and those of good news.`)}</p>
    </>
  );
}

/** The clients, the answer of the bell curves everywhere, and the two bell curves of each column. */
export function Bells({ client, onSelect }: { client: [number, number]; onSelect: (client: [number, number]) => void }): JSX.Element {
  return (
    <>
      <NeighbourChart rows={BORROWERS.train} cells={BELL_CELLS} client={client} onSelect={onSelect}
        label={tr("Les clients, la réponse des cloches partout, et le nouveau client", "The clients, the bell curves’ answer everywhere, and the new client")} />
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr("défaut, ou zone où le modèle dit « défaut »", "default, or area where the model says “default”")}</b></span>
        <span><i style={{ background: SKY }} /><b>{tr("sans défaut", "no default")}</b></span>
        <span><i style={{ background: TEXT }} /><b>{tr("le losange : le nouveau client", "the diamond: the new client")}</b></span>
      </div>
      {NAMES.map((name, j) => <BellChart key={name} feature={name} bells={[BELLS.classes[0][j], BELLS.classes[1][j]]} value={client[j]} />)}
      <p className="muted small-text">{tr(`${BORROWERS.train.length} anciens clients simulés. Pour chaque colonne et chaque classe, une loi normale avec la moyenne et l’écart-type observés. Les clients sans défaut entourent les autres : une seule cloche les décrit mal, et les plus proches voisins font mieux ici.`,
        `${BORROWERS.train.length} simulated past clients. For each column and each class, a normal distribution with the observed mean and standard deviation. The clients with no default surround the others: a single bell curve describes them badly, and nearest neighbors do better here.`)}</p>
    </>
  );
}

/** The chart of a challenge: the weights of the headline's words, or what was announced against what happened. */
export function Challenged({ challenge, knobs }: { challenge: BayesChallenge; knobs: BayesKnobs }): JSX.Element {
  const run = bayesRun(challenge.id, knobs);
  if (run.kind === "words") return <EvidenceChart words={headline(HEADLINE)} verdict={run.verdict} />;
  return <Reliability bins={run.bins} />;
}
