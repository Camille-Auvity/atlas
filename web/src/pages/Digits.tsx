import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { PixelGrid } from "../components/lab/convCharts";
import { CourseSheet } from "../components/lab/CourseSheet";
import { DigitBars, LearningPlot, Votes } from "../components/lab/digitCharts";
import { DrawPad } from "../components/lab/DrawPad";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, MINT, SKY } from "../components/lab/view";
import { untouched, type Broken } from "../lib/challenge";
import {
  digitChallenges, digitTrial, TRIED, type DigitChallenge, type DigitKnobs, type FewFix, type InvertFix, type ShiftFix,
} from "../lib/challenges/digits";
import { answerOf, filtersOf, look, parameterCount, type Image } from "../lib/demos/cnn";
import { drawn, PASSES, SHAPE, SIDE, weigh, type Course, type Point, type Stroke } from "../lib/demos/digits";
import { retryDigits, useDigits } from "../lib/digitsStore";
import { chance, digitReading, leadReading, schoolReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LOCALE, tr } from "../lib/i18n";
import { fixed, percentOf } from "../lib/format";

const PARTS = [{ id: "draw", name: tr("Dessinez", "Draw") }, { id: "layers", name: tr("Couche après couche", "Layer by layer") }, { id: "learn", name: tr("L’apprentissage", "The learning") }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  draw: tr("Tracez un chiffre de 0 à 9 dans le carré, à la souris ou au doigt. Le réseau le lit pendant que vous dessinez. Pas envie de dessiner ? Prenez une image jamais vue.", "Draw a digit from 0 to 9 in the square, with the mouse or a finger. The network reads it as you draw. Don’t feel like drawing? Take an image it has never seen."),
  layers: tr("Le même chiffre, suivi étage après étage : ce que chaque filtre en tire, puis ce que chaque carte apporte à la réponse.", "The same digit, followed stage after stage: what each filter draws from it, then what each map adds to the answer."),
  learn: tr("Revenez en arrière : le réseau tel qu’il était après quelques images, devant le même chiffre.", "Go back in time: the network as it was after a few images, facing the same digit."),
};

const MARK = tr("Après combien d’images ?", "After how many images?");
const LOOK = tr("Que faire à l’image avant de la lire ?", "What to do to the image before reading it?");
const LEARN = tr("Que changer à l’apprentissage ?", "What to change in the learning?");
const NOTHING = tr("Rien", "Nothing");
const CONTRAST = tr("Renforcer le contraste", "Boost the contrast");
const CENTRE = tr("Remettre le chiffre au centre", "Put the digit back in the center");
const SHIFT_OPTIONS: [ShiftFix, string][] = [["none", NOTHING], ["contrast", CONTRAST], ["thick", tr("Épaissir le trait", "Thicken the stroke")], ["centre", CENTRE]];
const INVERT_OPTIONS: [InvertFix, string][] = [["none", NOTHING], ["contrast", CONTRAST], ["centre", CENTRE], ["invert", tr("Inverser noir et blanc", "Swap black and white")]];
const FEW_OPTIONS: [FewFix, string][] = [["none", NOTHING], ["longer", tr("Trois fois plus de passages", "Three times more passes")], ["wider", tr("Deux fois plus de filtres", "Twice as many filters")], ["more", tr("Cinquante fois plus d’images", "Fifty times more images")]];

const percent = (v: number) => percentOf(Math.round(v * 100) / 100);
const written = (v: number) => v.toLocaleString(LOCALE);
const largest = (grids: Image[]) => Math.max(1e-9, ...grids.flat(2).map(Math.abs));
/** The maps of a layer, never negative after the ReLU, shown like images: the strongest answer of all is white. */
const lit = (maps: Image[]) => {
  const most = largest(maps);
  return maps.map((map) => map.map((row) => row.map((v) => v / most)));
};
const BLANK: Image = Array.from({ length: SIDE }, () => Array.from({ length: SIDE }, () => 0));

