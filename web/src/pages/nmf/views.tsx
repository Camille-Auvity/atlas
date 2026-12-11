import type { JSX } from "react";
import { CurveKey, ErrorCurve, SignKey, TileRow } from "../../components/lab/nmfCharts";
import { data, errorCurve, fit, knobsOf, pcaRun, SHOWN, type NmfChallenge, type NmfKnobs } from "../../lib/challenges/nmf";
import { tr } from "../../lib/i18n";
import { BAR_NAMES } from "./settings";

/** What each part found is: the bar it is closest to, or a mixture. */
const captionsOf = (nearest: { part: number; cosine: number }[]): string[] =>
  nearest.map((n) => (n.cosine >= 0.9 ? BAR_NAMES[n.part] : tr("mélange", "mixture")));

/** The parts NMF finds, and four images beside what is rebuilt from them. */
export function PartsStage({ r, rounds, seed = 1, bare = false }: { r: number; rounds: number; seed?: number; bare?: boolean }): JSX.Element {
  const run = fit(r, rounds, seed);
  return (
    <>
      <TileRow tiles={run.parts} captions={captionsOf(run.nearest)} label={tr("Les parties que trouve NMF", "The parts NMF finds")} />
      {!bare && (
        <>
          <p className="muted small-text">{tr(`Au-dessus : les parties trouvées, chacune ramenée à 1. Ci-dessous, quatre images, puis ces mêmes images reconstruites par ${r} ${r === 1 ? "partie" : "parties"} ajoutées.`, `Above: the parts found, each brought to 1. Below, four images, then the same images rebuilt from ${r} ${r === 1 ? "part" : "parts"} added together.`)}</p>
          <TileRow tiles={data().slice(0, SHOWN)} label={tr("Quatre images de la table", "Four images of the table")} />
          <TileRow tiles={run.rebuilt} label={tr("Les mêmes images, reconstruites", "The same images, rebuilt")} />
        </>
      )}
    </>
  );
}

/** The parts of NMF above the components of PCA, on the same images. */
export function VersusStage({ r }: { r: number }): JSX.Element {
  const run = fit(r, 300);
  const p = pcaRun(r);
  return (
    <>
      <p className="muted small-text">{tr("NMF : des parties, toutes positives.", "NMF: parts, all positive.")}</p>
      <TileRow tiles={run.parts} captions={captionsOf(run.nearest)} label={tr("Les parties de NMF", "The parts of NMF")} />
      <p className="muted small-text">{tr("PCA : les directions de plus grande variance, de tous signes.", "PCA: the directions of greatest variance, of both signs.")}</p>
      <TileRow tiles={p.components} signed label={tr("Les composantes de PCA", "The components of PCA")} />
      <SignKey />
    </>
  );
}

/** The error of both methods by number of components, and the parts at the one looked at. */
export function RankStage({ r }: { r: number }): JSX.Element {
  const c = errorCurve();
  const run = fit(r, 300);
  return (
    <>
      <ErrorCurve ranks={c.ranks} nmf={c.nmf} pca={c.pca} at={r} label={tr("L’erreur de reconstruction selon le nombre de composantes", "The reconstruction error by number of components")} />
      <CurveKey />
      <TileRow tiles={run.parts} captions={captionsOf(run.nearest)} label={tr("Les parties que trouve NMF", "The parts NMF finds")} />
    </>
  );
}

/** The parts of a broken setting. */
export function Challenged({ challenge, knobs }: { challenge: NmfChallenge; knobs: NmfKnobs }): JSX.Element {
  const k = knobsOf(challenge, knobs);
  return <PartsStage r={k.rank} rounds={k.rounds} />;
}

/** The images alone, to look at. */
export function ImagesStage({ shown }: { shown: number }): JSX.Element {
  return (
    <TileRow tiles={data().slice(0, shown)} label={tr("Des images de la table", "Images of the table")} />
  );
}
