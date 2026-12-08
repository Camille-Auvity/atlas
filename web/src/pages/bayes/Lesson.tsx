import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Slider } from "../../components/lab/Controls";
import { bayesRun, HEADLINE, RARE, repeated, TRAINING, wordName, type ReliabilityRun } from "../../lib/challenges/bayes";
import { badness, fitWords, gaussianProbability, VOCABULARY } from "../../lib/demos/bayes";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { bellsReading, repeatReading, wordsReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import {
  ALPHA_ENDS, ALPHA_Q, BELLS, BELLS_ERROR, FIRST_CLIENT, FIRST_WORDS, headline, NEIGHBOURS, NEIGHBOURS_ERROR, percent, PRIOR_ENDS, PRIOR_Q, RATIOS_Q, SMOOTHING, WORDS_GROUP, WORDS_Q, X1_Q, X2_Q,
} from "./settings";
import { Bells, Reliability, Words } from "./views";

const BASE = { alpha: 0, columns: 12, prior: 0.5 };
const COLUMNS = 12;
const REVEALED = headline(HEADLINE);

/** The lesson of naive Bayes: weighing words from a prior, smoothing, bell curves, repeated clues, the prior of the population. */
export function BayesLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [words, setWords] = useState(FIRST_WORDS);
  const [alpha, setAlpha] = useState(SMOOTHING);
  const [client, setClient] = useState<[number, number]>(FIRST_CLIENT);
  const [columns, setColumns] = useState(1);
  const [prior, setPrior] = useState(0.5);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));
  const toggle = (w: number) => setWords((chosen) => (chosen.includes(w) ? chosen.filter((v) => v !== w) : [...chosen, w]));

  // Every answer below is read from the simulated headlines and clients, not written down.
  const model = useMemo(() => fitWords(TRAINING, SMOOTHING), []);
  const verdict = badness(model, words);
  const first = badness(model, FIRST_WORDS).p;
  const rightWords = first < 0.4 ? 0 : first < 0.8 ? 1 : 2;

  const smooth = useMemo(() => fitWords(TRAINING, alpha), [alpha]);
  const headlineVerdict = badness(smooth, HEADLINE);
  const bare = fitWords(TRAINING, 0);
  const threeWords = badness(bare, HEADLINE.slice(0, 3)).p;
  const withNew = badness(bare, HEADLINE).p;
  const smoothed = badness(model, HEADLINE).p;
  const rightSmooth = withNew < 0.01 ? 2 : withNew < 0.4 ? 1 : 0;

  const share = gaussianProbability(BELLS, client);
  const firstShare = gaussianProbability(BELLS, FIRST_CLIENT);
  const rightBells = BELLS_ERROR > NEIGHBOURS_ERROR * 1.15 ? 2 : BELLS_ERROR < NEIGHBOURS_ERROR * 0.87 ? 0 : 1;

  const single = repeated(1);
  const crowd = repeated(COLUMNS);
  const run = repeated(columns);
  const rightGap = crowd.gap < 0.05 ? 0 : crowd.gap < 0.1 ? 1 : 2;

  const rare = bayesRun("prior", { ...BASE, prior: 0.5 }) as ReliabilityRun;
  const matched = bayesRun("prior", { ...BASE, prior: rare.share }) as ReliabilityRun;
  const chosen = bayesRun("prior", { ...BASE, prior }) as ReliabilityRun;
  const rightPrior = rare.mean < 0.1 ? 0 : rare.mean < 0.25 ? 1 : 2;

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("a priori", "prior")} <b>{percent(model.prior, 0)}</b></span>
          <span>{tr("mots lus", "words read")} <b>{words.length}</b></span>
          <span>{tr("mauvaise nouvelle", "bad news")} <b>{percent(verdict.p, 0)}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>α <b>{num(alpha, 1)}</b></span>
          <span>{tr("mauvaise nouvelle", "bad news")} <b>{percent(headlineVerdict.p, 0)}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("défaut estimé", "estimated default")} <b>{percent(share, 0)}</b></span>
          <span>{tr("erreur des cloches", "error of the bells")} <b>{percent(BELLS_ERROR)}</b></span>
          <span>{tr(`erreur des ${NEIGHBOURS} voisins`, `error of the ${NEIGHBOURS} neighbors`)} <b>{percent(NEIGHBOURS_ERROR)}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("ratios", "ratios")} <b>{columns}</b></span>
          <span>{tr("écart annoncé / observé", "gap announced / observed")} <b>{num(run.gap * 100, 1)} {tr("points", "points")}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("a priori annoncé", "prior told")} <b>{percent(prior, 0)}</b></span>
        <span>{tr("risque moyen annoncé", "mean risk announced")} <b>{percent(chosen.mean)}</b></span>
        <span>{tr("part réelle de défauts", "real share of defaults")} <b>{percent(chosen.share)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Words words={words} verdict={verdict} />}
      {active === 1 && <Words words={HEADLINE} verdict={headlineVerdict} />}
      {active === 2 && <Bells client={client} onSelect={setClient} />}
      {active === 3 && <Reliability bins={run.bins} />}
      {active === 4 && <Reliability bins={chosen.bins} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Partir de l’a priori, laisser chaque mot peser", "Starting from the prior, letting each word weigh in")}
          keep={guessed.words ? tr("Bayes naïf part de l’a priori, puis chaque indice multiplie la cote d’un côté ou de l’autre : les facteurs de chaque mot s’appliquent comme s’ils étaient indépendants.", "naive Bayes starts from the prior, then each clue multiplies the odds one way or the other: the factors of each word apply as if they were independent.") : undefined}>
          <p>{tr(`Avant de lire un titre, on sait que ${percent(model.prior, 0)} des titres annoncent une mauvaise nouvelle : c’est l’a priori. Chaque mot fait ensuite pencher la balance : une barre ×, il pousse vers la mauvaise nouvelle ; une barre ÷, vers la bonne.`,
            `Before reading a headline, we know that ${percent(model.prior, 0)} of headlines announce bad news: that is the prior. Each word then tips the scale: a × bar pushes toward bad news; a ÷ bar, toward good news.`)}</p>
          <Quiz question={tr(`Un titre contient « ${wordName(FIRST_WORDS[0])} », « ${wordName(FIRST_WORDS[1])} » et « ${wordName(FIRST_WORDS[2])} ». L’a priori est de ${percent(model.prior, 0)}. Sa probabilité de mauvaise nouvelle sera…`,
            `A headline contains “${wordName(FIRST_WORDS[0])}”, “${wordName(FIRST_WORDS[1])}” and “${wordName(FIRST_WORDS[2])}”. The prior is ${percent(model.prior, 0)}. Its probability of bad news will be…`)}
            options={[tr("sous 40 %", "under 40%"), tr("entre 40 et 80 %", "between 40 and 80%"), tr("plus de 80 %", "more than 80%")]}
            right={rightWords}
            onAnswer={() => { guess("words"); setWords(FIRST_WORDS); }}
            why={tr(`${percent(first, 0)} : « ${wordName(7)} » et « ${wordName(8)} » poussent fort vers la mauvaise nouvelle, « ${wordName(1)} » repousse un peu : ils ne s’annulent pas.`,
              `${percent(first, 0)}: “${wordName(7)}” and “${wordName(8)}” push hard toward bad news, “${wordName(1)}” pushes back a little: they do not cancel out.`)} />
          <Do>
            <div className="control-block">
              <span className="slider-label">{WORDS_Q}</span>
              <div className="chips" role="group" aria-label={WORDS_GROUP}>
                {VOCABULARY.map((word, w) => <button key={word} type="button" aria-pressed={words.includes(w)} onClick={() => toggle(w)}>{wordName(w)}</button>)}
              </div>
            </div>
          </Do>
          <See>{tr(`${words.length} mot${words.length > 1 ? "s" : ""} lu${words.length > 1 ? "s" : ""} : ${percent(verdict.p, 0)} de mauvaise nouvelle. ${wordsReading({ words: words.length, p: verdict.p })}`,
            `${words.length} word${words.length === 1 ? "" : "s"} read: ${percent(verdict.p, 0)} bad news. ${wordsReading({ words: words.length, p: verdict.p })}`)}</See>
        </Step>

        <Step title={tr("Un mot jamais vu annule tout : le lissage", "A word never seen cancels everything: smoothing")}
          keep={guessed.smooth ? tr("un comptage nul annule tout : on ajoute α à chaque comptage, c’est le lissage de Laplace.", "a zero count cancels everything: we add α to each count, this is Laplace smoothing.") : undefined}>
          <p>{tr("Le modèle multiplie des probabilités. Si un mot n’est jamais apparu dans une classe d’entraînement, sa probabilité y vaut 0, et le produit entier devient 0, quoi que disent les autres mots. La parade : ajouter un petit comptage α à chaque mot.",
            "The model multiplies probabilities. If a word never appeared in a training class, its probability there is 0, and the whole product becomes 0, whatever the other words say. The remedy: add a small count α to each word.")}</p>
          <Quiz question={tr(`« ${REVEALED.slice(0, 3).join(", ")} » annoncent ${percent(threeWords, 0)} de mauvaise nouvelle. On ajoute « ${REVEALED[3]} », qui n’est jamais apparu dans une mauvaise nouvelle d’entraînement. Sans lissage (α = 0), la probabilité sera…`,
            `“${REVEALED.slice(0, 3).join(", ")}” announce ${percent(threeWords, 0)} bad news. We add “${REVEALED[3]}”, which never appeared in bad news in training. Without smoothing (α = 0), the probability will be…`)}
            options={[tr("toujours proche de ce niveau", "still close to that level"), tr("autour de 50 %", "around 50%"), tr("0 %", "0%")]}
            right={rightSmooth}
            onAnswer={() => { guess("smooth"); setAlpha(0); }}
            why={tr(`${percent(withNew, 0)} : un seul comptage nul annule les trois autres mots. Avec α = ${num(SMOOTHING, 0)}, le même titre revient à ${percent(smoothed, 0)}.`,
              `${percent(withNew, 0)}: a single zero count cancels the other three words. With α = ${num(SMOOTHING, 0)}, the same headline comes back to ${percent(smoothed, 0)}.`)} />
          <Do><Slider question={ALPHA_Q} value={alpha} output={num(alpha, 1)} min={0} max={5} step={0.5} ends={ALPHA_ENDS} onChange={setAlpha} /></Do>
          <See>{tr(`α = ${num(alpha, 1)} : « ${REVEALED.join(", ")} » donne ${percent(headlineVerdict.p, 0)} de mauvaise nouvelle. ${alpha === 0 ? "Un comptage nul annule tout : le mot jamais vu décide seul." : "Le mot jamais vu pèse encore contre, mais ne décide plus seul."}`,
            `α = ${num(alpha, 1)}: “${REVEALED.join(", ")}” gives ${percent(headlineVerdict.p, 0)} bad news. ${alpha === 0 ? "A zero count cancels everything: the word never seen decides alone." : "The word never seen still counts against it, but no longer decides alone."}`)}</See>
        </Step>

        <Step title={tr("Des mesures plutôt que des mots : une cloche par classe", "Measurements instead of words: one bell curve per class")}
          keep={guessed.bells ? tr("pour des mesures continues, on résume chaque classe par une cloche par colonne ; cela décrit mal une classe qui en entoure une autre.", "for continuous measurements, we sum up each class by one bell curve per column; this describes badly a class that surrounds another.") : undefined}>
          <p>{tr("Pour des mesures plutôt que des mots, Bayes naïf résume chaque classe par une cloche sur chaque colonne, avec la moyenne et l’écart-type observés. Les mêmes clients que pour les plus proches voisins : ici, les clients sans défaut entourent les autres.",
            "For measurements rather than words, naive Bayes sums up each class by a bell curve on each column, with the observed mean and standard deviation. The same clients as for nearest neighbors: here, the clients with no default surround the others.")}</p>
          <Quiz question={tr(`Les ${NEIGHBOURS} plus proches voisins se trompent sur ${percent(NEIGHBOURS_ERROR)} des nouveaux clients. Avec une cloche par classe et par colonne, Bayes naïf se trompera…`,
            `The ${NEIGHBOURS} nearest neighbors are wrong on ${percent(NEIGHBOURS_ERROR)} of new clients. With one bell curve per class and per column, naive Bayes will be wrong…`)}
            options={[tr("moins souvent", "less often"), tr("à peu près autant", "about as often"), tr("plus souvent", "more often")]}
            right={rightBells}
            onAnswer={() => { guess("bells"); setClient(FIRST_CLIENT); }}
            why={tr(`${percent(BELLS_ERROR)} : une seule cloche décrit mal les clients sans défaut, qui entourent les autres. Pour le client en (${num(FIRST_CLIENT[0], 2)} ; ${num(FIRST_CLIENT[1], 2)}), le modèle hésite : ${percent(firstShare, 0)} de défaut.`,
              `${percent(BELLS_ERROR)}: a single bell curve describes badly the clients with no default, who surround the others. For the client at (${num(FIRST_CLIENT[0], 2)}, ${num(FIRST_CLIENT[1], 2)}), the model hesitates: ${percent(firstShare, 0)} default.`)} />
          <Do>
            <Slider question={X1_Q} value={client[0]} output={num(client[0], 2)} min={0} max={1} step={0.01} onChange={(next) => setClient([next, client[1]])} />
            <Slider question={X2_Q} value={client[1]} output={num(client[1], 2)} min={0} max={1} step={0.01} onChange={(next) => setClient([client[0], next])} />
          </Do>
          <See>{tr(`Client en (${num(client[0], 2)} ; ${num(client[1], 2)}) : ${percent(share, 0)} de défaut estimé. ${bellsReading({ p: share })}`,
            `Client at (${num(client[0], 2)}, ${num(client[1], 2)}): ${percent(share, 0)} estimated default. ${bellsReading({ p: share })}`)}</See>
        </Step>

        <Step title={tr("Le prix de la naïveté : le même indice compté plusieurs fois", "The price of naivety: the same clue counted several times")}
          keep={guessed.copies ? tr("des indices redondants sont comptés plusieurs fois : le classement résiste souvent, les probabilités beaucoup moins.", "redundant clues are counted several times: the ranking often holds up, the probabilities much less.") : undefined}>
          <p>{tr(`Plusieurs ratios financiers mesurent la même fragilité. Bayes naïf les croit indépendants et compte l’indice autant de fois : le modèle devient trop sûr de lui. Le graphique compare ce qu’il annonce, en abscisse, à ce qui arrive, en ordonnée : sur la diagonale, il tient parole.`,
            `Several financial ratios measure the same weakness. Naive Bayes believes them independent and counts the clue as many times: the model becomes overconfident. The chart compares what it announces, on the x axis, with what happens, on the y axis: on the diagonal, it keeps its word.`)}</p>
          <Quiz question={tr(`Avec un seul ratio, l’écart entre la probabilité annoncée et la fréquence observée est de ${num(single.gap * 100, 1)} points. Avec ${COLUMNS} ratios qui mesurent la même fragilité, il sera…`,
            `With a single ratio, the gap between the announced probability and the observed frequency is ${num(single.gap * 100, 1)} points. With ${COLUMNS} ratios that measure the same weakness, it will be…`)}
            options={[tr("à peu près le même", "about the same"), tr("de 5 à 10 points", "5 to 10 points"), tr("de plus de 10 points", "more than 10 points")]}
            right={rightGap}
            onAnswer={() => { guess("copies"); setColumns(COLUMNS); }}
            why={tr(`${num(crowd.gap * 100, 1)} points, et ${percent(crowd.sure, 0)} des clients annoncés à plus de 99 % ou moins de 1 %. Pourtant le classement ne se dégrade presque pas : ${percent(crowd.error)} d’erreur, contre ${percent(single.error)}.`,
              `${num(crowd.gap * 100, 1)} points, and ${percent(crowd.sure, 0)} of clients announced above 99% or below 1%. Yet the ranking hardly degrades: ${percent(crowd.error)} error, against ${percent(single.error)}.`)} />
          <Do><Slider question={RATIOS_Q} value={columns} output={String(columns)} min={1} max={COLUMNS} ends={[tr("un seul", "just one"), String(COLUMNS)]} onChange={setColumns} /></Do>
          <See>{tr(`${columns} ratio${columns > 1 ? "s" : ""} : écart de ${num(run.gap * 100, 1)} points, ${percent(run.error)} de nouveaux clients mal classés. ${repeatReading({ columns, gap: run.gap })}`,
            `${columns} ratio${columns === 1 ? "" : "s"}: gap of ${num(run.gap * 100, 1)} points, ${percent(run.error)} of new clients misclassified. ${repeatReading({ columns, gap: run.gap })}`)}</See>
        </Step>

        <Step title={tr("L’a priori doit être celui de la population", "The prior must be that of the population")}
          keep={guessed.prior ? tr("un modèle entraîné sur des classes rééquilibrées garde l’a priori de l’échantillon : remplacez-le par la part réelle de la population visée.", "a model trained on rebalanced classes keeps the sample’s prior: replace it with the real share of the target population.") : undefined}>
          <p>{tr(`Pour apprendre d’une classe rare, on rééquilibre souvent l’échantillon : autant de défauts que de bons clients. Le modèle croit alors que la moitié des clients font défaut. Seuls ${percent(rare.share)} le font dans la population.`,
            `To learn from a rare class, we often rebalance the sample: as many defaults as good clients. The model then believes half the clients default. Only ${percent(rare.share)} do in the population.`)}</p>
          <Quiz question={tr(`Le modèle est entraîné sur autant de défauts que de bons clients, alors que ${percent(rare.share)} des ${RARE.test.length} clients font défaut. Le risque moyen qu’il annonce sera…`,
            `The model is trained on as many defaults as good clients, while ${percent(rare.share)} of the ${RARE.test.length} clients default. The mean risk it announces will be…`)}
            options={[tr("à peu près 5 %", "about 5%"), tr("autour de 15 %", "around 15%"), tr("plus de 25 %", "more than 25%")]}
            right={rightPrior}
            onAnswer={() => { guess("prior"); setPrior(0.5); }}
            why={tr(`${percent(rare.mean)} en moyenne : il refuse ${rare.flagged} clients, dont ${rare.caught} seulement sont de vrais défauts. Avec l’a priori réel de ${percent(rare.share, 0)}, il annonce ${percent(matched.mean)} et ne refuse que ${matched.flagged} clients.`,
              `${percent(rare.mean)} on average: it refuses ${rare.flagged} clients, of whom only ${rare.caught} are real defaults. With the real prior of ${percent(rare.share, 0)}, it announces ${percent(matched.mean)} and refuses only ${matched.flagged} clients.`)} />
          <Do><Slider question={PRIOR_Q} value={prior} output={percent(prior, 0)} min={0.01} max={0.5} step={0.01} ends={PRIOR_ENDS} onChange={setPrior} /></Do>
          <See>{tr(`A priori de ${percent(prior, 0)} : risque moyen annoncé de ${percent(chosen.mean)}, pour ${percent(chosen.share)} de défauts réels ; ${chosen.flagged} clients refusés, dont ${chosen.caught} vrais défauts.`,
            `Prior of ${percent(prior, 0)}: mean risk announced of ${percent(chosen.mean)}, for ${percent(chosen.share)} real defaults; ${chosen.flagged} clients refused, of whom ${chosen.caught} real defaults.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Un mot est absent des mauvaises nouvelles d’entraînement. Sans lissage, un titre qui le contient aura une probabilité de mauvaise nouvelle…", "A word is absent from the bad news of the training set. Without smoothing, a headline that contains it will get a probability of bad news…"),
          options: [tr("un peu plus basse", "a little lower"), tr("nulle, quels que soient les autres mots", "zero, whatever the other words")], right: withNew < 0.01 ? 1 : 0,
          why: tr(`Le produit des probabilités contient un facteur 0 : ${percent(withNew, 0)}, même si les trois autres mots annoncent ${percent(threeWords, 0)}. Avec α = ${num(SMOOTHING, 0)} : ${percent(smoothed, 0)}.`,
            `The product of probabilities contains a factor 0: ${percent(withNew, 0)}, even if the other three words announce ${percent(threeWords, 0)}. With α = ${num(SMOOTHING, 0)}: ${percent(smoothed, 0)}.`),
        },
        {
          question: tr(`Avec ${COLUMNS} ratios qui disent la même chose, que reste-t-il fiable ?`, `With ${COLUMNS} ratios that say the same thing, what remains reliable?`),
          options: [tr("surtout le classement, beaucoup moins les probabilités", "mostly the ranking, much less the probabilities"), tr("les probabilités autant que le classement", "the probabilities as much as the ranking")], right: 0,
          why: tr(`Le classement se dégrade peu (${percent(crowd.error)} d’erreur contre ${percent(single.error)}), mais l’écart entre annoncé et observé passe de ${num(single.gap * 100, 1)} à ${num(crowd.gap * 100, 1)} points.`,
            `The ranking degrades little (${percent(crowd.error)} error against ${percent(single.error)}), but the gap between announced and observed goes from ${num(single.gap * 100, 1)} to ${num(crowd.gap * 100, 1)} points.`),
        },
        {
          question: tr("Pour avoir assez de défauts à apprendre, on rééquilibre les classes. Il faut ensuite…", "To have enough defaults to learn from, we rebalance the classes. We must then…"),
          options: [tr("remplacer l’a priori par la part réelle de la population", "replace the prior with the real share of the population"), tr("garder l’a priori de l’échantillon", "keep the sample’s prior")], right: 0,
          why: tr(`Sinon le risque annoncé est de ${percent(rare.mean)} pour ${percent(rare.share)} de défauts réels ; avec l’a priori réel, il tombe à ${percent(matched.mean)}.`,
            `Otherwise the announced risk is ${percent(rare.mean)} for ${percent(rare.share)} real defaults; with the real prior, it falls to ${percent(matched.mean)}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("La règle de Bayes retourne la question : de « ce mot est-il courant dans les mauvaises nouvelles ? » à « ce titre est-il une mauvaise nouvelle ? ».", "Bayes’ rule turns the question around: from “is this word common in bad news?” to “is this headline bad news?”.")}</li>
          <li>{tr("Bayes naïf suppose les indices indépendants à l’intérieur de chaque classe : il multiplie l’a priori par un facteur par indice, estimé séparément.", "Naive Bayes assumes the clues are independent within each class: it multiplies the prior by one factor per clue, estimated separately.")}</li>
          <li>{tr("Un comptage nul annule tout : on ajoute α à chaque comptage (lissage de Laplace).", "A zero count cancels everything: you add α to each count (Laplace smoothing).")}</li>
          <li>{tr("Des indices redondants sont comptés plusieurs fois : le classement résiste souvent, les probabilités beaucoup moins. L’a priori, lui, doit être celui de la population visée.", "Redundant clues are counted several times: the ranking often holds up, the probabilities much less. The prior, for its part, must be that of the target population.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, les formules en direct, un titre refait à la main, et les pièges", "The idea in plain words, the formulas live, a headline redone by hand, and the pitfalls")}</summary>
          <Deeper words={words} />
        </details>
      </div>
    </>
  );
}
