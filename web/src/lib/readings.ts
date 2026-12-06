// The sentence of each result card. Every claim is drawn from figures the page has computed.
import { TARGET } from "./demos/descent";
import { oneStandardError } from "./demos/foundations";
import { euros, fr, missedBy, thousandths, tiny } from "./format";
import { FNS, GOAL, NAMES, type Fn } from "./demos/activations";
import { timesText } from "./times";
import type { Walk } from "./demos/backprop";
import type { Source, Unit, Writing } from "./demos/scaling";
import type { Alone, Model, Pair } from "./demos/boundaries";
import { FLAT, NEAR, type Spot } from "./demos/mountain";
import { SIZES, type Degree as RuleDegree, type Input as RuleInput } from "./demos/model";
import type { Order as EncodingOrder, Scheme as EncodingScheme, TargetScheme as EncodingTarget } from "./demos/encoding";

const several = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;
const percent = (v: number) => `${fr(v * 100, 1)} %`;
const average = (values: number[]) => values.reduce((t, v) => t + v, 0) / values.length;

export function testReading(gap: number, se: number): string {
  if (gap > 1.96 * se) return "Le test est nettement plus dur que l’entraînement : le modèle généralise moins bien qu’il ne le laisse croire.";
  if (gap < -1.96 * se) return "Le test ressort nettement plus facile que l’entraînement : cela tient à ce découpage.";
  return "L’écart avec l’entraînement reste dans l’incertitude : on ne peut pas conclure qu’il existe.";
}

export function biasReading(draws: number, bias2: number, variance: number, noise2: number): string {
  if (draws < 2) return "Un seul tirage : la variance ne se mesure pas encore.";
  if (noise2 > bias2 + variance) return "L’essentiel de l’erreur vient du bruit, qu’aucun modèle ne peut enlever.";
  if (bias2 > variance) return "Le biais domine : le modèle rate la vraie relation de la même façon à chaque tirage.";
  return "La variance domine : la courbe change beaucoup d’un échantillon à l’autre.";
}

export function foldsReading(degree: number, curve: Parameters<typeof oneStandardError>[0]): string {
  const current = curve.find((c) => c.degree === degree)!;
  if (!Number.isFinite(current.mean)) return "Aucun bloc n’a assez de points pour ce degré.";
  const top = curve.find((c) => c.degree === oneStandardError(curve).best)!;
  if (top.degree === degree) return "C’est le degré qui obtient le meilleur score.";
  const margin = Number.isFinite(top.se) ? top.se : 0;
  return current.mean <= top.mean + margin
    ? `À moins d’une erreur type du meilleur score (degré ${top.degree}) : ce choix se défend aussi.`
    : `Plus d’une erreur type au-dessus du meilleur score, obtenu au degré ${top.degree}.`;
}

export function lineReading(loss: number, floor: number): string {
  if (loss <= floor * 1.005 + 1e-9) return "Votre droite atteint la perte minimale : aucune droite ne fait sensiblement mieux.";
  if (floor < 1e-9) return "Il existe une droite qui passe exactement par les points : la vôtre en est encore loin.";
  const ratio = loss / floor;
  if (ratio < 1.1) return "Tout près : à moins de 10 % de la perte minimale.";
  return `Il reste de la marge : votre perte vaut ${fr(ratio, 1)} fois la perte minimale.`;
}

export function alertReading({ caught, missed, accuracy, baseline }: { caught: number; missed: number; accuracy: number; baseline: number }): string {
  const events = caught + missed;
  if (events === 0) return "Aucune récession dans ces données : il n’y a rien à détecter.";
  if (caught === 0) return `À ce seuil, aucune des ${events} récessions n’est détectée.`;
  const found = `${several(caught, "récession détectée", "récessions détectées")} sur ${events}`;
  if (accuracy < baseline - 1e-9) return `${found}, au prix de moins de bonnes réponses qu’en n’alertant jamais.`;
  if (accuracy <= baseline + 1e-9) return `${found}, pour pas plus de bonnes réponses qu’en n’alertant jamais.`;
  return `${found}, et plus de bonnes réponses qu’en n’alertant jamais.`;
}

export function penaltyReading(lambda: number, test: number, zeros: number, count: number, grid: { lambda: number; test: number }[]): string {
  if (zeros === count) return "Tous les coefficients sont nuls : la courbe est devenue plate.";
  const top = grid.reduce((a, b) => (b.test < a.test ? b : a));
  if (test <= top.test * 1.1) return "Près du meilleur λ sur ces points de test. En pratique, on le choisit par validation croisée.";
  return lambda < top.lambda
    ? "Trop peu de pénalité : sur les points de test, un λ plus fort ferait mieux."
    : "Trop de pénalité : la courbe est trop rigide, un λ plus faible ferait mieux sur le test.";
}

export function cutReading(gain: number, best: number): string {
  if (gain <= 1e-9) return "Cette coupe ne sépare rien : les deux côtés se ressemblent.";
  if (gain > best + 1e-9) return "Mieux que la meilleure coupe autorisée : un des côtés a moins d’observations que le minimum par feuille.";
  if (gain >= best - 1e-9) return "C’est la meilleure coupe possible sur ces données.";
  return `Cette coupe obtient ${Math.round((gain / best) * 100)} % du gain de la meilleure.`;
}

export function treeReading(training: number, testing: number, leaves: number): string {
  if (leaves <= 1) return "Aucune question posée : l’arbre répond la même chose à tout le monde.";
  const gap = testing - training;
  const points = `${fr(Math.abs(gap) * 100, 1)} points d’erreur en plus sur du neuf`;
  if (gap > 0.1) return `${points} : l’arbre a appris le bruit.`;
  if (gap > 0.03) return `${points} que sur l’entraînement.`;
  if (gap < -0.03) return "Moins d’erreurs sur du neuf que sur l’entraînement : un effet du hasard des données.";
  return "Presque autant d’erreurs sur du neuf que sur l’entraînement.";
}

export function forestReading(size: number, test: number, alone: number): string {
  if (size === 1) return "Un seul arbre : rien n’est encore moyenné.";
  const gain = alone - test;
  if (gain > 0.005) return `La forêt fait ${fr(gain * 100, 1)} points d’erreur de moins qu’un arbre seul en moyenne.`;
  if (gain < -0.005) return "La forêt fait pour l’instant moins bien qu’un arbre seul en moyenne.";
  return "La forêt ne fait pas mieux qu’un arbre seul en moyenne.";
}

export function walkReading(taken: number, b: number, eta: number): string {
  if (Math.abs(b - TARGET) < 0.01) return "Presque arrivé : la pente est quasi nulle, les pas deviennent minuscules.";
  const slope = 2 * (b - TARGET);
  const ahead = `${fr(Math.abs(eta * slope), 2)} vers la ${slope < 0 ? "droite" : "gauche"}`;
  return taken === 0
    ? `Au départ, la pente vaut ${fr(slope, 2)} : le premier pas avancera de ${ahead}.`
    : `La pente vaut ${fr(slope, 2)} : le prochain pas avance de ${ahead}.`;
}

export function parabolaReading(b: number, factor: number): string {
  if (Math.abs(factor) > 1 + 1e-9) return "Pas trop grand : chaque saut retombe de plus en plus loin du minimum.";
  if (Math.abs(factor) >= 1 - 1e-9) return "Le pas saute d’un côté à l’autre sans jamais se rapprocher.";
  if (Math.abs(b - TARGET) < 0.01) return "Arrivé : b est à moins de 0,01 du minimum.";
  return factor < 0 ? "En approche, en sautant de part et d’autre du minimum." : "En approche, toujours du même côté du minimum.";
}

export function planeReading(eta: number, ceiling: number, distance: number, start: number): string {
  if (eta > ceiling) return "Le pas dépasse le plafond 1/λmax : la direction raide diverge.";
  if (start < 1e-12) return "Vous partez de la solution.";
  const left = distance / start;
  if (left <= 0.001) return "Arrivé : mille fois plus près de la solution qu’au départ.";
  return `Encore en route : il reste ${fr(left * 100, left < 0.1 ? 1 : 0)} % de la distance de départ.`;
}

export function batchReading(epochs: number, batch: number, gap: number, fullGap: number): string {
  if (epochs === 0) return "Pas encore une époque entière : appuyez sur Lecture.";
  if (batch >= 400) return "Avec les 400 observations à chaque pas, c’est la descente complète.";
  if (!Number.isFinite(gap) || gap >= 1e6) return "La descente explose : le pas est trop grand.";
  const after = `Après ${several(epochs, "époque", "époques")},`;
  if (gap < fullGap * 0.9) return `${after} les paquets sont plus près du minimum que la descente sur les 400.`;
  if (gap > fullGap * 1.1) return `${after} les paquets sont plus loin du minimum que la descente sur les 400.`;
  return `${after} paquets ou 400 observations, on est à peu près à la même distance du minimum.`;
}

export function networkReading(epoch: number, train: number[], valid: number[]): string {
  if (!Number.isFinite(valid[epoch])) return "L’entraînement a explosé : réduisez le pas.";
  if (epoch === 0) return "Poids de départ : le réseau n’a encore rien appris.";
  const best = valid.reduce((m, v, i) => (v < valid[m] ? i : m), 0);
  if (valid[epoch] <= valid[best] * 1.1) return "Proche de la meilleure perte de validation de cet entraînement.";
  if (epoch < best) return `Encore en apprentissage : la meilleure validation vient plus tard, à l’époque ${best}.`;
  return `La validation était meilleure à l’époque ${best} : ${train[epoch] < train[best] ? "le réseau apprend maintenant le bruit." : "l’entraînement est instable."}`;
}

export function seedsReading(errors: number[], together: number): string {
  const averaged = together < Math.min(...errors) - 1e-9 ? "fait mieux que le meilleur d’entre eux"
    : together < average(errors) - 1e-9 ? "fait mieux qu’un réseau en moyenne" : "ne fait pas mieux qu’un réseau en moyenne";
  return `Selon la graine, un réseau se trompe entre ${percent(Math.min(...errors))} et ${percent(Math.max(...errors))} ; la moyenne des dix ${averaged}.`;
}

export function angleReading(share: number, first: number, second: number): string {
  if (share >= first - 0.001) return "Vous êtes sur PC1 : aucune direction ne porte davantage de variance.";
  if (share <= second + 0.001) return "C’est la direction qui en porte le moins : celle de PC2.";
  return `Cette direction porte ${fr((share / first) * 100, 0)} % de ce que porte PC1.`;
}

export function componentsReading(kept: number, error: number, typical: number, borrowed: boolean): string {
  if (kept === 0) return "Aucune composante : chaque mois est reconstruit par la moyenne seule.";
  const components = several(kept, "composante", "composantes");
  const start = borrowed ? `Avec les poids appris avant et ${components}` : `Avec ${components}`;
  return `${start}, il reste ${fr(error, 1)} pb d’erreur moyenne par mois, pour un écart-type typique de ${fr(typical, 1)} pb.`;
}

