import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the autoencoder, to revise from. */
export function AutoencoderMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un autoencodeur est un réseau dont la cible est sa propre entrée : un encodeur résume chaque observation en quelques nombres (le goulot), un décodeur la reconstruit. L’entraînement réduit l’erreur de reconstruction, sans étiquettes ; il se juge sur des observations nouvelles.",
        "An autoencoder is a network whose target is its own input: an encoder sums up each observation in a few numbers (the bottleneck), a decoder rebuilds it. Training reduces the reconstruction error, without labels; it is judged on new observations.")}
      formula={tr(<>z = encodeur(x) ; x̂ = décodeur(z) ; min Σ ‖x − x̂‖²</>, <>z = encoder(x); x̂ = decoder(z); min Σ ‖x − x̂‖²</>)}
      formulaNote={tr("z est le résumé de x, de moins de nombres que x ; x̂ est sa reconstruction. L’entraînement ajuste l’encodeur et le décodeur ensemble pour que x̂ soit le plus près possible de x.",
        "z is the summary of x, with fewer numbers than x; x̂ is its reconstruction. Training adjusts the encoder and the decoder together so that x̂ is as close as possible to x.")}
      use={[
        tr("Des données qui suivent une courbe ou une forme non linéaire, que la PCA, qui ne garde que des droites, résume mal.", "Data that follow a curve or a nonlinear shape, which PCA, which keeps only straight lines, sums up badly."),
        tr("Repérer ce qui sort de l’ordinaire : un point que le réseau reconstruit mal ne ressemble pas aux données d’entraînement.", "Spotting what is out of the ordinary: a point the network rebuilds badly does not look like the training data."),
        tr("Beaucoup de données : un réseau demande bien plus de points que la PCA pour ne pas apprendre par cœur.", "A lot of data: a network needs far more points than PCA so as not to learn by heart."),
      ]}
      pitfalls={[
        { name: tr("Sans activation", "No activation"), text: tr("Tout le réseau est linéaire : il retrouve la PCA, et sur des points en courbe, il fait aussi mal qu’elle.", "The whole network is linear: it finds PCA again, and on curved points it does as badly as PCA does.") },
        { name: tr("Trop peu de points", "Too few points"), text: tr("L’erreur d’entraînement tombe presque à zéro, mais le réseau a appris les points par cœur : sur de nouveaux, l’erreur est bien plus grande. Jugez-le toujours sur des points qu’il n’a jamais vus.", "The training error drops almost to zero, but the network has learned the points by heart: on new ones, the error is far larger. Always judge it on points it has never seen.") },
        { name: tr("Un goulot trop large", "A bottleneck too wide"), text: tr("Aussi large que les données, il laisse tout recopier, anomalies comprises : il n’y a plus de résumé, et plus d’alerte.", "As wide as the data, it lets everything be copied, anomalies included: there is no summary left, and no alarm.") },
        { name: tr("Les données presque linéaires", "Nearly linear data"), text: tr("Sur la courbe des taux, qui bouge presque linéairement, l’autoencodeur est meilleur sur les mois d’entraînement, moins bon sur de nouveaux : la PCA suffit.", "On the yield curve, which moves almost linearly, the autoencoder is better on the training months, worse on new ones: PCA is enough.") },
      ]}
      know={[
        tr("Sans activation, il retrouve la PCA ; la courbure vient de l’activation (tanh).", "Without an activation, it finds PCA again; the bending comes from the activation (tanh)."),
        tr("Le résultat dépend du point de départ des poids : on le juge sur plusieurs départs.", "The result depends on the starting weights: judge it over several starts."),
      ]}
      see={[
        { to: "/pca", name: tr("Analyse en composantes principales", "Principal component analysis") },
        { to: "/umap", name: "UMAP" },
        { to: "/t-sne", name: "t-SNE" },
      ]}
      source={tr("Introduction to Machine Learning, séance 6, partie E. Points et taux simulés, ce ne sont pas les données du cours. Réseaux entraînés en JavaScript dans votre navigateur.",
        "Introduction to Machine Learning, session 6, part E. Simulated points and rates, not the course’s data. Networks trained in JavaScript in your browser.")} />
  );
}
