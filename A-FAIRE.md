# Atlas — à faire plus tard

## Demandé

- [x] **Explorer d'autres thèmes et directions artistiques, ensemble.** Choix : le thème sombre mélangé à une allure d'appli chaleureuse, avec une version claire au choix.
- [x] Étendre aux 14 autres fiches ce que la fiche k-means a reçu : réglages posés en mots simples, carte de résultat avec une phrase tirée du calcul. Les phrases sont réunies dans `web/src/lib/readings.ts`.
- [x] Police ronde Figtree des maquettes : ajoutée au site (Public Sans reste en secours).
- [ ] **Quand l'ensemble convient : ajouter d'autres éléments et d'autres fiches.**
- [x] Menu de thèmes caché, comme dans Argus (taper « atlas », ou trois clics sur le logo). Cinq thèmes de couleur, chacun en sombre et en clair.
- [x] S'éloigner du site d'inspiration et affirmer notre identité, à commencer par les cartes qui présentent les fiches. Fait pour `/fiches` : une carte (territoires en courbes de niveau, parcours pointillé, anneaux = niveau). Reste le reste du site (accueil, fiches).
- [x] Réorganiser l'intérieur des fiches : le cours à part, la manipulation en sous-parties, « Casse le modèle » à son propre moment. Fait pour les 17 fiches (trois moments : Manipuler, Casser, Cours).
- [x] **Réseaux de neurones : un exemple parlant, reconnaître un chiffre dessiné.** Le lecteur dessine un chiffre de 0 à 9 ; on voit le réseau le traiter couche après couche, quel chiffre il reconnaît et avec quelle probabilité pour chacun. Fait : fiche « Reconnaître un chiffre », 3 moments, 3 défis (le chiffre dans un coin, noir sur blanc, cent images seulement). Réseau à convolutions de 3 898 nombres, entraîné dans le navigateur sur 5 000 images de MNIST, 95 % sur 1 000 images jamais vues.
- [x] **Revoir la forme, la présentation et l’architecture du site pour un nombre de fiches qui grandit** (accueil, carte, menu, rangement par thèmes) : d’autres fiches s’ajouteront au fil des apprentissages, le site doit rester clair et facile à étendre. Fait : carte à deux niveaux (les territoires sur `/fiches`, les fiches d’un territoire sur `/carte/<territoire>`), points placés par calcul jusqu’à 24 fiches par thème, recherche sur tout Atlas, menu toujours déplié. Ajouter une fiche : une entrée dans `catalog.ts`, sa vignette, sa page et sa ligne dans `App.tsx`.
- [x] **Accueil : remplacer le deuxième graphique** (la courbe approchée par des polynômes) : une autre idée à proposer. Fait : « Descendez la montagne », deux vallées et une bille qu’on pose où l’on veut, la descente se recalcule depuis ce départ (le polynôme et son moteur sont retirés ; le compromis reste sur la fiche Biais et variance).
- [x] **Accueil : réagencer la page** pour qu’on voie dès l’arrivée ce qu’Atlas traite ; aujourd’hui les thèmes arrivent trop bas. Être innovant. Fait : un bandeau d’arrivée (titre, une phrase, le bouton vers les fiches), puis aussitôt la carte des huit territoires, visible en entier sur le premier écran d’un portable ; les deux modèles viennent ensuite, côte à côte. Sur téléphone, les territoires sont huit tuiles numérotées sur deux colonnes, toutes sur le premier écran. Le deuxième graphique est resté la courbe polynomiale, en attendant la montagne (voir plus bas).
- [x] **La montagne du gradient** : un relief (clin d’œil au nom Atlas) qu’on modifie à la main, un point qu’on promène dessus, et le vecteur gradient qui évolue, par exemple de couleur selon son intensité. Fait : la fiche `/montagne-du-gradient` (Réseaux), en trois parties (sentir la pente, descendre, sculpter le relief) : relief en cloches dont on déplace, creuse et élargit les sommets et les creux, bille qu’on glisse, flèche du gradient dont la longueur, l’épaisseur et la couleur disent la raideur, descente pas à pas, distinction sommet, col et creux ; trois défis (mauvais creux, pas trop grand, pas trop petit). Chaque geste a son équivalent au clavier (curseurs et boutons).
- [x] **Menu de côté** : pas forcément toujours ouvert (rangé sur le côté, ou une autre forme). Regarder ce qui existe, soigner le design et l’ergonomie. Fait : un rail étroit des huit territoires (132 px au lieu de 254), dont chacun ouvre une liste de ses fiches par-dessus la page ; une épingle qui redonne le menu complet (retenue d’une visite à l’autre) ; sur téléphone, le tiroir reste complet.
- [ ] Changer la façon dont les fiches sont faites : à discuter, les détails viendront.