export function returnReading(turbulent: number): string {
  if (turbulent > 0.55) return "Pris seul, ce rendement vient plus probablement du régime agité.";
  if (turbulent < 0.45) return "Pris seul, ce rendement vient plus probablement du régime calme.";
  return "Pris seul, ce rendement ne permet pas de trancher entre les deux régimes.";
}

export function spellReading(filtered: number, smoothed: number | null): string {
  const named = filtered > 0.5 ? "l’agitation" : "le calme";
  const disagrees = smoothed !== null && smoothed > 0.5 !== filtered > 0.5;
  return `À la fin de ce mois, ${named} est le régime le plus probable${disagrees ? " ; avec la suite connue, c’est l’inverse" : ""}.`;
}

export function sharpeReading(live: number, always: number): string {
  const how = live > always + 0.005 ? "fait mieux que" : live < always - 0.005 ? "fait moins bien que" : "fait jeu égal avec";
  return `Suivie en temps réel, la stratégie ${how} « toujours investi » sur ce tirage.`;
}

export function industryReading(start: number | null, wcss: number, top: number, within: number, between: number): string {
  if (start === null) {
    return within > between
      ? "Dans un même groupe, les industries bougent plus ensemble qu’entre groupes différents."
      : "Les industries d’un même groupe ne bougent pas plus ensemble que les autres.";
  }
  const above = (wcss / top - 1) * 100;
  if (above <= 1e-4) return `Le lancement ${start} arrive aussi bas que le meilleur de 100 départs.`;
  return `Le lancement ${start} s’arrête ${above < 0.1 ? "à peine" : `${fr(above, 1)} %`} au-dessus du meilleur de 100 départs.`;
}

/** The AUC read as the course does: the share of defaulter / good-client pairs that the scores rank the right way. */
export function rankingReading(area: number): string {
  if (area < 0.5 - 1e-9) return "Sous 0,5 : le classement est à l’envers, pire que le hasard.";
  if (area < 0.55) return "Près de 0,5 : ce classement ne vaut guère mieux qu’un tirage au sort.";
  const pairs = `Un défaut reçoit un score plus élevé qu’un bon client dans ${percent(area)} des paires.`;
  return area >= 0.97 ? `${pairs} Un chiffre aussi proche de 1 doit éveiller le soupçon.` : pairs;
}

/** Where a chosen threshold stands against the cheapest one, and the one the costs imply. */
export function thresholdCostReading({ threshold, rule, cost, cheapest }: { threshold: number; rule: number; cost: number; cheapest: number }): string {
  if (cost <= cheapest * 1.0005) return "C’est le seuil le moins coûteux sur ces clients.";
  if (cost <= cheapest * 1.05) return "À moins de 5 % du coût minimal : ce seuil se défend.";
  return threshold > rule
    ? "Bien au-dessus du coût minimal : le seuil est trop haut, trop de défauts sont manqués."
    : "Bien au-dessus du coût minimal : le seuil est trop bas, trop de bons clients sont refusés.";
}

/** Which of precision and recall holds the F1 down at this threshold. */
export function f1Reading({ precision, recall, flagged }: { precision: number; recall: number; flagged: number }): string {
  if (flagged === 0) return "Personne n’est refusé à ce seuil : le rappel est nul, et le F1 avec lui.";
  if (recall - precision > 0.25) return "Beaucoup de défauts sont détectés, au prix de nombreux refus à tort : le F1 reste tiré vers la précision, la plus faible.";
  if (precision - recall > 0.25) return "Les refus sont souvent justifiés, mais beaucoup de défauts passent : le F1 reste tiré vers le rappel, le plus faible.";
  return "Précision et rappel sont du même ordre : le F1 est proche des deux.";
}

/** Precision as a count anyone can picture. */
export function flaggedReading(precision: number, flagged: number): string {
  if (flagged === 0) return "Aucun client n’est refusé à ce seuil : la précision n’est pas définie.";
  const out = Math.round(precision * 100);
  if (out === 0) return "Sur 100 clients refusés, moins d’un fait réellement défaut.";
  return `Sur 100 clients refusés, environ ${out} ${out > 1 ? "font" : "fait"} réellement défaut.`;
}

/** The autoencoder's rebuilding error beside PCA's, on the same points. */
export function bottleneckReading(network: number, reference: number): string {
  if (network < reference * 0.9) return "L’autoencodeur reconstruit nettement mieux que la PCA : il suit la courbure des points.";
  if (network <= reference * 1.2) return "Autoencodeur et PCA font jeu égal : ici, une droite fait aussi bien.";
  return "L’autoencodeur reconstruit moins bien que la PCA : il n’a pas assez appris, ou pas la bonne chose.";
}

/** The yield-curve comparison: what the autoencoders gain on the training months, and what is left on new ones. */
export function rateReading(reference: { train: number; test: number }, seeds: { train: number; test: number }[]): string {
  if (seeds.every((s) => s.test < reference.test)) return "L’autoencodeur fait mieux sur de nouveaux mois : il capte quelque chose que la PCA manque.";
  if (seeds.every((s) => s.train < reference.train && s.test > reference.test)) {
    return "Meilleur sur l’entraînement, moins bon sur de nouveaux mois : la courbe bouge presque linéairement, la PCA suffit.";
  }
  return "Le classement dépend du point de départ du réseau : l’autoencodeur ne bat pas nettement la PCA.";
}

/** Gradient boosting after `count` trees, against the best that recipe reaches on new points. */
export function boostReading({ count, best, error, lowest }: { count: number; best: number; error: number; lowest: number }): string {
  if (count === 0) return "Sans aucun arbre, le modèle répond la moyenne partout.";
  if (error <= lowest * 1.15) return "Proche du meilleur que cette recette atteint sur de nouveaux points.";
  if (count < best) return "Trop peu d’arbres : il reste de la structure dans les restes.";
  return "Trop d’arbres : le modèle apprend maintenant le bruit.";
}

/** AdaBoost after `count` stumps. */
export function adaReading({ count, train }: { count: number; train: number }): string {
  if (count === 0) return "Aucune souche encore : tous les points pèsent autant.";
  if (count === 1) return "Une seule souche coupe d’un trait : bien trop simple pour un disque.";
  if (train === 0) return "Plus aucune erreur d’entraînement : seul le score sur de nouveaux points dit si le vote est bon.";
  return "Chaque souche s’occupe surtout des points que les précédentes rataient.";
}

/** What XGBoost's lambda and gamma bring, against the same trees without them. */
export function retouchReading({ lambda, gamma, error, untouched }: { lambda: number; gamma: number; error: number; untouched: number }): string {
  if (lambda === 0 && gamma === 0) return "Aucune retouche : ces arbres profonds apprennent aussi le bruit.";
  if (error < untouched * 0.85) return "La retouche paie : le modèle apprend moins de bruit.";
  if (error > untouched * 1.15) return "Trop sévère : des coupes utiles sont refusées elles aussi.";
  return "Peu d’effet : le modèle apprend encore à peu près la même chose.";
}

/** The vote of the k nearest borrowers around one new client. */
export function neighbourReading({ share, k }: { share: number; k: number }): string {
  if (k === 1) return "Un seul voisin décide : une exception suffit à renverser la réponse.";
  if (share === 0.5) return "Autant de voisins de chaque côté : avec un k pair, le vote peut finir à égalité.";
  return share > 0.5
    ? "La majorité des voisins ont fait défaut : le modèle classe ce client « défaut »."
    : "La majorité des voisins ont remboursé : le modèle classe ce client « sans défaut ».";
}

/** A number of neighbours against the one cross-validation picks. */
export function chooseReading({ k, best, error, reference }: { k: number; best: number; error: number; reference: number }): string {
  if (error <= reference * 1.12) return "Proche de ce que fait le k choisi par validation : ni trop nerveux, ni trop lissé.";
  return k < best ? "k trop petit : le modèle recopie le bruit de quelques voisins." : "k trop grand : le vote se rapproche de la classe majoritaire.";
}

/** What columns of pure chance do to the idea of a neighbour. */
export function dimensionReading({ extra, near }: { extra: number; near: number }): string {
  if (extra === 0) return "Deux colonnes, toutes deux utiles : les voisins sont vraiment proches.";
  return near < 0.5
    ? "Les voisins s’éloignent : « proche » veut dire de moins en moins."
    : "Le plus proche voisin est presque aussi loin qu’un client quelconque : le vote ne dit plus grand-chose.";
}

/** What the words of a headline add up to. */
export function wordsReading({ words, p }: { words: number; p: number }): string {
  if (Number.isNaN(p)) return "Deux comptages nuls opposés : les deux classes sont exclues, le modèle ne peut plus rien dire.";
  if (p === 0 || p === 1) return "Un comptage nul : la réponse devient certaine, quoi que disent les autres mots.";
  if (words === 0) return "Aucun mot lu : il ne reste que l’a priori, la part de mauvaises nouvelles à l’entraînement.";
  return p > 0.5 ? "Les mots font pencher vers la mauvaise nouvelle." : "Les mots font pencher vers la bonne nouvelle.";
}

/** Which class explains a client's two measurements better. */
export function bellsReading({ p }: { p: number }): string {
  if (p > 0.4 && p < 0.6) return "Les deux classes expliquent presque aussi bien ce client : il est près de la frontière.";
  return p > 0.5
    ? "Une fois les deux mesures pesées, le défaut est l’explication la plus probable."
    : "Une fois les deux mesures pesées, le remboursement est l’explication la plus probable.";
}

/** How sure of itself repeating one clue makes the model. */
export function repeatReading({ columns, gap }: { columns: number; gap: number }): string {
  if (columns === 1) return "Un seul ratio : les probabilités annoncées tiennent parole.";
  return gap < 0.1
    ? "Le même indice compté plusieurs fois : le modèle devient trop sûr de lui."
    : "Il annonce des quasi-certitudes que les faits ne confirment pas.";
}

/** What one more client did to the widest empty strip. */
export function marginReading({ own, wrong }: { own: boolean; wrong: boolean }): string {
  if (wrong) return "Votre client est tombé chez l’autre classe : plus aucune bande vide ne sépare les deux groupes sans erreur.";
  return own
    ? "Votre client touche la bande : il devient un vecteur de support, et la droite se déplace pour lui."
    : "Votre client est loin de la bande : la droite ne bouge pas. On pourrait le retirer sans rien changer.";
}

/** How many clients the strip leans on. */
export function softReading({ supports, n }: { supports: number; n: number }): string {
  return supports > n / 2
    ? "Marge large : la frontière s’appuie sur la plupart des clients, aucun ne pèse beaucoup."
    : "Marge étroite : une minorité de clients, près de la frontière, la décide à elle seule.";
}

/** What a kernel makes of a disk of defaulters. */
export function kernelReading({ kind, train, test }: { kind: "linear" | "poly" | "rbf"; train: number; test: number }): string {
  if (kind === "linear") return "Aucune droite ne peut entourer une zone : la machine renonce à la trouver.";
  if (train > 0.3 && test > 0.3) return "Noyau trop large : tous les clients se ressemblent, la frontière ne sait plus se courber.";
  if (test - train > 0.08) return "La frontière suit chaque client d’entraînement : excellente chez eux, bien moins ailleurs.";
  return "Le noyau courbe la frontière autour de la zone des défauts, sans qu’on écrive une seule colonne de plus.";
}

