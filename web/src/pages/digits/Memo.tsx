import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the handwritten digits, to revise from. */
export function DigitsMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Une image est un tableau de nombres entre 0 (le fond) et 1 (l’encre). Un petit réseau convolutif la transforme, étage après étage, en dix scores, qu’un softmax change en dix probabilités. Ses filtres ne sont pas dessinés : ils partent au hasard et s’apprennent sur des exemples.",
        "An image is an array of numbers between 0 (the background) and 1 (the ink). A small convolutional network transforms it, stage after stage, into ten scores, which a softmax turns into ten probabilities. Its filters are not drawn by hand: they start at random and are learned from examples.")}
      formula={<>p_k = e^(s_k) / Σ e^(s_j), {tr("perte", "loss")} = − ln p_{tr("vrai", "true")}</>}
      formulaNote={tr("s_k est le score du chiffre k, tiré des 192 cases qui votent. La perte est petite quand la probabilité du vrai chiffre est grande ; l’apprentissage la rend petite en moyenne, par rétropropagation.",
        "s_k is the score of digit k, drawn from the 192 cells that vote. The loss is small when the probability of the true digit is large; learning makes it small on average, by backpropagation.")}
      use={[
        tr("Lire des chiffres manuscrits, ou toute petite image à classer en quelques catégories.", "Reading handwritten digits, or any small image to sort into a few categories."),
        tr("Mesurer un réseau sur des images qu’il n’a jamais vues, pas sur celles qu’il a apprises.", "Measuring a network on images it has never seen, not on those it learned."),
      ]}
      pitfalls={[
        { name: tr("Le chiffre dans un coin", "The digit in a corner"), text: tr("Un chiffre décalé n’est plus là où le réseau a appris à le voir : il faut le recentrer avant de le lire.", "A shifted digit is no longer where the network learned to see it: it has to be recentered before it is read.") },
        { name: tr("Noir sur blanc", "Black on white"), text: tr("Le réseau a appris de l’encre claire sur fond sombre : une feuille blanche lui paraît pleine d’encre. Inversez l’image avant de la lire.", "The network learned light ink on a dark background: a white sheet looks full of ink to it. Swap the image before reading it.") },
        { name: tr("Cent images seulement", "Only a hundred images"), text: tr("Avec peu d’exemples, le réseau les connaît par cœur sans savoir lire les autres : mesurez toujours sur des images jamais vues.", "With few examples, the network knows them by heart without being able to read the others: always measure on images never seen.") },
        { name: tr("Toujours un chiffre", "Always a digit"), text: tr("Le softmax répartit 100 % entre les dix chiffres : devant un gribouillis, le réseau nomme tout de même un chiffre, parfois avec assurance.", "The softmax spreads 100% among the ten digits: faced with a scribble, the network still names a digit, sometimes with confidence.") },
      ]}
      know={[
        tr("La réussite sur MNIST ne promet pas la même sur vos dessins : une souris, un doigt, une autre façon d’écrire un 1 ou un 7.", "Success on MNIST does not promise the same on your drawings: a mouse, a finger, another way of writing a 1 or a 7."),
        tr("Ce réseau est petit ; ceux qui lisent de vrais documents sont bien plus grands.", "This network is small; those that read real documents are far larger."),
      ]}
      see={[
        { to: "/reseaux-convolutifs", name: tr("Réseaux convolutifs", "Convolutional networks") },
        { to: "/softmax", name: tr("Softmax", "Softmax") },
        { to: "/reseau-de-neurones", name: tr("Réseau de neurones", "Neural network") },
      ]}
      source={<>{tr("Source : Introduction to Machine Learning, séance 5, pour les réseaux et la rétropropagation ; elle cite les réseaux convolutifs en quelques lignes. Le softmax sur dix chiffres, la fiche et les défis vont plus loin que le cours, et les images n’en viennent pas. Réseau réellement entraîné en JavaScript dans votre navigateur, avec Adam. Chiffres : MNIST, de Yann LeCun et Corinna Cortes, sous licence ",
        "Source: Introduction to Machine Learning, session 5, for networks and backpropagation; it mentions convolutional networks in a few lines. The softmax over ten digits, the entry and the challenges go further than the course, and the images do not come from it. A network really trained in JavaScript in your browser, with Adam. Digits: MNIST, by Yann LeCun and Corinna Cortes, under license ")}
        <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.</>} />
  );
}
