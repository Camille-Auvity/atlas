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

const PARTS = [{ id: "draw", name: "Dessinez" }, { id: "layers", name: "Couche après couche" }, { id: "learn", name: "L’apprentissage" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  draw: "Tracez un chiffre de 0 à 9 dans le carré, à la souris ou au doigt. Le réseau le lit pendant que vous dessinez. Pas envie de dessiner ? Prenez une image jamais vue.",
  layers: "Le même chiffre, suivi étage après étage : ce que chaque filtre en tire, puis ce que chaque carte apporte à la réponse.",
  learn: "Revenez en arrière : le réseau tel qu’il était après quelques images, devant le même chiffre.",
};

const MARK = "Après combien d’images ?";
const LOOK = "Que faire à l’image avant de la lire ?";
const LEARN = "Que changer à l’apprentissage ?";
const SHIFT_OPTIONS: [ShiftFix, string][] = [["none", "Rien"], ["contrast", "Renforcer le contraste"], ["thick", "Épaissir le trait"], ["centre", "Remettre le chiffre au centre"]];
const INVERT_OPTIONS: [InvertFix, string][] = [["none", "Rien"], ["contrast", "Renforcer le contraste"], ["centre", "Remettre le chiffre au centre"], ["invert", "Inverser noir et blanc"]];
const FEW_OPTIONS: [FewFix, string][] = [["none", "Rien"], ["longer", "Trois fois plus de passages"], ["wider", "Deux fois plus de filtres"], ["more", "Cinquante fois plus d’images"]];

const percent = (v: number) => `${Math.round(v * 100)} %`;
const written = (v: number) => v.toLocaleString("fr-FR");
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
const two = (v: number) => v.toFixed(2).replace(".", ",");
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
          ? `Le réseau a fini d’apprendre : ${images} chiffres manuscrits, vus ${PASSES} fois chacun.`
          : `Le réseau apprend, ici, dans votre navigateur : ${written(learnt.seen)} images montrées sur ${written(learnt.total)}.`}
      </p>
      {!learnt.done && <progress max={learnt.total} value={learnt.seen} aria-label="Avancement de l’apprentissage" />}
    </div>
  );
}

function Waiting({ failed }: { failed: boolean }): JSX.Element {
  if (!failed) return <p className="muted">Les chiffres se chargent…</p>;
  return (
    <div>
      <p>Les chiffres n’ont pas pu être chargés.</p>
      <button type="button" className="btn primary" onClick={retryDigits}>Réessayer</button>
    </div>
  );
}

/** Six of the images a challenge tries, as the network receives them, with its answers. */
function Challenged({ learnt, challenge, knobs }: { learnt: Course; challenge: DigitChallenge; knobs: DigitKnobs }): JSX.Element {
  const trial = digitTrial(learnt, challenge.id, knobs);
  return (
    <>
      <p className="muted small-text">Six des {TRIED} images jamais vues, telles que le réseau les reçoit, et ce qu’il répond :</p>
      <div className="shots">
        {trial.shown.map((shot, i) => {
          const right = shot.answer === shot.label;
          return (
            <figure key={i}>
              <PixelGrid values={shot.image} width={200} label={`Image essayée ${i + 1} : un ${shot.label}, réponse ${shot.answer}`} />
              <figcaption className={right ? "right" : "wrong"}>{right ? `✓ ${shot.answer}` : `✗ répond : ${shot.answer}`}</figcaption>
            </figure>
          );
        })}
      </div>
    </>
  );
}

