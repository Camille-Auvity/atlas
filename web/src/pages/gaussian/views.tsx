import type { JSX } from "react";
import { GpChart, GpKey } from "../../components/lab/gpCharts";
import { evidenceGrid, FIRST, hyperOf, LENGTHS, NOISES, ORDER, POINTS, run, SAMPLES, type GpChallenge, type GpKnobs } from "../../lib/challenges/gaussian";
import type { Hyper } from "../../lib/demos/gaussian";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

/** The points a run has observed, in the order they were seen. */
const seenPoints = (seen: number) => (seen >= POINTS.length ? POINTS : ORDER.slice(0, seen).map((i) => POINTS[i]));

/** The curve and the band of a process, after `seen` points. */
export function FitStage({ h = FIRST, seen = POINTS.length, curves = 0, marker = null, bare = false }: { h?: Hyper; seen?: number; curves?: number; marker?: number | null; bare?: boolean }): JSX.Element {
  const r = run(h, seen, curves);
  return (
    <>
      <GpChart points={seenPoints(seen)} mean={r.mean} spread={r.spread} curves={r.curves} marker={marker}
        label={tr("Les points observés, la courbe moyenne du processus et sa bande de 95 %", "The observed points, the mean curve of the process and its 95% band")} />
      {!bare && <GpKey curves={curves > 0} />}
    </>
  );
}

/** The curves a process draws before any point is seen. */
export function PriorStage({ length, amplitude = FIRST.amplitude }: { length: number; amplitude?: number }): JSX.Element {
  return <FitStage h={{ ...FIRST, length, amplitude }} seen={0} curves={SAMPLES} />;
}

/** Every reach and noise with the evidence of the points; the pair with the highest is marked. */
export function EvidenceStage({ length, noise, onPick }: { length: number; noise: number; onPick?: (length: number, noise: number) => void }): JSX.Element {
  const { cells, chosen } = evidenceGrid();
  return (
    <>
      <div className="panel hand">
        <table className="fit pick-grid">
          <thead><tr><th scope="col">ℓ \ {tr("bruit", "noise")}</th>{NOISES.map((n) => <th key={n} scope="col">{num(n, 2)}</th>)}</tr></thead>
          <tbody>
            {LENGTHS.map((l) => (
              <tr key={l}>
                <th scope="row">{num(l, 1)}</th>
                {NOISES.map((n) => {
                  const cell = cells.find((c) => c.length === l && c.noise === n)!;
                  const label = tr(`ℓ = ${num(l, 1)}, bruit ${num(n, 2)} : vraisemblance ${num(cell.evidence, 0)}`, `ℓ = ${num(l, 1)}, noise ${num(n, 2)}: evidence ${num(cell.evidence, 0)}`);
                  // The paler, the less likely: a scale that saturates at 40 under the highest.
                  const shade = Math.round(Math.min(1, (chosen.evidence - cell.evidence) / 40) * 70);
                  return (
                    <td key={n} className={`${l === length && n === noise ? "picked" : ""}`.trim()} style={{ background: `color-mix(in srgb, var(--coral) ${shade}%, transparent)` }}>
                      {onPick ? <button type="button" aria-label={label} onClick={() => onPick(l, n)}>{num(cell.evidence, 0)}</button> : <span title={label}>{num(cell.evidence, 0)}</span>}
                      {cell === chosen && <b className="kept-mark" aria-label={tr("la plus vraisemblable", "the most likely")}>✓</b>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small-text">{tr("Vraisemblance des 16 points (en log), pour chaque couple, avec l’amplitude à 1. ✓ : la plus haute, sans point de validation. Cadre : le couple que vous regardez.", "Evidence of the 16 points (in log), for each pair, with the amplitude at 1. ✓: the highest, without any validation point. Frame: the pair you are looking at.")}</p>
      <FitStage h={{ ...FIRST, length, noise }} />
    </>
  );
}

/** The curve and the band of a broken process. */
export function Challenged({ challenge, knobs }: { challenge: GpChallenge; knobs: GpKnobs }): JSX.Element {
  return <FitStage h={hyperOf(challenge.id, knobs)} />;
}
