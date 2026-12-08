import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { useStepper } from "../../components/lab/useStepper";
import { ANALOGIES, analogyRun, countRun, DIM, EPOCHS, OPENING, PHRASES, trialRun, viewRun, written, type EmbeddingKnobs, type LengthFix, type Weight } from "../../lib/challenges/embeddings";
import { familyOf, shown, WORDS } from "../../lib/demos/embeddings";
import { tr } from "../../lib/i18n";
import { analogyReading, nearWordReading, passesReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { CALCULATION, CALCULATIONS, COORDINATES, COUNT, DIMENSIONS, LENGTH, LENGTH_OPTIONS, NEAR, PICKED, two, WEIGHTS, WORD } from "./settings";
import { AnalogyChart, AnswerList, CountChart, LearnChart } from "./views";

const NO_FIX: EmbeddingKnobs = { window: "none", length: "none", room: "none" };
/** The words of a list, written between quotes, in the language of the page. */
const said = (words: string[]) => words.map((w) => tr(`« ${w} »`, `“${shown(w)}”`)).join(", ");
const byLabel = (words: string[]) => [...new Set(words)].sort((a, b) => shown(a).localeCompare(shown(b)));

/** The lesson of word embeddings: counting neighbors, weighing the counts, learned coordinates, calculating, the angle. */
export function EmbeddingsLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [word, setWord] = useState(OPENING.word);
  const [near, setNear] = useState(OPENING.window);
  const [weight, setWeight] = useState<Weight>(OPENING.weight);
  const [asked, setAsked] = useState(OPENING.analogy);
  const [dim, setDim] = useState(OPENING.dim);
  const [length, setLength] = useState<LengthFix>("none");
  const [spoken, setSpoken] = useState({ ppmi: false, learn: false });
  const player = useStepper(1, EPOCHS + 1, 350);
  const epoch = player.step - 1;

  const counted = countRun(word, near, weight);
  const nearest = counted.nearest[0];
  const view = viewRun(epoch);
  const run = analogyRun(asked, dim);
  const trial = trialRun("length", { ...NO_FIX, length });

  // The questions are answered from the counts and the vectors themselves.
  const rawOpening = countRun(OPENING.word, OPENING.window, "raw");
  const ppmiOpening = countRun(OPENING.word, OPENING.window, "ppmi");
  const nearOptions = byLabel([rawOpening.nearest[0].word, "roi", "chat", "pomme"]);
  const topOptions = byLabel([rawOpening.contexts[0].word, ppmiOpening.contexts[0].word, rawOpening.contexts[1].word, "gouverne"]);
  const groupedAt = Array.from({ length: EPOCHS + 1 }, (_, e) => e).find((e) => viewRun(e).mates === WORDS.length) ?? EPOCHS;
  const epochOptions = [...new Set([1, groupedAt, 10, EPOCHS])].sort((a, b) => a - b);
  const opening = analogyRun(OPENING.analogy, DIM);
  const foundOptions = byLabel(opening.top.map((t) => t.word));
  const solved = [2, 4, DIM].map((d) => analogyRun(0, d).solved);
  const solvedOptions = [...new Set([0, solved[0], 5, ANALOGIES.length])].sort((a, b) => a - b);
  const plain = trialRun("length", NO_FIX);
  const angled = trialRun("length", { ...NO_FIX, length: "cosine" });
  const more = trialRun("length", { ...NO_FIX, length: "more" });
  const countLabels = [tr("aucun", "none"), tr("un seul", "just one"), tr("deux", "two"), tr("les trois", "all three")];
  const walk = (rows: typeof plain.rows) => rows.map((r) => `${shown(r.asked)} → ${shown(r.found)}`).join(", ");

  const stage = (active: number) => {
    if (active <= 1) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("mot regardé", "word looked at")} <b>{shown(word)}</b></span>
            <span>{tr("plus proche", "nearest")} <b>{shown(nearest.word)}</b></span>
            <span>{tr("cosinus", "cosine")} <b>{two(nearest.score)}</b></span>
            <span>{tr("phrases avec ce mot", "sentences with this word")} <b>{counted.times}</b></span>
          </div>
          <div className="panel"><CountChart word={word} weight={weight} counted={counted} /></div>
        </>
      );
    }
    if (active === 2) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("passages", "passes")} <b>{epoch}</b></span>
            <span>{tr("mots près de leur famille", "words near their family")} <b>{tr(`${view.mates} sur ${WORDS.length}`, `${view.mates} of ${WORDS.length}`)}</b></span>
            <span>{tr("perte moyenne", "average loss")} <b>{two(view.loss)}</b></span>
          </div>
          <div className="panel"><LearnChart epoch={epoch} /></div>
          <p className="muted small-text">{tr(`Les ${DIM} coordonnées vues dans un plan, le même à chaque passage. Les familles sont coloriées pour le lecteur ; le programme ne les connaît pas.`, `The ${DIM} coordinates seen in a plane, the same at every pass. The families are colored for the reader; the program does not know them.`)}</p>
        </>
      );
    }
    if (active <= 4) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("mot trouvé", "word found")} <b>{shown(run.found)}</b></span>
            <span>{tr("coordonnées par mot", "coordinates per word")} <b>{dim}</b></span>
            <span>{tr("analogies justes", "correct analogies")} <b>{tr(`${run.solved} sur ${ANALOGIES.length}`, `${run.solved} of ${ANALOGIES.length}`)}</b></span>
          </div>
          <div className="panel"><AnalogyChart asked={asked} dim={dim} /></div>
        </>
      );
    }
    return (
      <>
        <div className="lesson-readout">
          <span>{tr("mesure", "measure")} <b>{length === "cosine" ? tr("angle (cosinus)", "angle (cosine)") : "distance"}</b></span>
          <span>{tr("mots rares bien entourés", "rare words with the right neighbors")} <b>{tr(`${trial.right} sur ${trial.rows.length}`, `${trial.right} of ${trial.rows.length}`)}</b></span>
        </div>
        <div className="panel"><AnswerList id="length" knobs={{ ...NO_FIX, length }} /></div>
      </>
    );
  };

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Connaître un mot par ses fréquentations", "Know a word by the company it keeps")}
          keep={tr("on connaît un mot par ses fréquentations : deux mots dits près des mêmes mots ont des comptes qui se ressemblent, et on compare ces comptes par l’angle qu’ils font.", "you know a word by the company it keeps: two words said near the same words have counts that look alike, and those counts are compared by the angle they make.")}>
          <p>{tr(`Un petit texte de ${PHRASES} phrases, écrit par le code. Pour un mot, on compte ce qui se dit près de lui, et on cherche le mot dont les comptes pointent dans la même direction.`, `A short text of ${PHRASES} sentences, written by the code. For a word, we count what is said near it, and look for the word whose counts point in the same direction.`)}</p>
          <Quiz question={tr(`Avec les comptes bruts, quel mot a les comptes les plus ressemblants à ceux de « ${OPENING.word} » ?`, `With raw counts, which word has the counts most like those of “${shown(OPENING.word)}”?`)}
            options={nearOptions.map(shown)}
            right={nearOptions.indexOf(rawOpening.nearest[0].word)}
            onAnswer={() => { setWord(OPENING.word); setNear(OPENING.window); setWeight("raw"); }}
            why={tr(`« ${OPENING.word} » se trouve dans ${rawOpening.times} phrases, avec surtout ${rawOpening.contexts.slice(0, 3).map((c) => `« ${c.word} » (${c.value})`).join(", ")}. Les comptes de « ${rawOpening.nearest[0].word} » pointent presque dans la même direction : cosinus ${two(rawOpening.nearest[0].score)}.`,
              `“${shown(OPENING.word)}” is found in ${rawOpening.times} sentences, with mostly ${rawOpening.contexts.slice(0, 3).map((c) => `“${shown(c.word)}” (${c.value})`).join(", ")}. The counts of “${shown(rawOpening.nearest[0].word)}” point almost in the same direction: cosine ${two(rawOpening.nearest[0].score)}.`)} />
          <Do>
            <Choice question={WORD} value={word} options={PICKED} onChange={setWord} />
            <Slider question={NEAR} value={near} min={1} max={4} ends={[tr("un seul", "just one"), tr("quatre", "four")]} onChange={setNear} />
          </Do>
          <See>{nearWordReading({ word: shown(word), nearest: shown(nearest.word), same: familyOf(nearest.word) === familyOf(word) })}</See>
        </Step>

        <Step title={tr("Peser les comptes", "Weigh the counts")}
          keep={spoken.ppmi ? tr("les mots de tout le monde dominent les comptes bruts ; la PPMI garde ce qui est plus fréquent que ne le voudrait le hasard.", "everyone’s words dominate raw counts; PPMI keeps what is more frequent than chance would have it.") : undefined}>
          <p>{tr("Un mot comme « une » se dit près de tout : il pèse lourd dans les comptes sans rien apprendre. On pondère donc chaque compte par ce que donnerait le hasard : c’est la PPMI.", "A word like “a” is said near everything: it weighs a lot in the counts without teaching anything. So each count is weighted by what chance would give: that is PPMI.")}</p>
          <Quiz question={tr(`Avec les comptes bruts, quel mot revient le plus souvent près de « ${OPENING.word} » ?`, `With raw counts, which word comes up most often near “${shown(OPENING.word)}”?`)}
            options={topOptions.map(shown)}
            right={topOptions.indexOf(rawOpening.contexts[0].word)}
            onAnswer={() => { setSpoken((s) => ({ ...s, ppmi: true })); setWord(OPENING.word); setWeight("ppmi"); }}
            why={tr(`« ${rawOpening.contexts[0].word} » (${rawOpening.contexts[0].value} fois), un mot de tout le monde. Pondérés par la PPMI, c’est « ${ppmiOpening.contexts[0].word} » qui passe en tête (${two(ppmiOpening.contexts[0].value)}) : on le trouve plus que ne le voudrait le hasard.`,
              `“${shown(rawOpening.contexts[0].word)}” (${rawOpening.contexts[0].value} times), a word of everyone. Weighted by PPMI, “${shown(ppmiOpening.contexts[0].word)}” comes first (${two(ppmiOpening.contexts[0].value)}): it is found more often than chance would have it.`)} />
          <Do>
            <Choice question={COUNT} value={weight} options={WEIGHTS} onChange={setWeight} />
          </Do>
          <See>{tr(`Avec ${weight === "raw" ? "les comptes bruts" : "la PPMI"}, le voisin le plus proche de « ${word} » est « ${nearest.word} » (cosinus ${two(nearest.score)}), et le mot le plus en tête est « ${counted.contexts[0].word} ».`,
            `With ${weight === "raw" ? "raw counts" : "PPMI"}, the nearest neighbor of “${shown(word)}” is “${shown(nearest.word)}” (cosine ${two(nearest.score)}), and the word in the lead is “${shown(counted.contexts[0].word)}”.`)}</See>
        </Step>

        <Step title={tr("Des coordonnées apprises", "Learned coordinates")}
          keep={spoken.learn ? tr("les coordonnées peuvent s’apprendre : on les corrige pour deviner les voisins de chaque mot, et les familles se forment sans qu’on les nomme.", "the coordinates can be learned: they are corrected to guess the neighbors of each word, and the families form without being named.") : undefined}>
          <p>{tr(`Au lieu de compter, chaque mot reçoit ${DIM} nombres, d’abord au hasard. Le programme les corrige pour deviner les voisins de chaque mot. Les familles (personnes, animaux, fruits) sont coloriées pour vous ; le programme ne les connaît pas.`, `Instead of counting, each word gets ${DIM} numbers, at random at first. The program corrects them to guess the neighbors of each word. The families (people, animals, fruits) are colored for you; the program does not know them.`)}</p>
          <Quiz question={tr("À partir de quel passage les seize mots ont-ils tous pour plus proche voisin un mot de leur famille ?", "From which pass do all sixteen words have a word of their family as their nearest neighbor?")}
            options={epochOptions.map((e) => tr(`le passage ${e}`, `pass ${e}`))}
            right={epochOptions.indexOf(groupedAt)}
            onAnswer={() => { setSpoken((s) => ({ ...s, learn: true })); player.go(groupedAt + 1); }}
            why={tr(`Au passage 0, ${viewRun(0).mates} mots sur ${WORDS.length} ; au passage ${groupedAt - 1}, ${viewRun(groupedAt - 1).mates} ; au passage ${groupedAt}, ${viewRun(groupedAt).mates}. La perte passe de ${two(viewRun(0).loss)} à ${two(viewRun(groupedAt).loss)}, puis ${two(viewRun(EPOCHS).loss)} au passage ${EPOCHS} : le plus gros du travail est fait en quelques passages.`,
              `At pass 0, ${viewRun(0).mates} words of ${WORDS.length}; at pass ${groupedAt - 1}, ${viewRun(groupedAt - 1).mates}; at pass ${groupedAt}, ${viewRun(groupedAt).mates}. The loss goes from ${two(viewRun(0).loss)} to ${two(viewRun(groupedAt).loss)}, then ${two(viewRun(EPOCHS).loss)} at pass ${EPOCHS}: most of the work is done in a few passes.`)} />
          <Do>
            <div className="row">
              <button type="button" className="btn primary" disabled={epoch >= EPOCHS} onClick={() => player.go(player.step + 1)}>{tr("Passage suivant", "Next pass")}</button>
              <button type="button" className="btn" onClick={player.toggle}>{player.running ? tr("Pause", "Pause") : tr("Lecture", "Play")}</button>
              <button type="button" className="btn" onClick={() => player.go(1)}>{tr("Recommencer", "Start again")}</button>
            </div>
          </Do>
          <See>{passesReading({ epoch, mates: view.mates, total: WORDS.length })}</See>
        </Step>

        <Step title={tr("Calculer avec des mots", "Compute with words")}
          keep={tr("avec de bons vecteurs, un pas de sens (de « homme » à « femme ») est un pas dans l’espace, qu’on peut refaire ailleurs.", "with good vectors, a step of meaning (from “man” to “woman”) is a step in space, which can be taken again elsewhere.")}>
          <p>{tr("Les mots sont devenus des nombres : on peut les soustraire et les additionner. Le calcul « roi − homme + femme » part du roi, retire ce qui fait un homme et ajoute ce qui fait une femme.", "Words have become numbers: you can subtract and add them. The calculation “king − man + woman” starts from the king, removes what makes a man and adds what makes a woman.")}</p>
          <Quiz question={tr(`Sur quel mot tombe le calcul « ${written(ANALOGIES[OPENING.analogy])} » ?`, `Which word does the calculation “${written(ANALOGIES[OPENING.analogy])}” land on?`)}
            options={foundOptions.map(shown)}
            right={foundOptions.indexOf(opening.found)}
            onAnswer={() => { setAsked(OPENING.analogy); setDim(DIM); }}
            why={tr(`Sur « ${opening.found} », à un cosinus de ${two(opening.top[0].score)} du résultat ; derrière viennent ${said(opening.top.slice(1, 3).map((t) => t.word))}. Le pas qui va de « homme » à « femme » mène aussi de « roi » à « reine ».`,
              `On “${shown(opening.found)}”, at a cosine of ${two(opening.top[0].score)} from the result; behind come ${said(opening.top.slice(1, 3).map((t) => t.word))}. The step that goes from “man” to “woman” also leads from “king” to “queen”.`)} />
          <Do>
            <Choice question={CALCULATION} value={asked} options={CALCULATIONS} onChange={setAsked} />
          </Do>
          <See>{analogyReading({ a: shown(run.asked.a), b: shown(run.asked.b), c: shown(run.asked.c), answer: shown(run.asked.answer), found: shown(run.found) })}</See>
        </Step>

        <Step title={tr("La place compte", "Room matters")}
          keep={tr("il faut assez de coordonnées pour ranger séparément ce qui distingue les mots : la couronne, le sexe, l’âge, la famille.", "there must be enough coordinates to store separately what sets the words apart: royalty, gender, age, family.")}>
          <p>{tr(`Chaque mot a ${DIM} coordonnées. Que se passe-t-il quand on n’en garde que quelques-unes ? Les huit analogies du lecteur sont toutes refaites.`, `Each word has ${DIM} coordinates. What happens when only a few are kept? All eight of the reader’s analogies are run again.`)}</p>
          <Quiz question={tr(`Avec 2 coordonnées par mot au lieu de ${DIM}, combien des ${ANALOGIES.length} analogies tombent sur le bon mot ?`, `With 2 coordinates per word instead of ${DIM}, how many of the ${ANALOGIES.length} analogies land on the right word?`)}
            options={solvedOptions.map((n) => tr(`${n} sur ${ANALOGIES.length}`, `${n} of ${ANALOGIES.length}`))}
            right={solvedOptions.indexOf(solved[0])}
            onAnswer={() => setDim(2)}
            why={tr(`${solved[0]} sur ${ANALOGIES.length} avec 2 coordonnées, ${solved[1]} avec 4, ${solved[2]} avec ${DIM}. Avec deux nombres par mot, la couronne, le sexe, l’âge et la famille ne tiennent pas séparément.`,
              `${solved[0]} of ${ANALOGIES.length} with 2 coordinates, ${solved[1]} with 4, ${solved[2]} with ${DIM}. With two numbers per word, royalty, gender, age and family do not fit separately.`)} />
          <Do>
            <Choice question={COORDINATES} value={dim} options={DIMENSIONS} onChange={setDim} />
          </Do>
          <See>{tr(`Avec ${dim} coordonnées, ${run.solved} analogies sur ${ANALOGIES.length} sont justes ; « ${written(run.asked)} » tombe sur « ${run.found} ».`, `With ${dim} coordinates, ${run.solved} analogies of ${ANALOGIES.length} are right; “${written(run.asked)}” lands on “${shown(run.found)}”.`)}</See>
        </Step>

        <Step title={tr("L’angle plutôt que la distance", "The angle rather than the distance")}
          keep={tr("un mot rare a de petits comptes : comparez par l’angle plutôt que par la distance, qui rapproche tout ce qui est petit.", "a rare word has small counts: compare by the angle rather than by the distance, which brings together everything that is small.")}>
          <p>{tr("Trois mots sont devenus rares dans le texte : « prince », « chèvre » et « citron ». Comparés par la distance entre leurs comptes, un mot rare, aux comptes tout petits, se rapproche de tout ce qui est petit, quel qu’en soit le sens.", "Three words have become rare in the text: “prince”, “goat” and “lemon”. Compared by the distance between their counts, a rare word, with tiny counts, moves close to everything small, whatever its meaning.")}</p>
          <Quiz question={tr("Comparés par la distance entre leurs comptes, combien de ces trois mots rares trouvent un voisin de leur famille ?", "Compared by the distance between their counts, how many of these three rare words find a neighbor from their family?")}
            options={countLabels}
            right={plain.right}
            onAnswer={() => setLength("cosine")}
            why={tr(`${countLabels[plain.right]} : ${walk(plain.rows)}. Cinq fois plus de phrases n’y change rien (${more.right} sur 3). Par l’angle : ${walk(angled.rows)}, ${angled.right} sur 3.`,
              `${countLabels[plain.right]}: ${walk(plain.rows)}. Five times as many sentences changes nothing (${more.right} of 3). By the angle: ${walk(angled.rows)}, ${angled.right} of 3.`)} />
          <Do>
            <Choice question={LENGTH} value={length} options={LENGTH_OPTIONS} onChange={setLength} />
          </Do>
          <See>{tr(`${trial.right} mots rares sur ${trial.rows.length} trouvent un voisin de leur famille : ${walk(trial.rows)}.`, `${trial.right} rare words of ${trial.rows.length} find a neighbor from their family: ${walk(trial.rows)}.`)}</See>
        </Step>

        <Step title={tr("Et si on casse les réglages ?", "And if you break the settings?")}>
          <p>{tr("L’atelier laisse changer le mot, la fenêtre et la façon de compter, rejouer l’apprentissage et refaire les analogies, et les défis cassent les vecteurs : une fenêtre qui déborde, des mots rares, trop peu de coordonnées.", "The workshop lets you change the word, the window and the way of counting, replay the learning and run the analogies again, and the challenges break the vectors: a window that overflows, rare words, too few coordinates.")}</p>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("À quoi voit-on que deux mots se ressemblent ?", "How can you tell that two words are alike?"),
          options: [tr("Ils se disent près des mêmes mots", "They are said near the same words"), tr("Ils s’écrivent avec les mêmes lettres", "They are written with the same letters")], right: 0,
          why: tr("Le sens se lit dans les voisins : « reine » et « princesse » se disent près des mêmes mots, pas parce qu’elles s’écrivent pareil.", "Meaning is read in the neighbors: “queen” and “princess” are said near the same words, not because they are spelled alike."),
        },
        {
          question: tr("Deux vecteurs pointent exactement dans la même direction. Leur cosinus vaut…", "Two vectors point in exactly the same direction. Their cosine is…"),
          options: ["1", "0", "−1"], right: 0,
          why: tr("Le cosinus vaut 1 pour deux vecteurs de même direction, 0 pour deux vecteurs à angle droit et −1 pour des directions opposées.", "The cosine is 1 for two vectors in the same direction, 0 for two vectors at a right angle and −1 for opposite directions."),
        },
        {
          question: tr("Un mot a plusieurs sens (« avocat », le fruit ou le juriste). Combien de vecteurs reçoit-il ?", "A word has several senses (“bank”, the riverside or the lender). How many vectors does it get?"),
          options: [tr("Un seul, quel que soit le sens", "Just one, whatever the sense"), tr("Un par sens", "One per sense")], right: 0,
          why: tr("Un mot n’a qu’un vecteur : les deux sens sont confondus. L’attention des transformers répond à ce problème.", "A word has only one vector: both senses are mixed up. The attention of transformers answers this problem."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Un plongement représente chaque mot par un vecteur : des mots employés avec les mêmes voisins reçoivent des vecteurs proches.", "An embedding represents each word by a vector: words used with the same neighbors get close vectors.")}</li>
          <li>{tr("Les coordonnées s’obtiennent en comptant les voisins puis en pondérant (PPMI), ou s’apprennent en devinant les voisins.", "The coordinates are obtained by counting the neighbors and weighting (PPMI), or learned by guessing the neighbors.")}</li>
          <li>{tr("On compare les vecteurs par l’angle (le cosinus), pas par la distance, qui dépend de la fréquence des mots.", "Vectors are compared by the angle (the cosine), not by the distance, which depends on how frequent the words are.")}</li>
          <li>{tr("Il faut assez de coordonnées pour que les analogies tiennent ; un mot n’a qu’un vecteur, quel que soit son sens.", "There must be enough coordinates for the analogies to hold; a word has only one vector, whatever its sense.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, la PPMI à la main et les pièges", "The idea in plain words, the formula live, a PPMI by hand and the pitfalls")}</summary>
          <Deeper />
        </details>
      </div>
    </>
  );
}