/** What was done to three scores, and what softmax makes of them. */
export function scoresReading({ done, top }: { done: "none" | "shift" | "double"; top: number }): string {
  if (done === "shift") return "Le même nombre ajouté à chaque score ne change rien : seuls les écarts comptent.";
  if (done === "double") return "Doubler les scores double les écarts : le modèle devient plus tranché, sans changer de favori.";
  if (top > 0.9) return "Un écart de quelques points suffit : une classe écrase les autres.";
  return top < 0.45
    ? "Les trois scores se tiennent : le modèle hésite."
    : "La classe au plus grand score l’emporte, sans effacer les autres.";
}

/** Where the training stands, and how sure it is of one client. */
export function learnReading({ steps, top }: { steps: number; top: number }): string {
  if (steps === 0) return "Avant tout apprentissage, chaque classe reçoit un tiers.";
  return top < 0.55
    ? "Ce client est entre plusieurs classes : aucune ne se détache."
    : "Le modèle penche nettement vers une classe pour ce client.";
}

/** What three separate yes-or-no answers add up to. */
export function restReading({ sum }: { sum: number }): string {
  if (sum < 0.9) return "Les trois réponses laissent un trou : aucun des modèles ne réclame vraiment ce client.";
  return sum > 1.1
    ? "Les trois réponses dépassent 100 % : les modèles se disputent ce client."
    : "Ici les trois réponses tiennent à peu près ensemble, mais rien ne le garantit.";
}

/** Where the merging of the closest groups stands; `next` is null once everything is merged. */
export function mergeReading({ done, groups, last, next }: { done: number; groups: number; last: number; next: number | null }): string {
  if (done === 0) return "Au départ, chaque point forme son propre groupe.";
  if (next === null) return "Tout est réuni : l’arbre est complet.";
  return next > 2 * last
    ? "La prochaine fusion coûte bien plus cher : s’arrêter ici donne des groupes nets."
    : `${groups} groupes ; à chaque pas, les deux groupes les plus proches se réunissent.`;
}

/** What a linkage makes of a shape of cloud. */
export function linkReading({ linkage, found }: { linkage: "single" | "complete" | "average" | "ward"; found: number }): string {
  if (found >= 0.95) return "Ce lien retrouve la forme des groupes.";
  return linkage === "single"
    ? "Le lien simple s’accroche de proche en proche : quelques points suffisent à tout relier."
    : "Ce lien préfère des groupes compacts : il coupe ceux-ci au mauvais endroit.";
}

/** What cutting the tree of the stocks gives, beside the four sectors it never saw. */
export function stockReading({ groups, stocks, sectors }: { groups: number; stocks: number; sectors: boolean }): string {
  if (groups === stocks) return "Aucun titre n’est encore réuni à un autre.";
  if (groups === 1) return "Un seul groupe : à cette hauteur, l’arbre ne sépare plus rien.";
  if (sectors) return "Les groupes sont exactement les quatre secteurs, que l’arbre n’a jamais vus.";
  return groups > 4
    ? "Coupe basse : des secteurs restent en morceaux."
    : "Coupe haute : des secteurs différents se retrouvent ensemble.";
}

/** Why a point is of its kind, from the number of points in its circle. */
export function kindReading({ kind, near, min }: { kind: "core" | "border" | "noise"; near: number; min: number }): string {
  const count = near > 1 ? `${near} points dans son cercle, lui compris` : "Il est seul dans son cercle";
  if (kind === "core") return `${count} : au moins ${min}, il est au cœur d’un groupe.`;
  return kind === "border"
    ? `${count} : trop peu pour être au cœur, mais un point au cœur est à sa portée, il est au bord.`
    : `${count} : trop peu pour être au cœur, et aucun point au cœur à sa portée, c’est du bruit.`;
}

/** Where the spreading of the groups stands. */
export function spreadReading({ done, total, groups }: { done: number; total: number; groups: number }): string {
  if (done === 0) return "Rien n’est encore rattaché : on cherche un premier point au cœur.";
  if (done < total) return "Le groupe s’étend de proche en proche, d’un point au cœur à ses voisins.";
  return `La propagation est finie : ${groups} groupe${groups > 1 ? "s" : ""}, le reste est du bruit.`;
}

/** What one radius makes of a shape; `uneven` when its groups differ in density. */
export function radiusReading({ found, groups, truth, uneven }: { found: number; groups: number; truth: number; uneven: boolean }): string {
  if (found >= 0.95) return "Ce rayon retrouve la forme des groupes.";
  if (uneven) return "Aucun rayon ne convient à la fois aux groupes serrés et au groupe lâche.";
  return groups < truth
    ? "Rayon trop long : les groupes se soudent."
    : "Rayon trop court : les groupes se brisent ou passent pour du bruit.";
}

/** What the width of a point's bell says of its surroundings, beside the typical width. */
export function bellReading({ sigma, typical, perplexity }: { sigma: number; typical: number; perplexity: number }): string {
  const place = sigma < 0.8 * typical
    ? "Zone serrée : une cloche étroite suffit"
    : sigma > 1.25 * typical ? "Zone vide : sa cloche doit s’élargir" : "Zone ordinaire : une cloche de largeur courante suffit";
  return `${place} pour lui trouver environ ${perplexity} voisins qui comptent.`;
}

/** Where the unfolding of a map stands; `early` is the last iteration of the exaggeration. */
export function unfoldReading({ step, last, early }: { step: number; last: number; early: number }): string {
  if (step === 0) return "Au départ, la carte n’est qu’un tas de points placés au hasard.";
  if (step <= early) return "Exagération : les attirances sont gonflées, les voisins se rassemblent en paquets serrés.";
  return step < last ? "L’exagération est levée : la carte se détend et chaque groupe s’étale." : "La carte a fini de bouger.";
}

/** What the maps of a shape show; `order` is how well t-SNE kept the distances between the groups. */
export function mapReading({ shape, order }: { shape: "ten" | "ball" | "chain"; order: number | null }): string {
  if (shape === "ten") return "Dix groupes ne tiennent pas sur deux axes : la PCA en superpose, t-SNE les écarte.";
  if (shape === "ball") return "La PCA écrase la boule sur la sphère ; t-SNE, qui ne regarde que les voisins, la sort de là.";
  return order !== null && order >= 0.95
    ? "t-SNE a gardé l’ordre de la chaîne, mais la PCA le donnait déjà."
    : "Ces groupes sont alignés : la PCA le montre, t-SNE a perdu leur ordre.";
}

/** Whether the graph of the neighbours holds together. */
export function graphReading({ pieces }: { pieces: number }): string {
  return pieces > 1
    ? `Le graphe tombe en ${pieces} morceaux : rien ne dira à la carte où les placer les uns par rapport aux autres.`
    : "Le graphe tient d’un seul tenant : chaque point est relié, de proche en proche, à tous les autres.";
}

/** Where the layout of a map stands. */
export function layoutReading({ epoch, last }: { epoch: number; last: number }): string {
  if (epoch === 0) return "Au départ, les positions sont déjà tirées du graphe lui-même, pas du hasard.";
  if (epoch < 0.8 * last) return "Les liens tirent leurs deux extrémités ; des points pris au hasard sont repoussés.";
  return epoch < last ? "Le pas devient très petit : les voisins finissent de se ranger." : "La carte a fini de bouger : le pas est tombé à zéro.";
}

/** What the UMAP map of a shape is worth beside that of t-SNE; `order` is how well UMAP kept the distances between the groups. */
export function duelReading({ shape, kept, order }: { shape: "ten" | "ball" | "chain"; kept: { umap: number; tsne: number }; order: number | null }): string {
  if (shape === "ball") return "La boule sort de sa sphère sur les deux cartes : toutes deux ne regardent que les voisins.";
  if (shape === "chain") {
    if (order !== null && order >= 0.85) return "Avec ce voisinage, UMAP range les cinq groupes à peu près dans leur ordre.";
    return order !== null && order >= 0.5
      ? "UMAP ne retrouve qu’en partie l’ordre de la chaîne."
      : "UMAP a perdu l’ordre de la chaîne. Essayez de lui faire voir plus loin.";
  }
  return kept.tsne - kept.umap > 0.02
    ? "Sur ces dix groupes, t-SNE garde ici plus de voisins qu’UMAP : aucune carte ne gagne à tous les coups."
    : "Sur ces dix groupes, les deux cartes gardent à peu près autant de voisins.";
}

/** Where the corrections of a perceptron stand: `step` of `total` made, `left` observations still wrong. */
export function correctionReading({ step, total, left }: { step: number; total: number; left: number }): string {
  if (step === 0) return "Au départ, tous les poids sont nuls : il n’y a encore aucune droite, et chaque observation compte comme une erreur.";
  if (step === total) return "Plus aucune erreur : le perceptron s’arrête là, sur la première droite qui sépare.";
  return `Le point fautif vient d’être ajouté aux poids : la droite tourne en sa faveur. Il reste ${left} ${left > 1 ? "erreurs" : "erreur"}.`;
}

/** The corrections a corridor asked for, beside the most Novikoff allows. */
export function corridorReading({ corrections, ceiling }: { corrections: number; ceiling: number }): string {
  return `${corrections} corrections, sous le plafond de ${ceiling}. Plus le couloir est étroit, plus ce plafond monte.`;
}

/** What the line of the moment is worth on mingled classes, beside the best one met. */
export function mingleReading({ errors, best }: { errors: number; best: number }): string {
  return errors > best + 2
    ? "La dernière correction a fait grimper les erreurs : la droite du moment ne vaut pas la meilleure déjà rencontrée."
    : "La droite du moment est proche de la meilleure déjà rencontrée, sans garantie qu’elle le reste.";
}

/** What the function of a neuron does with the sum it received. */
export function computeReading({ g, z, a }: { g: "identity" | "sigmoid" | "relu"; z: number; a: number }): string {
  if (g === "identity") return "Sans fonction, le neurone rend la somme telle quelle : c’est une régression linéaire.";
  if (g === "sigmoid") return `La sigmoïde ramène la somme entre 0 et 1 : pour cette entrée, le neurone répond ${fr(a, 2)}.`;
  return z > 0
    ? "La somme est positive : la ReLU la laisse passer telle quelle."
    : "La somme n’est pas positive : la ReLU répond 0, le neurone est éteint pour cette entrée.";
}

/** The slope of the loss along the sum, for one observation whose right answer is 1. */
export function slopeReading({ delta, a }: { delta: number; a: number }): string {
  const size = Math.abs(delta);
  if (size < 0.005) {
    return Math.abs(a - 1) > 0.5
      ? "La pente est presque nulle alors que le neurone se trompe : il n’apprendrait presque rien de cette observation."
      : "La pente est presque nulle : le neurone a déjà raison, il n’y a rien à corriger.";
  }
  if (size < 0.05 && Math.abs(a - 1) > 0.5) return "La pente est faible alors que le neurone se trompe : il se corrigera très lentement.";
  return size > 0.5
    ? "La pente est forte : le prochain pas corrigera nettement la somme."
    : "La pente est mesurée : le prochain pas corrigera la somme sans la bousculer.";
}