## Pistes repérées en cours de route (à valider)

- [x] Sujets du cours pas encore couverts : autoencodeurs (session 6, partie E).
- [ ] Essayer le site sur un vrai téléphone, surtout le déplacement des points au doigt.
- [ ] Rendre les tableaux lisibles sur téléphone sans défilement horizontal.
- [ ] Décider du sort des six anciennes pages, accessibles seulement par leur adresse.
- [x] Mettre à jour `DESIGN.md`, qui décrivait un ancien design : réécrit pour la carte et le banc chaleureux.
- [x] Retirer les deux copies en double suivies par git, `web/src/lib/demos/tsne 2.ts` et `tsne.test 2.ts` : anciennes versions des fichiers t-SNE, entrées par erreur avec la fiche propagation avant, supprimées.
- [x] En thème clair, vérifier les légendes qui nomment un repère « blanc » alors qu’il suit la couleur du texte. Fait : régression logistique, t-SNE, UMAP et neurone seul parlent désormais d’« encre » (la couleur du texte), comme la vallée de la descente de gradient.
- [ ] Obtenir les mêmes chiffres sur toutes les machines : quelques petits entraînements dépendent du dernier chiffre de `Math.exp`, `log`, `cos` et `tanh`, qui varie d’un moteur à l’autre (« Deux fois plus de phrases », fiche attention : 4 phrases sur 100 en test local, 49 dans le navigateur de l’application).
- [ ] Lecteurs d’écran : les curseurs qui parcourent une liste de valeurs annoncent un numéro au lieu de la valeur affichée (par exemple ρ ou la taille du pas sur la fiche Optimiseurs).
- [ ] Graphiques à plusieurs courbes : les distinguer autrement que par la seule couleur.

## Méthodes à ajouter plus tard

