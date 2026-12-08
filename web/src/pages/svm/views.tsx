import type { JSX } from "react";
import { Slider } from "../../components/lab/Controls";
import { SvmChart } from "../../components/lab/svmCharts";
import { AMBER, CORAL, SKY, TEXT } from "../../components/lab/view";
import { BORROWERS } from "../../lib/challenges/knn";
import { GAMMAS, kernelRun, marginRun, OVERLAP, round, softRun, svmRun, type SvmChallenge, type SvmKnobs } from "../../lib/challenges/svm";
import { decision, type Kernel } from "../../lib/demos/svm";
import { tr } from "../../lib/i18n";
import { indices, PRICE_ENDS, PRICE_Q, REACH_ENDS, REACH_Q } from "./settings";

/** The slider of the price of an intrusion, over a list of prices. */
export function Price({ values, value, onChange }: { values: number[]; value: number; onChange: (next: number) => void }): JSX.Element {
  return <Slider question={PRICE_Q} value={values.indexOf(value)} output={round(value)} min={0} max={values.length - 1} ends={PRICE_ENDS} onChange={(i) => onChange(values[i])} />;
}

/** The slider of how far the similarity reaches. */
export function Reach({ value, onChange }: { value: number; onChange: (next: number) => void }): JSX.Element {
  return <Slider question={REACH_Q} value={GAMMAS.indexOf(value)} output={round(value)} min={0} max={GAMMAS.length - 1} ends={REACH_ENDS} onChange={(i) => onChange(GAMMAS[i])} />;
}

export function Key({ also }: { also?: JSX.Element }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: CORAL }} /><b>{tr("défaut, et côté « défaut » de la frontière", "default, and the “default” side of the boundary")}</b></span>
      <span><i style={{ background: SKY }} /><b>{tr("sans défaut", "no default")}</b></span>
      <span><i style={{ background: TEXT }} /><b>{tr("cerclé : un vecteur de support", "circled: a support vector")}</b></span>
      {also}
    </div>
  );
}

/** The widest strip, and the client the reader places. */
export function Margin({ client, fault, onSelect }: { client: [number, number]; fault: 0 | 1; onSelect: (client: [number, number]) => void }): JSX.Element {
  const margin = marginRun(client, fault);
  return (
    <>
      <SvmChart rows={margin.rows} field={(p) => decision(margin.model, p)} ghost={(p) => decision(margin.base, p)}
        support={indices(margin.model.support)} margins client={margin.rows.length - 1} onSelect={onSelect}
        label={tr("Les clients, la frontière, sa marge et votre client", "The clients, the boundary, its margin and your client")} />
      <Key also={<><span><i style={{ background: TEXT }} /><b>{tr("le losange : votre client", "the diamond: your client")}</b></span><span><i style={{ background: AMBER }} /><b>{tr("la frontière sans lui", "the boundary without it")}</b></span></>} />
      <p className="muted small-text">{tr(`${margin.rows.length - 1} anciens clients simulés, et le vôtre : cliquez sur le plan pour le déplacer. Trait plein : la frontière, où le score vaut 0. Tirets : les bords de la marge, où il vaut −1 et 1.`,
        `${margin.rows.length - 1} simulated past clients, and yours: click on the plane to move it. Solid line: the boundary, where the score is 0. Dashes: the edges of the margin, where it is −1 and 1.`)}</p>
    </>
  );
}

/** Clients that mix, and the boundary at a given price of an intrusion. */
export function Soft({ price }: { price: number }): JSX.Element {
  const run = softRun(price);
  return (
    <>
      <SvmChart rows={OVERLAP.train} field={(p) => decision(run.model, p)} support={indices(run.model.support)} margins
        label={tr("Des clients qui se mêlent, la frontière et sa marge", "Clients that mix, the boundary and its margin")} />
      <Key />
      <p className="muted small-text">{tr(`${OVERLAP.train.length} anciens clients simulés ; l’erreur sur les nouveaux est mesurée sur ${OVERLAP.test.length} autres. Ici elle bouge peu : les deux groupes se chevauchent, et C change surtout sur quels clients la frontière s’appuie.`,
        `${OVERLAP.train.length} simulated past clients; the error on new ones is measured on ${OVERLAP.test.length} others. Here it hardly moves: the two groups overlap, and C mostly changes which clients the boundary rests on.`)}</p>
    </>
  );
}

/** The disk of defaults and the boundary a kernel draws. */
export function Disk({ kernel }: { kernel: Kernel }): JSX.Element {
  const run = kernelRun(kernel);
  return (
    <>
      <SvmChart rows={BORROWERS.train} field={run.field} support={indices(run.model.support)} margins={false}
        label={tr("Les clients en disque et la frontière que trace le noyau", "The clients in a disk and the boundary the kernel draws")} />
      <Key />
    </>
  );
}

/** The rare defaults, and the boundary at a given weight on their intrusions. */
export function Rare({ weight }: { weight: number }): JSX.Element {
  const run = svmRun("rare", { C: 1, gamma: 1, weight });
  return (
    <>
      <SvmChart rows={run.rows} field={run.field} support={indices(run.model.support)} margins
        label={tr("Les clients dont les défauts sont rares et la frontière de la machine", "The clients whose defaults are rare, and the boundary of the machine")} />
      <Key />
    </>
  );
}

/** The chart of a broken machine. */
export function Challenged({ challenge, knobs }: { challenge: SvmChallenge; knobs: SvmKnobs }): JSX.Element {
  const run = svmRun(challenge.id, knobs);
  return (
    <>
      <SvmChart rows={run.rows} field={run.field} support={indices(run.model.support)} margins={challenge.id !== "gamma"}
        client={challenge.id === "mislabel" ? run.rows.length - 1 : null} label={tr("Les clients et la frontière de la machine à réparer", "The clients and the boundary of the machine to fix")} />
      <Key also={challenge.id === "gamma" ? undefined : (
        <>
          <span><i style={{ background: TEXT }} /><b>{tr("tirets : les bords de la marge", "dashes: the edges of the margin")}</b></span>
          {challenge.id === "mislabel" && <span><i style={{ background: CORAL }} /><b>{tr("le losange : le client mal étiqueté", "the diamond: the mislabeled client")}</b></span>}
        </>
      )} />
    </>
  );
}