/** The softmax of the sheet, worked on three scores only. */
const SCORES: [string, number][] = [["7", 3], ["1", 1], ["9", 0]];
const TOTAL = SCORES.reduce((t, [, s]) => t + Math.exp(s), 0);
const two = (v: number) => fixed(v, 2);
const SOFTMAX = SCORES.map(([digit, score]) => [digit, String(score), two(Math.exp(score)), two(Math.exp(score) / TOTAL)]);

/** What is read: what the reader traces, or an image of the test never shown to the network. */
type Input = { strokes: Stroke[]; shown: number | null };

/** The image the network is given, and its digit when it is one of the test. */
function given(learnt: Course | null, input: Input): { image: Image | null; truth: number | null } {
  if (input.shown === null) return { image: drawn(input.strokes), truth: null };
  const example = learnt?.data.test[input.shown % learnt.data.test.length];
  return { image: example?.image ?? null, truth: example?.label ?? null };
}

/** How far the learning has gone. */
function Progress({ learnt }: { learnt: Course }): JSX.Element {
  const images = written(learnt.data.train.length);
  return (
    <div className="school">
      <p className="muted small-text">
        {learnt.done
          ? tr(`Le réseau a fini d’apprendre : ${images} chiffres manuscrits, vus ${PASSES} fois chacun.`, `The network has finished learning: ${images} handwritten digits, each seen ${PASSES} times.`)
          : tr(`Le réseau apprend, ici, dans votre navigateur : ${written(learnt.seen)} images montrées sur ${written(learnt.total)}.`, `The network is learning, right here in your browser: ${written(learnt.seen)} of ${written(learnt.total)} images shown.`)}
      </p>
      {!learnt.done && <progress max={learnt.total} value={learnt.seen} aria-label={tr("Avancement de l’apprentissage", "Learning progress")} />}
    </div>
  );
}

function Waiting({ failed }: { failed: boolean }): JSX.Element {
  if (!failed) return <p className="muted">{tr("Les chiffres se chargent…", "The digits are loading…")}</p>;
  return (
    <div>
      <p>{tr("Les chiffres n’ont pas pu être chargés.", "The digits could not be loaded.")}</p>
      <button type="button" className="btn primary" onClick={retryDigits}>{tr("Réessayer", "Try again")}</button>
    </div>
  );
}

/** Six of the images a challenge tries, as the network receives them, with its answers. */
function Challenged({ learnt, challenge, knobs }: { learnt: Course; challenge: DigitChallenge; knobs: DigitKnobs }): JSX.Element {
  const trial = digitTrial(learnt, challenge.id, knobs);
  return (
    <>
      <p className="muted small-text">{tr(<>Six des {TRIED} images jamais vues, telles que le réseau les reçoit, et ce qu’il répond :</>, <>Six of the {TRIED} images never seen, as the network receives them, and what it answers:</>)}</p>
      <div className="shots">
        {trial.shown.map((shot, i) => {
          const right = shot.answer === shot.label;
          return (
            <figure key={i}>
              <PixelGrid values={shot.image} width={200} label={tr(`Image essayée ${i + 1} : un ${shot.label}, réponse ${shot.answer}`, `Image tried ${i + 1}: a ${shot.label}, answer ${shot.answer}`)} />
              <figcaption className={right ? "right" : "wrong"}>{right ? `✓ ${shot.answer}` : tr(`✗ répond : ${shot.answer}`, `✗ answers: ${shot.answer}`)}</figcaption>
            </figure>
          );
        })}
      </div>
    </>
  );
}

