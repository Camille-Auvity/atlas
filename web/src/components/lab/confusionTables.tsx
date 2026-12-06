import { type CSSProperties, type JSX } from "react";
import type { Example, Image } from "../../lib/demos/cnn";
import { LAYOUTS, PRINTED, shown, topError, type Layout, type Matrix, type Place, type View } from "../../lib/demos/confusion";
import type { Cells, Counts } from "../../lib/demos/roc";
import { percentOf } from "../../lib/format";
import { PairBars } from "./PairBars";
import { PixelGrid } from "./convCharts";
import { LOCALE, tr } from "../../lib/i18n";

// Confusion matrices drawn as boxes rather than as charts: what was written, or
// what happened, in lines; what the model answered in columns.

const percent = (v: number) => percentOf(v, 1);
const grouped = (v: number) => v.toLocaleString(LOCALE);

export type Direction = "row" | "column" | "total";

const NAMES: Record<keyof Cells, string> = {
  tp: tr("vrais positifs", "true positives"), fn: tr("faux négatifs", "false negatives"),
  fp: tr("faux positifs", "false positives"), tn: tr("vrais négatifs", "true negatives"),
};

/** The share a cell holds of what the chosen direction divides by. */
function shareOf(cells: Cells, name: keyof Cells, direction: Direction): string {
  const { tp, fn, fp, tn } = cells;
  const line = name === "tp" || name === "fn" ? tp + fn : fp + tn;
  const column = name === "tp" || name === "fp" ? tp + fp : fn + tn;
  const all = tp + fn + fp + tn;
  if (direction === "row") return line ? tr(`${percent(cells[name] / line)} de sa ligne`, `${percent(cells[name] / line)} of its row`) : tr("ligne vide", "empty row");
  if (direction === "column") return column ? tr(`${percent(cells[name] / column)} de sa colonne`, `${percent(cells[name] / column)} of its column`) : tr("colonne vide", "empty column");
  return tr(`${percent(cells[name] / all)} des ${all}`, `${percent(cells[name] / all)} of ${all}`);
}

/** The four cells of a small sample, one square for each client. */
export function FourCells({ counts, direction }: { counts: Counts; direction: Direction }): JSX.Element {
  const { tp, fn, fp, tn } = counts;
  const box = (name: keyof Cells) => (
    <div className="case" data-cell={name}>
      <span className="case-name">{NAMES[name]}</span>
      <strong>{counts[name]}</strong>
      <span className="case-share">{shareOf(counts, name, direction)}</span>
      <span className="squares" aria-hidden="true">
        {Array.from({ length: counts[name] }, (_, i) => <i key={i} className={name === "tp" || name === "fn" ? "bad" : ""} />)}
      </span>
    </div>
  );
  return (
    <div className={`fourfold by-${direction}`} role="group" aria-label={tr(`Matrice de confusion des ${tp + fn + fp + tn} clients`, `Confusion matrix of the ${tp + fn + fp + tn} clients`)}>
      <span />
      <span className="head">{tr("refusé", "refused")} <b>{tp + fp}</b></span>
      <span className="head">{tr("accepté", "accepted")} <b>{fn + tn}</b></span>
      <span className="head side">{tr("défaut", "default")} <b>{tp + fn}</b></span>
      {box("tp")}
      {box("fn")}
      <span className="head side">{tr("pas de défaut", "no default")} <b>{fp + tn}</b></span>
      {box("fp")}
      {box("tn")}
    </div>
  );
}

/** A matrix of two classes with its counts, and the share of its line under each. */
export function SmallMatrix({ counts, label }: { counts: Counts; label: string }): JSX.Element {
  const box = (name: keyof Cells) => {
    const line = name === "tp" || name === "fn" ? counts.tp + counts.fn : counts.fp + counts.tn;
    return (
      <div className="case">
        <span className="sr-only">{NAMES[name]}{tr(" : ", ": ")}</span>
        <strong>{grouped(counts[name])}</strong>
        <span className="case-share">{line ? percent(counts[name] / line) : "—"}</span>
      </div>
    );
  };
  return (
    <div className="fourfold small" role="group" aria-label={label}>
      <span />
      <span className="head">{tr("refusé", "refused")}</span>
      <span className="head">{tr("accepté", "accepted")}</span>
      <span className="head side">{tr("défaut", "default")}</span>
      {box("tp")}
      {box("fn")}
      <span className="head side">{tr("pas de défaut", "no default")}</span>
      {box("fp")}
      {box("tn")}
    </div>
  );
}

/** The error rates of two groups, one bar each, on the same scale from 0 to 100 %. */
export function GroupBars({ rows }: { rows: [label: string, a: number, b: number][] }): JSX.Element {
  return <PairBars label={tr("Les erreurs des deux groupes côte à côte", "The errors of the two groups side by side")} rows={rows} names={["A", "B"]} format={percent} />;
}

/** The four numbers a script prints, each under the name the reader gives it. */
export function PrintedMatrix({ layout }: { layout: Layout }): JSX.Element {
  return (
    <div className="printed" role="group" aria-label={tr("Le tableau affiché par le script", "The array the script prints")}>
      {LAYOUTS[layout].map((name, i) => (
        <div className="case" key={i}>
          <strong>{grouped(PRINTED[i])}</strong>
          <span className="case-name">{NAMES[name as keyof Cells]}</span>
        </div>
      ))}
    </div>
  );
}

const DIGITS = Array.from({ length: 10 }, (_, i) => i);
const images = (n: number) => tr(`${n} image${n > 1 ? "s" : ""}`, `${n} image${n === 1 ? "" : "s"}`);

