# Atlas — Douze fiches de plus (document de conception)

Statut : validé en conversation le 10 décembre 2026 (« comme tu veux » sur l’ordre proposé). « (votre choix) » : décidé par Camille. Le reste est proposé et peut être corrigé.

## Intention

Camille veut découvrir de nouveaux modèles dans quatre territoires : Arbres, Classification, Régression, Non supervisé (votre choix). Atlas passe de 47 à 59 fiches. Chaque fiche suit la recette du site : trois couches (Leçon, Atelier, Mémo), des défis, des calculs réels dans le navigateur, un anglais complet, des tests.

## Les douze fiches (votre choix), dans l’ordre de construction (proposé)

| # | Territoire | Fiche | Ce qu’elle réutilise |
|---|---|---|---|
| 1 | Régression | Régression polynomiale et splines | Biais et variance, Pénalisation |
| 2 | Régression | Régression quantile | Fonctions de perte (perte en V) |
| 3 | Régression | Régression de Poisson (GLM) | Régression logistique (lien, maximum de vraisemblance) |
| 4 | Classification | Analyse discriminante LDA/QDA | Bayes naïf, régression logistique, PCA |
| 5 | Arbres | Extra-trees | Moteur d’arbres et de forêts |
| 6 | Arbres | Isolation forest | Moteur d’arbres |
| 7 | Non supervisé | Détection d’anomalies (LOF) | DBSCAN, k plus proches voisins |
| 8 | Arbres | Gradient boosting | Boosting |
| 9 | Classification | SVM à noyau | Vecteurs de support |
| 10 | Régression | Processus gaussien | Noyau de la fiche 9 |
| 11 | Non supervisé | Clustering spectral | Graphe de voisins d’UMAP, k-means |
| 12 | Non supervisé | NMF (et analyse de facteurs) | PCA |

Appels de conception (les miens) : « polynomiale et splines » forme une seule fiche ; l’analyse de facteurs est une section « pour aller plus loin » de la fiche NMF, comparée à la PCA ; « Gradient boosting » reprend la fiche Boosting en ajoutant taux d’apprentissage et régularisation, sans la refaire.

## Objectifs

1. Chaque fiche se comprend en manipulant : rien de pré-calculé, chaque courbe vient d’un calcul réel.
2. Chaque fiche a une leçon pas à pas, un atelier avec des défis où l’on casse le modèle, et un mémo d’une page.
3. Les nombres sont identiques sur toutes les machines : on ne calcule qu’avec `dmath`, jamais `Math.exp`, `log`, `sin`, `cos`, `pow`… ni `**` (un test le garde).
4. Les courbes se distinguent par leur motif et pas seulement par leur couleur (`components/lab/patterns.ts`), les curseurs annoncent leur valeur.
5. Une fiche se lit en français et en anglais ; les tests d’anglais ne laissent rien passer.

## Hors du périmètre

- Pas de dépendance nouvelle, pas de serveur.
- Pas de nouveau territoire.
- Pas de refonte des fiches existantes (on ajoute des liens « voir aussi » depuis les fiches voisines quand c’est utile).

## Échecs (même si tout fonctionne)

- Une fiche qui n’est qu’un cours illustré par un graphique figé.
- Une fiche surchargée : on s’y perd. Le site a déjà été jugé trop chargé ; chaque étape tient en une idée.
- Un modèle présenté sans dire quand il échoue.

## Méthode

Une fiche à la fois, chacune dans sa propre étape, qui se termine par la suite de tests complète, le type-check, le lint, le build, la mise à jour de `A-FAIRE.md` et un message de commit (Camille fait elle-même le commit). L’ordre peut changer en cours de route.

Chaque étape : (1) le calcul dans `web/src/lib/demos/<fiche>.ts`, avec ses tests ; (2) les défis dans `web/src/lib/challenges/<fiche>.ts` ; (3) les pages sous `web/src/pages/<fiche>/` (réglages, vues, Leçon, Atelier, Pour aller plus loin, Mémo) ; (4) l’entrée du catalogue, la vignette, la route et les tests (atelier, leçon, mémo, anglais, routes) ; (5) les liens « voir aussi » depuis les fiches voisines.
