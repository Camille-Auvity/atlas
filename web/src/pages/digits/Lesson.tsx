import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { useStepper } from "../../components/lab/useStepper";
import { digitChallenges, digitTrial, PUSH, TRIED, type DigitKnobs } from "../../lib/challenges/digits";
import { accuracy } from "../../lib/demos/cnn";
import { SHAPE, SIDE, weigh, type Course } from "../../lib/demos/digits";
import { tr } from "../../lib/i18n";
import { chance } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { given, useReading } from "./reading";
import { percent, two, written } from "./settings";
import { Challenged, Draw, FewChoice, InvertChoice, Layers, Learning, MarkSlider, Progress, ShiftChoice, Waiting } from "./views";

/** The lesson of the handwritten digits: reading, layers, learning, then three ways a trained network fails. */
export function DigitsLesson({ learnt, failed, onGo }: { learnt: Course | null; failed: boolean; onGo: (layer: Layer) => void }): JSX.Element {
  if (!learnt) return <div className="panel"><Waiting failed={failed} /></div>;
  if (!learnt.done) {
    return (
      <div className="panel">
        <p>{tr("La leçon s’ouvre quand le réseau a fini d’apprendre : ses questions portent sur le réseau une fois entraîné.", "The lesson opens when the network has finished learning: its questions are about the network once trained.")}</p>
        <Progress learnt={learnt} />
      </div>
    );
  }
  return <Taught learnt={learnt} onGo={onGo} />;
}