/** Where a neuron that learns stands, beside the lowest loss its observations allow. */
export function trainingReading({ epoch, loss, floor, rose }: { epoch: number; loss: number; floor: number; rose: boolean }): string {
  if (epoch === 0) return "Avant le premier pas, les poids sont nuls : le neurone répond 0,5 partout.";
  if (rose) return "La perte vient de remonter : le pas saute par-dessus le creux.";
  if (loss - floor < 0.005) return "La perte touche presque son minimum : c’est la solution de la régression logistique.";
  return "La perte descend encore : il reste du chemin jusqu’au minimum.";
}

/** Where a forward pass through two hidden neurons stands: `step` neurons computed, then the output. */
export function passReading({ step, hidden }: { step: number; hidden: [number, number] | number[] }): string {
  if (step === 0) return "Seules les deux entrées sont connues : la passe avant n’a pas commencé.";
  if (step < 3) {
    return hidden[step - 1] > 0
      ? `La somme du neurone ${step} est positive : il est allumé et la transmet.`
      : `La somme du neurone ${step} n’est pas positive : la ReLU le laisse éteint.`;
  }
  const off = hidden.filter((h) => h === 0).length;
  if (off === 2) return "Les deux neurones sont éteints : la sortie ne vaut que son biais.";
  if (off === 1) return "Un neurone est éteint : seul l’autre pèse sur la sortie, en plus du biais.";
  return "Les deux neurones sont allumés : la sortie les additionne, chacun avec son poids.";
}

/** What a threshold on the hidden plane of the corners does. */
export function hiddenReading({ errors, threshold }: { errors: number; threshold: number }): string {
  if (errors === 0) return "Vue après la couche cachée, une seule droite sépare les deux classes.";
  return threshold < 0.6
    ? "La droite passe trop près de l’origine : des observations corail se retrouvent du côté bleu."
    : "La droite passe trop loin de l’origine : des observations bleues restent en deçà.";
}

/** What the flat pieces of a random network say about it. */
export function piecesReading({ activation, count, layers }: { activation: "relu" | "none"; count: number; layers: number }): string {
  if (activation === "none") return `Sans fonction, ${layers} ${layers > 1 ? "couches cachées ne font" : "couche cachée ne fait"} qu’une seule formule droite sur tout le plan.`;
  return `Le plan est découpé en ${count} morceaux : dans chacun, les mêmes neurones sont allumés et la réponse est une formule droite.`;
}

/** What a case of the map says of the window under an edge filter. */
export function slideReading({ filter, value }: { filter: string; value: number }): string {
  if (value === 0) return "Les deux côtés de la fenêtre se compensent : pour ce filtre, rien à signaler ici.";
  const [more, less] = filter === "horizontal" ? ["en bas", "en haut"] : ["à droite", "à gauche"];
  return `La fenêtre est plus claire ${value > 0 ? more : less} : la case est ${value > 0 ? "positive" : "négative"}.`;
}

/** What each of four filters keeps of a drawing. */
export function appliedReading(filter: "vertical" | "horizontal" | "blur" | "sharpen"): string {
  return {
    vertical: "Seuls les bords verticaux ressortent : en bleu quand l’image s’éclaircit vers la droite, en corail quand elle s’assombrit.",
    horizontal: "Seuls les bords horizontaux ressortent : en bleu quand l’image s’éclaircit vers le bas, en corail quand elle s’assombrit.",
    blur: "Chaque case devient la moyenne de ses voisines : les contours s’estompent.",
    sharpen: "Chaque case est comparée à ses voisines : les contours sont accentués.",
  }[filter];
}

/** Why the map of an image of 28 cases has the side it has. */
export function sizeReading({ side, stride, unread }: { side: number; stride: number; unread: number }): string {
  if (unread > 0) return `Le filtre s’arrête avant le bord : ${unread > 1 ? `les ${unread} dernières colonnes ne sont jamais lues` : "la dernière colonne n’est jamais lue"}.`;
  if (stride > 1) return `Le filtre avance de ${stride} cases à la fois : la carte a environ ${stride} fois moins de cases de côté.`;
  if (side === 28) return "La carte garde la taille de l’image : la marge compense ce que le filtre ne peut pas centrer.";
  if (side < 28) return `Sans assez de marge, la carte perd ${28 - side} cases de côté.`;
  return "La marge dépasse ce qu’il faut : la carte est plus grande que l’image, avec des bords faits surtout de zéros.";
}

/** Whether the bar drawn is the one the trained network names. */
export function chainReading({ drawn, read }: { drawn: string; read: string }): string {
  return drawn === read
    ? "Le réseau nomme la bonne forme : chaque filtre répond le plus là où la barre lui convient, et seul ce maximum est gardé."
    : `Le réseau se trompe : il répond « ${read} ».`;
}

/** How far the training of the filters has gone. */
export function filtersReading({ epoch, accuracy }: { epoch: number; accuracy: number }): string {
  if (epoch === 0) return "Les filtres sont tirés au hasard : le réseau n’a encore rien appris.";
  return accuracy < 0.97
    ? "Les filtres changent encore : à chaque exemple, leurs poids sont corrigés pour réduire l’erreur."
    : "Les filtres sont réglés : chacun répond à sa façon aux trois formes, et leurs maxima suffisent à les distinguer.";
}

/** What the square seen by one cell is, next to the image. */
export function viewReading({ view, side }: { view: number; side: number }): string {
  if (view >= side) return "Une case de la dernière carte voit toute l’image : elle peut réunir des indices très éloignés.";
  return view <= 5
    ? "Une case ne voit qu’un petit coin de l’image : de quoi repérer un trait, pas un chiffre entier."
    : "Une case voit un morceau de l’image : assez pour assembler des traits en une partie de chiffre.";
}

/** What the nearest row of counts says of a word. */
export function nearWordReading({ word, nearest, same }: { word: string; nearest: string; same: boolean }): string {
  return same
    ? `« ${word} » et « ${nearest} », de la même famille, se disent souvent avec les mêmes mots : leurs comptes pointent dans la même direction.`
    : `Le plus proche voisin de « ${word} » est d’une autre famille : ainsi comptés, ses voisins ne suffisent pas à le situer.`;
}

/** How far the words have gone towards their families. */
export function passesReading({ epoch, mates, total }: { epoch: number; mates: number; total: number }): string {
  if (epoch === 0) return "Les vecteurs sont tirés au hasard : le voisin le plus proche d’un mot ne dit encore rien de lui.";
  return mates < total
    ? "Les familles se forment : les mots qui attendent les mêmes voisins se rapprochent."
    : "Chaque mot a rejoint sa famille, sans qu’on ait jamais dit au programme quelles familles existent.";
}

/** An analogy told as a step from one word to another. */
export function analogyReading({ a, b, c, found, answer }: { a: string; b: string; c: string; found: string; answer: string }): string {
  return found === answer
    ? `Le pas qui va de « ${b} » à « ${a} » mène aussi de « ${c} » à « ${found} ».`
    : `Le calcul tombe sur « ${found} » au lieu de « ${answer} » : les coordonnées ne séparent pas assez ce qui distingue les mots.`;
}

/** What a question set by hand has made of « avocat ». */
export function senseReading({ sense, top }: { sense: string; top: string | null }): string {
  if (top === null) return "La question n’insiste pas : tous les mots sont regardés à parts égales, indices ou non.";
  return sense === "indécis"
    ? "Les indices tirent des deux côtés à parts presque égales : le sens reste indécis."
    : `« ${top} » pèse le plus et tire « avocat » vers le sens « ${sense} ».`;
}

/** An answer learnt, told with the word the question went to. */
export function replyReading({ epoch, answer, expected, looked }: { epoch: number; answer: string; expected: string; looked: string }): string {
  if (epoch === 0) return "Les nombres sont tirés au hasard : la question ne sait pas encore où regarder.";
  return answer === expected
    ? `La question a trouvé son mot : elle regarde surtout « ${looked} » et en tire la réponse.`
    : `Pas encore : la question regarde surtout « ${looked} » et répond « ${answer} », il fallait « ${expected} ».`;
}

/** How open the sentence still is after the words read. */
export function followReading({ word, p }: { word: string; p: number }): string {
  return p >= 0.9
    ? `La suite est presque sûre : le modèle attend « ${word} ».`
    : `La suite est encore ouverte : même le mot le plus attendu, « ${word} », ne reçoit que ${Math.round(p * 100)} %.`;
}

/** A probability as it is read: never rounded to a certainty it does not have. */
export function chance(p: number): string {
  if (p > 0.995) return "plus de 99 %";
  if (p < 0.005) return "moins de 1 %";
  return `${Math.round(p * 100)} %`;
}

/** What the network makes of a digit; `truth` when the image comes with its answer. */
export function digitReading({ answer, p, second, truth, learning }: { answer: number; p: number; second: number; truth: number | null; learning: boolean }): string {
  if (learning) return "Le réseau apprend encore : sa réponse peut changer d’un instant à l’autre.";
  if (truth !== null) {
    return answer === truth ? `C’est bien un ${truth} : le réseau lui donne ${chance(p)}.` : `Le réseau lit un ${answer}, mais c’est un ${truth} : il se trompe.`;
  }
  if (p >= 0.9) return `Le réseau lit un ${answer} et n’hésite presque pas.`;
  if (p >= 0.6) return `Le réseau penche pour un ${answer}, sans écarter le ${second}.`;
  return `Le réseau hésite : le ${answer} et le ${second} se disputent la réponse.`;
}

/** What a lead in scores means once the softmax has turned scores into probabilities. */
export function leadReading({ answer, second, lead }: { answer: number; second: number; lead: number }): string {
  if (lead < 0.1) return `Le ${answer} et le ${second} sont presque à égalité : leurs scores se touchent.`;
  const ratio = Math.exp(lead);
  const times = ratio > 1000 ? "plus de 1 000" : ratio < 10 ? String(Math.round(ratio * 10) / 10).replace(".", ",") : String(Math.round(ratio));
  return `Le ${answer} devance le ${second} de ${lead.toFixed(2).replace(".", ",")} point${lead >= 2 ? "s" : ""} de score : le softmax le rend ${times} fois plus probable.`;
}

/** How far the learning of the digits had gone at a moment. */
export function schoolReading({ seen, accuracy }: { seen: number; accuracy: number }): string {
  if (seen === 0) return "Les poids sont tirés au hasard : le réseau répond au hasard, à peu près une fois juste sur dix.";
  if (accuracy < 0.9) return "Le réseau commence à distinguer les chiffres, mais il se trompe encore souvent.";
  return "Le réseau nomme désormais la plupart des chiffres qu’il n’a jamais vus ; chaque nouvelle image lui apprend un peu moins.";
}