export default function Digits(): JSX.Element {
  useDocumentTitle("Atlas — Reconnaître un chiffre");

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
  const named = truth !== null ? `une image jamais vue, un ${truth}` : image ? "votre dessin recentré" : "rien pour l’instant";

  const trace = (point: Point) => setInput((now) => ({ shown: null, strokes: [...now.strokes.slice(0, -1), [...(now.strokes.at(-1) ?? []), point]] }));
  const start = (point: Point) => setInput((now) => ({ shown: null, strokes: [...(now.shown === null ? now.strokes : []), [point]] }));

  const result = () => {
    const empty = !learnt ? (failed ? "Les chiffres n’ont pas pu être chargés." : "Les chiffres se chargent.") : "Dessinez un chiffre, ou prenez une image jamais vue.";
    if (part === "draw") {
      return (
        <ResultCard wide headline={["Chiffre reconnu", seen ? String(seen.first) : "—"]}
          reading={seen ? digitReading({ answer: seen.first, p: seen.probabilities[seen.first], second: seen.second, truth, learning: !learnt!.done }) : empty}
          figures={[["Probabilité", seen ? chance(seen.probabilities[seen.first]) : "—"], ["Images jamais vues réussies", marks.length ? percent(marks[marks.length - 1].accuracy) : "—"]]} />
      );
    }
    if (part === "layers") {
      return (
        <ResultCard wide headline={["Avance sur le deuxième", seen ? `+${two(seen.lead)}` : "—"]}
          reading={seen ? leadReading({ answer: seen.first, second: seen.second, lead: seen.lead }) : empty}
          figures={[["Premier choix", seen ? String(seen.first) : "—"], ["Deuxième choix", seen ? String(seen.second) : "—"]]} />
      );
    }
    if (!learnt) return <ResultCard wide headline={["Réussite sur des images jamais vues", "—"]} reading={empty} figures={[]} />;
    const read = image ? look(then.net, image).probabilities : null;
    return (
      <ResultCard wide headline={[`Réussite sur ${written(learnt.data.test.length)} images jamais vues`, percent(then.accuracy)]}
        reading={schoolReading({ seen: then.seen, accuracy: then.accuracy })}
        figures={[["Images montrées", written(then.seen)], ["Votre image, selon lui", read ? `${answerOf(read)} (${chance(read[answerOf(read)])})` : "—"]]} />
    );
  };

  const chart = () => {
    if (!learnt) return <Waiting failed={failed} />;
    if (part === "draw") {
      return (
        <>
          <div className="duo">
            <figure>
              <figcaption>Votre chiffre</figcaption>
              <DrawPad strokes={input.strokes} onStart={start} onTrace={trace} label="Zone de dessin : tracez un chiffre à la souris ou au doigt" />
              <div className="pad-actions">
                <button type="button" className="btn small" onClick={() => setInput({ strokes: [], shown: null })}>Effacer</button>
                <button type="button" className="btn small" onClick={() => { setInput({ strokes: [], shown: next }); setNext(next + 1); }}>Une image jamais vue</button>
              </div>
            </figure>
            <figure>
              <figcaption>Ce que le réseau reçoit : {SIDE} × {SIDE} nombres</figcaption>
              <div className="received"><PixelGrid values={image ?? BLANK} width={280} label={`Ce que le réseau reçoit : ${named}`} /></div>
            </figure>
          </div>
          <figure>
            <figcaption>La probabilité de chacun des dix chiffres</figcaption>
            <DigitBars probabilities={seen?.probabilities ?? null} label="Les probabilités des dix chiffres" />
          </figure>
          <Progress learnt={learnt} />
        </>
      );
    }
    if (part === "layers") {
      if (!seen || !image) return <p className="muted">Dessinez un chiffre dans la première partie pour le suivre ici.</p>;
      const filters = filtersOf(learnt.net);
      const [weights, first, second] = [largest(filters), lit(seen.maps[0]), lit(seen.maps[1])];
      return (
        <>
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={`Étapes : ${player.step} sur 4`} />
          <figure>
            <figcaption>1. L’image reçue, {SIDE} × {SIDE}</figcaption>
            <div className="received"><PixelGrid values={image} width={280} label={`L’image suivie : ${named}`} /></div>
          </figure>
          {player.step >= 2 && (
            <figure>
              <figcaption>2. Six filtres de 5 × 5 glissent sur l’image ; chacun donne une carte de 24 × 24, dont la ReLU met les réponses négatives à zéro.</figcaption>
              <div className="maps six">
                {first.map((map, i) => (
                  <figure key={i}>
                    <div className="small-filter"><PixelGrid values={filters[i]} signed width={100} scale={weights} label={`Filtre ${i + 1}`} /></div>
                    <PixelGrid values={map} width={200} label={`Couche 1, carte ${i + 1}`} />
                  </figure>
                ))}
              </div>
            </figure>
          )}
          {player.step >= 3 && (
            <figure>
              <figcaption>3. Chaque carte est réduite de moitié en gardant le maximum de chaque carré de 2 × 2. Douze filtres regardent alors les six à la fois : douze cartes de 8 × 8.</figcaption>
              <div className="maps twelve">
                {second.map((map, i) => <PixelGrid key={i} values={map} width={160} label={`Couche 2, carte ${i + 1}`} />)}
              </div>
            </figure>
          )}
          {player.step >= 4 && (
            <>
              <figure>
                <figcaption>4. Après un second regroupement, il reste 192 cases ; chacune vote pour les dix chiffres. Voici ce que chaque carte apporte au {seen.first} face au {seen.second}.</figcaption>
                <Votes votes={seen.votes} label="Ce que chaque carte apporte au premier choix face au deuxième" />
              </figure>
              <figure>
                <figcaption>Les dix scores, passés dans un softmax</figcaption>
                <DigitBars probabilities={seen.probabilities} label="Les probabilités des dix chiffres" />
              </figure>
            </>
          )}
          <p className="muted small-text">Poids des filtres : positifs en bleu, négatifs en corail. Cartes : plus une case est claire, plus la réponse est forte.</p>
          <Progress learnt={learnt} />
        </>
      );
    }
    const filters = filtersOf(then.net);
    const weights = largest(filtersOf(marks[marks.length - 1].net));
    return (
      <>
        <LearningPlot marks={marks} at={at} label="La réussite sur des images jamais vues, au fil de l’apprentissage" />
        <figure>
          <figcaption>Les six filtres de la première couche à ce moment-là</figcaption>
          <div className="maps six filters">
            {filters.map((filter, i) => <PixelGrid key={i} values={filter} signed width={100} scale={weights} label={`Filtre ${i + 1} de la première couche`} />)}
          </div>
        </figure>
        <figure>
          <figcaption>Votre image, lue par le réseau de ce moment-là</figcaption>
          <DigitBars probabilities={image ? look(then.net, image).probabilities : null} label="Les probabilités des dix chiffres, à ce moment de l’apprentissage" />
        </figure>
        <Progress learnt={learnt} />
      </>
    );
  };

  const controls = () => {
    if (part !== "learn" || !then) return undefined;
    return <Slider question={MARK} value={at} output={written(then.seen)} min={0} max={marks.length - 1} ends={["au départ", "à la fin"]} onChange={(value) => setMark(value === marks.length - 1 ? null : value)} />;
  };

  const breaking = () => {
    if (!learnt) return <div className="panel"><Waiting failed={failed} /></div>;
    if (!learnt.done) {
      return (
        <div className="panel">
          <p>Les défis s’ouvrent quand il a terminé : ils mettent à l’épreuve le réseau une fois entraîné.</p>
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
    <ThreeMoments to="/chiffre-dessine" title="Reconnaître un chiffre"
      lead="Dessinez un chiffre : un petit réseau, entraîné sous vos yeux sur des chiffres écrits à la main, le lit couche après couche et dit à quel point il hésite."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={breaking}
      course={() => (
        <CourseSheet
          retain={[
            "Une image est un tableau de nombres ; le réseau le transforme, étage après étage, en dix probabilités.",
            "Les filtres ne sont pas dessinés : ils partent au hasard et s’apprennent sur des exemples.",
            "La réussite se mesure sur des images que le réseau n’a jamais vues.",
            "Ce qu’on donne au réseau doit être préparé comme ce qu’il a appris.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 5, pour les réseaux et la rétropropagation ; elle cite les réseaux convolutifs en quelques lignes. Le softmax sur dix chiffres, la fiche et les défis vont plus loin que le cours, et les images n’en viennent pas. Réseau réellement entraîné en JavaScript dans votre navigateur, avec Adam.{" "}
            <Link to="/reseaux-convolutifs">Voir aussi les réseaux convolutifs</Link> · <Link to="/softmax">le softmax</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Une image de {SIDE} cases de côté, ce sont {SIDE * SIDE} nombres entre 0, le fond, et 1, l’encre. Le réseau ne voit rien d’autre. Il y fait glisser des filtres, garde ce qui répond le plus, recommence sur les cartes obtenues, puis laisse les 192 cases restantes voter pour chacun des dix chiffres.</p>
            <p>Au départ ses poids sont tirés au hasard. Par petits lots de 20 images, chacun est corrigé dans le sens qui diminue l’erreur.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>s_k = w_k · x + b_k</>} name="le score du chiffre k, tiré des 192 cases x" value={seen ? `avance de ${two(seen.lead)}` : "—"} color={SKY} />
              <span>,</span>
              <Term expr={<>p_k = e^(s_k) / Σ e^(s_j)</>} name="la probabilité du chiffre reconnu" value={seen ? chance(seen.probabilities[seen.first]) : "—"} color={MINT} />
              <span>,</span>
              <Term expr={<>perte = − ln p_vrai</>} name="l’erreur sur une image dont on connaît le chiffre" value={loss} color={AMBER} />
            </div>
            <p>L’apprentissage cherche les poids qui rendent la perte petite en moyenne. La rétropropagation donne sa pente selon chaque poids, et Adam avance contre cette pente.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Le softmax, sur trois scores seulement, pour la place. Chaque score passe dans l’exponentielle, puis chaque résultat est divisé par leur somme, ici {two(TOTAL)}.</p>
            <div className="panel hand">
              <table className="fit" aria-label="Un softmax à la main">
                <thead><tr><th scope="col">chiffre</th><th scope="col">score</th><th scope="col">exponentielle</th><th scope="col">probabilité</th></tr></thead>
                <tbody>{SOFTMAX.map(([digit, score, power, p]) => <tr key={digit}><th scope="row">{digit}</th><td>{score}</td><td>{power}</td><td className="whole">{p}</td></tr>)}</tbody>
              </table>
            </div>
            <p>Les nombres que le réseau apprend, un biais compris par filtre et par chiffre :</p>
            <div className="panel hand">
              <table className="fit" aria-label="Les nombres du réseau">
                <thead><tr><th scope="col">étage</th><th scope="col">calcul</th><th scope="col">nombres</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Filtres de la couche 1</th><td>6 × (25 + 1)</td><td className="whole">156</td></tr>
                  <tr><th scope="row">Filtres de la couche 2</th><td>12 × (6 × 25 + 1)</td><td className="whole">{written(1812)}</td></tr>
                  <tr><th scope="row">Couche reliée</th><td>10 × (192 + 1)</td><td className="whole">{written(1930)}</td></tr>
                  <tr><th scope="row">Total</th><td /><td className="whole">{written(parameterCount(SHAPE))}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Le softmax répartit toujours 100 % entre les dix chiffres : devant une croix ou un gribouillis, le réseau nomme tout de même un chiffre, parfois avec assurance.</p>
            <p>L’image doit ressembler à celles de l’apprentissage : encre claire sur fond sombre, chiffre cadré et centré. Les deux premiers défis montrent ce qu’il en coûte sinon.</p>
            <p>La réussite mesurée sur les images de MNIST ne promet pas la même sur vos dessins : une souris, un doigt ou une autre façon d’écrire un 1 ou un 7, et le réseau se trompe plus souvent.</p>
            <p>Un réseau de {written(parameterCount(SHAPE))} nombres reste petit. Ceux qui lisent de vrais documents sont bien plus grands.</p>
          </section>
          <section>
            <h2>Les données</h2>
            <p>Les chiffres viennent de MNIST, de Yann LeCun et Corinna Cortes, tiré de collections du NIST : 5&nbsp;000 images pour apprendre et 1&nbsp;000 mises de côté pour mesurer la réussite. Cette sélection est distribuée avec le site sous la même licence, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.</p>
            <p>Votre dessin est préparé comme ces images l’ont été : mis à l’échelle dans un carré de 20 cases, puis placé pour que son centre de masse tombe au milieu des {SIDE}. Il ne quitte pas votre navigateur.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
