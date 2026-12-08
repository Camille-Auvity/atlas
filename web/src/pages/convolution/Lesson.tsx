import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice } from "../../components/lab/Controls";
import { useStepper } from "../../components/lab/useStepper";
import { CONV_CHALLENGES, filterRun, number, OPENING, PLACES, sizeRun, slideRun, STRIDES, trialRun, type ConvKnobs } from "../../lib/challenges/convolution";
import type { FilterId } from "../../lib/demos/convolution";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { APPLIED, BRIGHT, BRIGHT_OPTIONS, HAND, SCAN, signed, STRIDE_OPTIONS } from "./settings";
import { Applied, AppliedChoice, Challenged, Slide, SlideChoice, SizeSliders, Sweep } from "./views";

const challenge = (id: string) => CONV_CHALLENGES.find((c) => c.id === id)!;
const BRIGHTNESS = challenge("bright");
const STRIDING = challenge("stride");
const BROKEN = BRIGHTNESS.broken;

/** The step of the window whose cell is worked out in the first question: row 2, column 2 of the map. */
const ASKED = 8;
/** The filters in the order of the second question's answers. */
const ORDER: FilterId[] = ["blur", "vertical", "sharpen", "horizontal"];
const NAME = Object.fromEntries(APPLIED) as Record<FilterId, string>;

