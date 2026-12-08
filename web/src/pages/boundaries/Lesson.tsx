import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { bestBeyond, bestError, compared, curved, fitted, LIMITS, MODELS, oneAnswer, stairs, type Model } from "../../lib/demos/boundaries";
import type { World } from "../../lib/demos/cart";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { boundaryReading, farReading, MODEL_NAMES, pairReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { DEEP, OPENING, percent, RESTING, tests, WORLD_NAMES } from "./settings";
import { Challenged, Columns, Far, Learner, Pair, Reach, Shape, Side, Steps, Worlds } from "./views";

const DISK: World = "disk";
const DIAGONAL: World = "diagonal";
const LINE: Model = "line";

/** The lesson of the decision boundaries: the shape of each model, two models of one grade, far from the data, columns that bend a line, columns that turn a tree. */
export function BoundariesLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [world, setWorld] = useState<World>(OPENING.world);
  const [model, setModel] = useState<Model>(OPENING.model);
  const [first, setFirst] = useState<Model>(OPENING.first);
  const [second, setSecond] = useState<Model>(OPENING.second);
  const [farModel, setFarModel] = useState<Model>(OPENING.model);
  const [at, setAt] = useState(OPENING.limit);
  const [columns, setColumns] = useState(RESTING.columns);
  const [depth, setDepth] = useState(RESTING.depth);
  const [axes, setAxes] = useState(RESTING.axes);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated clients, not written down.
  const run = fitted(world, model);
  const line = fitted(DISK, LINE);
  const others = MODELS.filter((m) => m !== LINE).map((m) => fitted(DISK, m).error);
  const rightShape = oneAnswer(line.field) ? 2 : line.error > 0.25 ? 2 : line.error > 0.15 ? 1 : 0;

  const pair = compared(world, first, second);
  const apart = compared(DISK, OPENING.first, OPENING.second);
  const rightPair = apart.clients < 20 ? 0 : apart.clients <= 100 ? 1 : 2;

  const limit = LIMITS[at];
  const reach = fitted(world, farModel, limit);
  const best = bestBeyond(world, limit);
  const lineFar = fitted(DISK, LINE, LIMITS[OPENING.limit]);
  const bestFar = bestBeyond(DISK, LIMITS[OPENING.limit])!;
  const kernelFar = fitted(DISK, "kernel", LIMITS[OPENING.limit]);
  const rightFar = lineFar.far! < 0.2 ? 0 : lineFar.far! < 0.5 ? 1 : 2;

  const bent = curved(columns);
  const plain = curved("plain");
  const product = curved("product");
  const squares = curved("squares");
  const rightProduct = product.error < 0.2 ? 0 : Math.abs(product.error - plain.error) < 0.01 ? 1 : 2;

  const steps = stairs(axes, depth);
  const shallow = stairs("plain", RESTING.depth);
  const deep = stairs("plain", DEEP);
  const turned = stairs("turned", RESTING.depth);
  const rightDeep = deep.error < 0.07 ? 0 : deep.error < 0.12 ? 1 : 2;

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr(`erreur sur ${tests(world)} clients de test`, `error on ${tests(world)} test clients`)} <b>{percent(run.error)}</b></span>
          <span>{tr("sur ses clients d’entraînement", "on its training clients")} <b>{percent(run.train)}</b></span>
          <span>{tr("la vraie règle", "the true rule")} <b>{percent(bestError(world))}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("jugés différemment", "judged differently")} <b>{percent(pair.apart)}</b></span>
          <span>{tr(`erreur, ${MODEL_NAMES[first]}`, `error, ${MODEL_NAMES[first]}`)} <b>{percent(pair.errors[0])}</b></span>
          <span>{tr(`erreur, ${MODEL_NAMES[second]}`, `error, ${MODEL_NAMES[second]}`)} <b>{percent(pair.errors[1])}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("là où il n’a vu personne", "where it has seen nobody")} <b>{reach.far === undefined ? "—" : percent(reach.far)}</b></span>
          <span>{tr("là où il a des clients", "where it has clients")} <b>{percent(reach.near)}</b></span>
          <span>{tr("la vraie règle, là-bas", "the true rule, there")} <b>{best === undefined ? "—" : percent(best)}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("erreur de la régression logistique", "logistic regression error")} <b>{percent(bent.error)}</b></span>
          <span>{tr("la vraie règle", "the true rule")} <b>{percent(bestError(DISK))}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("erreur de l’arbre", "tree error")} <b>{percent(steps.error)}</b></span>
        <span>{tr("profondeur permise", "depth allowed")} <b>{depth}</b></span>
        <span>{tr("la vraie règle", "the true rule")} <b>{percent(bestError(DIAGONAL))}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Shape world={world} model={model} />}
      {active === 1 && <Side world={world} first={first} second={second} />}
      {active === 2 && <Far world={world} model={farModel} limit={limit} />}
      {active === 3 && <Challenged id="curve" knobs={{ ...RESTING, columns }} />}
      {active === 4 && <Challenged id="stairs" knobs={{ ...RESTING, axes, depth }} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("La forme de chaque modèle : ce que sa frontière peut tracer", "The shape of each model: what its boundary can draw")}
          keep={guessed.shape ? tr("la frontière est la ligne où le modèle hésite, et sa forme vient du modèle et de ses colonnes : une droite, des marches, une courbe. Un modèle ne peut tracer que ce que sa forme permet.", "the boundary is the line where the model hesitates, and its shape comes from the model and its columns: a line, steps, a curve. A model can only draw what its shape allows.") : undefined}>
          <p>{tr("Un classifieur découpe le plan : d’un côté il répond « défaut », de l’autre « remboursé ». La frontière est la ligne où il hésite, là où la probabilité qu’il estime atteint 50 %. Six modèles apprennent ici les mêmes 200 clients, et chacun trace la forme qu’il sait tracer.",
            "A classifier cuts up the plane: on one side it answers “default”, on the other “repaid”. The boundary is the line where it hesitates, where the probability it estimates reaches 50%. Six models learn the same 200 clients here, and each one draws the shape it knows how to draw.")}</p>
          <Quiz question={tr(`Les défauts forment un disque, et la vraie règle se trompe sur ${percent(bestError(DISK))} des clients de test, à cause du hasard. La régression logistique, qui ne trace qu’une droite, se trompe sur…`,
            `The defaults form a disk, and the true rule is wrong on ${percent(bestError(DISK))} of the test clients, because of chance. Logistic regression, which only draws a straight line, is wrong on…`)}
            options={[tr("moins de 15 % des clients", "under 15% of clients"), tr("entre 15 et 25 %", "between 15 and 25%"), tr("plus de 25 %", "more than 25%")]}
            right={rightShape}
            onAnswer={() => { guess("shape"); setWorld(DISK); setModel(LINE); }}
            why={tr(`${percent(line.error)} : sa frontière ne traverse même pas le carré, et le modèle répond « remboursé » partout. Les cinq autres modèles font entre ${percent(Math.min(...others))} et ${percent(Math.max(...others))}.`,
              `${percent(line.error)}: its boundary does not even cross the square, and the model answers “repaid” everywhere. The other five models make between ${percent(Math.min(...others))} and ${percent(Math.max(...others))}.`)} />
          <Do><Worlds value={world} onChange={setWorld} /><Learner value={model} onChange={setModel} /></Do>
          <See>{tr(`${MODEL_NAMES[model]} sur ${WORLD_NAMES[world]} : ${percent(run.error)} d’erreur sur de nouveaux clients. ${boundaryReading({ model, error: run.error, best: bestError(world), train: run.train, alone: oneAnswer(run.field) })}`,
            `${MODEL_NAMES[model]} on ${WORLD_NAMES[world]}: ${percent(run.error)} error on new clients. ${boundaryReading({ model, error: run.error, best: bestError(world), train: run.train, alone: oneAnswer(run.field) })}`)}</See>
        </Step>

        <Step title={tr("Deux modèles, la même note : des jugements différents", "Two models, the same grade: different judgements")}
          keep={guessed.pair ? tr("deux modèles à la même erreur peuvent juger différemment plus d’une centaine de clients sur 2 000 : comparez aussi leurs réponses, pas seulement leurs notes.", "two models with the same error can judge more than a hundred clients out of 2,000 differently: compare their answers too, not only their grades.") : undefined}>
          <p>{tr("Une erreur de test résume un modèle en un seul nombre. Mais deux modèles peuvent obtenir le même nombre en se trompant sur des clients différents. La carte montre où ils répondent pareil, et où ils se séparent.",
            "A test error sums a model up in a single number. But two models can reach the same number while being wrong on different clients. The map shows where they answer alike, and where they part.")}</p>
          <Quiz question={tr(`Sur le disque, la forêt et le SVM à noyau ont la même erreur : ${percent(apart.errors[0])}. Sur ${tests(DISK)} clients de test, ils répondent différemment pour…`,
            `On the disk, the forest and the kernel SVM have the same error: ${percent(apart.errors[0])}. Out of ${tests(DISK)} test clients, they answer differently for…`)}
            options={[tr("moins de 20 clients", "fewer than 20 clients"), tr("entre 20 et 100 clients", "between 20 and 100 clients"), tr("plus de 100 clients", "more than 100 clients")]}
            right={rightPair}
            onAnswer={() => { guess("pair"); setWorld(DISK); setFirst(OPENING.first); setSecond(OPENING.second); }}
            why={tr(`${apart.clients} clients, soit ${percent(apart.apart)}. Sur ces clients, la forêt a raison ${percent(apart.firstRight)} du temps : la note ne dit pas lesquels sont bien jugés.`,
              `${apart.clients} clients, or ${percent(apart.apart)}. On those clients, the forest is right ${percent(apart.firstRight)} of the time: the grade does not say which ones are judged well.`)} />
          <Do><Worlds value={world} onChange={setWorld} /><Pair first={first} second={second} onFirst={setFirst} onSecond={setSecond} /></Do>
          <See>{pairReading({ a: first, b: second, ...pair })}</See>
        </Step>

        <Step title={tr("Loin des données : une forme prolongée, pas apprise", "Far from the data: a shape extended, not learned")}
          keep={guessed.far ? tr("là où il n’y a aucune donnée, la frontière n’est qu’un prolongement de la forme du modèle : seules des observations peuvent la corriger.", "where there is no data, the boundary is only an extension of the model’s shape: only observations can correct it.") : undefined}>
          <p>{tr("Arrêtez les clients d’entraînement avant le bord droit du carré. À droite du trait, le modèle n’a rien vu, et répond pourtant : il y prolonge la forme qu’il a apprise, sans rien pour la corriger.",
            "Stop the training clients before the right edge of the square. To the right of the line, the model has seen nothing, and yet it answers: it extends the shape it has learned there, with nothing to correct it.")}</p>
          <Quiz question={tr(`Sur le disque, les clients s’arrêtent à x₁ = ${num(LIMITS[OPENING.limit], 1)}. La droite se trompe, là où elle n’a vu personne, sur…`,
            `On the disk, the clients stop at x₁ = ${num(LIMITS[OPENING.limit], 1)}. The line is wrong, where it has seen nobody, on…`)}
            options={[tr("à peu près 10 % des clients", "about 10% of clients"), tr("environ 30 %", "about 30%"), tr("plus de la moitié", "more than half")]}
            right={rightFar}
            onAnswer={() => { guess("far"); setWorld(DISK); setFarModel(LINE); setAt(OPENING.limit); }}
            why={tr(`${percent(lineFar.far!)}, quand la vraie règle ne se trompe que sur ${percent(bestFar)} de ces clients. Même le SVM à noyau fait ${percent(kernelFar.far!)} : aucun modèle n’est sûr là où il n’a rien vu.`,
              `${percent(lineFar.far!)}, while the true rule is wrong on only ${percent(bestFar)} of those clients. Even the kernel SVM makes ${percent(kernelFar.far!)}: no model is safe where it has seen nothing.`)} />
          <Do><Worlds value={world} onChange={setWorld} /><Learner value={farModel} onChange={setFarModel} /><Reach at={at} onChange={setAt} /></Do>
          <See>{farReading({ limit, far: reach.far, best })}</See>
        </Step>

        <Step title={tr("Une droite devant un disque : courber par les colonnes", "A line facing a disk: bending through the columns")}
          keep={guessed.curve ? tr("une régression logistique est linéaire dans ses coefficients, pas forcément dans les variables : avec des carrés parmi les colonnes, sa frontière se courbe et peut se refermer.", "a logistic regression is linear in its coefficients, not necessarily in the features: with squares among the columns, its boundary bends and can close up.") : undefined}>
          <p>{tr("Aucune droite n’isole un disque. Mais on peut changer les colonnes que la régression reçoit : la droite se trace alors pour ces nouvelles colonnes, et reste courbe sur le plan d’origine.",
            "No straight line isolates a disk. But the columns the regression receives can be changed: the line is then drawn for these new columns, and stays curved on the original plane.")}</p>
          <Quiz question={tr(`La droite se trompe sur ${percent(plain.error)} des clients du disque. On lui donne en plus le produit x₁ · x₂ comme colonne. Son erreur devient…`,
            `The line is wrong on ${percent(plain.error)} of the clients of the disk. It is also given the product x₁ · x₂ as a column. Its error becomes…`)}
            options={[tr("sous 20 %", "under 20%"), tr("à peu près la même", "about the same"), tr("plus haute", "higher")]}
            right={rightProduct}
            onAnswer={() => { guess("curve"); setColumns("product"); }}
            why={tr(`${percent(product.error)} : un cercle s’écrit avec des carrés, pas avec un produit. Avec x₁² et x₂², l’erreur tombe à ${percent(squares.error)}, pour une vraie règle à ${percent(bestError(DISK))}.`,
              `${percent(product.error)}: a circle is written with squares, not with a product. With x₁² and x₂², the error falls to ${percent(squares.error)}, against ${percent(bestError(DISK))} for the true rule.`)} />
          <Do><Columns value={columns} onChange={setColumns} /></Do>
          <See>{tr(`Colonnes : ${columns === "plain" ? "x₁ et x₂" : columns === "product" ? "avec leur produit" : "avec leurs carrés"}. ${percent(bent.error)} d’erreur sur de nouveaux clients, contre ${percent(bestError(DISK))} pour la vraie règle.`,
            `Columns: ${columns === "plain" ? "x₁ and x₂" : columns === "product" ? "with their product" : "with their squares"}. ${percent(bent.error)} error on new clients, against ${percent(bestError(DISK))} for the true rule.`)}</See>
        </Step>

        <Step title={tr("Un escalier sur une diagonale : tourner les colonnes", "A staircase on a diagonal: turning the columns")}
          keep={guessed.stairs ? tr("un arbre ne coupe qu’une variable à la fois : ses frontières sont parallèles aux axes. Pour une diagonale, il faut lui donner des colonnes tournées, comme la différence x₂ − x₁.", "a tree splits only one feature at a time: its boundaries are parallel to the axes. For a diagonal, it must be given turned columns, like the difference x₂ − x₁.") : undefined}>
          <p>{tr("Les défauts sont au-dessus de la diagonale x₂ = x₁. Un arbre y découpe des marches : chaque question ne regarde qu’une variable, donc chaque trait est parallèle à un axe. Plus de questions, plus de marches ; mais toujours des marches.",
            "The defaults lie above the diagonal x₂ = x₁. A tree cuts steps into it: each question looks at a single feature, so each line is parallel to an axis. More questions, more steps; but always steps.")}</p>
          <Quiz question={tr(`L’arbre de profondeur ${RESTING.depth} se trompe sur ${percent(shallow.error)} des clients. Autorisé à poser ${DEEP} questions de suite, son erreur sera…`,
            `The tree of depth ${RESTING.depth} is wrong on ${percent(shallow.error)} of the clients. Allowed to ask ${DEEP} questions in a row, its error will be…`)}
            options={[tr("sous 7 %", "under 7%"), tr("entre 7 et 12 %", "between 7 and 12%"), tr("au-dessus de 12 %", "above 12%")]}
            right={rightDeep}
            onAnswer={() => { guess("stairs"); setDepth(DEEP); setAxes("plain"); }}
            why={tr(`${percent(deep.error)} : plus de marches, mais toujours parallèles aux axes. Avec les axes tournés, x₂ − x₁ et x₁ + x₂, une seule question suffit : ${percent(turned.error)}, pour une vraie règle à ${percent(bestError(DIAGONAL))}.`,
              `${percent(deep.error)}: more steps, but still parallel to the axes. With the axes turned, x₂ − x₁ and x₁ + x₂, a single question is enough: ${percent(turned.error)}, against ${percent(bestError(DIAGONAL))} for the true rule.`)} />
          <Do><Steps depth={depth} axes={axes} onDepth={setDepth} onAxes={setAxes} /></Do>
          <See>{tr(`${depth === 1 ? "Une question" : `${depth} questions de suite`}, colonnes ${axes === "plain" ? "x₁ et x₂" : "x₂ − x₁ et x₁ + x₂"} : ${percent(steps.error)} d’erreur sur de nouveaux clients.`,
            `${depth === 1 ? "One question" : `${depth} questions in a row`}, columns ${axes === "plain" ? "x₁ and x₂" : "x₂ − x₁ and x₁ + x₂"}: ${percent(steps.error)} error on new clients.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Deux modèles ont la même erreur de test. Jugent-ils les mêmes clients de la même façon ?", "Two models have the same test error. Do they judge the same clients in the same way?"),
          options: [tr("oui, la note le résume", "yes, the grade sums it up"), tr("non : ils peuvent en juger plus d’une centaine sur 2 000 différemment", "no: they can judge more than a hundred out of 2,000 differently")], right: 1,
          why: tr(`La forêt et le SVM, à ${percent(apart.errors[0])} tous deux, se séparent sur ${apart.clients} clients.`, `The forest and the SVM, both at ${percent(apart.errors[0])}, part ways on ${apart.clients} clients.`),
        },
        {
          question: tr("Que répond un modèle là où il n’a vu aucun client ?", "What does a model answer where it has seen no client?"),
          options: [tr("« je ne sais pas »", "“I don’t know”"), tr("il prolonge sa forme, sans rien pour la corriger", "it extends its shape, with nothing to correct it")], right: 1,
          why: tr(`À droite de x₁ = ${num(LIMITS[OPENING.limit], 1)}, la droite se trompe sur ${percent(lineFar.far!)} des clients, la vraie règle sur ${percent(bestFar)}.`, `To the right of x₁ = ${num(LIMITS[OPENING.limit], 1)}, the line is wrong on ${percent(lineFar.far!)} of the clients, the true rule on ${percent(bestFar)}.`),
        },
        {
          question: tr("Pour qu’un arbre trace bien une diagonale, il suffit de…", "For a tree to draw a diagonal well, it is enough to…"),
          options: [tr("le laisser poser plus de questions", "let it ask more questions"), tr("lui donner des colonnes tournées, comme x₂ − x₁", "give it turned columns, like x₂ − x₁")], right: 1,
          why: tr(`${DEEP} questions : ${percent(deep.error)}. Une seule question sur x₂ − x₁ : ${percent(turned.error)}.`, `${DEEP} questions: ${percent(deep.error)}. A single question on x₂ − x₁: ${percent(turned.error)}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("La frontière de décision est la ligne où le modèle hésite : d’un côté il répond oui, de l’autre non.", "The decision boundary is the line where the model hesitates: on one side it answers yes, on the other no.")}</li>
          <li>{tr("Sa forme vient du modèle et des colonnes : une droite, des marches, une courbe. Des carrés ou des différences ajoutés aux colonnes changent ce qu’il peut tracer.", "Its shape comes from the model and the columns: a straight line, steps, a curve. Squares or differences added to the columns change what it can draw.")}</li>
          <li>{tr("Deux modèles à la même erreur peuvent juger différemment plus d’une centaine de clients sur 2 000 : comparez aussi leurs réponses.", "Two models with the same error can judge more than a hundred clients out of 2,000 differently: compare their answers too.")}</li>
          <li>{tr("Là où il n’y a aucune donnée, la frontière n’est qu’un prolongement de la forme du modèle. Seules des observations peuvent la corriger.", "Where there is no data, the boundary is only an extension of the model’s shape. Only observations can correct it.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la frontière d’une droite en direct, les six formes, l’erreur règle par règle, et les pièges", "The idea in plain words, the boundary of a line live, the six shapes, the error rule by rule, and the pitfalls")}</summary>
          <Deeper />
        </details>
      </div>
    </>
  );
}
