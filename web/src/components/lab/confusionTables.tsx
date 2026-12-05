import { type CSSProperties, type JSX } from "react";
import type { Example, Image } from "../../lib/demos/cnn";
import { LAYOUTS, PRINTED, shown, topError, type Layout, type Matrix, type Place, type View } from "../../lib/demos/confusion";
import type { Cells, Counts } from "../../lib/demos/roc";
import { fr } from "../../lib/format";
import { PixelGrid } from "./convCharts";

// Confusion matrices drawn as boxes rather than as charts: what was written, or
// what happened, in lines; what the model answered in columns.

const percent = (v: number) => `${fr(v * 100, 1)} %`;
const grouped = (v: number) => v.toLocaleString("fr-FR");

export type Direction = "row" | "column" | "total";

const NAMES: Record<keyof Cells, string> = { tp: "vrais positifs", fn: "faux négatifs", fp: "faux positifs", tn: "vrais négatifs" };

/** The share a cell holds of what the chosen direction divides by. */
function shareOf(cells: Cells, name: keyof Cells, direction: Direction): string {
  const { tp, fn, fp, tn } = cells;
  const line = name === "tp" || name === "fn" ? tp + fn : fp + tn;
  const column = name === "tp" || name === "fp" ? tp + fp : fn + tn;
  const all = tp + fn + fp + tn;
  if (direction === "row") return line ? `${percent(cells[name] / line)} de sa ligne` : "ligne vide";
  if (direction === "column") return column ? `${percent(cells[name] / column)} de sa colonne` : "colonne vide";
  return `${percent(cells[name] / all)} des ${all}`;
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
    <div className={`fourfold by-${direction}`} role="group" aria-label={`Matrice de confusion des ${tp + fn + fp + tn} clients`}>
      <span />
      <span className="head">refusé <b>{tp + fp}</b></span>
      <span className="head">accepté <b>{fn + tn}</b></span>
      <span className="head side">défaut <b>{tp + fn}</b></span>
      {box("tp")}
      {box("fn")}
      <span className="head side">pas de défaut <b>{fp + tn}</b></span>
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
        <span className="sr-only">{NAMES[name]} : </span>
        <strong>{grouped(counts[name])}</strong>
        <span className="case-share">{line ? percent(counts[name] / line) : "—"}</span>
      </div>
    );
  };
  return (
    <div className="fourfold small" role="group" aria-label={label}>
      <span />
      <span className="head">refusé</span>
      <span className="head">accepté</span>
      <span className="head side">défaut</span>
      {box("tp")}
      {box("fn")}
      <span className="head side">pas de défaut</span>
      {box("fp")}
      {box("tn")}
    </div>
  );
}

/** The error rates of two groups, one bar each, on the same scale from 0 to 100 %. */
export function GroupBars({ rows }: { rows: [label: string, a: number, b: number][] }): JSX.Element {
  return (
    <div className="pair-bars" role="group" aria-label="Les erreurs des deux groupes côte à côte">
      {rows.map(([label, a, b]) => (
        <div key={label}>
          <span className="pair-name">{label}</span>
          {([["A", a], ["B", b]] as const).map(([name, v]) => (
            <span key={name} className={`pair-bar ${name === "A" ? "first" : "second"}`}>
              <b>{name}</b>
              <span className="pair-track"><i style={{ width: `${v * 100}%` }} /></span>
              <span className="value">{percent(v)}</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

/** The four numbers a script prints, each under the name the reader gives it. */
export function PrintedMatrix({ layout }: { layout: Layout }): JSX.Element {
  return (
    <div className="printed" role="group" aria-label="Le tableau affiché par le script">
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
const images = (n: number) => `${n} image${n > 1 ? "s" : ""}`;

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
      <p className="muted small-text">En ligne, le chiffre écrit ; en colonne, la réponse du modèle. {view === "count" ? "Chaque case compte des images." : `Chaque case donne, en pour cent, la part de sa ${view === "row" ? "ligne" : "colonne"}.`}</p>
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
            const part = view === "count" || !text ? "" : `, ${text === "<1" ? "moins de 1" : text} % de la ${view === "row" ? "ligne" : "colonne"}`;
            const name = `${i} écrit, ${j} répondu : ${images(matrix[i][j])}${part}${ringed ? ", l’erreur la plus foncée" : ""}`;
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
  const name = truth === answered ? `Un ${truth} bien lu` : `Un ${truth} pris pour un ${answered}`;
  const compared = truth === answered ? [truth] : [truth, answered];
  return (
    <>
      <figure className="plain">
        <figcaption>{truth === answered ? `Des ${truth} bien lus` : `Des ${truth} pris pour des ${answered}`}{examples.length > SHOTS ? `, ${SHOTS} images sur ${examples.length}` : ""}</figcaption>
        {examples.length ? (
          <div className="maps cell-images">
            {examples.slice(0, SHOTS).map((e, i) => <PixelGrid key={i} values={e.image} width={160} label={`${name}, image ${i + 1}`} />)}
          </div>
        ) : <p className="muted">Aucune image dans cette case.</p>}
      </figure>
      <figure className="plain">
        <figcaption>{truth === answered ? "L’image moyenne de ce chiffre, la plus proche des dix pour celles-ci."
          : `Les images moyennes du ${truth} et du ${answered} : celles-ci sont plus proches de la seconde, la plus proche des dix.`}</figcaption>
        <div className="maps cell-images">
          {compared.map((digit) => (
            <figure key={digit}>
              <PixelGrid values={means[digit]} width={160} label={`L’image moyenne des ${digit} appris`} />
              <figcaption>moyenne des {digit}</figcaption>
            </figure>
          ))}
        </div>
      </figure>
    </>
  );
}
