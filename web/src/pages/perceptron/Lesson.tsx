import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { PlayBar } from "../../components/lab/PlayBar";
import { useStepper } from "../../components/lab/useStepper";
import { corrections, gapRun, MINGLE_PASSES, MINGLED, mingleRun, OPENING, PERCEPTRON_CHALLENGES, STEPPED, trialRun, type Extra } from "../../lib/challenges/perceptron";
import { mistakes } from "../../lib/demos/perceptron";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { correctionReading, corridorReading, mingleReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { NARROW_GAP, OTHER_ORDER, WIDE_GAP } from "./settings";
import { Challenged, Corrected, Corridored, Extras, Mingled, Order, Stop, Width } from "./views";

const XOR = PERCEPTRON_CHALLENGES.find((c) => c.id === "xor")!;
const PASSES = Array.from({ length: MINGLE_PASSES }, (_, i) => mingleRun(i + 1));

/** The lesson of the perceptron: a correction at each mistake, the order that decides the line, the corridor, the classes that overlap, the exclusive or. */
export function PerceptronLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [order, setOrder] = useState(OPENING.order);
  const [gap, setGap] = useState(WIDE_GAP);
  const [pass, setPass] = useState(OPENING.pass);
  const [extra, setExtra] = useState<Extra>("none");
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the runs themselves, not written down.
  const total = STEPPED.points.length;
  const steps = corrections(OPENING.order);
  // Step 1 is the start, before any correction; the lesson opens after the first one.
  const walking = useStepper(2, steps.length + 1, 700);
  const made = walking.step - 1;
  const current = made > 0 ? steps[made - 1] : undefined;
  const left = current ? current.left : total;
  const rightMade = steps.length >= total * 1.2 ? 2 : steps.length >= total * 0.7 ? 0 : 1;

  const opening = steps[steps.length - 1];
  const others = corrections(OTHER_ORDER);
  const other = others[others.length - 1];
  const chosen = corrections(order);
  const chosenLast = chosen[chosen.length - 1];
  const leftAtEnd = mistakes(chosenLast.after, STEPPED).length;
  const same = JSON.stringify(opening.after) === JSON.stringify(other.after);

  const wide = gapRun(WIDE_GAP);
  const narrow = gapRun(NARROW_GAP);
  const widthRun = gapRun(gap);
  const more = narrow.corrections / wide.corrections;
  const rightGap = more >= 5 ? 0 : more >= 1.5 ? 2 : 1;

  const mingledCount = MINGLED.points.length;
  const errors = PASSES.map((r) => r.errors);
  const best = PASSES[PASSES.length - 1].best;
  const settles = Math.min(...errors) === 0;
  const steady = errors.every((e, i) => i === 0 || e <= errors[i - 1]);
  const rightMingle = settles ? 1 : steady ? 0 : 2;
  const run = mingleRun(pass);

  const loose = trialRun("xor", { keep: "last", extra: "none", room: 0 });
  const fixed = trialRun("xor", { keep: "last", extra: "product", room: 0 });
  const half = loose.data.points.length / 2;
  const rightXor = fixed.wrong.length === 0 ? 0 : fixed.wrong.length < half ? 2 : 1;
  const xorRun = trialRun("xor", { keep: "last", extra, room: 0 });

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("corrections faites", "corrections made")} <b>{made} / {steps.length}</b></span>
          <span>{tr("observations mal classées", "misclassified observations")} <b>{left}</b></span>
          <span>{tr("passage", "epoch")} <b>{current ? current.pass : 0}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("ordre de visite", "visiting order")} <b>{order}</b></span>
          <span>{tr("corrections", "corrections")} <b>{chosen.length}</b></span>
          <span>{tr("dernière au passage", "last at epoch")} <b>{chosenLast.pass}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("largeur du couloir", "corridor width")} <b>{num(gap, 2)}</b></span>
          <span>{tr("corrections", "corrections")} <b>{widthRun.corrections}</b></span>
          <span>{tr("plafond de Novikoff", "Novikoff ceiling")} <b>{widthRun.ceiling}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("passage", "epoch")} <b>{pass} / {MINGLE_PASSES}</b></span>
          <span>{tr("erreurs de la droite du moment", "errors of the current line")} <b>{run.errors}</b></span>
          <span>{tr("la meilleure, en poche", "the best, in the pocket")} <b>{run.best}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("variable ajoutée", "feature added")} <b>{extra === "none" ? tr("aucune", "none") : extra === "product" ? "x₁ · x₂" : extra === "x1sq" ? "x₁²" : "x₂²"}</b></span>
        <span>{tr("observations mal classées", "misclassified observations")} <b>{xorRun.wrong.length} / {xorRun.data.points.length}</b></span>
        <span>{tr("corrections", "corrections")} <b>{xorRun.corrections}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Corrected current={current} />}
      {active === 1 && <Corrected line={chosenLast.after} before={order === OPENING.order ? undefined : opening.after} />}
      {active === 2 && <Corridored gap={gap} />}
      {active === 3 && <Mingled pass={pass} />}
      {active === 4 && <Challenged challenge={XOR} knobs={{ keep: "last", extra, room: 0 }} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Corriger la droite à chaque erreur", "Correcting the line at each mistake")}
          keep={guessed.made ? tr("le perceptron ne corrige que lorsqu’il se trompe : il ajoute aux poids le point fautif, avec le signe de sa classe. Les observations déjà bien classées ne changent rien.", "the perceptron only corrects when it is wrong: it adds the offending point to the weights, with the sign of its class. Observations already right change nothing.") : undefined}>
          <p>{tr("On visite les observations une à une. Si la droite en place classe la visitée du bon côté, on passe à la suivante. Sinon, on ajoute le point aux poids, avec le signe de sa classe : la droite tourne en sa faveur.",
            "The observations are visited one by one. If the line in place puts the visited one on the right side, we go on to the next. Otherwise, the point is added to the weights, with the sign of its class: the line turns in its favor.")}</p>
          <Quiz question={tr(`Les poids sont nuls au départ : les ${total} observations comptent comme des erreurs. Combien de corrections le perceptron fait-il avant de ne plus se tromper ?`,
            `The weights are zero at the start: all ${total} observations count as errors. How many corrections does the perceptron make before it makes no more mistakes?`)}
            options={[tr("à peu près autant que d’observations", "about as many as there are observations"), tr("bien moins que d’observations", "far fewer than there are observations"), tr("plus que d’observations", "more than there are observations")]}
            right={rightMade}
            onAnswer={() => { guess("made"); walking.go(steps.length + 1); }}
            why={tr(`${steps.length} corrections seulement, la dernière au passage ${opening.pass} : une visite à une observation déjà bien classée ne change rien, et chaque correction en rattrape souvent plusieurs d’un coup.`,
              `Only ${steps.length} corrections, the last one at epoch ${opening.pass}: a visit to an observation that is already right changes nothing, and each correction often catches several at once.`)} />
          <Do>
            <PlayBar playing={walking.running} onToggle={walking.toggle} onBack={() => walking.go(walking.step - 1)} onForward={() => walking.go(walking.step + 1)} onReset={() => walking.go(1)}
              speed={walking.speed} onSpeed={walking.setSpeed} label={tr(`Correction ${made} sur ${steps.length}`, `Correction ${made} of ${steps.length}`)} />
          </Do>
          <See>{correctionReading({ step: made, total: steps.length, left })}</See>
        </Step>

        <Step title={tr("L’ordre de visite décide de la droite trouvée", "The visiting order decides which line is found")}
          keep={guessed.order ? tr("la droite trouvée est la première qui sépare les classes, pas la meilleure : elle dépend de l’ordre de visite et peut frôler les points.", "the line found is the first one that separates the classes, not the best: it depends on the visiting order and can graze the points.") : undefined}>
          <p>{tr("Rien n’impose l’ordre dans lequel on visite les observations. Les mêmes observations, visitées autrement, mènent le perceptron par d’autres corrections.",
            "Nothing fixes the order in which the observations are visited. The same observations, visited differently, lead the perceptron through other corrections.")}</p>
          <Quiz question={tr(`Dans l’ordre ${OPENING.order}, le perceptron s’arrête après ${steps.length} corrections. Avec les mêmes observations visitées dans l’ordre ${OTHER_ORDER}, il trouve…`,
            `In order ${OPENING.order}, the perceptron stops after ${steps.length} corrections. With the same observations visited in order ${OTHER_ORDER}, it finds…`)}
            options={[tr("la même droite, par un autre chemin", "the same line, by another path"), tr("une autre droite, qui sépare aussi les classes", "another line, which also separates the classes"), tr("aucune droite : il ne s’arrête plus", "no line: it never stops")]}
            right={same ? 0 : 1}
            onAnswer={() => { guess("order"); setOrder(OTHER_ORDER); }}
            why={tr(`${others.length} corrections au lieu de ${steps.length}, et ${same ? "la même droite" : "une autre droite"} : les deux séparent les ${total} observations, mais le perceptron s’arrête dès qu’une droite convient, quelle qu’elle soit.`,
              `${others.length} ${others.length === 1 ? "correction" : "corrections"} instead of ${steps.length}, and ${same ? "the same line" : "another line"}: both separate the ${total} observations, but the perceptron stops as soon as a line works, whichever it is.`)} />
          <Do><Order order={order} onChange={setOrder} /></Do>
          <See>{tr(`Ordre ${order} : ${chosen.length} corrections, la dernière au passage ${chosenLast.pass} ; ${leftAtEnd} observation${leftAtEnd > 1 ? "s" : ""} mal classée${leftAtEnd > 1 ? "s" : ""} à la fin. En pointillé, la droite de l’ordre ${OPENING.order}.`,
            `Order ${order}: ${chosen.length} ${chosen.length === 1 ? "correction" : "corrections"}, the last at epoch ${chosenLast.pass}; ${leftAtEnd} misclassified at the end. The dashed line is that of order ${OPENING.order}.`)}</See>
        </Step>

        <Step title={tr("Un couloir étroit demande plus de corrections", "A narrow corridor asks for more corrections")}
          keep={guessed.gap ? tr("si une droite sépare les classes, le perceptron en trouve une en un nombre fini de corrections, d’autant plus petit que la marge est large : au plus (R / γ)², le plafond de Novikoff.", "if a line separates the classes, the perceptron finds one in a finite number of corrections, smaller the wider the margin: at most (R / γ)², the Novikoff ceiling.") : undefined}>
          <p>{tr("Les deux classes laissent entre elles un couloir vide. Plus il est large, plus il est facile de le franchir ; plus il est étroit, plus la droite doit être précise, et plus il faut de corrections pour l’y glisser.",
            "The two classes leave an empty corridor between them. The wider it is, the easier it is to cross; the narrower it is, the more precise the line has to be, and the more corrections it takes to slip it in.")}</p>
          <Quiz question={tr(`Avec un couloir de ${num(WIDE_GAP, 2)} entre les classes, le perceptron fait ${wide.corrections} corrections. Avec un couloir de ${num(NARROW_GAP, 2)}, il en fait…`,
            `With a corridor of ${num(WIDE_GAP, 2)} between the classes, the perceptron makes ${wide.corrections} corrections. With a corridor of ${num(NARROW_GAP, 2)}, it makes…`)}
            options={[tr("bien plus : plusieurs dizaines de plus", "far more: dozens more"), tr("à peu près autant", "about as many"), tr("un peu plus, quelques-unes seulement", "a few more, only a handful")]}
            right={rightGap}
            onAnswer={() => { guess("gap"); setGap(NARROW_GAP); }}
            why={tr(`${narrow.corrections} corrections, contre ${wide.corrections} : le plafond de Novikoff (R / γ)² passe de ${wide.ceiling} à ${narrow.ceiling}, et le perceptron reste dessous.`,
              `${narrow.corrections} corrections, against ${wide.corrections}: the Novikoff ceiling (R / γ)² goes from ${wide.ceiling} to ${narrow.ceiling}, and the perceptron stays below it.`)} />
          <Do><Width gap={gap} onChange={setGap} /></Do>
          <See>{corridorReading({ corrections: widthRun.corrections, ceiling: widthRun.ceiling })}</See>
        </Step>

        <Step title={tr("Quand les classes se mêlent, il ne s’arrête jamais", "When the classes overlap, it never stops")}
          keep={guessed.mingle ? tr("si aucune droite ne sépare les classes, le perceptron ne s’arrête jamais : il faut garder la meilleure droite rencontrée, ou la moyenne, ou ajouter des variables.", "if no line separates the classes, the perceptron never stops: you have to keep the best line met, or the average, or add features.") : undefined}>
          <p>{tr(`Deux nuages qui se recouvrent : aucune droite ne sépare les ${mingledCount} observations. Le perceptron continue de corriger, chaque correction défait un peu les précédentes.`,
            `Two clouds that overlap: no line separates the ${mingledCount} observations. The perceptron keeps on correcting, each correction undoing the previous ones a little.`)}</p>
          <Quiz question={tr(`Sur ces deux nuages, les erreurs de la droite du moment, passage après passage, jusqu’au ${MINGLE_PASSES}e…`, `On these two clouds, the errors of the current line, epoch after epoch, up to the ${MINGLE_PASSES}th…`)}
            options={[tr("baissent à chaque passage", "go down at every epoch"), tr("tombent à zéro au bout de quelques passages", "fall to zero after a few epochs"), tr("montent et descendent, sans jamais s’éteindre", "go up and down, never dying out")]}
            right={rightMingle}
            onAnswer={() => { guess("mingle"); setPass(MINGLE_PASSES); }}
            why={tr(`Elles vont de ${Math.min(...errors)} à ${Math.max(...errors)} sur ${mingledCount} d’un passage à l’autre, sans s’éteindre. La meilleure droite rencontrée, gardée en poche, en fait ${best}.`,
              `They run from ${Math.min(...errors)} to ${Math.max(...errors)} out of ${mingledCount} from one epoch to the next, without dying out. The best line met, kept in the pocket, makes ${best}.`)} />
          <Do><Stop pass={pass} onChange={setPass} /></Do>
          <See>{mingleReading({ errors: run.errors, best: run.best })}</See>
        </Step>

        <Step title={tr("Une droite ne suffit pas : le ou exclusif", "A line is not enough: the exclusive or")}
          keep={guessed.xor ? tr("un perceptron seul ne trace qu’une droite. Pour le ou exclusif, il faut lui fournir la bonne variable ; un réseau, lui, apprend à la fabriquer dans ses couches cachées.", "a lone perceptron only draws a line. For the exclusive or, you have to supply the right feature; a network, on the other hand, learns to build it in its hidden layers.") : undefined}>
          <p>{tr("Une classe occupe deux coins opposés du carré, l’autre les deux autres. Aucune droite ne passe entre ces quatre coins. Mais ajoutons une variable, le produit x₁ · x₂ : le plan devient un espace à trois dimensions, où une surface plate sépare.",
            "One class sits in two opposite corners of the square, the other in the other two. No line passes between these four corners. But let us add a feature, the product x₁ · x₂: the plane becomes a three-dimensional space, where a flat surface separates.")}</p>
          <Quiz question={tr(`Sur le ou exclusif, une droite seule se trompe encore sur ${loose.wrong.length} des ${loose.data.points.length} observations après 100 passages. En lui ajoutant la variable x₁ · x₂, il se trompe sur…`,
            `On the exclusive or, a lone line still gets ${loose.wrong.length} of the ${loose.data.points.length} observations wrong after 100 epochs. Adding the feature x₁ · x₂, it gets wrong…`)}
            options={[tr("aucune observation", "no observation"), tr("autant d’observations", "as many observations"), tr("quelques observations seulement", "only a few observations")]}
            right={rightXor}
            onAnswer={() => { guess("xor"); setExtra("product"); }}
            why={tr(`${fixed.wrong.length === 0 ? "Aucune" : fixed.wrong.length}, après ${fixed.corrections} corrections : le plan de (x₁, x₂, x₁ · x₂) sépare ce qu’aucune droite ne séparait. Une variable mal choisie, comme x₁², n’y change presque rien.`,
              `${fixed.wrong.length === 0 ? "None" : fixed.wrong.length}, after ${fixed.corrections} corrections: the plane of (x₁, x₂, x₁ · x₂) separates what no line could. A badly chosen feature, like x₁², changes almost nothing.`)} />
          <Do><Extras extra={extra} onChange={setExtra} /></Do>
          <See>{tr(`${xorRun.wrong.length} observation${xorRun.wrong.length > 1 ? "s" : ""} mal classée${xorRun.wrong.length > 1 ? "s" : ""} sur ${xorRun.data.points.length}, après ${xorRun.corrections} corrections ; le perceptron ${xorRun.converged ? "s’est arrêté" : "ne s’est pas arrêté"}.`,
            `${xorRun.wrong.length} of ${xorRun.data.points.length} misclassified, after ${xorRun.corrections} corrections; the perceptron ${xorRun.converged ? "stopped" : "did not stop"}.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Le perceptron corrige sa droite…", "The perceptron corrects its line…"),
          options: [tr("à chaque observation visitée", "at every observation visited"), tr("seulement quand l’observation visitée est mal classée", "only when the visited observation is misclassified")], right: 1,
          why: tr(`Il visite les ${total} observations plusieurs fois, et ne fait pourtant que ${steps.length} corrections.`, `It visits the ${total} observations several times, yet makes only ${steps.length} corrections.`),
        },
        {
          question: tr("Si aucune droite ne sépare les classes, le perceptron…", "If no line separates the classes, the perceptron…"),
          options: [tr("finit toujours par s’arrêter", "always ends up stopping"), tr("ne s’arrête jamais de lui-même", "never stops on its own")], right: 1,
          why: tr(`Sur les deux nuages qui se mêlent, la droite du moment fait entre ${Math.min(...errors)} et ${Math.max(...errors)} erreurs, passage après passage.`, `On the two overlapping clouds, the current line makes between ${Math.min(...errors)} and ${Math.max(...errors)} errors, epoch after epoch.`),
        },
        {
          question: tr("Un couloir plus étroit entre les classes…", "A narrower corridor between the classes…"),
          options: [tr("ne change rien au nombre de corrections", "changes nothing about the number of corrections"), tr("en demande davantage, sous le plafond (R / γ)²", "asks for more, under the ceiling (R / γ)²")], right: 1,
          why: tr(`${narrow.corrections} corrections à ${num(NARROW_GAP, 2)}, contre ${wide.corrections} à ${num(WIDE_GAP, 2)} ; le plafond passe de ${wide.ceiling} à ${narrow.ceiling}.`,
            `${narrow.corrections} corrections at ${num(NARROW_GAP, 2)}, against ${wide.corrections} at ${num(WIDE_GAP, 2)}; the ceiling goes from ${wide.ceiling} to ${narrow.ceiling}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Le perceptron ne corrige sa droite que lorsqu’elle se trompe : il ajoute aux poids le point fautif, avec le signe de sa classe.", "The perceptron corrects its line only when it is wrong: it adds the offending point to the weights, with the sign of its class.")}</li>
          <li>{tr("Si une droite sépare les classes, il en trouve une en un nombre fini de corrections, d’autant plus petit que la marge est large.", "If a line separates the classes, it finds one in a finite number of corrections, smaller the wider the margin.")}</li>
          <li>{tr("La droite trouvée est la première qui convient, pas la meilleure : elle dépend de l’ordre de visite et peut frôler les points.", "The line it finds is the first one that works, not the best: it depends on the visiting order and can graze the points.")}</li>
          <li>{tr("Si aucune droite ne sépare, il ne s’arrête jamais ; il faut garder la meilleure ou la moyenne, ou ajouter des variables.", "If no line separates, it never stops; you have to keep the best line or the average, or add features.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, le calcul à la main et les pièges", "The idea in plain words, the formula live, the calculation by hand and the pitfalls")}</summary>
          <Deeper made={made} b={current ? current.after.b : 0} gap={gap} />
        </details>
      </div>
    </>
  );
}