/** What a cell shows: nothing when empty, and never zero when it is not. */
const inCell = (value: number, view: View) => (!value ? "" : view === "count" ? String(value) : value < 0.005 ? "<1" : String(Math.round(value * 100)));

/**
 * Ten digits written in lines, ten answers in columns. Right answers and errors
 * are tinted each on their own scale, so that the errors stay visible beside the
 * diagonal. The cells are for the pointer; the keyboard has the two sliders.
 */
export function DigitMatrix({ matrix, view, selected, outline = false, onSelect, label }: {
  matrix: Matrix; view: View; selected?: Place;
  /** Rings the darkest error of the view. */
  outline?: boolean;
  onSelect?: (next: Place) => void; label: string;
}): JSX.Element {
  const darkest = outline ? topError(matrix, view) : null;
  const most = (right: boolean) => Math.max(1e-9, ...DIGITS.flatMap((i) => DIGITS.filter((j) => (i === j) === right).map((j) => shown(matrix, view, i, j))));
  const [best, worst] = [most(true), most(false)];
  return (
    <div className="tens-wrap">
      <p className="muted small-text">
        {tr("En ligne, le chiffre écrit ; en colonne, la réponse du modèle. ", "In rows, the digit that was written; in columns, the model’s answer. ")}
        {view === "count" ? tr("Chaque case compte des images.", "Each cell counts images.")
          : tr(`Chaque case donne, en pour cent, la part de sa ${view === "row" ? "ligne" : "colonne"}.`, `Each cell gives, in percent, the share of its ${view === "row" ? "row" : "column"}.`)}
      </p>
      <div className="tens" role="group" aria-label={label}>
        <span />
        {DIGITS.map((j) => <span key={j} className="head">{j}</span>)}
        {DIGITS.map((i) => [
          <span key={`head-${i}`} className="head">{i}</span>,
          ...DIGITS.map((j) => {
            const value = shown(matrix, view, i, j);
            const strength = value ? Math.round(12 + (53 * value) / (i === j ? best : worst)) : 0;
            const chosen = selected?.truth === i && selected.answered === j;
            const ringed = darkest?.truth === i && darkest.answered === j;
            const text = inCell(value, view);
            const part = view === "count" || !text ? ""
              : tr(`, ${text === "<1" ? "moins de 1" : text} % de la ${view === "row" ? "ligne" : "colonne"}`, `, ${text === "<1" ? "under 1" : text}% of the ${view === "row" ? "row" : "column"}`);
            const name = tr(`${i} écrit, ${j} répondu : ${images(matrix[i][j])}${part}${ringed ? ", l’erreur la plus foncée" : ""}`,
              `${i} written, ${j} answered: ${images(matrix[i][j])}${part}${ringed ? ", the darkest error" : ""}`);
            const look = {
              className: `tally ${i === j ? "right" : "wrong"}${ringed ? " darkest" : ""}`,
              style: { "--k": strength } as CSSProperties,
            };
            return onSelect ? (
              <button key={`${i}-${j}`} type="button" tabIndex={-1} aria-pressed={chosen} aria-label={name} {...look}
                onClick={() => onSelect({ truth: i, answered: j })}>
                {text}
              </button>
            ) : (
              <span key={`${i}-${j}`} {...look}>
                <span aria-hidden="true">{text}</span>
                <span className="sr-only">{name}</span>
              </span>
            );
          }),
        ])}
      </div>
    </div>
  );
}

/** How many images of a cell are shown. */
const SHOTS = 8;

/** Some of the images of a cell, then the average images the model compared them with. */
export function CellImages({ examples, means, place }: { examples: Example[]; means: Image[]; place: Place }): JSX.Element {
  const { truth, answered } = place;
  const name = truth === answered ? tr(`Un ${truth} bien lu`, `A ${truth} read correctly`) : tr(`Un ${truth} pris pour un ${answered}`, `A ${truth} taken for a ${answered}`);
  const compared = truth === answered ? [truth] : [truth, answered];
  return (
    <>
      <figure className="plain">
        <figcaption>
          {truth === answered ? tr(`Des ${truth} bien lus`, `${truth}s read correctly`) : tr(`Des ${truth} pris pour des ${answered}`, `${truth}s taken for ${answered}s`)}
          {examples.length > SHOTS ? tr(`, ${SHOTS} images sur ${examples.length}`, `, ${SHOTS} images out of ${examples.length}`) : ""}
        </figcaption>
        {examples.length ? (
          <div className="maps cell-images">
            {examples.slice(0, SHOTS).map((e, i) => <PixelGrid key={i} values={e.image} width={160} label={`${name}, image ${i + 1}`} />)}
          </div>
        ) : <p className="muted">{tr("Aucune image dans cette case.", "No image in this cell.")}</p>}
      </figure>
      <figure className="plain">
        <figcaption>{truth === answered ? tr("L’image moyenne de ce chiffre, la plus proche des dix pour celles-ci.", "The average image of this digit, the closest of the ten for these.")
          : tr(`Les images moyennes du ${truth} et du ${answered} : celles-ci sont plus proches de la seconde, la plus proche des dix.`,
            `The average images of the ${truth} and of the ${answered}: these are closer to the second, the closest of the ten.`)}</figcaption>
        <div className="maps cell-images">
          {compared.map((digit) => (
            <figure key={digit}>
              <PixelGrid values={means[digit]} width={160} label={tr(`L’image moyenne des ${digit} appris`, `The average image of the ${digit}s learned`)} />
              <figcaption>{tr(`moyenne des ${digit}`, `average of the ${digit}s`)}</figcaption>
            </figure>
          ))}
        </div>
      </figure>
    </>
  );
}