/** How far the slope of each line stands from that of the other points. */
export function lineLossReading({ squared, absolute, huber, miss }: { squared: number; absolute: number; huber: number; miss: number }): string {
  if (squared < 0.05) {
    if (Math.abs(miss) < 0.25) return "Le point reste dans l’alignement des autres : les trois droites disent presque la même chose.";
    return "Le point s’écarte des autres sans presque faire pivoter la droite au carré : plus il est près d’un bord, plus il a de prise sur la pente.";
  }
  if (huber > 0.9 * squared) return `La pente au carré est à ${fr(squared, 2)} de celle des autres points. Ici, Huber ne protège pas plus que le carré.`;
  return `La pente au carré est à ${fr(squared, 2)} de celle des autres points, l’absolue à ${fr(absolute, 2)} et celle de Huber à ${fr(huber, 2)}.`;
}

export function leadLossReading(margin: number): string {
  if (margin < 0) return "Du mauvais côté : le 0/1 compte une erreur sans dire de combien avancer, les trois autres le disent.";
  if (margin === 0) return "Sur la frontière, compté comme une erreur : les trois autres pertes demandent d’avancer.";
  if (margin < 1) return "Bien classé, mais de peu : le 0/1 ne compte plus rien, les trois autres demandent encore de l’avance.";
  if (margin === 1) return "Marge de 1 : la charnière et la perte au carré sont satisfaites, la logistique en demande encore.";
  return "Bien classé avec de l’avance : la charnière ne demande plus rien, la logistique de moins en moins, la perte au carré tire le point en arrière.";
}

/** The two slopes, taken without their sign, where the model gives the probability p to the right answer. */
export function probaLossReading({ p, cross, squared }: { p: number; cross: number; squared: number }): string {
  if (p > 0.9) return "Juste et sûr : les deux pentes sont faibles, il reste peu à corriger.";
  const ratio = cross / squared;
  const times = fr(ratio, ratio >= 10 ? 0 : 1);
  if (p < 0.1) return `Sûr de lui et dans l’erreur : l’entropie croisée corrige ${times} fois plus fort que l’erreur au carré.`;
  return `Les deux pertes corrigent, l’entropie croisée ${times} fois plus fort.`;
}

/** The steps taken to arrive on the valley, with the momentum and without it. */
export function momentumReading({ mu, with: kept, without }: { mu: number; with: number; without: number }): string {
  if (mu === 0) return "Sans vitesse gardée, c’est la descente du cours : montez μ pour la comparer.";
  if (!Number.isFinite(kept)) {
    return Number.isFinite(without) ? "Trop de momentum : après 500 pas, le point tourne encore autour du minimum." : "Ni avec ni sans, 500 pas ne suffisent.";
  }
  if (!Number.isFinite(without)) return `Sans momentum, 500 pas ne suffisent pas ; avec, ${kept} suffisent.`;
  const ratio = without / kept;
  if (ratio >= 1.2) return `Le momentum arrive ${fr(ratio, 1)} fois plus vite : les allers-retours se compensent, les pas répétés dans le même sens s’additionnent.`;
  if (ratio <= 1 / 1.2) return "Ici le momentum ralentit : le point dépasse le minimum et doit revenir.";
  return "Ici le momentum change peu le nombre de pas.";
}

/**
 * Who arrives first when one slope is `ratio` times the other. Steps are Infinity for those that
 * never do; `both` is the momentum allowed to choose its share of speed as well as its step.
 */
export function unevenReading({ ratio, sgd, momentum, adam, both }: { ratio: number; sgd: number; momentum: number; adam: number; both: number }): string {
  const first = () => {
    if (ratio === 1) return "Pentes égales : la descente simple bien réglée va droit au but, les deux autres n’apportent rien.";
    if (!Number.isFinite(sgd)) return "La descente simple n’arrive plus en 500 pas : un même η pour les deux réglages ne peut pas convenir aux deux pentes.";
    if (sgd <= Math.min(momentum, adam)) return "À cet écart des pentes, la descente simple bien réglée arrive avant le momentum à 0,9 et avant Adam.";
    if (adam <= momentum) return "Adam arrive avant les deux autres : chaque réglage avance à sa foulée, quand la descente simple doit caler la sienne sur la pente la plus raide.";
    return "Le momentum à 0,9 arrive le premier : la vitesse accumulée rattrape le réglage à la pente la plus douce.";
  };
  const better = both < Math.min(sgd, momentum, adam) ? ` En réglant aussi sa part de vitesse, le momentum fait mieux encore : ${both} pas.` : "";
  return first() + better;
}

/**
 * How far apart the three optimisers end in the noise, each at its best step,
 * from the largest gap of each over the last epochs.
 */
export function noiseReading(gaps: { sgd: number; momentum: number; adam: number }): string {
  const ranked = ([["la descente simple", gaps.sgd], ["le momentum", gaps.momentum], ["Adam", gaps.adam]] as const)
    .slice().sort((a, b) => a[1] - b[1]);
  const [first, last] = [ranked[0], ranked[2]];
  const factor = last[1] / first[1];
  if (factor < 4) return `Chacun à son meilleur pas, les trois restent proches : au pire, un facteur ${fr(factor, 1)} entre le premier et le dernier.`;
  const than = first[0] === "Adam" ? "qu’Adam" : `que ${first[0]}`;
  return `Chacun à son meilleur pas, ${last[0]} reste nettement derrière : au pire, ${fr(factor, 1)} fois plus loin ${than}.`;
}

/** What a neuron lets back of the error, from the slope of its function at the sum `z`. */
export function activationSlopeReading({ fn, z, slope }: { fn: Fn; z: number; slope: number }): string {
  if (fn === "relu" && z <= 0) return "Éteinte : le neurone répond 0, et aucune correction ne remonte par lui pour cette observation.";
  if (fn === "leaky" && z <= 0) return "Côté fuite : 1 % de l’erreur remonte encore, de quoi ranimer le neurone.";
  if (slope >= 0.999) return "La pente vaut 1 : l’erreur remonte par ce neurone sans être réduite.";
  if (slope < 0.05) return `Presque plate : l’erreur qui remonte par ce neurone est divisée par ${Math.round(1 / slope).toLocaleString("fr-FR")}.`;
  return `L’erreur qui remonte par ce neurone est multipliée par ${fr(slope)} : ${slope <= 0.5 ? "plus de la moitié" : "une partie"} se perd.`;
}

/** The typical loss slope of the first hidden layer against that of the last, at the start of training. */
export function layersReading({ first, last }: { first: number; last: number }): string {
  if (!(first <= 0.5)) return "Les pentes sont très grandes : au même pas, la descente bouge les poids bien plus fort, au risque de tout dérégler.";
  if (last > 100 * first) return `Le signal s’éteint en remontant : la première couche reçoit une pente ${timesText(first, last)} que la dernière couche cachée.`;
  if (last > 3 * first) return `La première couche reçoit une pente ${timesText(first, last)} que la dernière : elle apprend ${last > 10 * first ? "bien " : ""}plus lentement.`;
  if (Math.max(first, last) < 2e-4) return "Toutes les couches reçoivent des pentes minuscules : aucune n’apprendra vite.";
  if (first > 3 * last) return `La première couche reçoit une pente ${timesText(first, last)} que la dernière : le signal grossit en remontant.`;
  return "Les pentes de la première et de la dernière couche sont comparables : moins d’un facteur 3 les sépare.";
}

/** Which functions have not learned a deep network, at the depth and step on screen. */
export function depthReading({ behind }: { behind: Fn[] }): string {
  const goal = `${Math.round(100 * GOAL)} % de points bien classés`;
  if (behind.length === 0) return "À cette profondeur et à ce pas, les quatre fonctions apprennent.";
  if (behind.length === FNS.length) return `À cette profondeur et à ce pas, aucune des quatre n’atteint ${goal} en fin d’entraînement.`;
  const named = behind.map((fn) => `la ${NAMES[fn]}`);
  const listed = named.length === 1 ? named[0] : `${named.slice(0, -1).join(", ")} et ${named[named.length - 1]}`;
  return `En fin d’entraînement, ${listed} ${named.length === 1 ? "reste" : "restent"} sous ${goal}.`;
}


/** What happens at one step of the backward pass of the course network, from its figures. */
export function backwardReading({ step, pass }: { step: number; pass: Walk }): string {
  const off = pass.h.flatMap((h, j) => (h > 0 ? [] : [j + 1]));
  if (step === 0) {
    const silent = off.length === 2 ? " Les deux neurones sont éteints." : off.length === 1 ? ` Le neurone ${off[0]} est éteint.` : "";
    return `Le passage avant calcule et garde les sommes et les sorties : le retour s’en servira.${silent}`;
  }
  if (pass.error === 0) return step === 1 ? "La réponse est juste : il n’y a rien à corriger." : "Sans erreur, il n’y a rien à faire remonter : les neuf pentes sont nulles.";
  if (step === 1) return pass.error > 0 ? "La réponse est trop haute : l’erreur est positive." : "La réponse est trop basse : l’erreur est négative.";
  if (step === 2) {
    if (off.length === 2) return "Les deux neurones sont éteints. Aucun poids venant des neurones cachés ne reçoit rien ; seul le biais c reçoit l’erreur.";
    const silent = off.length === 1 ? ` Celui du neurone ${off[0]}, éteint, ne reçoit rien.` : "";
    return `Chaque poids de sortie reçoit l’erreur multipliée par ce qui est entré par lui.${silent}`;
  }
  if (step === 3) {
    if (off.length === 2) return "Les deux neurones sont éteints : aucune erreur ne leur arrive.";
    if (off.length === 1) return `Le neurone ${3 - off[0]} reçoit l’erreur multipliée par v${off[0] === 1 ? "₂" : "₁"} ; le neurone ${off[0]}, éteint, ne reçoit rien.`;
    return "Chaque neurone reçoit l’erreur multipliée par son poids de sortie.";
  }
  const nothing = Object.values(pass.slope).filter((v) => v === 0).length;
  return `Le retour est fini : les neuf pentes sont connues${nothing > 0 ? `, dont ${nothing} ${nothing > 1 ? "nulles" : "nulle"}` : ""}.`;
}

/** One weight: its slope from the backward pass, beside the one measured by moving it. */
export function weightReading({ slope, measured }: { slope: number; measured: number }): string {
  if (Math.abs(measured - slope) > 1e-4 * (1 + Math.abs(slope))) return "Au coude : un neurone passe juste par 0. La rétropropagation prend la pente d’un côté, la mesure fait la moyenne des deux.";
  if (slope === 0) return "La perte ne bouge pas quand on bouge à peine ce poids : le retour ne lui envoie rien.";
  return slope > 0 ? "Augmenter ce poids fait monter la perte : la descente le diminuera." : "Augmenter ce poids fait baisser la perte : la descente l’augmentera.";
}

/** How many times more multiplications one weight at a time asks for. */
export function costReading({ ratio }: { ratio: number }): string {
  return `Pour obtenir toutes les pentes, un poids à la fois demande ${Math.round(ratio).toLocaleString("fr-FR")} fois plus de multiplications que la rétropropagation.`;
}

// ---- Bagging ----

