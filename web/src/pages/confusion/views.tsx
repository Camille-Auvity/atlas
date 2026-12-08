import type { JSX } from "react";
import { DigitMatrix, GroupBars, PrintedMatrix, SmallMatrix } from "../../components/lab/confusionTables";
import { CORAL } from "../../components/lab/view";
import { HEAVY, THRESHOLD_A, type ConfusionChallenge, type ConfusionKnobs } from "../../lib/challenges/confusion";
import { groups, weighted, type DigitReading } from "../../lib/demos/confusion";
import { countsAt, type Counts } from "../../lib/demos/roc";
import { retryReading } from "../../lib/digitReadingStore";
import { tr } from "../../lib/i18n";
import { refusedShare, two } from "./settings";

export const SquaresLegend = (): JSX.Element => (
  <div className="legend">
    <span><i className="solid" style={{ background: CORAL }} /><b>{tr("un client qui a fait défaut", "a client who defaulted")}</b></span>
    <span><i className="hollow" /><b>{tr("un bon client (carré évidé)", "a good client (hollow square)")}</b></span>
  </div>
);

export function Waiting({ failed }: { failed: boolean }): JSX.Element {
  if (!failed) return <p className="muted">{tr("Les chiffres se chargent…", "The digits are loading…")}</p>;
  return (
    <div>
      <p>{tr("Les chiffres n’ont pas pu être chargés.", "The digits could not be loaded.")}</p>
      <button type="button" className="btn primary" onClick={retryReading}>{tr("Réessayer", "Try again")}</button>
    </div>
  );
}

/** The two groups, each with its matrix, then their error rates side by side. */
export function TwoGroups({ a, b, captions }: { a: Counts; b: Counts; captions: [string, string] }): JSX.Element {
  return (
    <>
      <div className="duo">
        {([["A", a], ["B", b]] as const).map(([name, counts], i) => (
          <figure key={name}>
            <figcaption>{captions[i]}</figcaption>
            <SmallMatrix counts={counts} label={tr(`Matrice du groupe ${name}`, `Group ${name} matrix`)} />
          </figure>
        ))}
      </div>
      <GroupBars rows={[
        [tr("Bons clients refusés", "Good clients refused"), a.falsePositiveRate, b.falsePositiveRate],
        [tr("Défauts acceptés", "Defaults accepted"), 1 - a.recall, 1 - b.recall],
        [tr("Clients refusés", "Clients refused"), refusedShare(a), refusedShare(b)],
      ]} />
    </>
  );
}

export function Challenged({ challenge, knobs, digits, failed }: { challenge: ConfusionChallenge; knobs: ConfusionKnobs; digits: DigitReading | null; failed: boolean }): JSX.Element {
  if (challenge.id === "order") {
    return (
      <>
        <PrintedMatrix layout={knobs.layout} />
        <p className="muted small-text">{tr("Les quatre nombres restent à leur place : seul le nom que vous leur donnez change.", "The four numbers stay in place: only the name you give them changes.")}</p>
      </>
    );
  }
  if (challenge.id === "darkest") {
    if (!digits) return <Waiting failed={failed} />;
    return (
      <>
        <DigitMatrix matrix={weighted(digits.matrix, HEAVY, knobs.times)} view={knobs.view} outline label={tr(`La matrice du test où les ${HEAVY} sont plus nombreux`, `The matrix of the test where the ${HEAVY}s are more numerous`)} />
        <p className="muted small-text">
          {tr("La case cerclée d’ambre est l’erreur la plus foncée.", "The cell ringed in amber is the darkest error.")}{" "}
          {knobs.times === 1 ? tr("Le test compte ici autant d’images de chaque chiffre.", "The test here holds as many images of each digit.")
            : tr(`Chaque image de ${HEAVY} du test compte ${knobs.times} fois, comme dans un test où les ${HEAVY} seraient plus nombreux et se liraient de même.`,
              `Each image of a ${HEAVY} in the test counts ${knobs.times} times, as in a test where the ${HEAVY}s were more numerous and read the same way.`)}
        </p>
      </>
    );
  }
  const a = countsAt(groups(true).a, THRESHOLD_A);
  const b = countsAt(groups(true).b, knobs.thresholdB);
  return <TwoGroups a={a} b={b} captions={[tr(`Groupe A, refusé au-dessus de ${two(THRESHOLD_A)}`, `Group A, refused above ${two(THRESHOLD_A)}`), tr(`Groupe B, refusé au-dessus de ${two(knobs.thresholdB)}`, `Group B, refused above ${two(knobs.thresholdB)}`)]} />;
}
