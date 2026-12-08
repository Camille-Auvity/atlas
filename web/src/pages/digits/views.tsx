import type { JSX } from "react";
import { Choice, Slider } from "../../components/lab/Controls";
import { PixelGrid } from "../../components/lab/convCharts";
import { DigitBars, LearningPlot, Votes } from "../../components/lab/digitCharts";
import { DrawPad } from "../../components/lab/DrawPad";
import { PlayBar } from "../../components/lab/PlayBar";
import type { useStepper } from "../../components/lab/useStepper";
import { digitTrial, TRIED, type DigitChallenge, type DigitKnobs, type FewFix, type InvertFix, type ShiftFix } from "../../lib/challenges/digits";
import { filtersOf, look, type Image } from "../../lib/demos/cnn";
import { PASSES, SIDE, type Course, type Point, type Weighed } from "../../lib/demos/digits";
import { retryDigits } from "../../lib/digitsStore";
import { tr } from "../../lib/i18n";
import { BLANK, FEW_OPTIONS, INVERT_OPTIONS, largest, LEARN, lit, LOOK, MARK, SHIFT_OPTIONS, written } from "./settings";

/** How far the learning has gone. */
export function Progress({ learnt }: { learnt: Course }): JSX.Element {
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

export function Waiting({ failed }: { failed: boolean }): JSX.Element {
  if (!failed) return <p className="muted">{tr("Les chiffres se chargent…", "The digits are loading…")}</p>;
  return (
    <div>
      <p>{tr("Les chiffres n’ont pas pu être chargés.", "The digits could not be loaded.")}</p>
      <button type="button" className="btn primary" onClick={retryDigits}>{tr("Réessayer", "Try again")}</button>
    </div>
  );
}

/** Six of the images a challenge tries, as the network receives them, with its answers. */
export function Challenged({ learnt, challenge, knobs }: { learnt: Course; challenge: DigitChallenge; knobs: DigitKnobs }): JSX.Element {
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
              <figcaption className={right ? "right" : "wrong"}>{right ? `✓ ${shot.answer}` : tr(`✗ répond : ${shot.answer}`, `✗ answers: ${shot.answer}`)}</figcaption>
            </figure>
          );
        })}
      </div>
    </>
  );
}

/** The square to draw on, what the network receives, and its ten probabilities. */
export function Draw({ learnt, strokes, image, named, seen, onStart, onTrace, onClear, onAnother }: {
  learnt: Course; strokes: Parameters<typeof DrawPad>[0]["strokes"]; image: Image | null; named: string; seen: Weighed | null;
  onStart: (p: Point) => void; onTrace: (p: Point) => void; onClear: () => void; onAnother: () => void;
}): JSX.Element {
  return (
    <>
      <div className="duo">
        <figure>
          <figcaption>{tr("Votre chiffre", "Your digit")}</figcaption>
          <DrawPad strokes={strokes} onStart={onStart} onTrace={onTrace} label={tr("Zone de dessin : tracez un chiffre à la souris ou au doigt", "Drawing area: draw a digit with the mouse or a finger")} />
          <div className="pad-actions">
            <button type="button" className="btn small" onClick={onClear}>{tr("Effacer", "Erase")}</button>
            <button type="button" className="btn small" onClick={onAnother}>{tr("Une image jamais vue", "An image never seen")}</button>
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

/** The digit followed through the layers, as far as the player has gone. */
export function Layers({ learnt, image, named, seen, player }: { learnt: Course; image: Image | null; named: string; seen: Weighed | null; player: ReturnType<typeof useStepper> }): JSX.Element {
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

/** The network as it was at one point of its learning. */
export function Learning({ learnt, at, image }: { learnt: Course; at: number; image: Image | null }): JSX.Element {
  const marks = learnt.snapshots;
  const then = marks[at];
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
}

export const MarkSlider = ({ learnt, at, onChange }: { learnt: Course; at: number; onChange: (v: number | null) => void }): JSX.Element => {
  const marks = learnt.snapshots;
  return <Slider question={MARK} value={at} output={written(marks[at].seen)} min={0} max={marks.length - 1} ends={[tr("au départ", "at the start"), tr("à la fin", "at the end")]} onChange={(value) => onChange(value === marks.length - 1 ? null : value)} />;
};
export const ShiftChoice = ({ value, onChange }: { value: ShiftFix; onChange: (v: ShiftFix) => void }): JSX.Element => (
  <Choice question={LOOK} value={value} options={SHIFT_OPTIONS} onChange={onChange} />
);
export const InvertChoice = ({ value, onChange }: { value: InvertFix; onChange: (v: InvertFix) => void }): JSX.Element => (
  <Choice question={LOOK} value={value} options={INVERT_OPTIONS} onChange={onChange} />
);
export const FewChoice = ({ value, onChange }: { value: FewFix; onChange: (v: FewFix) => void }): JSX.Element => (
  <Choice question={LEARN} value={value} options={FEW_OPTIONS} onChange={onChange} />
);