export default function Digits(): JSX.Element {
  useDocumentTitle(tr("Atlas — Reconnaître un chiffre", "Atlas — Recognizing a digit"));

  const { learnt, failed } = useDigits();
  const [part, setPart] = useState<Part>("draw");
  const [input, setInput] = useState<Input>({ strokes: [], shown: 0 });
  const [next, setNext] = useState(1);
  const [mark, setMark] = useState<number | null>(null);
  const [broken, setBroken] = useState<Broken<DigitKnobs> | null>(null);
  const player = useStepper(4, 4, 900);

  const { image, truth } = given(learnt, input);
  const seen = learnt && image ? weigh(learnt.net, image) : null;
  const marks = learnt?.snapshots ?? [];
  const at = Math.min(mark ?? marks.length - 1, marks.length - 1);
  const then = marks[at];
  const named = truth !== null ? tr(`une image jamais vue, un ${truth}`, `an image never seen, a ${truth}`) : image ? tr("votre dessin recentré", "your drawing, recentered") : tr("rien pour l’instant", "nothing for now");

  const trace = (point: Point) => setInput((now) => ({ shown: null, strokes: [...now.strokes.slice(0, -1), [...(now.strokes.at(-1) ?? []), point]] }));
  const start = (point: Point) => setInput((now) => ({ shown: null, strokes: [...(now.shown === null ? now.strokes : []), [point]] }));

  const result = () => {
    const empty = !learnt ? (failed ? tr("Les chiffres n’ont pas pu être chargés.", "The digits could not be loaded.") : tr("Les chiffres se chargent.", "The digits are loading.")) : tr("Dessinez un chiffre, ou prenez une image jamais vue.", "Draw a digit, or take an image never seen.");
    if (part === "draw") {
      return (
        <ResultCard wide headline={[tr("Chiffre reconnu", "Digit recognized"), seen ? String(seen.first) : "—"]}
          reading={seen ? digitReading({ answer: seen.first, p: seen.probabilities[seen.first], second: seen.second, truth, learning: !learnt!.done }) : empty}
          figures={[[tr("Probabilité", "Probability"), seen ? chance(seen.probabilities[seen.first]) : "—"], [tr("Images jamais vues réussies", "Images never seen, got right"), marks.length ? percent(marks[marks.length - 1].accuracy) : "—"]]} />
      );
    }
    if (part === "layers") {
      return (
        <ResultCard wide headline={[tr("Avance sur le deuxième", "Lead over the runner-up"), seen ? `+${two(seen.lead)}` : "—"]}
          reading={seen ? leadReading({ answer: seen.first, second: seen.second, lead: seen.lead }) : empty}
          figures={[[tr("Premier choix", "First choice"), seen ? String(seen.first) : "—"], [tr("Deuxième choix", "Second choice"), seen ? String(seen.second) : "—"]]} />
      );
    }
    if (!learnt) return <ResultCard wide headline={[tr("Réussite sur des images jamais vues", "Success on images never seen"), "—"]} reading={empty} figures={[]} />;
    const read = image ? look(then.net, image).probabilities : null;
    return (
      <ResultCard wide headline={[tr(`Réussite sur ${written(learnt.data.test.length)} images jamais vues`, `Success on ${written(learnt.data.test.length)} images never seen`), percent(then.accuracy)]}
        reading={schoolReading({ seen: then.seen, accuracy: then.accuracy })}
        figures={[[tr("Images montrées", "Images shown"), written(then.seen)], [tr("Votre image, selon lui", "Your image, according to it"), read ? `${answerOf(read)} (${chance(read[answerOf(read)])})` : "—"]]} />
    );
  };

  const chart = () => {
    if (!learnt) return <Waiting failed={failed} />;
    if (part === "draw") {
      return (
        <>
          <div className="duo">
            <figure>
              <figcaption>{tr("Votre chiffre", "Your digit")}</figcaption>
              <DrawPad strokes={input.strokes} onStart={start} onTrace={trace} label={tr("Zone de dessin : tracez un chiffre à la souris ou au doigt", "Drawing area: draw a digit with the mouse or a finger")} />
              <div className="pad-actions">
                <button type="button" className="btn small" onClick={() => setInput({ strokes: [], shown: null })}>{tr("Effacer", "Erase")}</button>
                <button type="button" className="btn small" onClick={() => { setInput({ strokes: [], shown: next }); setNext(next + 1); }}>{tr("Une image jamais vue", "An image never seen")}</button>
              </div>
            </figure>
            <figure>
              <figcaption>{tr(<>Ce que le réseau reçoit : {SIDE} × {SIDE} nombres</>, <>What the network receives: {SIDE} × {SIDE} numbers</>)}</figcaption>
              <div className="received"><PixelGrid values={image ?? BLANK} width={280} label={tr(`Ce que le réseau reçoit : ${named}`, `What the network receives: ${named}`)} /></div>
            </figure>
          </div>
          <figure>
            <figcaption>{tr("La probabilité de chacun des dix chiffres", "The probability of each of the ten digits")}</figcaption>
            <DigitBars probabilities={seen?.probabilities ?? null} label={tr("Les probabilités des dix chiffres", "The probabilities of the ten digits")} />
          </figure>
          <Progress learnt={learnt} />
        </>
      );
    }
    if (part === "layers") {
      if (!seen || !image) return <p className="muted">{tr("Dessinez un chiffre dans la première partie pour le suivre ici.", "Draw a digit in the first part to follow it here.")}</p>;
      const filters = filtersOf(learnt.net);
      const [weights, first, second] = [largest(filters), lit(seen.maps[0]), lit(seen.maps[1])];
      return (
        <>
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`Étapes : ${player.step} sur 4`, `Steps: ${player.step} of 4`)} />
          <figure>
            <figcaption>{tr(<>1. L’image reçue, {SIDE} × {SIDE}</>, <>1. The image received, {SIDE} × {SIDE}</>)}</figcaption>
            <div className="received"><PixelGrid values={image} width={280} label={tr(`L’image suivie : ${named}`, `The image followed: ${named}`)} /></div>
          </figure>
          {player.step >= 2 && (
            <figure>
              <figcaption>{tr("2. Six filtres de 5 × 5 glissent sur l’image ; chacun donne une carte de 24 × 24, dont la ReLU met les réponses négatives à zéro.", "2. Six 5 × 5 filters slide over the image; each gives a 24 × 24 map, whose negative responses the ReLU sets to zero.")}</figcaption>
              <div className="maps six">
                {first.map((map, i) => (
                  <figure key={i}>
                    <div className="small-filter"><PixelGrid values={filters[i]} signed width={100} scale={weights} label={tr(`Filtre ${i + 1}`, `Filter ${i + 1}`)} /></div>
                    <PixelGrid values={map} width={200} label={tr(`Couche 1, carte ${i + 1}`, `Layer 1, map ${i + 1}`)} />
                  </figure>
                ))}
              </div>
            </figure>
          )}
          {player.step >= 3 && (
            <figure>
              <figcaption>{tr("3. Chaque carte est réduite de moitié en gardant le maximum de chaque carré de 2 × 2. Douze filtres regardent alors les six à la fois : douze cartes de 8 × 8.", "3. Each map is halved by keeping the maximum of each 2 × 2 square. Twelve filters then look at the six at once: twelve 8 × 8 maps.")}</figcaption>
              <div className="maps twelve">
                {second.map((map, i) => <PixelGrid key={i} values={map} width={160} label={tr(`Couche 2, carte ${i + 1}`, `Layer 2, map ${i + 1}`)} />)}
              </div>
            </figure>
          )}
          {player.step >= 4 && (
            <>
              <figure>
                <figcaption>{tr(<>4. Après un second regroupement, il reste 192 cases ; chacune vote pour les dix chiffres. Voici ce que chaque carte apporte au {seen.first} face au {seen.second}.</>, <>4. After a second pooling, 192 cells remain; each votes for the ten digits. Here is what each map adds to the {seen.first} against the {seen.second}.</>)}</figcaption>
                <Votes votes={seen.votes} label={tr("Ce que chaque carte apporte au premier choix face au deuxième", "What each map adds to the first choice against the second")} />
              </figure>
              <figure>
                <figcaption>{tr("Les dix scores, passés dans un softmax", "The ten scores, passed through a softmax")}</figcaption>
                <DigitBars probabilities={seen.probabilities} label={tr("Les probabilités des dix chiffres", "The probabilities of the ten digits")} />
              </figure>
            </>
          )}
          <p className="muted small-text">{tr("Poids des filtres : positifs en bleu, négatifs en corail. Cartes : plus une case est claire, plus la réponse est forte.", "Filter weights: positive in blue, negative in coral. Maps: the lighter a cell, the stronger the response.")}</p>
          <Progress learnt={learnt} />
        </>
      );
    }
    const filters = filtersOf(then.net);
    const weights = largest(filtersOf(marks[marks.length - 1].net));
    return (
      <>
        <LearningPlot marks={marks} at={at} label={tr("La réussite sur des images jamais vues, au fil de l’apprentissage", "Success on images never seen, as the learning goes on")} />
        <figure>
          <figcaption>{tr("Les six filtres de la première couche à ce moment-là", "The six filters of the first layer at that moment")}</figcaption>
          <div className="maps six filters">
            {filters.map((filter, i) => <PixelGrid key={i} values={filter} signed width={100} scale={weights} label={tr(`Filtre ${i + 1} de la première couche`, `Filter ${i + 1} of the first layer`)} />)}
          </div>
        </figure>
        <figure>
          <figcaption>{tr("Votre image, lue par le réseau de ce moment-là", "Your image, read by the network of that moment")}</figcaption>
          <DigitBars probabilities={image ? look(then.net, image).probabilities : null} label={tr("Les probabilités des dix chiffres, à ce moment de l’apprentissage", "The probabilities of the ten digits, at this point in the learning")} />
        </figure>
        <Progress learnt={learnt} />
      </>
    );
  };

  const controls = () => {
    if (part !== "learn" || !then) return undefined;
    return <Slider question={MARK} value={at} output={written(then.seen)} min={0} max={marks.length - 1} ends={[tr("au départ", "at the start"), tr("à la fin", "at the end")]} onChange={(value) => setMark(value === marks.length - 1 ? null : value)} />;
  };

  const breaking = () => {
    if (!learnt) return <div className="panel"><Waiting failed={failed} /></div>;
    if (!learnt.done) {
      return (
        <div className="panel">
          <p>{tr("Les défis s’ouvrent quand il a terminé : ils mettent à l’épreuve le réseau une fois entraîné.", "The challenges open when it has finished: they put the network to the test once it is trained.")}</p>
          <Progress learnt={learnt} />
        </div>
      );
    }
    const challenges = digitChallenges(learnt);
    return (
      <Breaking challenges={challenges} state={broken ?? untouched(challenges)} onState={setBroken}
        stage={(challenge, knobs) => <Challenged learnt={learnt} challenge={challenge} knobs={knobs} />}
        controls={(challenge, knobs, set) => {
          if (challenge.id === "shift") return <Choice question={LOOK} value={knobs.shift} options={SHIFT_OPTIONS} onChange={(shift) => set({ shift })} />;
          if (challenge.id === "invert") return <Choice question={LOOK} value={knobs.invert} options={INVERT_OPTIONS} onChange={(invert) => set({ invert })} />;
          return <Choice question={LEARN} value={knobs.few} options={FEW_OPTIONS} onChange={(few) => set({ few })} />;
        }} />
    );
  };

  const loss = seen && truth !== null ? two(-Math.log(Math.max(1e-12, seen.probabilities[truth]))) : "—";

  return (
    <ThreeMoments to="/chiffre-dessine" title={tr("Reconnaître un chiffre", "Recognizing a digit")}
      lead={tr("Dessinez un chiffre : un petit réseau, entraîné sous vos yeux sur des chiffres écrits à la main, le lit couche après couche et dit à quel point il hésite.", "Draw a digit: a small network, trained before your eyes on handwritten digits, reads it layer by layer and tells you how much it hesitates.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={breaking}
      course={() => (
        <CourseSheet
          retain={tr([
            "Une image est un tableau de nombres ; le réseau le transforme, étage après étage, en dix probabilités.",
            "Les filtres ne sont pas dessinés : ils partent au hasard et s’apprennent sur des exemples.",
            "La réussite se mesure sur des images que le réseau n’a jamais vues.",
            "Ce qu’on donne au réseau doit être préparé comme ce qu’il a appris.",
          ], [
            "An image is an array of numbers; the network transforms it, stage after stage, into ten probabilities.",
            "The filters are not drawn by hand: they start at random and are learnt from examples.",
            "Success is measured on images the network has never seen.",
            "What you give the network must be prepared like what it learnt from.",
          ])}
          source={<>{tr("Source : Introduction to Machine Learning, séance 5, pour les réseaux et la rétropropagation ; elle cite les réseaux convolutifs en quelques lignes. Le softmax sur dix chiffres, la fiche et les défis vont plus loin que le cours, et les images n’en viennent pas. Réseau réellement entraîné en JavaScript dans votre navigateur, avec Adam.", "Source: Introduction to Machine Learning, session 5, for networks and backpropagation; it mentions convolutional networks in a few lines. The softmax over ten digits, the entry and the challenges go further than the course, and the images do not come from it. A network really trained in JavaScript in your browser, with Adam.")}{" "}
            <Link to="/reseaux-convolutifs">{tr("Voir aussi les réseaux convolutifs", "See also convolutional networks")}</Link> · <Link to="/softmax">{tr("le softmax", "the softmax")}</Link></>}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr(<>Une image de {SIDE} cases de côté, ce sont {SIDE * SIDE} nombres entre 0, le fond, et 1, l’encre. Le réseau ne voit rien d’autre. Il y fait glisser des filtres, garde ce qui répond le plus, recommence sur les cartes obtenues, puis laisse les 192 cases restantes voter pour chacun des dix chiffres.</>, <>An image {SIDE} cells on a side is {SIDE * SIDE} numbers between 0, the background, and 1, the ink. The network sees nothing else. It slides filters over it, keeps what responds most, starts again on the maps obtained, then lets the 192 remaining cells vote for each of the ten digits.</>)}</p>
            <p>{tr("Au départ ses poids sont tirés au hasard. Par petits lots de 20 images, chacun est corrigé dans le sens qui diminue l’erreur.", "At the start its weights are drawn at random. In small batches of 20 images, each is corrected in the direction that lowers the error.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>s_k = w_k · x + b_k</>} name={tr("le score du chiffre k, tiré des 192 cases x", "the score of digit k, drawn from the 192 cells x")} value={seen ? tr(`avance de ${two(seen.lead)}`, `ahead by ${two(seen.lead)}`) : "—"} color={SKY} />
              <span>,</span>
              <Term expr={<>p_k = e^(s_k) / Σ e^(s_j)</>} name={tr("la probabilité du chiffre reconnu", "the probability of the digit recognized")} value={seen ? chance(seen.probabilities[seen.first]) : "—"} color={MINT} />
              <span>,</span>
              <Term expr={<>{tr("perte", "loss")} = − ln p_{tr("vrai", "true")}</>} name={tr("l’erreur sur une image dont on connaît le chiffre", "the error on an image whose digit is known")} value={loss} color={AMBER} />
            </div>
            <p>{tr("L’apprentissage cherche les poids qui rendent la perte petite en moyenne. La rétropropagation donne sa pente selon chaque poids, et Adam avance contre cette pente.", "Learning looks for the weights that make the loss small on average. Backpropagation gives its slope with respect to each weight, and Adam moves against that slope.")}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr(<>Le softmax, sur trois scores seulement, pour la place. Chaque score passe dans l’exponentielle, puis chaque résultat est divisé par leur somme, ici {two(TOTAL)}.</>, <>The softmax, on three scores only, to save room. Each score goes through the exponential, then each result is divided by their sum, here {two(TOTAL)}.</>)}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Un softmax à la main", "A softmax by hand")}>
                <thead><tr><th scope="col">{tr("chiffre", "digit")}</th><th scope="col">score</th><th scope="col">{tr("exponentielle", "exponential")}</th><th scope="col">{tr("probabilité", "probability")}</th></tr></thead>
                <tbody>{SOFTMAX.map(([digit, score, power, p]) => <tr key={digit}><th scope="row">{digit}</th><td>{score}</td><td>{power}</td><td className="whole">{p}</td></tr>)}</tbody>
              </table>
            </div>
            <p>{tr("Les nombres que le réseau apprend, un biais compris par filtre et par chiffre :", "The numbers the network learns, with one bias per filter and per digit:")}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Les nombres du réseau", "The network’s numbers")}>
                <thead><tr><th scope="col">{tr("étage", "stage")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("nombres", "numbers")}</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("Filtres de la couche 1", "Filters of layer 1")}</th><td>6 × (25 + 1)</td><td className="whole">156</td></tr>
                  <tr><th scope="row">{tr("Filtres de la couche 2", "Filters of layer 2")}</th><td>12 × (6 × 25 + 1)</td><td className="whole">{written(1812)}</td></tr>
                  <tr><th scope="row">{tr("Couche reliée", "Connected layer")}</th><td>10 × (192 + 1)</td><td className="whole">{written(1930)}</td></tr>
                  <tr><th scope="row">Total</th><td /><td className="whole">{written(parameterCount(SHAPE))}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>{tr("Les pièges", "The traps")}</h2>
            <p>{tr("Le softmax répartit toujours 100 % entre les dix chiffres : devant une croix ou un gribouillis, le réseau nomme tout de même un chiffre, parfois avec assurance.", "The softmax always spreads 100% among the ten digits: faced with a cross or a scribble, the network still names a digit, sometimes with confidence.")}</p>
            <p>{tr("L’image doit ressembler à celles de l’apprentissage : encre claire sur fond sombre, chiffre cadré et centré. Les deux premiers défis montrent ce qu’il en coûte sinon.", "The image must look like those it learnt from: light ink on a dark background, digit framed and centered. The first two challenges show what it costs otherwise.")}</p>
            <p>{tr("La réussite mesurée sur les images de MNIST ne promet pas la même sur vos dessins : une souris, un doigt ou une autre façon d’écrire un 1 ou un 7, et le réseau se trompe plus souvent.", "Success measured on MNIST images does not promise the same on your drawings: a mouse, a finger or another way of writing a 1 or a 7, and the network is wrong more often.")}</p>
            <p>{tr(<>Un réseau de {written(parameterCount(SHAPE))} nombres reste petit. Ceux qui lisent de vrais documents sont bien plus grands.</>, <>A network of {written(parameterCount(SHAPE))} numbers is still small. Those that read real documents are far larger.</>)}</p>
          </section>
          <section>
            <h2>{tr("Les données", "The data")}</h2>
            <p>{tr(<>Les chiffres viennent de MNIST, de Yann LeCun et Corinna Cortes, tiré de collections du NIST : 5&nbsp;000 images pour apprendre et 1&nbsp;000 mises de côté pour mesurer la réussite. Cette sélection est distribuée avec le site sous la même licence, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.</>, <>The digits come from MNIST, by Yann LeCun and Corinna Cortes, drawn from NIST collections: 5,000 images to learn from and 1,000 set aside to measure success. This selection is distributed with the site under the same license, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.</>)}</p>
            <p>{tr(<>Votre dessin est préparé comme ces images l’ont été : mis à l’échelle dans un carré de 20 cases, puis placé pour que son centre de masse tombe au milieu des {SIDE}. Il ne quitte pas votre navigateur.</>, <>Your drawing is prepared the way these images were: scaled into a square of 20 cells, then placed so that its center of mass falls in the middle of the {SIDE}. It never leaves your browser.</>)}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