/** The spread of the bootstrap draws beside the spread a formula gives. */
export function resampleReading({ spread, formula, draws }: { spread: number; formula: number; draws: number }): string {
  const share = spread / formula;
  const percent = `${Math.round(share * 100)} %`;
  if (draws < 50) return `Avec ${draws} tirages, l’écart-type mesuré reste incertain : ici ${percent} de celui de la formule.`;
  if (Math.abs(share - 1) <= 0.1) return "Les tirages retrouvent l’écart-type de la formule, sans l’utiliser.";
  return `L’écart-type des tirages vaut ${percent} de celui de la formule.`;
}

/** The average of the models beside the same model fitted once on the whole sample. */
export function averageReading({ count, average, single }: { count: number; average: number; single: number }): string {
  if (count === 1) return "Un seul modèle, appris sur un tirage : il n’y a encore rien à moyenner.";
  if (average < 0.9 * single) return "La moyenne se trompe moins que le même modèle appris une fois sur tout l’échantillon.";
  if (average > 1.1 * single) return "La moyenne se trompe encore plus que le modèle appris une fois sur tout l’échantillon.";
  return "La moyenne fait à peu près comme le modèle appris une fois sur tout l’échantillon.";
}

type BiasVariance = { bias2: number; variance: number };
/** Under this squared bias, a model of the bagging fiche follows the curve. */
const SMALL_BIAS = 0.01;

/** Over many samples: what averaging takes off the variance, and what it leaves of the bias. */
export function biasVarianceReading({ one, bag }: { one: BiasVariance; bag: BiasVariance }): string {
  const ratio = one.variance / bag.variance;
  if (ratio < 1.25) return "La moyenne change peu la variance : ce modèle variait déjà peu d’un échantillon à l’autre.";
  const bias = bag.bias2 > SMALL_BIAS ? `Le biais², lui, reste grand : ${fr(bag.bias2, 3)}.` : `Le biais² reste petit : ${tiny(bag.bias2)}.`;
  return `La moyenne divise la variance par ${fr(ratio, 1)} et en retire ${fr(one.variance - bag.variance, 3)}. ${bias}`;
}


/** "none", the singular, or the number and the plural. */
const counted = (n: number, none: string, one: string, many: string) => (n === 0 ? none : n === 1 ? `1 ${one}` : `${n} ${many}`);

/** The four cells of the confusion matrix, read along the lines, along the columns, or over everybody. */
export function directionReading(direction: "row" | "column" | "total", { tp, fn, fp, tn }: { tp: number; fn: number; fp: number; tn: number }): string {
  const [defaults, calm, refused, accepted] = [tp + fn, fp + tn, tp + fp, fn + tn];
  const n = defaults + calm;
  if (direction === "row") {
    const good = fp === 0 ? "aucun ne l’est" : fp === 1 ? "1 l’est aussi" : `${fp} le sont aussi`;
    return `Sur les ${defaults} clients qui ont fait défaut, ${counted(tp, "aucun n’est refusé", "est refusé", "sont refusés")} ; sur les ${calm} bons clients, ${good}.`;
  }
  if (direction === "column") {
    if (refused === 0) return "Aucun client n’est refusé : la colonne des refus est vide, et la précision n’est pas définie.";
    if (accepted === 0) return `Tous les clients sont refusés : sur les ${n}, ${counted(tp, "aucun ne fait défaut", "fait défaut", "font défaut")}.`;
    const first = refused === 1 ? "Sur le seul client refusé" : `Sur les ${refused} clients refusés`;
    return `${first}, ${counted(tp, "aucun ne fait défaut", "fait défaut", "font défaut")} ; sur les ${accepted} acceptés, ${counted(fn, "aucun ne fait défaut", "fait défaut", "font défaut")}.`;
  }
  const right = tp + tn;
  const compared = calm > right ? `${calm}, davantage que le modèle` : calm < right ? `${calm}, moins que le modèle` : "autant";
  return `${right} clients sur ${n} sont dans les bonnes cases. Accepter tout le monde en mettrait ${compared}.`;
}

/** One cell of a matrix of many classes; `row` and `column` are its shares of its line and of its column. */
export function cellReading({ truth, answered, count, row, column }: { truth: number; answered: number; count: number; row: number; column: number }): string {
  if (truth === answered) {
    if (count === 0) return `Aucun ${truth} n’est bien lu.`;
    return `${count === 1 ? `Une image de ${truth} est bien lue` : `${count} images de ${truth} sont bien lues`} : le rappel du ${truth} est de ${percent(row)}, sa précision de ${percent(column)}.`;
  }
  if (count === 0) return `Aucun ${truth} n’est pris pour un ${answered}.`;
  const subject = count === 1 ? `Une image de ${truth} est prise pour un ${answered}` : `${count} images de ${truth} sont prises pour des ${answered}`;
  return `${subject} : ${percent(row)} des ${truth}, et ${percent(column)} de tout ce qui est appelé ${answered}.`;
}

type Errors = { falsePositive: number; falseNegative: number };
/** Under this gap, two error rates are told to be about the same. */
const SAME = 0.02;

/** Who bears more of each error, between group A and group B. */
export function groupReading(a: Errors, b: Errors): string {
  const refusedApart = Math.abs(a.falsePositive - b.falsePositive) >= SAME;
  const missedApart = Math.abs(a.falseNegative - b.falseNegative) >= SAME;
  if (!refusedApart && !missedApart) return "Les deux groupes subissent à peu près les mêmes erreurs : les écarts restent sous 2 points.";
  if (!refusedApart) {
    const [name, more, less] = a.falseNegative > b.falseNegative ? ["A", a, b] : ["B", b, a];
    return `Les bons clients des deux groupes sont refusés à peu près autant, mais les défauts passent plus souvent dans le groupe ${name} (${percent(more.falseNegative)} contre ${percent(less.falseNegative)}).`;
  }
  const [name, hit, spared] = a.falsePositive > b.falsePositive ? ["A", a, b] : ["B", b, a];
  const refused = `Les bons clients du groupe ${name} sont refusés plus souvent (${percent(hit.falsePositive)} contre ${percent(spared.falsePositive)})`;
  if (!missedApart) return `${refused}, pour des défauts manqués à peu près égaux.`;
  const missed = `(${percent(hit.falseNegative)} contre ${percent(spared.falseNegative)})`;
  return `${refused}, et ses défauts passent ${hit.falseNegative < spared.falseNegative ? "moins souvent" : "aussi plus souvent"} ${missed}.`;
}

// ——— Rewriting columns ———

/** The picture of a column once written; `share` is the part of the axis the middle nine clients out of ten take. */
export function columnReading({ writing, share, far }: { writing: Writing; share: number; far: boolean }): string {
  const nine = "les 9 clients sur 10 du milieu";
  if (writing === "clipped") {
    return `Rognée puis centrée-réduite, la colonne remplit l’axe : ${nine} en occupent ${percent(share)}.${far ? " Le client hors norme est ramené au repère des 99 %." : ""}`;
  }
  const start = writing === "raw" ? `En euros, ${nine} tiennent sur ${percent(share)} de l’axe.`
    : `${writing === "zscore" ? "Centrer et réduire" : "Ramener entre 0 et 1"} change les nombres, pas le dessin : ${nine} tiennent sur ${percent(share)} de l’axe, comme en euros.`;
  return far && share < 0.2 ? `${start} Le client hors norme prend l’essentiel de la place.` : start;
}

type Errs = { knn: number; ridge: number; ols: number; tree: number };
/** Beyond this, a method errs clearly more than with standardised columns. */
const CLEARLY = 0.02;

/** How the unit of the income is named. */
export const UNIT_WORDS: Record<Unit, string> = { 1: "euros", 1000: "milliers d’euros", 1000000: "millions d’euros" };

/** Which methods the unit of the income hurts, against the same methods on standardised columns. */
export function unitReading({ unit, standard, errors, reference }: { unit: Unit; standard: boolean; errors: Errs; reference: Errs }): string {
  if (standard) {
    const all = Object.values(errors);
    return `Chaque colonne comptée en écarts-types, l’unité n’a plus d’effet : les quatre méthodes se trompent sur ${percent(Math.min(...all))} à ${percent(Math.max(...all))} des clients.`;
  }
  const start = `Avec le revenu en ${UNIT_WORDS[unit]}, sans standardiser,`;
  const knn = errors.knn - reference.knn > CLEARLY;
  const ridge = errors.ridge - reference.ridge > CLEARLY;
  const rest = "la droite sans pénalité et l’arbre ne changent pas.";
  if (knn && ridge) return `${start} les plus proches voisins et la régression ridge se trompent nettement plus qu’avec des colonnes standardisées. ${rest[0].toUpperCase()}${rest.slice(1)}`;
  if (ridge) return `${start} la régression ridge se trompe nettement plus qu’avec des colonnes standardisées. Les voisins y perdent peu : dans leurs distances, le revenu compte alors moins que l’endettement, sans disparaître ; ${rest}`;
  if (knn) return `${start} les plus proches voisins se trompent nettement plus qu’avec des colonnes standardisées. La pénalité s’en tire ici ; ${rest}`;
  return `${start} les quatre méthodes se trompent à peu près autant qu’avec des colonnes standardisées : cette unité tombe bien.`;
}

/** What the model announces for new clients, against their true risk, by the numbers they are written with; `rise` is how much more indebted they are. */
export function arrivalReading({ source, n, rise, announced, real }: { source: Source; n: number; rise: number; announced: number; real: number }): string {
  const gap = announced - real;
  const near = Math.abs(gap) < (source === "own" ? 0.05 : 0.06);
  const imperfect = "le modèle, appris sur 300 clients, n’est pas parfait.";
  if (n === 1) {
    if (source === "own") return "Seul, ce client est sa propre moyenne : écrit avec ses propres chiffres, il devient un client ordinaire, quel que soit son endettement.";
    if (source === "train") {
      const start = "Écrit avec les nombres de l’entraînement, ce client garde son endettement";
      return near ? `${start} : le risque annoncé est proche de son risque réel.` : `${start}, mais le risque annoncé s’écarte de son risque réel : ${imperfect}`;
    }
    return near ? "Mêlé à l’entraînement, ce client déplace à peine la moyenne : le risque annoncé est proche de son risque réel."
      : "Mêlé à l’entraînement, ce client déplace un peu la moyenne : le risque annoncé s’écarte de son risque réel.";
  }
  if (source === "own") {
    const start = "Écrits avec leurs propres chiffres, les nouveaux clients";
    const told = gap < 0 ? "moins" : "plus";
    if (rise === 0) {
      if (near) return "Aucune hausse ici : écrits avec leurs propres chiffres, les nouveaux clients reçoivent une annonce proche de leur risque réel.";
      return `${start} sont ramenés à la moyenne : le modèle annonce ${told} de défauts que leur risque réel, car ce lot est, par hasard, ${gap < 0 ? "plus" : "moins"} risqué que d’habitude.`;
    }
    if (near) return `${start} perdent leur hausse d’endettement. L’annonce tombe ici près de leur risque réel par hasard : elle serait la même sans hausse.`;
    return gap < 0
      ? `${start} paraissent aussi peu endettés que d’habitude : le modèle annonce moins de défauts que leur risque réel.`
      : `${start} perdent ce qui les distingue : le modèle annonce plus de défauts que leur risque réel.`;
  }
  const apart = `l’annonce s’écarte de leur risque réel : ${imperfect}`;
  if (source === "train") {
    const start = "Écrits avec les nombres de l’entraînement,";
    return near ? `${start} les nouveaux clients gardent leur endettement : l’annonce est proche de leur risque réel.` : `${start} ${apart}`;
  }
  // Mixed in, they pull the mean towards themselves: a few points short are then a good part of their rise.
  if (rise > 0 && gap < -0.04) return "Mêlés à l’entraînement, les nouveaux clients tirent la moyenne vers eux : une partie de la hausse disparaît.";
  return near ? "Mêlés à l’entraînement, les nouveaux clients reçoivent ici une annonce proche de leur risque réel." : `Mêlés à l’entraînement, ${apart}`;
}

