import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { GroupPlane, SideTree, Tree } from "../../components/lab/hierarchyCharts";
import { useStepper } from "../../components/lab/useStepper";
import { MUTED } from "../../components/lab/view";
import { DAYS, groupsOf, LINKAGE_NAMES, MERGING, SECTORS, shapeRun, shortRun } from "../../lib/challenges/hierarchy";
import { cutAt, cutInto, found, LINKAGES, mergeColours, members, type Linkage } from "../../lib/demos/hierarchy";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { linkReading, mergeReading, stockReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { colourOf, DAYS_QUESTION, FROM, HEIGHT_QUESTION, LINK_OPTIONS, LINK_QUESTION, madeLinks, percent, SHAPE_OPTIONS, SHAPE_QUESTION, STEPS, TO } from "./settings";
import { PeriodTree, SectorKey } from "./views";

/** The lesson of hierarchical clustering: merging the closest, the linkage, cutting the tree, a tree drawn on too few days. */
export function HierarchyLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [shape, setShape] = useState<"round" | "long" | "unequal">("long");
  const [linkage, setLinkage] = useState<Linkage>("average");
  const [height, setHeight] = useState(0.9);
  const [days, setDays] = useState(DAYS.indexOf(250));
  const [spoken, setSpoken] = useState({ jump: false, cut: false });
  const player = useStepper(1, STEPS, 800);

  const done = player.step - 1;
  const { points, names, merges } = MERGING;
  const colours = mergeColours(merges, done).map((c) => (c === null ? MUTED : colourOf(c)));
  const last = done > 0 ? merges[done - 1].height : null;
  const next = done < merges.length ? merges[done].height : null;

  const shaped = shapeRun(shape, linkage);
  const k = groupsOf(shaped.cloud);

  const { returns, merges: tree } = SECTORS;
  const left = cutAt(tree, height);
  const cut = cutInto(tree, left);
  const madeAtCut = tree.length + 1 - left;
  const grouped = Array.from({ length: Math.max(...cut) + 1 }, (_, g) => cut.filter((l) => l === g).length);
  const firstLeaf = (merge: number) => members(tree, tree.length + 1 + merge)[0];
  const exact = left === returns.sectors.length && found(cut, returns.sector) === 1;

  const run = shortRun(DAYS[days]);

  // The questions are answered from the trees themselves.
  const ratios = merges.slice(1).map((m, i) => m.height / merges[i].height);
  const jumpAt = ratios.indexOf(Math.max(...ratios)) + 1; // merges made when the next one costs the most
  const jumpGroups = STEPS - jumpAt;
  const groupOptions = [...new Set([2, 3, 5, 8, jumpGroups])].sort((a, b) => a - b);
  const linkFound = LINKAGES.map((l) => shapeRun("long", l).found);
  const linkRight = linkFound.indexOf(Math.max(...linkFound));
  const cutOptions = [0.9, 1, 1.2];
  const cutRuns = cutOptions.map((h) => { const l = cutAt(tree, h); return { l, exact: l === returns.sectors.length && found(cutInto(tree, l), returns.sector) === 1 }; });
  const cutRight = cutRuns.findIndex((r) => r.exact);
  const few = shortRun(20);
  const many = shortRun(250);
  const fewRight = few.same >= 11 ? 0 : few.same >= 4 ? 1 : 2;

  const stage = (active: number) => {
    if (active === 0) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("groupes restants", "groups left")} <b>{STEPS - done}</b></span>
            <span>{tr("fusions faites", "merges made")} <b>{done}</b></span>
            <span>{tr("distance de la dernière", "distance of the last")} <b>{last === null ? "—" : num(last, 2)}</b></span>
          </div>
          <div className="panel">
            <GroupPlane points={points} names={names} colours={colours} links={madeLinks(done)} label={tr("Les quatorze points et les groupes déjà formés", "The fourteen points and the groups already formed")} />
          </div>
          <Tree merges={merges} names={names} done={done} colour={(leaf) => colours[leaf]} label={tr("L’arbre des fusions déjà faites", "The tree of the merges already made")} />
          <p className="muted small-text">{tr("En bas, l’arbre : la hauteur d’une fusion est la distance entre les deux groupes réunis (lien moyen).", "Below, the tree: the height of a merge is the distance between the two groups joined (average linkage).")}</p>
        </>
      );
    }
    if (active === 1) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("points dans le bon groupe", "points in the right group")} <b>{percent(shaped.found)}</b></span>
            <span>{tr("groupes demandés", "groups requested")} <b>{k}</b></span>
          </div>
          <div className="panel">
            <GroupPlane points={shaped.cloud.points} colours={shaped.labels.map(colourOf)} label={tr("Le nuage, coloré selon les groupes de l’arbre coupé", "The cloud, colored by the groups of the cut tree")} />
          </div>
          <p className="muted small-text">{tr(`L’arbre est coupé en ${k} groupes, le vrai nombre.`, `The tree is cut into ${k} groups, the true number.`)}</p>
        </>
      );
    }
    if (active === 2) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("nombre de groupes", "number of groups")} <b>{left}</b></span>
            <span>{tr("distance de coupe", "cut distance")} <b>{num(height, 2)}</b></span>
            <span>{tr("secteurs retrouvés", "sectors found")} <b>{exact ? tr("oui", "yes") : tr("non", "no")}</b></span>
          </div>
          <div className="panel">
            <SideTree merges={tree} names={returns.names} from={FROM} to={TO} cut={height}
              branch={(i) => (i < madeAtCut && grouped[cut[firstLeaf(i)]] > 1 ? colourOf(cut[firstLeaf(i)]) : MUTED)} label={tr("L’arbre des douze titres et la hauteur de coupe", "The tree of the twelve stocks and the cut height")} />
          </div>
          <SectorKey />
        </>
      );
    }
    return (
      <>
        <div className="lesson-readout">
          <span>{tr("jours par période", "days per period")} <b>{DAYS[days]}</b></span>
          <span>{tr("titres rangés pareil", "stocks grouped alike")} <b>{tr(`${run.same} sur 12`, `${run.same} of 12`)}</b></span>
          <span>{tr("avec leur secteur", "with their sector")} <b>{tr(`${run.right} sur 12`, `${run.right} of 12`)}</b></span>
        </div>
        <div className="panel">
          <PeriodTree period={run.first} title={tr(`première période de ${DAYS[days]} jours`, `first period of ${DAYS[days]} days`)} />
          <PeriodTree period={run.second} title={tr(`une autre période de ${DAYS[days]} jours`, `another period of ${DAYS[days]} days`)} />
        </div>
        <SectorKey />
      </>
    );
  };

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Réunir les deux plus proches", "Join the two closest")}
          keep={spoken.jump ? tr("on part d’un groupe par observation et on réunit toujours les deux plus proches ; un grand saut de distance entre deux fusions signale une coupe naturelle.", "you start with one group per observation and always join the two closest; a big jump in distance between two merges signals a natural cut.") : undefined}>
          <p>{tr("Quatorze clients sur deux mesures. Chacun part seul ; à chaque pas, les deux groupes les plus proches fusionnent, et l’arbre note la distance de la fusion. On s’arrête quand il n’en reste qu’un.", "Fourteen clients on two measures. Each starts alone; at each step, the two closest groups merge, and the tree notes the distance of the merge. You stop when only one is left.")}</p>
          <Quiz question={tr("Parmi ces nombres de groupes restants, après lequel la fusion suivante coûte-t-elle le plus cher par rapport à la précédente ?", "Among these numbers of groups left, after which does the next merge cost the most compared with the previous one?")}
            options={groupOptions.map((g) => tr(`${g} groupes`, `${g} groups`))}
            right={groupOptions.indexOf(jumpGroups)}
            onAnswer={() => { setSpoken((s) => ({ ...s, jump: true })); player.go(jumpAt + 1); }}
            why={tr(`Avec ${jumpGroups} groupes restants, la fusion suivante est à ${num(merges[jumpAt].height, 2)}, contre ${num(merges[jumpAt - 1].height, 2)} pour la précédente : ${num(ratios[jumpAt - 1], 1)} fois plus. Les trois nuages sont faits, les réunir coûte cher : c’est la coupe naturelle.`,
              `With ${jumpGroups} groups left, the next merge is at ${num(merges[jumpAt].height, 2)}, against ${num(merges[jumpAt - 1].height, 2)} for the previous one: ${num(ratios[jumpAt - 1], 1)} times more. The three clouds are made, joining them costs a lot: that is the natural cut.`)} />
          <Do>
            <div className="row">
              <button type="button" className="btn primary" disabled={done >= merges.length} onClick={() => player.go(player.step + 1)}>{tr("Étape suivante", "Next step")}</button>
              <button type="button" className="btn" onClick={player.toggle}>{player.running ? tr("Pause", "Pause") : tr("Lecture", "Play")}</button>
              <button type="button" className="btn" onClick={() => player.go(1)}>{tr("Recommencer", "Start again")}</button>
            </div>
          </Do>
          <See>{mergeReading({ done, groups: STEPS - done, last: last ?? 0, next })}</See>
        </Step>

        <Step title={tr("Le lien décide de la forme", "The linkage decides the shape")}
          keep={tr("le lien change tout : le simple suit les formes allongées, Ward et le complet préfèrent des groupes compacts.", "the linkage changes everything: single follows elongated shapes, Ward and complete prefer compact groups.")}>
          <p>{tr("Réunir deux points est simple. Réunir deux groupes demande de choisir comment mesurer leur distance : la paire la plus proche (simple), la plus éloignée (complet), la moyenne de toutes les paires (moyen), ou l’écart des centres (Ward).", "Joining two points is simple. Joining two groups requires choosing how to measure their distance: the closest pair (single), the farthest (complete), the mean of all pairs (average), or the gap between the centers (Ward).")}</p>
          <Quiz question={tr("Sur deux nuages allongés, quel lien retrouve la forme des groupes ?", "On two elongated clouds, which linkage recovers the shape of the groups?")}
            options={LINKAGES.map((l) => LINKAGE_NAMES[l])}
            right={linkRight}
            onAnswer={() => { setShape("long"); setLinkage(LINKAGES[linkRight]); }}
            why={tr(`${LINKAGES.map((l, i) => `${LINKAGE_NAMES[l]} ${percent(linkFound[i])}`).join(", ")} des points dans le bon groupe. Le lien ${LINKAGE_NAMES[LINKAGES[linkRight]]} suit la bande de proche en proche ; les autres coupent les nuages au milieu pour garder des groupes compacts.`,
              `${LINKAGES.map((l, i) => `${LINKAGE_NAMES[l]} ${percent(linkFound[i])}`).join(", ")} of the points in the right group. The ${LINKAGE_NAMES[LINKAGES[linkRight]]} linkage follows the band from point to point; the others cut the clouds in the middle to keep compact groups.`)} />
          <Do>
            <Choice question={SHAPE_QUESTION} value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
            <Choice question={LINK_QUESTION} value={linkage} options={LINK_OPTIONS} onChange={setLinkage} />
          </Do>
          <See>{linkReading({ linkage, found: shaped.found })}</See>
        </Step>

        <Step title={tr("Couper l’arbre", "Cut the tree")}
          keep={spoken.cut ? tr("le nombre de groupes se choisit après coup, en coupant l’arbre à la hauteur voulue.", "the number of groups is chosen afterward, by cutting the tree at the height you want.") : undefined}>
          <p>{tr("Douze titres simulés, deux ans de rendements. Deux titres sont proches quand ils montent et baissent ensemble : leur distance est √(2 (1 − corrélation)). On coupe l’arbre d’un trait horizontal, et chaque branche tranchée est un groupe.", "Twelve simulated stocks, two years of returns. Two stocks are close when they rise and fall together: their distance is √(2 (1 − correlation)). The tree is cut with a horizontal line, and each branch cut is a group.")}</p>
          <Quiz question={tr("À laquelle de ces distances de coupe retrouve-t-on exactement les quatre secteurs, que l’arbre n’a jamais vus ?", "At which of these cut distances do you find exactly the four sectors, which the tree has never seen?")}
            options={cutOptions.map((h) => num(h, 1))}
            right={cutRight}
            onAnswer={() => { setSpoken((s) => ({ ...s, cut: true })); setHeight(cutOptions[cutRight]); }}
            why={tr(`À ${num(cutOptions[0], 1)}, ${cutRuns[0].l} groupes : des secteurs restent en morceaux ; à ${num(cutOptions[1], 1)}, ${cutRuns[1].l} groupes, exactement les quatre secteurs ; à ${num(cutOptions[2], 1)}, ${cutRuns[2].l} ${cutRuns[2].l > 1 ? "groupes" : "groupe"} : tout est réuni.`,
              `At ${num(cutOptions[0], 1)}, ${cutRuns[0].l} groups: some sectors stay in pieces; at ${num(cutOptions[1], 1)}, ${cutRuns[1].l} groups, exactly the four sectors; at ${num(cutOptions[2], 1)}, ${cutRuns[2].l} ${cutRuns[2].l > 1 ? "groups" : "group"}: everything is merged.`)} />
          <Do>
            <Slider question={HEIGHT_QUESTION} value={height} output={num(height, 2)} min={0.85} max={1.2} step={0.01}
              ends={tr(["bas : beaucoup de groupes", "haut : un seul"], ["low: many groups", "high: just one"])} onChange={setHeight} />
          </Do>
          <See>{stockReading({ groups: left, stocks: cut.length, sectors: exact })}</See>
        </Step>

        <Step title={tr("Un arbre se dessine toujours", "A tree can always be drawn")}
          keep={tr("un arbre se dessine toujours, même sur du bruit : vérifiez que les groupes reviennent sur d’autres données.", "a tree can always be drawn, even on noise: check that the groups come back on other data.")}>
          <p>{tr("Les mêmes douze titres, mais deux périodes différentes, avec 250 jours de rendements chacune. Les deux arbres rangent les titres pareil. Que se passe-t-il quand on n’observe que quelques semaines ?", "The same twelve stocks, but two different periods, with 250 days of returns each. Both trees group the stocks alike. What happens when you observe only a few weeks?")}</p>
          <Quiz question={tr("Avec seulement 20 jours de rendements par période, combien de titres sur 12 sont rangés pareil par les deux arbres ?", "With only 20 days of returns per period, how many stocks out of 12 are grouped alike by the two trees?")}
            options={[tr("tous ou presque (11 ou 12)", "all or nearly all (11 or 12)"), tr("la moitié environ", "about half"), tr("très peu (3 ou moins)", "very few (3 or fewer)")]}
            right={fewRight}
            onAnswer={() => setDays(DAYS.indexOf(20))}
            why={tr(`${few.same} sur 12 seulement : sur 20 jours, les corrélations sont surtout du bruit, et l’arbre le range comme le reste. Avec 250 jours, ${many.same} sur 12.`,
              `Only ${few.same} of 12: over 20 days, the correlations are mostly noise, and the tree files it away like the rest. With 250 days, ${many.same} of 12.`)} />
          <Do>
            <Slider question={DAYS_QUESTION} value={days} output={tr(`${DAYS[days]} jours`, `${DAYS[days]} days`)} min={0} max={DAYS.length - 1}
              ends={tr(["quelques semaines", "quatre ans"], ["a few weeks", "four years"])} onChange={setDays} />
          </Do>
          <See>{tr(`Sur ${DAYS[days]} jours, ${run.same} titres sur 12 sont rangés pareil sur les deux périodes, et ${run.right} sur 12 avec leur vrai secteur à la première.`, `Over ${DAYS[days]} days, ${run.same} of 12 stocks are grouped alike in both periods, and ${run.right} of 12 with their true sector in the first.`)}</See>
        </Step>

        <Step title={tr("Et si on casse les réglages ?", "And if you break the settings?")}>
          <p>{tr("L’atelier laisse jouer avec les fusions, le lien et la coupe, et les défis cassent l’arbre : un pont de points qui relie tout, des secteurs vus sur trois mois, des points isolés.", "The workshop lets you play with the merges, the linkage and the cut, and the challenges break the tree: a bridge of points that links everything, sectors seen over three months, isolated points.")}</p>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Faut-il donner le nombre de groupes avant de construire l’arbre ?", "Do you have to give the number of groups before building the tree?"),
          options: [tr("Non : on le choisit après coup, en coupant l’arbre", "No: you choose it afterward, by cutting the tree"), tr("Oui, comme pour k-means", "Yes, as for k-means")], right: 0,
          why: tr("L’arbre garde toutes les fusions : en le coupant plus ou moins haut, on obtient autant de groupes qu’on veut.", "The tree keeps all the merges: by cutting it higher or lower, you get as many groups as you want."),
        },
        {
          question: tr("Le lien simple mesure la distance entre deux groupes par…", "Single linkage measures the distance between two groups by…"),
          options: [tr("la paire de points la plus proche", "the closest pair of points"), tr("la paire de points la plus éloignée", "the farthest pair of points"), tr("la moyenne de toutes les paires", "the mean of all pairs")], right: 0,
          why: tr("C’est pourquoi il s’enchaîne : quelques points entre deux nuages suffisent à les relier.", "That is why it chains: a few points between two clouds are enough to link them."),
        },
        {
          question: tr("Un arbre de titres tiré de quelques semaines de rendements est…", "A tree of stocks drawn from a few weeks of returns is…"),
          options: [tr("dessiné quand même, mais surtout du bruit", "drawn all the same, but mostly noise"), tr("impossible à construire", "impossible to build")], right: 0,
          why: tr("Le calcul n’a aucune raison de refuser : il range les titres, même si leurs corrélations ne sont pas mesurées. C’est à vous de vérifier que les groupes tiennent sur d’autres données.", "The computation has no reason to refuse: it groups the stocks, even if their correlations are not well measured. It is for you to check that the groups hold on other data."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("On part d’un groupe par observation et on réunit toujours les deux plus proches : l’arbre garde chaque fusion et sa distance.", "You start with one group per observation and always join the two closest: the tree keeps every merge and its distance.")}</li>
          <li>{tr("Le nombre de groupes se choisit après coup, en coupant l’arbre ; un grand saut de distance signale une coupe naturelle.", "The number of groups is chosen afterward, by cutting the tree; a big jump in distance signals a natural cut.")}</li>
          <li>{tr("Le lien change tout, et un arbre se dessine toujours, même sur du bruit : vérifiez que les groupes reviennent sur d’autres données.", "The linkage changes everything, and a tree can always be drawn, even on noise: check that the groups come back on other data.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, le calcul à la main et les pièges", "The idea in plain words, the formula live, the calculation by hand and the pitfalls")}</summary>
          <Deeper />
        </details>
      </div>
    </>
  );
}
