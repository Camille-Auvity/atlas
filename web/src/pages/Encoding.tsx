import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { ENCODING_CHALLENGES, hood } from "../lib/challenges/encoding";
import { NOISE, rareEstimates, targetEncoded, trial, type Order, type Scheme, type TargetScheme } from "../lib/demos/encoding";
import { tr } from "../lib/i18n";
import { columnsReading, encodingReading, leakReading, rareReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { EncodingLesson } from "./encoding/Lesson";
import { EncodingMemo } from "./encoding/Memo";
import {
  ALL_SCHEMES, ASK, CODE_SCHEMES, COLUMN_SCHEMES, COLUMNS_Q, HANDLING_OPTIONS, HANDLING_Q, k, MOVE_Q, NOT_AT_ALL, OPENING, ORDER_OPTIONS, ORDER_Q, PARTS, percent,
  PULL_Q, SALES_Q, SCHEME_Q, TARGET_OPTIONS, TARGET_Q, type Part,
} from "./encoding/settings";
import { Challenged, Design, Leak, Prices, Rare } from "./encoding/views";

export default function Encoding(): JSX.Element {
  useDocumentTitle(tr("Atlas — Encodage des variables catégorielles", "Atlas — Categorical encoding"));

  const [part, setPart] = useState<Part>("codes");
  const [scheme, setScheme] = useState<Scheme>(OPENING.scheme);
  const [order, setOrder] = useState<Order>(OPENING.order);
  const [columns, setColumns] = useState<Scheme>(OPENING.columns);
  const [move, setMove] = useState(OPENING.move);
  const [sales, setSales] = useState(OPENING.sales);
  const [pull, setPull] = useState(OPENING.pull);
  const [target, setTarget] = useState<TargetScheme>(OPENING.target);
  const [pullTarget, setPullTarget] = useState(OPENING.pullTarget);
  const [broken, setBroken] = useState(() => untouched(ENCODING_CHALLENGES));

  const result = () => {
    if (part === "codes") {
      const t = trial(scheme, order);
      return (
        <ResultCard wide headline={[tr("Erreur sur 600 ventes nouvelles", "Error on 600 new sales"), k(t.test)]}
          reading={encodingReading({ scheme, order, test: t.test, noise: NOISE })}
          figures={[[tr("Le hasard seul", "Chance alone"), k(NOISE)], [tr("Erreur sur les ventes d’entraînement", "Error on the training sales"), k(t.train)], [tr("Colonnes écrites", "Columns written"), String(t.columns)]]} />
      );
    }
    if (part === "columns") {
      const t = trial(columns, order);
      return (
        <ResultCard wide headline={[tr("Colonnes indépendantes", "Independent columns"), tr(`${t.rank} sur ${t.columns}`, `${t.rank} of ${t.columns}`)]}
          reading={columnsReading({ scheme: columns, rank: t.rank, columns: t.columns })}
          figures={[[tr("Erreur sur 600 ventes nouvelles", "Error on 600 new sales"), k(t.test)], [tr("Prix donné à « Centre »", `Price given to “${hood("Centre")}”`), k(t.predicted[2])]]} />
      );
    }
    if (part === "rare") {
      const r = rareEstimates(sales, pull);
      return (
        <ResultCard wide headline={[tr("Écart d’un tirage à l’autre", "Spread from one draw to the next"), k(r.spread)]}
          reading={rareReading({ n: sales, pull, bias: r.bias, spread: r.spread })}
          figures={[[tr("Prix réel du quartier", "True price of the neighborhood"), k(r.truth)], [tr("Estimation moyenne des trente tirages", "Average estimate of the thirty draws"), k(r.truth + r.bias)],
            [tr("Erreur d’une estimation, au total", "Error of one estimate, overall"), k(r.rmse)]]} />
      );
    }
    const e = targetEncoded(target, pullTarget);
    return (
      <ResultCard wide headline={[tr("Erreur sur des ventes nouvelles", "Error on new sales"), k(e.test)]}
        reading={leakReading({ scheme: target, train: e.train, test: e.test, baseline: e.baseline })}
        figures={[[tr("Erreur sur les ventes d’entraînement", "Error on the training sales"), k(e.train)], [tr("Réponse constante", "Constant answer"), k(e.baseline)],
          [tr("Part de la réponse constante", "Share of the constant answer"), percent(e.test / e.baseline)]]} />
    );
  };

  const chart = () => {
    if (part === "codes") return <Prices scheme={scheme} order={order} />;
    if (part === "columns") return <Design scheme={columns} order={order} move={move} />;
    if (part === "rare") return <Rare sales={sales} pull={pull} />;
    return <Leak target={target} pull={pullTarget} />;
  };

  const controls = () => {
    if (part === "codes") {
      return (
        <>
          <Choice question={SCHEME_Q} value={scheme} options={CODE_SCHEMES} onChange={setScheme} />
          {scheme === "codes" && <Choice question={ORDER_Q} value={order} options={ORDER_OPTIONS} onChange={setOrder} />}
        </>
      );
    }
    if (part === "columns") {
      return (
        <>
          <Choice question={COLUMNS_Q} value={columns} options={COLUMN_SCHEMES} onChange={setColumns} />
          {columns === "trap" && <Slider question={MOVE_Q} value={move} output={k(move)} min={0} max={200} step={20} ends={[tr("rien", "nothing"), k(200)]} onChange={setMove} />}
        </>
      );
    }
    if (part === "rare") {
      return (
        <>
          <Slider question={SALES_Q} value={sales} output={String(sales)} min={1} max={40} ends={[tr("une seule", "only one"), tr("quarante", "forty")]} onChange={setSales} />
          <Slider question={PULL_Q} value={pull} output={String(pull)} min={0} max={20} ends={NOT_AT_ALL} onChange={setPull} />
        </>
      );
    }
    return (
      <>
        <Choice question={TARGET_Q} value={target} options={TARGET_OPTIONS} onChange={setTarget} />
        {target !== "naive" && <Slider question={PULL_Q} value={pullTarget} output={String(pullTarget)} min={0} max={20} ends={NOT_AT_ALL} onChange={setPullTarget} />}
      </>
    );
  };

  return (
    <FicheLayers to="/encodage-categories" title={tr("Encodage des variables catégorielles", "Categorical encoding")} minutes={12}
      lead={tr("Un modèle ne lit que des nombres. Écrivez un quartier en un nombre ou en colonnes, voyez ce que chaque écriture lui permet de dire, et ce qui casse avec un quartier jamais vu ou presque unique.",
        "A model reads only numbers. Write a neighborhood as a number or as columns, see what each way of writing lets it say, and what breaks with a neighborhood never seen or almost unique.")}
      goals={[
        tr("choisir entre des numéros et une colonne par catégorie ;", "choose between numbers and one column per category;"),
        tr("éviter le piège de la colonne de trop avec une constante ;", "avoid the trap of the column too many with an intercept;"),
        tr("écrire une catégorie rare ou presque unique sans que le modèle triche.", "write a rare or almost-unique category without the model cheating."),
      ]}
      needs={[{ to: "/train-test", name: tr("Train / test", "Train / test") }, { to: "/mise-a-l-echelle", name: tr("Mise à l’échelle", "Feature scaling") }]}
      lesson={(go) => <EncodingLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={ENCODING_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            if (challenge.id === "order") {
              return (
                <>
                  <Choice question={SCHEME_Q} value={knobs.scheme} options={ALL_SCHEMES} onChange={(next) => set({ scheme: next })} />
                  {knobs.scheme === "codes" && <Choice question={ORDER_Q} value={knobs.order} options={ORDER_OPTIONS} onChange={(next) => set({ order: next })} />}
                </>
              );
            }
            if (challenge.id === "stranger") return <Choice question={HANDLING_Q} value={knobs.handling} options={HANDLING_OPTIONS} onChange={(next) => set({ handling: next })} />;
            return (
              <>
                <Choice question={TARGET_Q} value={knobs.target} options={TARGET_OPTIONS} onChange={(next) => set({ target: next })} />
                {knobs.target !== "naive" && <Slider question={PULL_Q} value={knobs.pull} output={String(knobs.pull)} min={0} max={20} ends={NOT_AT_ALL} onChange={(next) => set({ pull: next })} />}
              </>
            );
          }} />
      )}
      memo={() => <EncodingMemo />} />
  );
}
