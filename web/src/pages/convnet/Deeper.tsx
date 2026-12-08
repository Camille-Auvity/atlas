import type { JSX } from "react";
import { PixelGrid } from "../../components/lab/convCharts";
import { Term } from "../../components/lab/Term";
import { AMBER, MINT, SKY } from "../../components/lab/view";
import { chainRun, fieldRun, learnt, PER_LAYER, SIDE } from "../../lib/challenges/cnn";
import { parameterCount, pooled } from "../../lib/demos/cnn";
import { tr } from "../../lib/i18n";
import { BLOCKS, HAND, LINKED, percent, written } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formula live, a pooling and a count by hand, and the pitfalls. */
export function Deeper({ shape, row, column, layers, pool }: { shape: number; row: number; column: number; layers: number; pool: boolean }): JSX.Element {
  const chain = chainRun(shape, row, column);
  const field = fieldRun(layers, pool);
  const mine = parameterCount(learnt().steps[0]);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("La fiche convolution choisit ses filtres à la main. Ici, ils partent au hasard et sont corrigés exemple après exemple, jusqu’à repérer ce qui aide à répondre.", "The convolution entry picks its filters by hand. Here, they start at random and are corrected example after example, until they pick out what helps to answer.")}</p>
        <p>{tr("Le cours en cite des usages en finance : images satellites, documents numérisés, graphiques.", "The course mentions uses in finance: satellite images, scanned documents, charts.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>(k² · c + 1) · f</>} name={tr("les poids d’une couche de f filtres", "the weights of a layer of f filters")} value={tr(`${PER_LAYER * 10} pour la première`, `${PER_LAYER * 10} for the first`)} color={SKY} />
          <span>,</span>
          <Term expr={<>r ← r + (k − 1) · {tr("saut", "jump")}</>} name={tr("le côté vu par une case", "the side seen by one cell")} value={String(field.view)} color={MINT} />
          <span>,</span>
          <Term expr={<>p = softmax(W · maxima + b)</>} name={tr("la probabilité de la forme reconnue", "the probability of the shape recognized")} value={percent(chain.probabilities[chain.answer])} color={AMBER} />
        </div>
        <p>{tr("k est le côté du filtre et c le nombre de cartes qui entrent dans la couche. Le saut vaut 1 au départ et double à chaque regroupement, qui ajoute lui-même un saut au côté vu.", "k is the side of the filter and c the number of maps entering the layer. The jump is 1 at the start and doubles at each pooling, which itself adds one jump to the side seen.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("Le regroupement par maximum : la carte de 4 sur 4 est coupée en quatre blocs de 2 sur 2, et chaque bloc ne garde que sa plus grande valeur.", "Max pooling: the 4-by-4 map is cut into four 2-by-2 blocks, and each block keeps only its largest value.")}</p>
        <div className="duo">
          <figure><figcaption>{tr("La carte", "The map")}</figcaption><PixelGrid values={HAND} signed numbers cell={44} label={tr("La carte avant le regroupement", "The map before pooling")} /></figure>
          <figure><figcaption>{tr("Après le regroupement", "After pooling")}</figcaption><PixelGrid values={pooled(HAND)} signed numbers cell={44} scale={5} label={tr("La carte après le regroupement", "The map after pooling")} /></figure>
        </div>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Un regroupement à la main", "A pooling by hand")}>
            <thead><tr><th scope="col">{tr("bloc", "block")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("gardé", "kept")}</th></tr></thead>
            <tbody>{BLOCKS.map(([name, work, kept]) => <tr key={name}><th scope="row">{name}</th><td>{work}</td><td className="whole">{kept}</td></tr>)}</tbody>
          </table>
        </div>
        <p>{tr(<>Le réseau de la leçon tient en {mine} nombres. Un réseau de 16 neurones reliés chacun aux {SIDE * SIDE} pixels en demande {written(parameterCount(LINKED))}.</>, <>The network of the lesson fits in {mine} numbers. A network of 16 neurons, each connected to all {SIDE * SIDE} pixels, needs {written(parameterCount(LINKED))}.</>)}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Les poids à compter", "The weights to count")}>
            <thead><tr><th scope="col">{tr("réseau", "network")}</th><th scope="col">{tr("première couche", "first layer")}</th><th scope="col">{tr("sortie", "output")}</th><th scope="col">total</th></tr></thead>
            <tbody>
              <tr><th scope="row">{tr("4 filtres", "4 filters")}</th><td>4 × (9 + 1) = 40</td><td>3 × 4 + 3 = 15</td><td className="whole">55</td></tr>
              <tr><th scope="row">{tr("relié à tout", "fully connected")}</th><td>{tr("16 × (100 + 1) = 1 616", "16 × (100 + 1) = 1,616")}</td><td>3 × 16 + 3 = 51</td><td className="whole">{tr("1 667", "1,667")}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr("Le maximum d’une carte dit qu’un motif est là, pas où. Si la place compte, il faut la garder.", "A map’s maximum says that a pattern is there, not where. If the position matters, it has to be kept.")}</p>
        <p>{tr("Une case ne voit qu’un carré de l’image. Deux indices plus éloignés que ce carré ne peuvent pas être réunis par un filtre.", "A cell sees only a square of the image. Two clues farther apart than that square cannot be brought together by a filter.")}</p>
        <p>{tr("Un réseau relié à chaque pixel n’apprend que les places qu’on lui montre.", "A network connected to every pixel learns only the positions it is shown.")}</p>
        <p>{tr("Les filtres suivent un motif qui se déplace, pas un motif tourné ou agrandi : il faut le leur montrer ainsi.", "Filters follow a pattern that moves, not one that is rotated or enlarged: they have to be shown it that way.")}</p>
        <p>{tr("Les réseaux de cette fiche sont minuscules. Ceux qui lisent de vraies images empilent bien plus de couches et de filtres, et comptent des millions de poids.", "The networks in this entry are tiny. Those that read real images stack far more layers and filters, and count millions of weights.")}</p>
      </section>
    </div>
  );
}