/** The six models of the boundaries fiche, as they are named. */
export const MODEL_NAMES: Record<Model, string> = {
  line: "droite (logistique)", knn: "15 voisins", tree: "arbre", forest: "forêt", kernel: "SVM à noyau", net: "réseau",
};

const SHAPES: Record<Model, string> = {
  line: "La frontière est une droite, quoi qu’il arrive.",
  knn: "La frontière suit les 15 voisins de chaque point : aucune forme n’est imposée.",
  tree: "La frontière est faite de marches parallèles aux axes : chaque question coupe une seule variable.",
  forest: "La frontière vient de la moyenne de 100 arbres : encore des marches, plus petites et plus nombreuses.",
  kernel: "La frontière est une courbe lisse, portée par une partie des clients, les vecteurs de support.",
  net: "La frontière est faite de morceaux droits mis bout à bout, par des neurones ReLU.",
};

const points = (v: number) => fr(v * 100, 1);

/** The one answer of a model whose boundary does not cross the square. */
export const ALONE_WORDS: Record<Alone, string> = { default: "défaut", repaid: "remboursé" };

/** The shape a model draws, how far from the true rule it stays here, and whether it learnt its own clients by heart. */
export function boundaryReading({ model, error, best, train, alone }: { model: Model; error: number; best: number; train: number; alone?: Alone }): string {
  const gap = error - best;
  const against = alone ? `Ici, elle ne traverse même pas le carré : le modèle répond « ${ALONE_WORDS[alone]} » partout, et la vraie règle ferait mieux de ${points(gap)} points.`
    : gap < 0.02 ? "Ici, le modèle fait presque aussi bien que la vraie règle."
    : gap <= 0.1 ? `Ici, la vraie règle ferait mieux de ${points(gap)} points.`
    : `Ici, cette forme ne convient pas : la vraie règle ferait mieux de ${points(gap)} points.`;
  const heart = error - train > 0.05 ? ` Sur ses propres clients, il ne se trompe que sur ${percent(train)} : il en a aussi appris le hasard.` : "";
  return `${SHAPES[model]} ${against}${heart}`;
}

/** What two models side by side agree and disagree on. */
export function pairReading({ a, b, apart, clients, errors }: { a: Model; b: Model } & Pair): string {
  if (a === b) return "C’est deux fois le même modèle : choisissez-en deux différents.";
  if (apart < 0.01) return `Les deux modèles répondent presque toujours pareil : ${clients} clients sur 2 000 seulement les séparent.`;
  if (Math.abs(errors[0] - errors[1]) < 0.01) return `Presque la même erreur, mais ${clients} clients sur 2 000 sont jugés différemment : la note ne dit pas lesquels.`;
  const weaker = errors[0] > errors[1] ? 0 : 1;
  // Where they differ one is right and the other wrong, so the weaker one is right on what the gap leaves of half.
  const right = Math.round(50 * (1 - Math.abs(errors[0] - errors[1]) / apart));
  return `Les deux diffèrent sur ${clients} des 2 000 clients. Pour ${right} % d’entre eux, c’est pourtant le modèle qui se trompe le plus au total qui a raison : ${MODEL_NAMES[weaker ? b : a]}.`;
}

/** How a model does where it has no data, against the true rule there: some zones are harder than others for anyone. */
export function farReading({ limit, far, best }: { limit: number; far: number | undefined; best: number | undefined }): string {
  if (limit >= 1 || far === undefined || best === undefined) return "Les clients d’entraînement couvrent tout le carré : aucune zone n’est inconnue du modèle.";
  if (far - best > 0.03) return `Là où il n’a vu aucun client, le modèle fait ${points(far - best)} points d’erreur de plus que la vraie règle : il y prolonge sa forme, sans rien pour la corriger.`;
  return "Ici, la forme prolongée fait à peu près aussi bien que la vraie règle. Rien ne le garantissait : le modèle n’a vu aucun client là-bas.";
}


// ---- The mountain: what the ground says under the walker, and where a descent ends ----

const STEEP_WORDS = (steep: number) => (steep < 0.5 ? "douce" : steep < 1.5 ? "marquée" : "raide");

/** The ground under the walker: where it climbs and how hard, or what kind of flat spot the walker stands on. */
export function groundReading({ steep, up, down, spot }: { steep: number; up: string; down: string; spot: Spot | null }): string {
  if (spot === "sommet") return "Ici la pente est nulle et le sol redescend de tous côtés : un sommet. La descente s’y croirait arrivée, alors qu’un sommet n’est pas un minimum.";
  if (spot === "creux") return "Ici la pente est nulle et le sol remonte de tous côtés : un creux. C’est un minimum, au moins autour d’ici.";
  if (spot === "col") return "Ici la pente est nulle, mais le sol remonte d’un côté et redescend de l’autre : un col. Le moindre écart fait repartir la descente.";
  if (spot === "plat") return "Le sol est plat ici : la pente est nulle, et la descente n’a aucune raison de bouger.";
  return `Le sol monte vers ${up}, d’une pente ${STEEP_WORDS(steep)}. Le pas de la descente part à l’opposé, vers ${down}.`;
}

/** Where a walk down the slope has got to, and whether that is the lowest ground of the map. */
export function landingReading({ steps, altitude, floor, slope, edge, spot }: {
  steps: number; altitude: number; floor: number; slope: number; edge: boolean; spot: Spot | null;
}): string {
  if (steps === 0) return "Le point est encore au départ : lancez la lecture, ou avancez d’un pas.";
  if (edge && slope >= FLAT) return "Elle a touché le bord de la carte : avec ce pas, elle a été projetée hors du relief.";
  if (slope >= FLAT) return `Après ${several(steps, "pas", "pas")}, la pente est encore de ${fr(slope, 2)} : la descente n’a pas fini.`;
  if (spot === "sommet") return "Elle ne bouge plus, mais elle est sur un sommet : la pente y est nulle, et la descente s’y croit arrivée.";
  if (spot === "col") return "Elle s’est arrêtée sur un col : la pente y est nulle, mais ce n’est pas un minimum.";
  if (altitude < floor + NEAR) return `Arrivée au creux le plus profond du relief, à l’altitude ${fr(altitude, 2)}.`;
  return `Arrêtée à l’altitude ${fr(altitude, 2)}, alors que le point le plus bas du relief est à ${fr(floor, 2)} : la pente est nulle ici aussi, et la descente ne peut pas savoir qu’il existe mieux.`;
}

/** What a sculpted relief holds, and whether the walk from the chosen start reaches its lowest point. */
export function reliefReading({ summits, basins, floor, altitude }: { summits: number; basins: number; floor: number; altitude: number }): string {
  const made = `${several(summits, "sommet", "sommets")} et ${several(basins, "creux", "creux")}`;
  if (basins === 0) return `Ce relief n’a que ${several(summits, "sommet", "sommets")} : aucun creux à creuser, donc le point le plus bas est sur le bord de la carte.`;
  if (altitude < floor + NEAR) return `${made[0].toUpperCase()}${made.slice(1)}. La descente depuis votre départ arrive au point le plus bas.`;
  return `${made[0].toUpperCase()}${made.slice(1)}. La descente depuis votre départ s’arrête à ${fr(altitude, 2)}, au-dessus du point le plus bas (${fr(floor, 2)}) : changez de départ, et elle ira ailleurs.`;
}


// ---- The encoding: what a written category lets a model do ----

const thousands = (v: number) => `${fr(v, 0)} k€`;

/** What a neighbourhood written as one number, or as one column each, lets the model say. */
export function encodingReading({ scheme, order, test, noise }: { scheme: EncodingScheme; order: EncodingOrder; test: number; noise: number }): string {
  if (scheme === "codes" && order === "price") {
    return `Rangés du moins cher au plus cher, les codes montent avec les prix, et une droite les suit presque : ${thousands(test)} d’erreur. Mais pour choisir cet ordre, il a fallu connaître les prix que l’on veut prédire.`;
  }
  if (scheme === "codes") {
    return `Le modèle ne connaît qu’un nombre par quartier : il trace une droite sur les codes, comme si chaque quartier valait le précédent plus un. Il se trompe de ${thousands(test)}, soit ${fr(test / noise, 1)} fois le hasard.`;
  }
  return `Chaque quartier a sa colonne, donc son propre prix, sans ordre imposé. L’erreur, ${thousands(test)}, est tout près du hasard (${thousands(noise)}), que nul modèle ne peut passer.`;
}

/** The columns of the three ways of writing a neighbourhood as columns, and whether they say anything the others do not. */
export function columnsReading({ scheme, rank, columns }: { scheme: EncodingScheme; rank: number; columns: number }): string {
  if (scheme === "onehot") return "Une colonne par quartier et pas de constante : chaque coefficient est le prix moyen de son quartier. Aucune colonne ne répète les autres.";
  if (scheme === "drop") return "Une colonne de moins et une constante : la constante est le prix du quartier laissé de côté, la référence, et chaque coefficient est l’écart avec lui. Aucune colonne ne répète les autres.";
  if (scheme === "trap") {
    return `Toutes les colonnes et une constante : les colonnes des quartiers s’additionnent pour refaire la constante. Il n’y a que ${rank} colonnes indépendantes sur ${columns} : une infinité de coefficients donnent les mêmes prix, et aucun n’a de sens pris seul.`;
  }
  return "Un seul nombre par quartier : une seule colonne en plus de la constante.";
}

/** How well the price of a neighbourhood with few sales is known, and what pulling it toward the average costs. */
export function rareReading({ n, pull, bias, spread }: { n: number; pull: number; bias: number; spread: number }): string {
  const sales = several(n, "vente", "ventes");
  if (pull === 0) return `Avec ${sales}, l’estimation du prix du quartier change de ${thousands(spread)} environ d’un tirage à l’autre, et reste juste en moyenne.`;
  const side = bias < 0 ? "plus bas" : "plus haut";
  return `Avec ${sales}, rapprochée de la moyenne générale, l’estimation ne change plus que de ${thousands(spread)} d’un tirage à l’autre, mais elle penche : le quartier paraît ${thousands(Math.abs(bias))} ${side} qu’il n’est.`;
}

