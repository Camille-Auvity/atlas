import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, MINT, SKY } from "../../components/lab/view";
import { sizeRun, slideRun } from "../../lib/challenges/convolution";
import type { FilterId } from "../../lib/demos/convolution";
import { tr } from "../../lib/i18n";
import { HAND, signed } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formula live, one cell by hand, and the pitfalls. */
export function Deeper({ slid, step, size, stride, pad }: { slid: FilterId; step: number; size: number; stride: number; pad: number }): JSX.Element {
  const slide = slideRun(slid, step);
  const swept = sizeRun(size, stride, pad);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Une loupe qu’on promène sur une image, avec toujours la même question : « ce motif est-il ici ? ». La réponse, place après place, forme une nouvelle image.", "A magnifying glass moved across an image, always asking the same question: “is this pattern here?”. The answer, place after place, forms a new image.")}</p>
        <p>{tr("Un réseau qui relie chaque pixel à tout apprendrait la même chose à chaque endroit, séparément. Le filtre ne l’apprend qu’une fois.", "A network that connects every pixel to everything would learn the same thing at each place, separately. The filter learns it only once.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>s(i, j) = Σ w · x</>} name={tr("une case de la carte", "a cell of the map")} value={signed(slide.value)} color={SKY} />
          <span>,</span>
          <Term expr={<>⌊(n + 2p − k) / s⌋ + 1</>} name={tr("le côté de la carte", "the side of the map")} value={String(swept.side)} color={MINT} />
          <span>,</span>
          <Term expr={<>k² + 1</>} name={tr("les poids d’un filtre et son biais", "the weights of a filter and its bias")} value={String(swept.weights)} color={AMBER} />
        </div>
        <p>{tr("La somme porte sur les cases de la fenêtre. n est le côté de l’image, k celui du filtre, p la marge et s le pas.", "The sum runs over the cells of the window. n is the side of the image, k that of the filter, p the padding and s the stride.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("La case de la ligne 2, colonne 2, avec le filtre des bords verticaux : la fenêtre touche le coin du carré.", "The cell at row 2, column 2, with the vertical-edge filter: the window touches the corner of the square.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Une case à la main", "A cell by hand")}>
            <thead><tr><th scope="col">{tr("ligne", "row")}</th><th scope="col">{tr("poids × pixels", "weights × pixels")}</th><th scope="col">{tr("somme", "sum")}</th></tr></thead>
            <tbody>
              {HAND.rows.map(([name, work, found]) => <tr key={name}><th scope="row">{name}</th><td>{work}</td><td className="whole">{found}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p>{tr("La case vaut 2 : le bord du carré passe sous deux des trois lignes de la fenêtre.", "The cell is worth 2: the edge of the square runs under two of the three rows of the window.")}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "The pitfalls")}</h2>
        <p>{tr("Un filtre aux poids tous positifs répond à la clarté autant qu’au motif. Des poids de somme nulle répondent aux contrastes.", "A filter whose weights are all positive responds to brightness as much as to the pattern. Weights that sum to zero respond to contrasts.")}</p>
        <p>{tr("Un pas long saute des places, et un motif tourné ou agrandi n’est pas reconnu par le même filtre.", "A long stride skips places, and a pattern that is turned or enlarged is not recognized by the same filter.")}</p>
        <p>{tr("Ce que les réseaux appellent convolution ne retourne pas le filtre : en mathématiques, c’est une corrélation croisée.", "What networks call convolution does not flip the filter: in mathematics, it is a cross-correlation.")}</p>
        <p>{tr("Dans un réseau convolutif, les poids des filtres ne sont pas choisis à la main : ils sont appris, comme les autres.", "In a convolutional network, the weights of the filters are not chosen by hand: they are learned, like the others.")}</p>
      </section>
    </div>
  );
}
