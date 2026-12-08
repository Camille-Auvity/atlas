import type { JSX } from "react";
import { Curves } from "../../components/lab/Curves";
import { AMBER, CORAL } from "../../components/lab/view";
import { choicesOf } from "../../lib/challenges/mixture";
import { KS } from "../../lib/demos/mixture";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

export function BicCurves({ selected, onSelect }: { selected: number; onSelect?: (index: number) => void }): JSX.Element {
  const choices = choicesOf();
  return (
    <>
      <h3>{tr("La log-vraisemblance monte toujours", "The log-likelihood always rises")}</h3>
      <Curves xs={KS} selected={selected} xName={tr("nombre de composantes k", "number of components k")} label={tr("Meilleure log-vraisemblance selon k", "Best log-likelihood by k")} zero={false} format={(v) => num(v, 0)} onSelect={onSelect}
        lines={[{ name: tr("log-vraisemblance", "log-likelihood"), color: CORAL, dots: true, values: choices.map((c) => c.loglik) }]} />
      <h3>{tr("BIC retire un prix par paramètre", "BIC charges a price per parameter")}</h3>
      <Curves xs={KS} selected={selected} xName={tr("nombre de composantes k", "number of components k")} label={tr("BIC selon k", "BIC by k")} zero={false} format={(v) => num(v, 0)} onSelect={onSelect}
        lines={[{ name: "BIC", color: AMBER, dots: true, values: choices.map((c) => c.bic) }]} />
    </>
  );
}