function Taught({ learnt, onGo }: { learnt: Course; onGo: (layer: Layer) => void }): JSX.Element {
  const reading = useReading();
  const [mark, setMark] = useState<number | null>(null);
  const [shift, setShift] = useState<DigitKnobs["shift"]>("none");
  const [invert, setInvert] = useState<DigitKnobs["invert"]>("none");
  const [few, setFew] = useState<DigitKnobs["few"]>("none");
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));
  const player = useStepper(1, 4, 900);

  const { image, truth } = given(learnt, reading.input);
  const seen = image ? weigh(learnt.net, image) : null;
  const named = truth !== null ? tr(`une image jamais vue, un ${truth}`, `an image never seen, a ${truth}`) : image ? tr("votre dessin recentré", "your drawing, recentered") : tr("rien pour l’instant", "nothing for now");

  // Every answer below is read from the network and its trials, not written down.
  const marks = learnt.snapshots;
  const final = marks[marks.length - 1];
  const at = Math.min(mark ?? marks.length - 1, marks.length - 1);
  const [SHIFT, INVERT, FEW] = digitChallenges(learnt);
  const BROKEN = SHIFT.broken;
  const whole = accuracy(learnt.net, learnt.data.test.slice(0, TRIED));

  const cells = weigh(learnt.net, learnt.data.test[0].image).features.length;
  const maps = SHAPE.blocks[SHAPE.blocks.length - 1].filters;
  const options1 = [...new Set([maps, cells, SIDE * SIDE])];

  const quarter = marks.find((m) => m.seen === 500) ?? marks[Math.min(2, marks.length - 1)];
  const options0 = [...new Set([0.5, final.accuracy, 0.1].map(percent))];
  const options2 = [...new Set([quarter.accuracy, 0.1, final.accuracy].map(percent))];

  const pushed = digitTrial(learnt, "shift", BROKEN);
  const recentred = digitTrial(learnt, "shift", { ...BROKEN, shift: "centre" });
  const optionsShift = [...new Set([whole, pushed.share, 0.5].map(percent))];
  const swapped = digitTrial(learnt, "invert", BROKEN);
  const unswapped = digitTrial(learnt, "invert", { ...BROKEN, invert: "invert" });
  const optionsInvert = [...new Set([0.5, swapped.share, whole].map(percent))];
  const poor = digitTrial(learnt, "few", BROKEN);
  const rich = digitTrial(learnt, "few", { ...BROKEN, few: "more" });
  const optionsFew = [...new Set([whole, poor.learntShare!, poor.share].map(percent))];

  const knobs: DigitKnobs[] = [{ ...BROKEN, shift }, { ...BROKEN, invert }, { ...BROKEN, few }];
  const challenges = [SHIFT, INVERT, FEW];

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("chiffre reconnu", "digit recognized")} <b>{seen ? seen.first : "—"}</b></span>
          <span>{tr("probabilité", "probability")} <b>{seen ? chance(seen.probabilities[seen.first]) : "—"}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("avance sur le deuxième", "lead over the runner-up")} <b>{seen ? `+${two(seen.lead)}` : "—"}</b></span>
          <span>{tr("premier choix", "first choice")} <b>{seen ? seen.first : "—"}</b></span>
          <span>{tr("deuxième choix", "second choice")} <b>{seen ? seen.second : "—"}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr(`réussite sur ${written(learnt.data.test.length)} images jamais vues`, `success on ${written(learnt.data.test.length)} images never seen`)} <b>{percent(marks[at].accuracy)}</b></span>
          <span>{tr("images montrées", "images shown")} <b>{written(marks[at].seen)}</b></span>
        </div>
      );
    }
    const judged = challenges[active - 3].judge(knobs[active - 3]);
    return (
      <div className="lesson-readout">
        <span>{judged.measure[0]} <b>{judged.measure[1]}</b></span>
        {judged.figures.map(([label, value]) => <span key={label}>{label} <b>{value}</b></span>)}
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Draw learnt={learnt} strokes={reading.input.strokes} image={image} named={named} seen={seen} onStart={reading.start} onTrace={reading.trace} onClear={reading.clear} onAnother={reading.another} />}
      {active === 1 && <Layers learnt={learnt} image={image} named={named} seen={seen} player={player} />}
      {active === 2 && <Learning learnt={learnt} at={at} image={image} />}
      {active === 3 && <Challenged learnt={learnt} challenge={SHIFT} knobs={knobs[0]} />}
      {active === 4 && <Challenged learnt={learnt} challenge={INVERT} knobs={knobs[1]} />}
      {active === 5 && <Challenged learnt={learnt} challenge={FEW} knobs={knobs[2]} />}
    </>
  );

  const total = written(learnt.data.test.length);
  const stages = [
    tr("l’image reçue", "the image received"),
    tr(`${seen?.maps[0].length ?? 6} cartes de ${seen?.maps[0][0].length ?? 24} × ${seen?.maps[0][0][0].length ?? 24}`, `${seen?.maps[0].length ?? 6} maps of ${seen?.maps[0][0].length ?? 24} × ${seen?.maps[0][0][0].length ?? 24}`),
    tr(`${seen?.maps[1].length ?? 12} cartes de ${seen?.maps[1][0].length ?? 8} × ${seen?.maps[1][0][0].length ?? 8}`, `${seen?.maps[1].length ?? 12} maps of ${seen?.maps[1][0].length ?? 8} × ${seen?.maps[1][0][0].length ?? 8}`),
    tr(`${cells} cases qui votent`, `${cells} cells that vote`),
  ];

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Le réseau lit un chiffre", "The network reads a digit")}
          keep={guessed.read ? tr("pour le réseau, une image est un tableau de nombres entre 0, le fond, et 1, l’encre ; il en tire dix probabilités, une par chiffre. Sa réussite se mesure sur des images qu’il n’a jamais vues.", "to the network, an image is an array of numbers between 0, the background, and 1, the ink; it draws ten probabilities from it, one per digit. Its success is measured on images it has never seen.") : undefined}>
          <p>{tr(`Un petit réseau convolutif, entraîné ici sur ${written(learnt.data.train.length)} chiffres manuscrits. Une image de ${SIDE} cases de côté lui arrive sous forme de ${SIDE * SIDE} nombres. Tracez un chiffre dans le carré, ou prenez une image qu’il n’a jamais vue.`,
            `A small convolutional network, trained here on ${written(learnt.data.train.length)} handwritten digits. An image ${SIDE} cells on a side reaches it as ${SIDE * SIDE} numbers. Draw a digit in the square, or take an image it has never seen.`)}</p>
          <Quiz question={tr(`Sur ${total} images qu’il n’a jamais vues, quelle part le réseau nomme-t-il juste ?`, `Of ${total} images it has never seen, what share does the network name correctly?`)}
            options={options0}
            right={options0.indexOf(percent(final.accuracy))}
            onAnswer={() => { guess("read"); reading.another(); }}
            why={tr(`${percent(final.accuracy)} : au hasard parmi dix chiffres, ce serait 10 %. Pour chaque image, le réseau donne dix probabilités, et on retient la plus forte.`,
              `${percent(final.accuracy)}: at random among ten digits, it would be 10%. For each image, the network gives ten probabilities, and the strongest is kept.`)} />
          <Do><p className="muted small-text">{tr("Effacez et retracez : le réseau relit à chaque trait. Le bouton « Une image jamais vue » en prend une autre dans le lot mis de côté.", "Erase and draw again: the network reads again at every stroke. The “An image never seen” button takes another from the set aside.")}</p></Do>
          <See>{seen ? tr(`Le réseau lit « ${seen.first} » à ${chance(seen.probabilities[seen.first])}, pour ${named}.`, `The network reads “${seen.first}” at ${chance(seen.probabilities[seen.first])}, for ${named}.`) : tr("Rien à lire pour l’instant : tracez un chiffre, ou prenez une image jamais vue.", "Nothing to read for now: draw a digit, or take an image never seen.")}</See>
        </Step>

        <Step title={tr("Couche après couche", "Layer by layer")}
          keep={guessed.layers ? tr("des filtres glissent sur l’image, un regroupement garde le maximum de chaque carré, une seconde couche de filtres recommence sur les cartes, et les cases restantes votent pour chacun des dix chiffres.", "filters slide over the image, a pooling keeps the maximum of each square, a second layer of filters starts again on the maps, and the remaining cells vote for each of the ten digits.") : undefined}>
          <p>{tr("Le même chiffre, suivi étage après étage : six filtres de 5 × 5, un regroupement, douze filtres, un second regroupement. Ce qu’il reste est transmis à une couche reliée, qui donne les dix scores.", "The same digit, followed stage after stage: six 5 × 5 filters, a pooling, twelve filters, a second pooling. What is left goes to a fully connected layer, which gives the ten scores.")}</p>
          <Quiz question={tr("Après les deux couches de filtres et les regroupements, combien de cases votent pour les dix chiffres ?", "After the two layers of filters and the poolings, how many cells vote for the ten digits?")}
            options={options1.map(String)}
            right={options1.indexOf(cells)}
            onAnswer={() => { guess("layers"); player.go(4); }}
            why={tr(`${cells} : ${maps} cartes de ${cells / maps} cases. Chacune de ces ${cells} cases a un poids pour chaque chiffre : ${written(10 * (cells + 1))} nombres, biais compris. L’image, elle, compte ${SIDE * SIDE} nombres.`,
              `${cells}: ${maps} maps of ${cells / maps} cells. Each of these ${cells} cells has a weight for every digit: ${written(10 * (cells + 1))} numbers, biases included. The image itself holds ${SIDE * SIDE} numbers.`)} />
          <Do><p className="muted small-text">{tr("Faites avancer les étapes avec les boutons sous l’image : chaque étage s’ajoute au précédent.", "Move through the steps with the buttons under the image: each stage is added to the previous one.")}</p></Do>
          <See>{tr(`Étape ${player.step} sur 4 : ${stages[player.step - 1]}${player.step === 4 && seen ? `, le ${seen.first} devance le ${seen.second} de ${two(seen.lead)}` : ""}.`, `Step ${player.step} of 4: ${stages[player.step - 1]}${player.step === 4 && seen ? `, the ${seen.first} leads the ${seen.second} by ${two(seen.lead)}` : ""}.`)}</See>
        </Step>

        <Step title={tr("Le réseau apprend", "The network learns")}
          keep={guessed.learn ? tr("personne ne dessine les filtres : ils partent au hasard et sont corrigés, par petits lots d’images, dans le sens qui diminue l’erreur. La réussite monte vite, puis de plus en plus lentement.", "nobody draws the filters: they start at random and are corrected, in small batches of images, in the direction that lowers the error. Success climbs fast, then ever more slowly.") : undefined}>
          <p>{tr(`Le réseau a été gardé à plusieurs moments de son apprentissage, et chaque version essayée sur les ${total} images mises de côté. Avant la première image, ses filtres sont tirés au hasard.`, `The network was kept at several points of its learning, and each version tried on the ${total} images set aside. Before the first image, its filters are drawn at random.`)}</p>
          <Quiz question={tr(`Après ${written(quarter.seen)} images montrées, quelle réussite sur des images jamais vues ?`, `After ${written(quarter.seen)} images shown, what success on images never seen?`)}
            options={options2}
            right={options2.indexOf(percent(quarter.accuracy))}
            onAnswer={() => { guess("learn"); setMark(marks.indexOf(quarter) === marks.length - 1 ? null : marks.indexOf(quarter)); }}
            why={tr(`${percent(quarter.accuracy)} : contre ${percent(marks[0].accuracy)} avant la première image, et ${percent(final.accuracy)} après les ${written(final.seen)} images montrées.`,
              `${percent(quarter.accuracy)}: against ${percent(marks[0].accuracy)} before the first image, and ${percent(final.accuracy)} after the ${written(final.seen)} images shown.`)} />
          <Do><MarkSlider learnt={learnt} at={at} onChange={setMark} /></Do>
          <See>{tr(`Après ${written(marks[at].seen)} images : réussite ${percent(marks[at].accuracy)} sur des images jamais vues.`, `After ${written(marks[at].seen)} images: success ${percent(marks[at].accuracy)} on images never seen.`)}</See>
        </Step>

        <Step title={tr("Le chiffre dans un coin", "The digit in a corner")}
          keep={guessed.shift ? tr("le réseau a appris à voir le chiffre au centre : poussé vers un coin, il cherche chaque trait à son ancienne place. Recentrez l’image avant de la lire.", "the network learned to see the digit in the center: pushed into a corner, it looks for each stroke where it used to be. Recenter the image before reading it.") : undefined}>
          <p>{tr(`Les mêmes ${TRIED} images, jamais vues, poussées de ${PUSH} cases vers le bas et la droite. Sur les images d’origine, le réseau en nomme ${percent(whole)}.`, `The same ${TRIED} images, never seen, pushed ${PUSH} cells down and to the right. On the original images, the network names ${percent(whole)}.`)}</p>
          <Quiz question={tr("Quelle réussite sur ces chiffres décalés ?", "What success on these shifted digits?")}
            options={optionsShift}
            right={optionsShift.indexOf(percent(pushed.share))}
            onAnswer={() => { guess("shift"); setShift("centre"); }}
            why={tr(`${percent(pushed.share)} : chaque filtre cherche son trait à la place où il l’a appris. Remis au centre, le chiffre est de nouveau là où le réseau l’a toujours vu : ${percent(recentred.share)}.`,
              `${percent(pushed.share)}: each filter looks for its stroke where it learned it. Back in the center, the digit is again where the network has always seen it: ${percent(recentred.share)}.`)} />
          <Do><ShiftChoice value={shift} onChange={setShift} /></Do>
          <See>{tr(`Réussite ${percent(digitTrial(learnt, "shift", knobs[0]).share)} sur ${TRIED} images décalées.`, `Success ${percent(digitTrial(learnt, "shift", knobs[0]).share)} on ${TRIED} shifted images.`)}</See>
        </Step>

        <Step title={tr("Noir sur blanc", "Black on white")}
          keep={guessed.invert ? tr("le réseau a appris de l’encre claire sur fond sombre : une feuille blanche lui paraît pleine d’encre. Ce qu’on lui donne doit être préparé comme ce qu’il a appris.", "the network learned light ink on a dark background: a white sheet looks full of ink to it. What you give it must be prepared like what it learned from.") : undefined}>
          <p>{tr("Les mêmes chiffres, écrits en noir sur blanc comme sur une feuille de papier : l’encre vaut 0 et le papier 1, à l’inverse de ce que le réseau a appris.", "The same digits, written in black on white like on a sheet of paper: ink is 0 and paper 1, the opposite of what the network learned.")}</p>
          <Quiz question={tr("Quelle réussite sur ces chiffres noirs sur blanc ?", "What success on these black-on-white digits?")}
            options={optionsInvert}
            right={optionsInvert.indexOf(percent(swapped.share))}
            onAnswer={() => { guess("invert"); setInvert("invert"); }}
            why={tr(`${percent(swapped.share)} : le réseau prend le papier pour de l’encre. En inversant noir et blanc avant de lire, ${percent(unswapped.share)}.`,
              `${percent(swapped.share)}: the network takes the paper for ink. Swapping black and white before reading, ${percent(unswapped.share)}.`)} />
          <Do><InvertChoice value={invert} onChange={setInvert} /></Do>
          <See>{tr(`Réussite ${percent(digitTrial(learnt, "invert", knobs[1]).share)} sur ${TRIED} images noires sur blanc.`, `Success ${percent(digitTrial(learnt, "invert", knobs[1]).share)} on ${TRIED} black-on-white images.`)}</See>
        </Step>

        <Step title={tr("Cent images seulement", "Only a hundred images")}
          keep={guessed.few ? tr("avec peu d’exemples, le réseau les connaît par cœur sans savoir lire les autres : mesurez toujours sur des images jamais vues, et donnez-lui assez d’exemples.", "with few examples, the network knows them by heart without being able to read the others: always measure on images never seen, and give it enough examples.") : undefined}>
          <p>{tr(`Le même réseau, entraîné sur dix images de chaque chiffre seulement, soit ${written(poor.learnt!)}. Il en nomme ${percent(poor.learntShare!)} parmi celles qu’il a apprises.`, `The same network, trained on only ten images of each digit, that is ${written(poor.learnt!)}. It names ${percent(poor.learntShare!)} of those it learned.`)}</p>
          <Quiz question={tr(`Quelle réussite sur ${TRIED} images jamais vues ?`, `What success on ${TRIED} images never seen?`)}
            options={optionsFew}
            right={optionsFew.indexOf(percent(poor.share))}
            onAnswer={() => { guess("few"); setFew("more"); }}
            why={tr(`${percent(poor.share)} : il connaît ses ${written(poor.learnt!)} images par cœur, et cela ne suffit pas pour les autres. Avec cinquante fois plus d’exemples, ${percent(rich.share)}.`,
              `${percent(poor.share)}: it knows its ${written(poor.learnt!)} images by heart, and that is not enough for the others. With fifty times more examples, ${percent(rich.share)}.`)} />
          <Do><FewChoice value={few} onChange={setFew} /></Do>
          <See>{tr(`Réussite ${percent(digitTrial(learnt, "few", knobs[2]).share)} sur ${TRIED} images jamais vues, après ${written(digitTrial(learnt, "few", knobs[2]).learnt!)} images apprises.`, `Success ${percent(digitTrial(learnt, "few", knobs[2]).share)} on ${TRIED} images never seen, after ${written(digitTrial(learnt, "few", knobs[2]).learnt!)} images learned.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Pour le réseau, une image est…", "To the network, an image is…"),
          options: [tr("un dessin qu’il regarde comme nous", "a drawing it looks at as we do"), tr("un tableau de nombres entre 0 et 1", "an array of numbers between 0 and 1")], right: 1,
          why: tr(`Une image de ${SIDE} cases de côté arrive comme ${SIDE * SIDE} nombres : 0 pour le fond, 1 pour l’encre.`, `An image ${SIDE} cells on a side arrives as ${SIDE * SIDE} numbers: 0 for the background, 1 for the ink.`),
        },
        {
          question: tr("La réussite d’un réseau se mesure…", "A network’s success is measured…"),
          options: [tr("sur des images jamais vues", "on images never seen"), tr("sur les images apprises", "on the images learned")], right: 0,
          why: tr(`Avec dix images par chiffre, le réseau en nomme ${percent(poor.learntShare!)} parmi celles qu’il a apprises, et ${percent(poor.share)} parmi les autres.`, `With ten images per digit, the network names ${percent(poor.learntShare!)} of those it learned, and ${percent(poor.share)} of the others.`),
        },
        {
          question: tr("Pour lire un chiffre noir sur blanc, il faut…", "To read a black-on-white digit, you must…"),
          options: [tr("inverser l’image avant de la lire", "swap the image before reading it"), tr("la lui donner telle quelle, il s’adaptera", "give it as it is, it will adapt")], right: 0,
          why: tr(`Telle quelle, ${percent(swapped.share)} de réussite ; inversée, ${percent(unswapped.share)}.`, `As it is, ${percent(swapped.share)} success; swapped, ${percent(unswapped.share)}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Une image est un tableau de nombres ; le réseau le transforme, étage après étage, en dix probabilités.", "An image is an array of numbers; the network transforms it, stage after stage, into ten probabilities.")}</li>
          <li>{tr("Les filtres ne sont pas dessinés : ils partent au hasard et s’apprennent sur des exemples.", "The filters are not drawn by hand: they start at random and are learned from examples.")}</li>
          <li>{tr("La réussite se mesure sur des images que le réseau n’a jamais vues.", "Success is measured on images the network has never seen.")}</li>
          <li>{tr("Ce qu’on donne au réseau doit être préparé comme ce qu’il a appris.", "What you give the network must be prepared like what it learned from.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct et le calcul à la main", "The idea in plain words, the formula live and the calculation by hand")}</summary>
          <Deeper seen={seen} truth={truth} />
        </details>
      </div>
    </>
  );
}
