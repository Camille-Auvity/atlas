import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { BORROWERS } from "../../lib/challenges/knn";
import { C_VALUES, kernelRun, marginRun, OVERLAP, softRun, svmRun, WEIGHTS } from "../../lib/challenges/svm";
import { decision, type Kernel } from "../../lib/demos/svm";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { kernelReading, marginReading, softReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import {
  COMPARE_Q, EDGE_CLIENT, FAULT_Q, FINE_WEIGHT, FIRST_CLIENT, FIRST_GAMMA, percent, WEIGHT_Q, X1_Q, X2_Q,
} from "./settings";
import { Disk, Margin, Price, Rare, Soft, Reach } from "./views";

const LOW = C_VALUES[0];
const HIGH = C_VALUES[C_VALUES.length - 1];
const TIGHT = 100;

/** The lesson of the support vector machine: the margin, the price of an intrusion, the kernel, a kernel too narrow, a rare class. */
export function SvmLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [client, setClient] = useState<[number, number]>(FIRST_CLIENT);
  const [fault, setFault] = useState<0 | 1>(1);
  const [price, setPrice] = useState(1);
  const [kind, setKind] = useState<Kernel["kind"]>("linear");
  const [gamma, setGamma] = useState(FIRST_GAMMA);
  const [weight, setWeight] = useState(WEIGHTS.min);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated clients, not written down.
  const margin = marginRun(client, fault);
  const edge = marginRun(EDGE_CLIENT, 1);
  const score = decision(margin.model, client);
  const far = marginRun(FIRST_CLIENT, 1);
  const farScore = decision(far.model, FIRST_CLIENT);
  const rightMargin = edge.width < edge.without * 0.99 ? 1 : edge.width > edge.without * 1.01 ? 2 : 0;

  const soft = softRun(price);
  const loose = softRun(LOW);
  const tight = softRun(HIGH);
  const n = OVERLAP.train.length;
  const rightSupports = tight.model.support.length < 30 ? 2 : tight.model.support.length < 80 ? 1 : 0;

  const kernel: Kernel = kind === "rbf" ? { kind, gamma } : { kind };
  const run = kernelRun(kernel);
  const straight = kernelRun({ kind: "linear" });
  const round = kernelRun({ kind: "rbf", gamma: FIRST_GAMMA });
  const rightKernel = round.test >= 0.25 ? 0 : round.test >= 0.1 ? 1 : 2;
  const narrow = kernelRun({ kind: "rbf", gamma: TIGHT });
  const rightNarrow = narrow.test < 0.05 ? 0 : narrow.test < 0.2 ? 1 : 2;

  const flat = svmRun("rare", { C: 1, gamma: 1, weight: WEIGHTS.min });
  const fine = svmRun("rare", { C: 1, gamma: 1, weight: FINE_WEIGHT });
  const weighed = svmRun("rare", { C: 1, gamma: 1, weight });
  const rightRare = flat.caught > 0.5 ? 0 : flat.caught > 0.1 ? 1 : 2;

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("largeur de la marge", "margin width")} <b>{num(margin.width, 3)}</b></span>
          <span>{tr("sans votre client", "without your client")} <b>{num(margin.without, 3)}</b></span>
          <span>{tr("score de votre client", "your client’s score")} <b>{num(score, 2)}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>C <b>{num(price, 1)}</b></span>
          <span>{tr("vecteurs de support", "support vectors")} <b>{soft.model.support.length} / {n}</b></span>
          <span>{tr("largeur de la marge", "margin width")} <b>{num(soft.width, 3)}</b></span>
          <span>{tr("nouveaux clients", "new clients")} <b>{percent(soft.test)}</b></span>
        </div>
      );
    }
    if (active <= 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("noyau", "kernel")} <b>{kind === "linear" ? tr("droite", "line") : kind === "poly" ? tr("polynôme", "polynomial") : tr("gaussien", "Gaussian")}</b></span>
          <span>{tr("entraînement", "training")} <b>{percent(run.train)}</b></span>
          <span>{tr("nouveaux clients", "new clients")} <b>{percent(run.test)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("poids d’un défaut", "weight of a default")} <b>× {weight}</b></span>
        <span>{tr("défauts détectés", "defaults detected")} <b>{percent(weighed.caught, 0)}</b></span>
        <span>{tr("bons clients refusés", "good clients refused")} <b>{percent(weighed.refused)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Margin client={client} fault={fault} onSelect={setClient} />}
      {active === 1 && <Soft price={price} />}
      {(active === 2 || active === 3) && <Disk kernel={kernel} />}
      {active === 4 && <Rare weight={weight} />}
    </>
  );

  const kernelDo = (
    <>
      <Choice question={COMPARE_Q} value={kind} options={[["linear", tr("Droite", "Line")], ["poly", tr("Polynôme", "Polynomial")], ["rbf", tr("Gaussien", "Gaussian")]]} onChange={setKind} />
      {kind === "rbf" && <Reach value={gamma} onChange={setGamma} />}
    </>
  );
  const kernelSee = tr(`${percent(run.train)} d’erreur sur l’entraînement, ${percent(run.test)} sur de nouveaux clients. ${kernelReading({ kind, train: run.train, test: run.test })}`,
    `${percent(run.train)} error on the training set, ${percent(run.test)} on new clients. ${kernelReading({ kind, train: run.train, test: run.test })}`);

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("La marge : la bande vide la plus large", "The margin: the widest empty strip")}
          keep={guessed.margin ? tr("la machine garde la frontière dont la bande vide, la marge, est la plus large ; seuls les clients sur la marge, les vecteurs de support, la déterminent.", "the machine keeps the boundary whose empty strip, the margin, is the widest; only the clients on the margin, the support vectors, determine it.") : undefined}>
          <p>{tr("Beaucoup de droites séparent deux groupes. La machine choisit celle qui passe au plus loin des deux : autour d’elle, une bande vide, la marge. Le client que vous placez peut ou non la faire bouger. Les tirets marquent les bords de la marge ; les clients cerclés sont ceux qui la bordent.",
            "Many lines separate two groups. The machine picks the one that passes farthest from both: around it, an empty strip, the margin. The client you place may or may not make it move. The dashes mark the edges of the margin; the circled clients are those along it.")}</p>
          <Quiz question={tr(`La marge mesure ${num(edge.without, 3)}. On place un client qui a fait défaut en (${num(EDGE_CLIENT[0], 2)} ; ${num(EDGE_CLIENT[1], 2)}), juste au bord de la bande. La marge sera…`,
            `The margin measures ${num(edge.without, 3)}. We place a client who defaulted at (${num(EDGE_CLIENT[0], 2)}, ${num(EDGE_CLIENT[1], 2)}), right at the edge of the strip. The margin will be…`)}
            options={[tr("inchangée", "unchanged"), tr("plus étroite", "narrower"), tr("plus large", "wider")]}
            right={rightMargin}
            onAnswer={() => { guess("margin"); setClient(EDGE_CLIENT); setFault(1); }}
            why={tr(`${num(edge.width, 3)}, contre ${num(edge.without, 3)} sans lui : le client touche la bande, il devient un vecteur de support, et la droite se déplace pour lui. Un client loin de la bande, comme en (${num(FIRST_CLIENT[0], 2)} ; ${num(FIRST_CLIENT[1], 2)}), ne change rien.`,
              `${num(edge.width, 3)}, against ${num(edge.without, 3)} without it: the client touches the strip, becomes a support vector, and the line moves for it. A client far from the strip, like at (${num(FIRST_CLIENT[0], 2)}, ${num(FIRST_CLIENT[1], 2)}), changes nothing.`)} />
          <Do>
            <Choice question={FAULT_Q} value={fault} options={[[1, tr("Oui", "Yes")], [0, tr("Non", "No")]]} onChange={setFault} />
            <Slider question={X1_Q} value={client[0]} output={num(client[0], 2)} min={0} max={1} step={0.01} onChange={(next) => setClient([next, client[1]])} />
            <Slider question={X2_Q} value={client[1]} output={num(client[1], 2)} min={0} max={1} step={0.01} onChange={(next) => setClient([client[0], next])} />
          </Do>
          <See>{tr(`Marge de ${num(margin.width, 3)} (${num(margin.without, 3)} sans votre client), ${margin.model.support.length} vecteurs de support. ${marginReading(margin)}`,
            `Margin of ${num(margin.width, 3)} (${num(margin.without, 3)} without your client), ${margin.model.support.length} support vectors. ${marginReading(margin)}`)}</See>
        </Step>

        <Step title={tr("Quand les groupes se mêlent : le prix d’une intrusion", "When the groups mix: the price of an intrusion")}
          keep={guessed.soft ? tr("C fixe le prix d’une intrusion : bas, une marge large et tolérante appuyée sur beaucoup de clients ; haut, une marge étroite qui se plie aux exceptions.", "C sets the price of an intrusion: low, a wide and tolerant margin resting on many clients; high, a narrow margin that bends to the exceptions.") : undefined}>
          <p>{tr("Ici les deux groupes se chevauchent : aucune bande ne peut rester vide. Des clients entrent dans la marge ou passent du mauvais côté, et chacun paie. C dit combien : un prix bas tolère beaucoup d’intrusions, un prix haut presque aucune.",
            "Here the two groups overlap: no strip can stay empty. Some clients enter the margin or end up on the wrong side, and each one pays. C says how much: a low price tolerates many intrusions, a high price almost none.")}</p>
          <Quiz question={tr(`À C = ${num(LOW, 1)}, la frontière s’appuie sur ${loose.model.support.length} des ${n} clients. À C = ${HIGH}, elle s’appuiera sur…`,
            `At C = ${num(LOW, 1)}, the boundary rests on ${loose.model.support.length} of the ${n} clients. At C = ${HIGH}, it will rest on…`)}
            options={[tr("à peu près autant", "about as many"), tr("la moitié environ", "about half"), tr("moins de 30 clients", "fewer than 30 clients")]}
            right={rightSupports}
            onAnswer={() => { guess("soft"); setPrice(HIGH); }}
            why={tr(`${tight.model.support.length} clients, une marge de ${num(tight.width, 3)} au lieu de ${num(loose.width, 3)}. Et l’erreur sur de nouveaux clients bouge à peine : ${percent(tight.test)} contre ${percent(loose.test)}. C change surtout sur quels clients la frontière s’appuie.`,
              `${tight.model.support.length} clients, a margin of ${num(tight.width, 3)} instead of ${num(loose.width, 3)}. And the error on new clients hardly moves: ${percent(tight.test)} against ${percent(loose.test)}. C mostly changes which clients the boundary rests on.`)} />
          <Do><Price values={C_VALUES} value={price} onChange={setPrice} /></Do>
          <See>{tr(`C = ${num(price, 1)} : ${soft.model.support.length} vecteurs de support sur ${n}, marge de ${num(soft.width, 3)}, ${percent(soft.test)} d’erreur sur de nouveaux clients. ${softReading({ supports: soft.model.support.length, n })}`,
            `C = ${num(price, 1)}: ${soft.model.support.length} support vectors out of ${n}, margin of ${num(soft.width, 3)}, ${percent(soft.test)} error on new clients. ${softReading({ supports: soft.model.support.length, n })}`)}</See>
        </Step>

        <Step title={tr("L’astuce du noyau : courber la frontière", "The kernel trick: bending the boundary")}
          keep={guessed.kernel ? tr("un noyau courbe la frontière sans écrire de colonnes en plus : il mesure autrement la ressemblance entre deux clients.", "a kernel bends the boundary without writing extra columns: it measures the similarity between two clients differently.") : undefined}>
          <p>{tr("Les clients en défaut forment un disque, entouré de clients sans défaut. Aucune droite ne peut entourer une zone. Un noyau compare deux clients autrement, comme s’ils avaient bien plus de colonnes, sans jamais les écrire : la frontière peut alors se courber.",
            "The clients in default form a disk, surrounded by clients with no default. No straight line can enclose an area. A kernel compares two clients differently, as if they had many more columns, without ever writing them out: the boundary can then bend.")}</p>
          <Quiz question={tr(`Une droite se trompe sur ${percent(straight.test)} des nouveaux clients. Avec un noyau gaussien (γ = ${num(FIRST_GAMMA, 1)}), l’erreur sera…`,
            `A line is wrong on ${percent(straight.test)} of new clients. With a Gaussian kernel (γ = ${num(FIRST_GAMMA, 1)}), the error will be…`)}
            options={[tr("au-dessus de 25 %", "above 25%"), tr("entre 10 et 25 %", "between 10 and 25%"), tr("sous 10 %", "under 10%")]}
            right={rightKernel}
            onAnswer={() => { guess("kernel"); setKind("rbf"); setGamma(FIRST_GAMMA); }}
            why={tr(`${percent(round.test)} : la frontière s’enroule autour du disque des défauts. Une droite fait ${percent(straight.test)}, autant que toujours répondre « sans défaut ».`,
              `${percent(round.test)}: the boundary wraps around the disk of defaults. A line makes ${percent(straight.test)}, as much as always answering “no default”.`)} />
          <Do>{kernelDo}</Do>
          <See>{kernelSee}</See>
        </Step>

        <Step title={tr("Un noyau trop étroit : une île par client", "A kernel too narrow: an island per client")}
          keep={guessed.narrow ? tr("γ règle jusqu’où porte la ressemblance : trop grand, chaque client garde son île, excellente à l’entraînement, mauvaise ailleurs. C et γ se choisissent par validation croisée.", "γ sets how far similarity reaches: too large, each client keeps its island, excellent on training, poor elsewhere. C and γ are chosen by cross-validation.") : undefined}>
          <p>{tr("Avec le noyau gaussien, γ dit jusqu’où porte la ressemblance. Grand, un client ne ressemble plus qu’à ses voisins immédiats : la frontière fait le tour de chacun.",
            "With the Gaussian kernel, γ says how far similarity reaches. Large, a client only resembles its immediate neighbors: the boundary goes around each one.")}</p>
          <Quiz question={tr(`Avec γ = ${TIGHT}, l’erreur d’entraînement tombe à ${percent(narrow.train)}. Sur de nouveaux clients, elle sera…`,
            `With γ = ${TIGHT}, the training error falls to ${percent(narrow.train)}. On new clients, it will be…`)}
            options={[tr("sous 5 %", "under 5%"), tr("entre 5 et 20 %", "between 5 and 20%"), tr("au-dessus de 20 %", "above 20%")]}
            right={rightNarrow}
            onAnswer={() => { guess("narrow"); setKind("rbf"); setGamma(TIGHT); }}
            why={tr(`${percent(narrow.test)}, contre ${percent(round.test)} avec γ = ${num(FIRST_GAMMA, 1)} : la frontière suit chaque client d’entraînement, ${narrow.model.support.length} vecteurs de support sur ${BORROWERS.train.length}.`,
              `${percent(narrow.test)}, against ${percent(round.test)} with γ = ${num(FIRST_GAMMA, 1)}: the boundary follows every training client, ${narrow.model.support.length} support vectors out of ${BORROWERS.train.length}.`)} />
          <Do>{kernelDo}</Do>
          <See>{kernelSee}</See>
        </Step>

        <Step title={tr("Quand une classe est rare : peser les intrusions", "When a class is rare: weighing the intrusions")}
          keep={guessed.rare ? tr("quand une classe est rare, faites payer plus cher ses intrusions : sinon la machine peut ne jamais la prédire.", "when a class is rare, make its intrusions cost more: otherwise the machine may never predict it.") : undefined}>
          <p>{tr("Les défauts sont rares. Si chaque intrusion coûte pareil, il est moins cher de ne jamais prédire le défaut : la machine se trompe peu, mais ne détecte rien. Il faut faire payer plus cher un défaut qui s’introduit chez les bons clients.",
            "Defaults are rare. If every intrusion costs the same, it is cheaper never to predict default: the machine is wrong rarely, but detects nothing. A default that slips in among the good clients must cost more.")}</p>
          <Quiz question={tr(`Avec le même prix pour tous, la machine ne se trompe que sur ${percent(flat.test)} des nouveaux clients, en ne refusant personne. Quelle part des défauts détecte-t-elle ?`,
            `With the same price for everyone, the machine is wrong on only ${percent(flat.test)} of new clients, refusing no one. What share of the defaults does it detect?`)}
            options={[tr("plus de la moitié", "more than half"), tr("entre 10 et 50 %", "between 10 and 50%"), tr("presque aucun", "almost none")]}
            right={rightRare}
            onAnswer={() => { guess("rare"); setWeight(WEIGHTS.min); }}
            why={tr(`${percent(flat.caught, 0)} : elle gagne sur l’exactitude en ne prédisant jamais le défaut. Avec un poids × ${FINE_WEIGHT}, elle en détecte ${percent(fine.caught, 0)}, au prix de ${percent(fine.refused)} de bons clients refusés.`,
              `${percent(flat.caught, 0)}: it wins on accuracy by never predicting default. With a weight × ${FINE_WEIGHT}, it detects ${percent(fine.caught, 0)}, at the cost of ${percent(fine.refused)} of good clients refused.`)} />
          <Do><Slider question={WEIGHT_Q} value={weight} output={`× ${weight}`} min={WEIGHTS.min} max={WEIGHTS.max} ends={[tr("comme les autres", "like the others"), tr(`${WEIGHTS.max} fois`, `${WEIGHTS.max} times`)]} onChange={setWeight} /></Do>
          <See>{tr(`Poids × ${weight} : ${percent(weighed.caught, 0)} des défauts détectés, ${percent(weighed.refused)} de bons clients refusés, ${percent(weighed.test)} d’erreur en tout.`,
            `Weight × ${weight}: ${percent(weighed.caught, 0)} of defaults detected, ${percent(weighed.refused)} of good clients refused, ${percent(weighed.test)} error overall.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Quels clients d’entraînement déterminent la frontière ?", "Which training clients determine the boundary?"),
          options: [tr("tous, à parts égales", "all of them, equally"), tr("seulement les vecteurs de support, sur la marge ou au-delà", "only the support vectors, on the margin or beyond")], right: 1,
          why: tr(`À C = ${HIGH}, la frontière ne s’appuie que sur ${tight.model.support.length} clients sur ${n} : les autres pourraient disparaître sans rien changer.`,
            `At C = ${HIGH}, the boundary rests on only ${tight.model.support.length} clients out of ${n}: the others could disappear without changing anything.`),
        },
        {
          question: tr("Le score d’une machine à vecteurs de support est-il une probabilité ?", "Is the score of a support vector machine a probability?"),
          options: [tr("oui, entre 0 et 1", "yes, between 0 and 1"), tr("non : pour en obtenir une, il faut ajuster une seconde courbe sur des données mises de côté", "no: to get one, a second curve must be fitted on data set aside")], right: 1,
          why: tr(`Le score vaut 0 sur la frontière, ±1 sur les bords de la marge, et peut aller bien au-delà : ${num(farScore, 2)} pour un client loin de la bande, comme en (${num(FIRST_CLIENT[0], 2)} ; ${num(FIRST_CLIENT[1], 2)}).`,
            `The score is 0 on the boundary, ±1 on the edges of the margin, and can go well beyond: ${num(farScore, 2)} for a client far from the strip, like at (${num(FIRST_CLIENT[0], 2)}, ${num(FIRST_CLIENT[1], 2)}).`),
        },
        {
          question: tr("Avant de comparer des clients avec un noyau gaussien, il faut…", "Before comparing clients with a Gaussian kernel, you must…"),
          options: [tr("standardiser les colonnes, comme pour les plus proches voisins", "standardize the columns, as for nearest neighbors"), tr("ne rien faire : le noyau s’adapte aux unités", "do nothing: the kernel adapts to the units")], right: 0,
          why: tr("Le noyau repose sur des distances : une colonne écrite en grandes unités déciderait seule de la ressemblance.", "The kernel rests on distances: a column written in large units would decide the similarity alone."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("La machine à vecteurs de support garde, entre deux classes, la frontière dont la marge est la plus large.", "The support vector machine keeps, between two classes, the boundary whose margin is the widest.")}</li>
          <li>{tr("Seuls les vecteurs de support, les clients sur la marge ou au-delà, la déterminent. Les autres pourraient disparaître.", "Only the support vectors, the clients on the margin or beyond it, determine it. The others could disappear.")}</li>
          <li>{tr("C fixe le prix d’une intrusion : bas, une marge large et tolérante ; haut, une marge étroite qui se plie aux exceptions.", "C sets the price of an intrusion: low, a wide and tolerant margin; high, a narrow margin that bends to the exceptions.")}</li>
          <li>{tr("Un noyau courbe la frontière sans écrire de colonnes en plus. C et γ se choisissent par validation croisée, sur des colonnes standardisées.", "A kernel bends the boundary without writing extra columns. C and γ are chosen by cross-validation, on standardized columns.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, les formules en direct, le score refait à la main, et les pièges", "The idea in plain words, the formulas live, the score redone by hand, and the pitfalls")}</summary>
          <Deeper client={client} fault={fault} price={price} />
        </details>
      </div>
    </>
  );
}
