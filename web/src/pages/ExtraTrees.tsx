import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { count, EXTRA, EXTRA_CHALLENGES, extraRun, type Recipe } from "../lib/challenges/extra";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { extraReading, noiseTreesReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { ExtraLesson } from "./extra/Lesson";
import { ExtraMemo } from "./extra/Memo";
import { ASK, LEAF_OPTIONS, LEAF_Q, NOISE_OPTIONS, NOISE_Q, PARTS, percent, RECIPE_OPTIONS, RECIPE_Q, SIZE_Q, triesOptions, TRIES_Q, type Part } from "./extra/settings";
import { Challenged, RecipeLines, TreePair } from "./extra/views";

const { size: B } = EXTRA;

export default function ExtraTrees(): JSX.Element {
  useDocumentTitle(tr("Atlas — Extra-trees", "Atlas — Extra-trees"));

  const [part, setPart] = useState<Part>("trees");
  const [recipe, setRecipe] = useState<Recipe>("extra");
  const [size, setSize] = useState(20);
  const [tries, setTries] = useState(1);
  const [minLeaf, setMinLeaf] = useState(1);
  const [noise, setNoise] = useState(true);
  const [tries2, setTries2] = useState(1);
  const [minLeaf2, setMinLeaf2] = useState(1);
  const [broken, setBroken] = useState(() => untouched(EXTRA_CHALLENGES));

  const run = extraRun({ recipe, tries, minLeaf, noise: false });
  const other = extraRun({ recipe: recipe === "extra" ? "forest" : "extra", tries, minLeaf, noise: false });
  const extra2 = extraRun({ recipe: "extra", tries: tries2, minLeaf: minLeaf2, noise });
  const forest2 = extraRun({ recipe: "forest", tries: tries2, minLeaf: minLeaf2, noise });
  const clean2 = extraRun({ recipe: "extra", tries: tries2, minLeaf: minLeaf2, noise: false });
  const reset = () => {
    setRecipe("extra");
    setSize(20);
    setTries(1);
    setMinLeaf(1);
    setNoise(true);
    setTries2(1);
    setMinLeaf2(1);
  };
  const more = (
    <details className="more">
      <summary>{tr("Un autre réglage", "More settings")}</summary>
      <div className="control-block row"><button type="button" className="btn small" onClick={reset}>{tr("Réinitialiser", "Reset")}</button></div>
    </details>
  );
  const chooseNoise = (next: boolean) => {
    setNoise(next);
    if (!next && tries2 > 2) setTries2(2);
  };

  return (
    <FicheLayers to="/extra-trees" title={tr("Extra-trees", "Extra-trees")} minutes={14}
      lead={tr("Une forêt d’arbres dont chaque coupe est tirée au hasard au lieu d’être cherchée. Beaucoup moins de coupes à comparer, des arbres profonds et très différents, et une moyenne qui rattrape : à régler avec une feuille minimale.",
        "A forest of trees in which each cut is drawn at random instead of being searched for. Far fewer cuts to compare, deep and very different trees, and an average that makes up: to be set with a minimum leaf.")}
      goals={[
        tr("comprendre ce qu’on gagne et ce qu’on perd en tirant la coupe au lieu de la chercher ;", "understand what is gained and lost by drawing the cut instead of searching for it;"),
        tr("voir pourquoi une feuille minimale est le réglage qui compte le plus ;", "see why a minimum leaf is the setting that matters most;"),
        tr("savoir quand les colonnes inutiles gênent, et quoi y faire.", "know when useless columns get in the way, and what to do."),
      ]}
      needs={[{ to: "/foret-aleatoire", name: tr("Forêt aléatoire", "Random forest") }, { to: "/arbre-de-decision", name: tr("Arbre de décision", "Decision tree") }]}
      lesson={(go) => <ExtraLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={part === "trees" ? (
            <ResultCard headline={[tr("Erreur sur des clients neufs", "Error on new clients"), percent(run.history[size - 1])]}
              reading={extraReading({ recipe, error: run.history[B - 1], other: other.history[B - 1], leaves: run.leaves, cuts: run.cuts, otherCuts: other.cuts, n: EXTRA.n })}
              figures={[
                [tr(`Erreur avec ${B} arbres`, `Error with ${B} trees`), percent(run.history[B - 1])],
                [tr("Erreur d’un arbre seul", "Error of a single tree"), percent(run.singles[size - 1])],
                [tr("Feuilles par arbre", "Leaves per tree"), num(run.leaves, 0)],
                [tr(`Coupes comparées (${B} arbres)`, `Cuts compared (${B} trees)`), count(run.cuts)],
              ]} />
          ) : (
            <ResultCard headline={[tr("Erreur sur des clients neufs", "Error on new clients"), percent(extra2.history[B - 1])]}
              reading={noiseTreesReading({ noise, tries: tries2, error: extra2.history[B - 1], clean: clean2.history[B - 1] })}
              figures={[
                [tr("Forêt aléatoire", "Random forest"), percent(forest2.history[B - 1])],
                [tr("Extra-trees sans colonnes de hasard", "Extra-trees without random columns"), percent(clean2.history[B - 1])],
                [tr("Coupes comparées, extra-trees", "Cuts compared, extra-trees"), count(extra2.cuts)],
                [tr("Coupes comparées, forêt", "Cuts compared, forest"), count(forest2.cuts)],
              ]} />
          )}
          controls={part === "trees" ? (
            <>
              <Choice question={RECIPE_Q} value={recipe} options={RECIPE_OPTIONS} onChange={setRecipe} />
              <Slider question={SIZE_Q} value={size} output={String(size)} min={1} max={B} step={1} ends={["1", String(B)]} onChange={setSize} />
              <Choice question={TRIES_Q} value={tries} options={triesOptions(false)} onChange={setTries} />
              <Choice question={LEAF_Q} value={minLeaf} options={LEAF_OPTIONS} onChange={setMinLeaf} />
              {more}
            </>
          ) : (
            <>
              <Choice question={NOISE_Q} value={noise} options={NOISE_OPTIONS} onChange={chooseNoise} />
              <Choice question={TRIES_Q} value={tries2} options={triesOptions(noise)} onChange={setTries2} />
              <Choice question={LEAF_Q} value={minLeaf2} options={LEAF_OPTIONS} onChange={setMinLeaf2} />
              {more}
            </>
          )}>
          {part === "trees" ? <TreePair run={run} size={size} /> : <RecipeLines tries={tries2} minLeaf={minLeaf2} noise={noise} />}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={EXTRA_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("recipe") && <Choice question={RECIPE_Q} value={knobs.recipe} options={RECIPE_OPTIONS} onChange={(next) => set({ recipe: next })} />}
              {challenge.offers.includes("tries") && <Choice question={TRIES_Q} value={knobs.tries} options={triesOptions(challenge.id === "noise")} onChange={(next) => set({ tries: next })} />}
              {challenge.offers.includes("minLeaf") && <Choice question={LEAF_Q} value={knobs.minLeaf} options={LEAF_OPTIONS} onChange={(next) => set({ minLeaf: next })} />}
            </>
          )} />
      )}
      memo={() => <ExtraMemo />} />
  );
}