Inventaire des 48 sujets de [mlvisualization.com/visualizations](https://www.mlvisualization.com/visualizations), relevé le 3 décembre 2026. Atlas en couvre déjà 19 avec une fiche, 9 en partie, et il en manque 20.

### Priorité : au programme du cours

- [x] Courbe ROC et AUC (cours, session 5) : fiche faite, 3 moments, 3 défis (seuil par défaut, AUC de 1,000, petit échantillon de test)
- [x] Précision, rappel et F1 : fiche faite, 3 moments, 3 défis (exactitude rassurante, rappel imposé, test rééquilibré). La fiche logistique et l'accueil disent désormais « Exactitude » ; les anciennes pages Arbres et Régression disent encore « Précision » pour l'exactitude.
- [x] Autoencodeurs (cours, session 6 ; absents du site d'inspiration) : fiche faite, 3 moments, 3 défis (sans activation, trop peu de points, goulot trop large).

### Absents d'Atlas

- [x] Boosting : AdaBoost, gradient boosting (et XGBoost) : fiche faite, 3 moments, 3 défis (trop d'arbres, coupes pour rien, étiquettes fausses). Absent des diapositives du cours, la fiche le dit.
- [x] k plus proches voisins : fiche faite, 3 moments, 3 défis (un seul voisin, des unités qui écrasent, mélanger le temps). Rangée dans le territoire « Classification ».
- [x] Bayes naïf : fiche faite, 3 moments, 3 défis (un mot jamais vu, douze fois le même indice, des classes rééquilibrées). Absent des diapositives du cours, la fiche le dit. Rangée dans le territoire « Classification ».
- [x] Machine à vecteurs de support et astuce du noyau : fiche faite, 3 moments, 3 défis (un client mal étiqueté, une île par client, les défauts ignorés). Le cours ne fait que la citer (séance 1), la fiche le dit. Nouveau territoire « Classification » sur la carte, avec les k plus proches voisins et Bayes naïf.
- [x] Classification : softmax et plusieurs classes : fiche faite, 3 moments, 3 défis (des certitudes de façade, la classe coincée au milieu, répondre à tout prix). Absent des diapositives du cours, la fiche le dit.
- [x] Non supervisé :
  - [x] Classification hiérarchique : fiche faite, 3 moments, 3 défis (le pont qui relie tout, des secteurs sur trois mois, les points isolés). Absente des diapositives du cours, la fiche le dit.
  - [x] DBSCAN : fiche faite, 3 moments, 3 défis (un rayon trop court, le bruit qui fait pont, des anomalies qui passent). Absent des diapositives du cours, la fiche le dit.
  - [x] t-SNE : fiche faite, 3 moments, 3 défis (des morceaux qui n’existent pas, arrêtée trop tôt, l’ordre perdu). Absent des diapositives du cours, la fiche le dit.
  - [x] UMAP : fiche faite, 3 moments, 3 défis (un graphe en miettes, des paquets tassés, des groupes mal rangés). Absent des diapositives du cours, la fiche le dit.
- [x] Réseaux :
  - [x] Perceptron : fiche faite, 3 moments, 3 défis (le dernier mot, le ou exclusif, au ras des points). Absent des diapositives du cours, la fiche le dit.
  - [x] Un neurone seul : fiche faite, 3 moments, 3 défis (sûr de lui à l’envers, le neurone éteint, coincé à l’origine). Au programme du cours (séance 5), les défis vont plus loin.
  - [x] Propagation avant : fiche faite, 3 moments, 3 défis (des couches pour rien, l’échelle oubliée, la sortie écrasée). Au programme du cours (séance 5), les défis vont plus loin.
  - [x] Convolution : fiche faite, 3 moments, 3 défis (la clarté trompeuse, passer à côté, la forme tournée). Le cours ne fait que la citer (séance 5), la fiche le dit.
  - [x] Réseaux convolutifs : fiche faite, 3 moments, 3 défis (appris à une seule place, la place effacée, le champ trop étroit). Le cours ne fait que les citer (séance 5), la fiche le dit.
- [x] Texte :
  - [x] Plongements de mots : fiche faite, 3 moments, 3 défis (la fenêtre qui déborde, la longueur trompe, trop à l’étroit). Le cours les annonce pour la séance 7 : écrite avant ses diapositives, à relire avec elles. Nouveau territoire « Texte » sur la carte.
  - [x] Attention et transformers : fiche faite, 3 moments, 3 défis (l’ordre perdu, lire l’avenir, un seul mot rafle tout). Le cours les annonce pour la séance 7 : écrite avant ses diapositives, à relire avec elles.
- [x] Encodage des variables catégorielles : fiche faite, 3 moments, 3 défis (un ordre inventé, un quartier jamais vu, la moyenne qui triche). Les K colonnes d’un secteur (séance 1, étape 3b), la case vide comme catégorie « aucune » et les catégories écrites en colonnes avant la régression logistique et le réseau (séances 4 et 5) sont au programme ; les numéros qui inventent un ordre, le piège des variables indicatrices, le quartier jamais vu, les catégories rares, la moyenne de la cible et les défis vont plus loin. Rangée dans le territoire « Fondations », après la mise à l’échelle.
- [x] Bases : qu'est-ce qu'un modèle : fiche faite, 3 moments, 3 défis (deux boutons qui se tiennent, pire que ne rien faire, loin des logements vus). L’apprentissage d’une règle à partir d’exemples, les modèles paramétriques ou non, la perte et le risque empirique (séance 1) et le modèle linéaire par moindres carrés (séance 2) sont au programme ; les boutons réglés à la main sur une carte des erreurs, les paramètres et les réglages posés sur un même exemple, la prédiction loin des cas vus, la réponse la plus simple comme point de comparaison et les défis vont plus loin. Rangée la première du territoire « Fondations », avant train / test.

### Abordés en partie, à développer

- [x] Optimiseurs : fiche faite, 3 moments, 3 défis (trop de momentum, Adam à pas comptés, le momentum dans le bruit). La descente par mini-lots est au programme (séance 5), qui ne cite Adam qu’en une phrase ; le momentum, les formules d’Adam, les comparaisons et les défis vont plus loin. Rangée dans le territoire « Réseaux », après la descente de gradient.
- [x] Fonctions de perte : fiche faite, 3 moments, 3 défis (un seul point emporte la droite, trop bien classés, faux et presque immobile). La perte et le risque empirique sont au programme (séance 1) ; la perte absolue, Huber, la marge, la charnière et les défis vont plus loin. Rangée dans le territoire « Fondations ».
- [x] Bagging : fiche faite, 3 moments, 3 défis (cent fois le même arbre, la droite moyennée cent fois, des mois tirés un par un). Le bootstrap, le bagging et ses deux mises en garde sont au programme (séance 4) ; la date du bagging, la mesure du biais et de la variance sur 200 échantillons, le tirage sans remise, la longueur des blocs et les défis vont plus loin. Rangée dans le territoire « Arbres », avant la forêt aléatoire.
- [x] Matrice de confusion : fiche faite, 3 moments, 3 défis (la matrice lue à l’envers, la case la plus foncée, le même seuil pour deux groupes). La matrice à deux classes, ses taux, le seuil et l'audit des deux groupes sont au programme (séances 2 et 5) ; la matrice à dix chiffres, le modèle des images moyennes, l'ordre d'affichage de scikit-learn, les clients simulés et les défis vont plus loin. Rangée dans le territoire « Régression », avant précision et rappel.
- [x] Mise à l'échelle des variables : fiche faite, 3 moments, 3 défis (un client écrase tous les autres, la pénalité dépend de l'unité, les nouveaux mesurés à leur propre aune). La standardisation, le rognage, les méthodes sensibles à l'échelle et la fuite d'information sont au programme (séances 1, 3, 5 et 6) ; la mise entre 0 et 1, les clients simulés, la comparaison de quatre méthodes, les nouveaux clients et les défis vont plus loin. Rangée dans le territoire « Fondations », après la validation croisée.
- [x] Frontières de décision, en comparant les modèles : fiche faite, 3 moments, 3 défis (une droite devant un disque, un escalier sur une diagonale, sûr de lui là où il n’a rien vu). Les modèles paramétriques ou non, la droite sur des colonnes transformées, les rectangles de l’arbre et son absence d’extrapolation sont au programme (séances 1, 2, 4 et 5) ; le SVM à noyau n’y est que cité ; les trois règles simulées, les comparaisons côte à côte, les colonnes tournées et les défis vont plus loin. Rangée dans le territoire « Classification », après Softmax.
- [x] Mélanges gaussiens et algorithme EM : fiche faite, 3 moments, 3 défis (un mauvais départ, trop de composantes, une composante qui s’effondre). L’estimation par EM du modèle à deux régimes et k-means sont au programme (séance 6) ; les mélanges à deux dimensions, les parts de chaque point, les trois formes de composantes, le choix du nombre de composantes par BIC, l’effondrement d’une composante, le plancher sous les variances et les défis vont plus loin. Rangée dans le territoire « Non supervisé », après k-means.
- [x] Fonctions d'activation : fiche faite, 3 moments, 3 défis (la sigmoïde en profondeur, la couche qui meurt, des poids trop timides). La sigmoïde, la ReLU et sa dérivée sont au programme (séance 5) ; la tanh, la ReLU à fuite, les pentes qui s’éteignent, la taille des poids de départ et les défis vont plus loin. Rangée dans le territoire « Réseaux », après le réseau de neurones.
- [x] Rétropropagation, pas à pas : fiche faite, 3 moments, 3 défis (la pente oubliée, corrigé trop tôt, les pentes qui s’accumulent). La règle de la chaîne, le retour de l’erreur et le neurone éteint sont au programme (séance 5) ; la vérification en bougeant les poids, le compte des multiplications, le coude de la ReLU en 0, zero_grad et les défis vont plus loin. Rangée dans le territoire « Réseaux », après la propagation avant.