/** The lesson of the convolution: a filter slid over an image, what each one sees, the size of the map, and two ways a filter fails. */
export function ConvolutionLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [slid, setSlid] = useState<FilterId>(OPENING.slide);
  const [applied, setApplied] = useState<FilterId>(OPENING.applied);
  const [size, setSize] = useState(OPENING.size);
  const [stride, setStride] = useState(OPENING.stride);
  const [pad, setPad] = useState(OPENING.pad);
  const [bright, setBright] = useState(BROKEN.bright);
  const [scan, setScan] = useState(BROKEN.stride);
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));
  const player = useStepper(1, PLACES, 500);

  // Every answer below is read from the computations themselves, not written down.
  const asked = slideRun("vertical", ASKED);
  const options0 = [0, asked.value, 3];
  const slide = slideRun(slid, player.step);

  const strongest = Object.fromEntries(ORDER.map((id) => [id, filterRun(id).strongest])) as Record<FilterId, number>;
  const winner = ORDER.reduce((best, id) => (strongest[id] > strongest[best] ? id : best), ORDER[0]);
  const drawn = filterRun(applied);

  const base = sizeRun(OPENING.size, OPENING.stride, OPENING.pad);
  const options2 = [base.side + 2, base.side, base.side - 1];
  const swept = sizeRun(size, stride, pad);

  const brightKnobs: ConvKnobs = { ...BROKEN, bright };
  const strideKnobs: ConvKnobs = { ...BROKEN, stride: scan };
  const alarms = trialRun("bright", BROKEN).wrong.length;
  const options3 = [...new Set([0, alarms, alarms * 4])];
  const centred = trialRun("bright", { ...BROKEN, bright: "centre" });
  const tried = trialRun("stride", BROKEN);
  const options4 = [tried.total, tried.found, Math.round(tried.total / STRIDES.none)];

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("case", "cell")} <b>{tr(`ligne ${slide.row + 1}, colonne ${slide.column + 1}`, `row ${slide.row + 1}, column ${slide.column + 1}`)}</b></span>
          <span>{tr("valeur", "value")} <b>{signed(slide.value)}</b></span>
          <span>{tr("poids utilisés", "weights used")} <b>9</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("réponse la plus forte", "strongest response")} <b>{number(drawn.strongest)}</b></span>
          <span>{tr("somme des poids", "sum of the weights")} <b>{number(drawn.sum)}</b></span>
          <span>{tr("taille de la carte", "size of the map")} <b>{drawn.map.length} × {drawn.map.length}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("côté de la carte", "side of the map")} <b>{swept.side}</b></span>
          <span>{tr("poids et biais du filtre", "weights and bias of the filter")} <b>{swept.weights}</b></span>
          <span>{tr("couche entièrement reliée", "fully connected layer")} <b>{number(swept.dense)}</b></span>
        </div>
      );
    }
    const c = active === 3 ? BRIGHTNESS : STRIDING;
    const judged = c.judge(active === 3 ? brightKnobs : strideKnobs);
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
      {active === 0 && <Slide slid={slid} player={player} />}
      {active === 1 && <Applied applied={applied} />}
      {active === 2 && <Sweep size={size} stride={stride} pad={pad} />}
      {active === 3 && <Challenged challenge={BRIGHTNESS} knobs={brightKnobs} />}
      {active === 4 && <Challenged challenge={STRIDING} knobs={strideKnobs} />}
    </>
  );

  const pad9 = HAND.sums.map(signed).join(" + ");

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Le filtre, case après case", "The filter, cell by cell")}
          keep={guessed.slide ? tr("à chaque place, le filtre multiplie ses neuf poids par les neuf cases sous lui et additionne : le résultat est une case de la carte de sortie.", "at each place, the filter multiplies its nine weights by the nine cells under it and adds them up: the result is one cell of the output map.") : undefined}>
          <p>{tr("Une image de 8 cases de côté avec un carré clair au milieu, et un filtre de 3 sur 3 : neuf poids. On pose le filtre sur une fenêtre de l’image, on multiplie chaque poids par la case dessous, on additionne. Cela donne une case de la carte de sortie, puis on décale la fenêtre d’une case.",
            "An image 8 cells on a side with a light square in the middle, and a 3 by 3 filter: nine weights. The filter is laid on a window of the image, each weight is multiplied by the cell under it, and the products are added up. That gives one cell of the output map, then the window moves one cell along.")}</p>
          <Quiz question={tr("Avec le filtre des bords verticaux, quelle valeur à la ligne 2, colonne 2 de la carte ?", "With the vertical-edge filter, what value at row 2, column 2 of the map?")}
            options={options0.map(signed)}
            right={options0.indexOf(asked.value)}
            onAnswer={() => { guess("slide"); setSlid("vertical"); player.go(ASKED); }}
            why={tr(`${signed(asked.value)} : la fenêtre touche le coin du carré, et son bord passe sous deux des trois lignes. En haut, au milieu, en bas : ${pad9} = ${signed(HAND.total)}.`,
              `${signed(asked.value)}: the window touches the corner of the square, and its edge runs under two of the three rows. Top, middle, bottom: ${pad9} = ${signed(HAND.total)}.`)} />
          <Do>
            <SlideChoice value={slid} onChange={setSlid} />
            <p className="muted small-text">{tr("Faites avancer la fenêtre avec les boutons sous l’image : la carte se remplit case après case.", "Move the window along with the buttons under the image: the map fills in cell by cell.")}</p>
          </Do>
          <See>{tr(`Ligne ${slide.row + 1}, colonne ${slide.column + 1} : la case vaut ${signed(slide.value)}, avec les mêmes neuf poids qu’aux autres places.`, `Row ${slide.row + 1}, column ${slide.column + 1}: the cell is worth ${signed(slide.value)}, with the same nine weights as at the other places.`)}</See>
        </Step>

        <Step title={tr("Chaque filtre voit autre chose", "Each filter sees something else")}
          keep={guessed.applied ? tr("selon ses poids, un filtre fait ressortir les bords verticaux, les bords horizontaux, le flou ou la netteté : la carte dit où il trouve son motif.", "depending on its weights, a filter brings out vertical edges, horizontal edges, blur or sharpness: the map says where it finds its pattern.") : undefined}>
          <p>{tr("Le même dessin de formes, quatre filtres de 3 sur 3. Chacun produit sa carte : positive en bleu, négative en corail, d’autant plus dense que la réponse est forte.", "The same drawing of shapes, four 3 by 3 filters. Each produces its own map: positive in blue, negative in coral, denser the stronger the response.")}</p>
          <Quiz question={tr("Sur ce dessin, quel filtre donne la réponse la plus forte ?", "On this drawing, which filter gives the strongest response?")}
            options={ORDER.map((id) => NAME[id])}
            right={ORDER.indexOf(winner)}
            onAnswer={() => { guess("applied"); setApplied(winner); }}
            why={tr(`${NAME[winner]} : ${number(strongest[winner])}. Les autres plafonnent à ${ORDER.filter((id) => id !== winner).map((id) => `${number(strongest[id])} (${NAME[id].toLowerCase()})`).join(", ")}.`,
              `${NAME[winner]}: ${number(strongest[winner])}. The others top out at ${ORDER.filter((id) => id !== winner).map((id) => `${number(strongest[id])} (${NAME[id].toLowerCase()})`).join(", ")}.`)} />
          <Do><AppliedChoice value={applied} onChange={setApplied} /></Do>
          <See>{tr(`${NAME[applied]} : réponse la plus forte ${number(drawn.strongest)}, somme des poids ${number(drawn.sum)}, carte de ${drawn.map.length} × ${drawn.map.length}.`, `${NAME[applied]}: strongest response ${number(drawn.strongest)}, sum of the weights ${number(drawn.sum)}, map of ${drawn.map.length} × ${drawn.map.length}.`)}</See>
        </Step>

        <Step title={tr("Taille, pas et marge", "Size, stride and padding")}
          keep={guessed.size ? tr("la carte rétrécit quand le filtre ne peut pas dépasser l’image ; une marge, un pas plus court ou un filtre plus petit la règlent. Le filtre garde ses quelques poids quelle que soit l’image.", "the map shrinks when the filter cannot go past the image; a padding, a shorter stride or a smaller filter set it. The filter keeps its few weights whatever the image.") : undefined}>
          <p>{tr("Une image de 28 cases de côté, comme un chiffre manuscrit. Un filtre de 3 sur 3, avancé d’une case à la fois, sans marge : il ne peut pas déborder de l’image, donc la fenêtre s’arrête avant les bords.", "An image 28 cells on a side, like a handwritten digit. A 3 by 3 filter, moved one cell at a time, with no padding: it cannot go past the image, so the window stops short of the edges.")}</p>
          <Quiz question={tr("Quel est le côté de la carte de sortie ?", "What is the side of the output map?")}
            options={options2.map(String)}
            right={options2.indexOf(base.side)}
            onAnswer={() => { guess("size"); setSize(OPENING.size); setStride(OPENING.stride); setPad(OPENING.pad); }}
            why={tr(`${base.side} : (28 + 0 − 3) / 1 + 1. Le filtre n’a que ${base.weights} paramètres, neuf poids et un biais ; une couche entièrement reliée de 784 entrées vers la même carte en demanderait ${number(base.dense)}.`,
              `${base.side}: (28 + 0 − 3) / 1 + 1. The filter has only ${base.weights} parameters, nine weights and a bias; a fully connected layer of 784 inputs to the same map would take ${number(base.dense)}.`)} />
          <Do><SizeSliders size={size} stride={stride} pad={pad} onSize={setSize} onStride={setStride} onPad={setPad} /></Do>
          <See>{tr(`Carte de ${swept.side} × ${swept.side}, ${swept.weights} poids et biais pour le filtre, contre ${number(swept.dense)} pour une couche entièrement reliée.`, `Map of ${swept.side} × ${swept.side}, ${swept.weights} weights and bias for the filter, against ${number(swept.dense)} for a fully connected layer.`)}</See>
        </Step>

        <Step title={tr("La clarté trompeuse", "Misleading brightness")}
          keep={guessed.bright ? tr("un filtre aux poids tous positifs répond à une plage claire autant qu’au motif. Des poids de somme nulle répondent aux contrastes, pas à la seule clarté.", "a filter whose weights are all positive responds to a bright area as much as to the pattern. Weights that sum to zero respond to contrasts, not to brightness alone.") : undefined}>
          <p>{tr("On cherche une croix. Le filtre pèse 1 sur chaque case de la croix et 0 ailleurs. L’image contient une croix, et aussi une plage claire de quatre cases de côté qui n’en contient aucune.", "We look for a cross. The filter weighs 1 on each cell of the cross and 0 elsewhere. The image holds a cross, and also a bright area four cells on a side that holds none.")}</p>
          <Quiz question={tr("Combien de places de la plage claire le filtre signale-t-il, à tort ?", "How many places of the bright area does the filter flag, wrongly?")}
            options={options3.map(String)}
            right={options3.indexOf(alarms)}
            onAnswer={() => { guess("bright"); setBright("centre"); }}
            why={tr(`${alarms} : sur une plage entièrement claire, la somme des poids vaut autant que sur la croix. Avec la moyenne des poids retirée : ${centred.wrong.length} fausse${centred.wrong.length > 1 ? "s" : ""} alarme${centred.wrong.length > 1 ? "s" : ""}, et la croix est toujours trouvée.`,
              `${alarms}: on an entirely bright area, the sum of the weights is worth as much as on the cross. With the mean of the weights subtracted: ${centred.wrong.length} false alarm${centred.wrong.length > 1 ? "s" : ""}, and the cross is still found.`)} />
          <Do><Choice question={BRIGHT} value={bright} options={BRIGHT_OPTIONS} onChange={setBright} /></Do>
          <See>{tr(`${trialRun("bright", brightKnobs).wrong.length} fausse${trialRun("bright", brightKnobs).wrong.length > 1 ? "s" : ""} alarme${trialRun("bright", brightKnobs).wrong.length > 1 ? "s" : ""}, croix ${trialRun("bright", brightKnobs).found === trialRun("bright", brightKnobs).total ? "trouvée" : "manquée"}.`,
            `${trialRun("bright", brightKnobs).wrong.length} false alarm${trialRun("bright", brightKnobs).wrong.length > 1 ? "s" : ""}, cross ${trialRun("bright", brightKnobs).found === trialRun("bright", brightKnobs).total ? "found" : "missed"}.`)}</See>
        </Step>

        <Step title={tr("Passer à côté", "Missing it")}
          keep={guessed.stride ? tr("un pas supérieur à 1 saute des places : le motif peut s’y trouver sans être vu. Un pas de 1 regarde chaque place.", "a stride above 1 skips places: the pattern may be in one without being seen. A stride of 1 looks at every place.") : undefined}>
          <p>{tr(`Pour aller vite, le filtre avance de ${STRIDES.none} cases à la fois. La croix peut se trouver à n’importe laquelle des ${tried.total} places de l’image.`, `To go fast, the filter moves ${STRIDES.none} cells at a time. The cross can be at any of the ${tried.total} places of the image.`)}</p>
          <Quiz question={tr("Sur combien de ces places le filtre trouve-t-il la croix ?", "At how many of these places does the filter find the cross?")}
            options={options4.map(String)}
            right={options4.indexOf(tried.found)}
            onAnswer={() => { guess("stride"); setScan("one"); }}
            why={tr(`${tried.found} sur ${tried.total} : avec un pas de ${STRIDES.none}, il ne regarde qu’une fenêtre sur ${STRIDES.none * STRIDES.none}, et la croix n’est vue que lorsqu’elle tombe exactement dessous.`,
              `${tried.found} of ${tried.total}: with a stride of ${STRIDES.none}, it only looks at one window in ${STRIDES.none * STRIDES.none}, and the cross is only seen when it falls exactly under one.`)} />
          <Do><Choice question={SCAN} value={scan} options={STRIDE_OPTIONS} onChange={setScan} /></Do>
          <See>{tr(`${trialRun("stride", strideKnobs).found} place${trialRun("stride", strideKnobs).found > 1 ? "s" : ""} sur ${tried.total} où la croix est trouvée, ${trialRun("stride", strideKnobs).windows} fenêtres regardées.`,
            `${trialRun("stride", strideKnobs).found} of ${tried.total} places where the cross is found, ${trialRun("stride", strideKnobs).windows} windows looked at.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Les poids d’un filtre…", "The weights of a filter…"),
          options: [tr("changent à chaque place de l’image", "change at each place of the image"), tr("sont les mêmes à chaque place", "are the same at each place")], right: 1,
          why: tr(`Le filtre garde ses ${base.weights} paramètres quelle que soit l’image ; une couche entièrement reliée vers la même carte en demanderait ${number(base.dense)}.`, `The filter keeps its ${base.weights} parameters whatever the image; a fully connected layer to the same map would take ${number(base.dense)}.`),
        },
        {
          question: tr("Des poids de somme nulle répondent…", "Weights that sum to zero respond…"),
          options: [tr("aux contrastes", "to contrasts"), tr("à la clarté", "to brightness")], right: 0,
          why: tr(`Avec la moyenne retirée, la plage claire ne déclenche plus que ${centred.wrong.length} fausse${centred.wrong.length > 1 ? "s" : ""} alarme${centred.wrong.length > 1 ? "s" : ""}, contre ${alarms} avec des poids tous positifs.`, `With the mean subtracted, the bright area triggers only ${centred.wrong.length} false alarm${centred.wrong.length > 1 ? "s" : ""}, against ${alarms} with all-positive weights.`),
        },
        {
          question: tr(`Avec un pas de ${STRIDES.none}, la croix…`, `With a stride of ${STRIDES.none}, the cross…`),
          options: [tr("est toujours trouvée", "is always found"), tr("peut échapper au filtre", "can slip past the filter")], right: 1,
          why: tr(`Elle n’est trouvée qu’à ${tried.found} de ses ${tried.total} places.`, `It is only found at ${tried.found} of its ${tried.total} places.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Un filtre est une petite grille de poids que l’on fait glisser sur l’image.", "A filter is a small grid of weights that you slide across the image.")}</li>
          <li>{tr("Chaque case de la carte est la somme des produits entre le filtre et la fenêtre qu’il recouvre.", "Each cell of the map is the sum of the products between the filter and the window it covers.")}</li>
          <li>{tr("Les mêmes poids servent partout : un motif est repéré où qu’il soit, avec très peu de paramètres.", "The same weights are used everywhere: a pattern is spotted wherever it is, with very few parameters.")}</li>
          <li>{tr("La taille de la carte dépend de celle du filtre, du pas et de la marge.", "The size of the map depends on that of the filter, the stride and the padding.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct et le calcul à la main", "The idea in plain words, the formula live and the calculation by hand")}</summary>
          <Deeper slid={slid} step={player.step} size={size} stride={stride} pad={pad} />
        </details>
      </div>
    </>
  );
}