/** What the mean price of a commune, written as the only column, did to the error. */
export function leakReading({ scheme, train, test, baseline }: { scheme: EncodingTarget; train: number; test: number; baseline: number }): string {
  const share = `${fr((test / baseline) * 100, 0)} %`;
  if (scheme === "naive") {
    return `La moyenne de la commune contient la vente qu’elle décrit : l’erreur tombe à ${thousands(train)} sur les ventes vues, puis remonte à ${thousands(test)} sur des ventes nouvelles, soit ${share} de celle d’une réponse constante (${thousands(baseline)}).`;
  }
  if (scheme === "folds") {
    return `La moyenne vient des autres parts des ventes : l’erreur sur les ventes vues (${thousands(train)}) reste proche de celle sur des ventes nouvelles (${thousands(test)}), soit ${share} de la réponse constante.`;
  }
  return `Rapprochée de la moyenne générale, la moyenne compte moins la vente elle-même : l’écart entre ${thousands(train)} et ${thousands(test)} se réduit, sans disparaître. Sur des ventes nouvelles, ${share} de la réponse constante.`;
}


// ---- Gaussian mixtures: soft shares, the number of components, a component on one point ----

const share = (v: number) => `${fr(v * 100, 0)} %`;

/** Where the fit stands: the E step, the M step, or arrived. */
export function stepReading({ phase, loglik, unsure, finished, top }: { phase: "start" | "expect" | "maximise"; loglik: number | null; unsure: number; finished: boolean; top: number }): string {
  const shared = unsure === 0 ? "aucun point n’est partagé" : unsure === 1 ? "un point est partagé" : `${unsure} points sont partagés`;
  if (phase === "start") return "Les composantes sont posées, rondes et de même poids. Aucun point n’a encore reçu sa part : appuyez sur Lecture.";
  if (finished && loglik !== null) {
    if (loglik < top - 1) return `L’algorithme s’est arrêté à une log-vraisemblance de ${fr(loglik, 1)}, sur un ajustement moins bon que les ${fr(top, 1)} du meilleur de dix départs : il est monté jusqu’au sommet le plus proche de son départ, et pas plus haut.`;
    return `L’algorithme s’est arrêté : la log-vraisemblance (${fr(loglik, 1)}) ne monte plus, et ${shared}.`;
  }
  if (phase === "expect") return `Chaque point reçoit une part de chaque composante, jamais un tout ou rien : ${shared}, aucune composante n’en ayant 90 %.`;
  return "Chaque composante est refaite avec ses parts : son poids est la somme de ses parts, son centre leur moyenne, sa forme leur dispersion.";
}

/** A mixture against k-means on one shape of cloud. */
export function blendReading({ shape, kind, mixture, kmeans, unsure }: { shape: "mixed" | "long" | "unequal"; kind: "spherical" | "diagonal" | "full"; mixture: number; kmeans: number; unsure: number }): string {
  if (shape === "long") {
    if (kind === "spherical") return `Avec des composantes rondes, le mélange coupe lui aussi les bandes en travers : ${share(mixture)} des points bien rangés, comme k-means (${share(kmeans)}).`;
    return `Avec une forme par composante, chaque bande est une composante : ${share(mixture)} des points bien rangés, contre ${share(kmeans)} pour k-means, qui coupe les bandes en travers.`;
  }
  if (shape === "unequal") return `Une composante peut être petite et serrée, l’autre large et lourde : ${share(mixture)} des points bien rangés, contre ${share(kmeans)} pour k-means, dont la frontière à mi-chemin des centres mord sur le grand groupe.`;
  const against = mixture - kmeans < 0.005 ? `autant que k-means (${share(kmeans)})` : `contre ${share(kmeans)} pour k-means`;
  return `Trois groupes de formes et de tailles différentes, deux qui se touchent : ${share(mixture)} des points bien rangés, ${against}. Au contact, le mélange ne tranche pas : ${unsure === 0 ? "aucun point" : unsure === 1 ? "un point reste" : `${unsure} points restent`} partagé${unsure > 1 ? "s" : ""} entre deux composantes.`;
}

/** The likelihood, which only rises with k, against BIC, which turns round. */
export function criterionReading({ k, best, loglik, bic, bestBic }: { k: number; best: number; loglik: number; bic: number; bestBic: number }): string {
  if (k === best) return `Avec ${k} composantes, BIC est à son plus bas (${fr(bic, 0)}) : une composante de plus gagnerait moins de vraisemblance que ses paramètres ne coûtent.`;
  if (k < best) return `Avec ${k} composante${k > 1 ? "s" : ""}, des groupes sont fondus en un : BIC (${fr(bic, 0)}) est plus haut que son minimum (${fr(bestBic, 0)}, à ${best} composantes).`;
  return `Avec ${k} composantes, la log-vraisemblance (${fr(loglik, 1)}) est plus haute qu’avec ${best}, comme elle l’est toujours quand on ajoute des composantes ; BIC (${fr(bic, 0)}) remonte, parce que chacune coûte 5 paramètres.`;
}

/** A component that has shrunk onto the stray point, or not. `floor` is already written. */
export function collapseReading({ stuck, narrow, floor, found, loglik }: { stuck: number; narrow: number; floor: string; found: number; loglik: number }): string {
  if (stuck > 0) return `Une composante est posée sur l’observation isolée : son écart-type tombe à ${thousandths(narrow)}, la densité en ce point devient énorme et la log-vraisemblance monte à ${fr(loglik, 1)}, pour une composante qui ne décrit rien.`;
  if (found >= 0.97) return `Avec ${floor} ajouté aux variances, la composante de l’observation isolée garde une largeur de ${thousandths(narrow)} : rien ne s’effondre et les deux groupes restent distincts.`;
  return `Avec ${floor} ajouté aux variances, plus rien ne s’effondre, mais les vrais groupes en sont élargis : ${share(found)} des points bien rangés.`;
}


// ---- What a model is: a rule with knobs, set by hand or by the computer, judged on what it has not seen ----

const rentRange = `${SIZES[0]} à ${SIZES[1]} m²`;

/** A line whose two knobs the reader sets, against the best setting. */
export function handReading({ error, best, shown, found }: { error: number; best: number; shown: boolean; found: { slope: number; start: number } }): string {
  const gap = (error / best - 1) * 100;
  const head = gap <= 2
    ? `Votre règle est à peu près aussi bonne que le meilleur réglage : ${euros(error)} d’erreur moyenne sur les 14 logements, contre ${euros(best)}.`
    : gap <= 15
      ? `Votre règle est proche du meilleur réglage : ${euros(error)} d’erreur moyenne sur les 14 logements, contre ${euros(best)}, soit ${fr(gap, 0)} % de plus. Les deux boutons ne se règlent pas seuls : quand la pente monte, le départ doit baisser.`
      : `Votre règle se trompe de ${euros(error)} en moyenne sur les 14 logements, quand le meilleur réglage se trompe de ${euros(best)}. Monter la pente corrige les grandes surfaces mais gâte les petites : les deux boutons se règlent ensemble.`;
  return shown ? `${head} L’ordinateur a trouvé une pente de ${fr(found.slope, 1)} € par m² et un départ de ${euros(found.start)} par un calcul, sans tâtonner.` : head;
}

/** One family of rules, its knobs found by the computer: its error on the flats seen and on new ones. */
export function familyReading({ degree, train, fresh, line, noise }: { degree: RuleDegree; train: number; fresh: number; line: number; noise: number }): string {
  if (degree === 0) return `Une constante n’a qu’un bouton, la hauteur : sa meilleure valeur est la moyenne des loyers vus. La règle ignore la surface, et se trompe de ${euros(fresh)} sur des logements nouveaux, quand le hasard seul en coûte ${euros(noise)}.`;
  if (degree === 1) return `Une droite a deux boutons, la pente et le départ, que l’ordinateur trouve en minimisant l’erreur : ${euros(fresh)} sur des logements nouveaux, ${fresh <= 1.15 * noise ? "tout près des" : "au-dessus des"} ${euros(noise)} que le hasard coûte quoi que l’on fasse.`;
  if (degree === 2) return `Une parabole a trois boutons : la courbe peut se plier une fois. ${euros(train)} d’erreur sur les logements vus, ${euros(fresh)} sur des logements nouveaux${fresh >= line * 0.98 ? ", pas mieux que la droite : un bouton de plus n’apporte rien ici" : ", mieux que la droite"}.`;
  return `Huit boutons pour quatorze logements : la courbe passe presque par chaque point, ${euros(train)} d’erreur sur eux, mais ${euros(fresh)} sur des logements nouveaux${fresh > line ? `, plus que la droite (${euros(line)})` : ""}. Plus de boutons, c’est plus de liberté, pas plus de vérité.`;
}

/** What a rule says of a flat of a given surface, against what such flats rent for. */
export function predictReading({ degree, size, said, real }: { degree: RuleDegree; size: number; said: number; real: number }): string {
  const place = size < SIZES[0] ? "en dessous" : size > SIZES[1] ? "au-delà" : "dedans";
  if (degree === 0) return `Une constante répond ${euros(said)} à toute surface : ${size} m² ou 30 m², c’est pareil. Un logement de ${size} m² se loue ${euros(real)} en moyenne.`;
  if (place === "dedans") return `Dans les surfaces vues (${rentRange}), la règle annonce ${euros(said)} pour ${size} m², quand un tel logement se loue ${euros(real)} en moyenne : ${missedBy(said, real)} d’écart.`;
  return `${size} m² est ${place} des surfaces vues (${rentRange}) : la règle annonce ${euros(said)}, quand un tel logement se loue ${euros(real)} en moyenne, ${missedBy(said, real)} d’écart. Elle prolonge ce qu’elle a appris, sans rien qui l’y autorise.`;
}

/** A rule against the simplest answer, which is always the mean rent. */
export function baselineReading({ input, fresh, baseline, train }: { input: RuleInput; fresh: number; baseline: number; train: number }): string {
  const share = `${fr((fresh / baseline) * 100, 0)} %`;
  if (input === "size") {
    if (fresh >= 0.9 * baseline) return `La surface n’aide presque pas ici : ${euros(fresh)} d’erreur sur des logements nouveaux, ${share} de celle de la réponse la plus simple (${euros(baseline)}). Tant le hasard des loyers est grand.`;
    return `Avec la surface, la règle se trompe de ${euros(fresh)} sur des logements nouveaux, soit ${share} de l’erreur de la réponse la plus simple (${euros(baseline)}) : ce qu’elle gagne sur elle est ce qui la justifie.`;
  }
  if (fresh > 1.02 * baseline) return `Le numéro de la rue ne dit rien du loyer, et la règle s’y accroche : ${euros(train)} d’erreur sur les logements vus, mais ${euros(fresh)} sur des logements nouveaux, ${share} de l’erreur de la réponse la plus simple (${euros(baseline)}). Pire que ne rien faire.`;
  return `Le numéro de la rue ne dit rien du loyer : la règle fait ${euros(fresh)} sur des logements nouveaux, ${share} de l’erreur de la réponse la plus simple (${euros(baseline)}). Elle n’a rien gagné : un modèle ne vaut que ce qu’il gagne sur elle.`;
}

