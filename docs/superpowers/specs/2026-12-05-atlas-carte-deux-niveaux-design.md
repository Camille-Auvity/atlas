# Atlas — La carte à deux niveaux (document de conception)

Statut : à valider. « (votre choix) » : décidé en conversation. Tout le reste est proposé et peut être corrigé.

## Intention

Les fiches continueront de s'ajouter au fil des apprentissages (35 aujourd'hui, dimensionnement prévu : une centaine). Le site doit rester clair et une nouvelle fiche doit s'ajouter sans effort. L'usage qui passe en premier : **explorer la carte** (votre choix).

Constats sur le site actuel :

- La carte unique se remplit : « Réseaux » et « Non supervisé » (8 fiches) sont déjà serrés.
- Chaque point y est placé à la main (`SPOTS` dans `web/src/lib/territory.ts`) ; ajouter une fiche oblige à déplacer ses voisines.
- À 1440 × 900, la carte atteint le bas de l'écran et l'aperçu de la fiche survolée tombe dessous.
- Le nombre « 35 » est recopié dans trois fichiers de tests et dans `PRODUCT.md`.

## Objectifs

1. Une carte à deux niveaux : les territoires, puis les fiches d'un territoire (votre choix).
2. Les fiches sont placées par calcul à partir du catalogue.
3. Carte et aperçu visibles ensemble, sans défiler, à 1440 × 900.
4. Toute fiche reste accessible depuis `/fiches` en deux clics au plus, à la souris, au doigt et au clavier.
5. Ajouter une fiche ne demande plus ni position sur la carte, ni adresse à recopier, ni nombre à mettre à jour.
6. Un menu de gauche toujours déplié, où toutes les fiches se lisent (votre idée).

## Hors du périmètre

- Pas de carte qu'on glisse et agrandit librement.
- Pas de parcours d'apprentissage nouveaux.
- Le contenu et la mise en page des fiches ne changent pas (sauf leur en-tête, décrit plus bas).
- Les six anciennes pages restent telles quelles.
- Aucun serveur, aucune dépendance nouvelle.

Échec, même si tout fonctionne : une carte qui devient une simple liste de boutons et perd ce qui fait Atlas (courbes de niveau, tracé pointillé, anneaux de niveau).

## Approches envisagées

| Approche | Principe | Gain | Revers |
|---|---|---|---|
| **A. Deux niveaux (votre choix)** | Territoires, puis un territoire agrandi | Vue d'ensemble lisible quand les fiches s'ajoutent ; clavier et téléphone simples | Un clic de plus ; tous les noms ne sont plus visibles d'un coup |
| B. Zoom continu | Une carte qu'on glisse et agrandit | La sensation la plus proche d'une carte | Gêne le défilement au doigt ; clavier difficile ; beaucoup de code |
| C. Grande carte | Une carte qui s'allonge | La plus simple | À 100 fiches, plusieurs écrans ; plus de vue d'ensemble |

## Niveau 1 : les territoires (`/fiches`)

- Le même cadre qu'aujourd'hui (1000 × 560). Chaque territoire garde sa place, choisie à la main : ce sont les repères. Ajouter un thème reste une entrée écrite à la main.
- La taille d'un territoire croît avec son nombre de fiches, jusqu'à un maximum propre à chacun, tel que deux territoires ne se chevauchent jamais.
- Un territoire montre son nom, son nombre de fiches, et un point par fiche (couleur du thème, anneaux de niveau), sans les noms. Ses points sont la miniature de leur disposition au niveau 2.
- Le tracé pointillé relie les territoires dans l'ordre du catalogue.
- Le territoire entier est un seul lien vers le niveau 2.
- Au survol ou au focus, l'aperçu donne le nom du territoire, son nombre de fiches et **la liste de ses fiches, chacune cliquable** (accès direct en un clic). Il reste affiché quand le pointeur quitte le territoire. Cette liste s'atteint aussi au clavier (le moyen est laissé à la réalisation).

## Niveau 2 : un territoire (`/carte/<territoire>`)

- Adresses : `/carte/fondations`, `regression`, `penalisation`, `arbres`, `classification`, `reseaux`, `non-supervise`, `texte`. Chacune s'ouvre directement et se partage. Une adresse inconnue renvoie à `/fiches`.
- Le territoire remplit le cadre. Ses fiches sont des points nommés, avec leurs anneaux, reliés par le tracé dans l'ordre du catalogue.
- Placement calculé et toujours identique pour un même catalogue. Les noms longs passent à la ligne ; aucun nom n'en recouvre un autre ni un point.
- Capacité garantie : **24 fiches par territoire** (calculé sur les noms actuels avec des noms de 120 unités de large au plus par ligne ; aujourd'hui le plus grand territoire en a 8). Au-delà, un test échoue et dit qu'il faut diviser le thème.
- Survol ou focus d'un point : l'aperçu actuel (vignette, phrase, niveau, « Ouvrir la fiche »). Un clic sur le point ouvre la fiche.
- Retour « Tous les territoires », et un passage au territoire précédent et suivant du tracé.
- À l'arrivée, une apparition brève du territoire (moins de 0,3 s), supprimée si le mouvement réduit est demandé.

## Recherche et filtres

- La recherche porte toujours sur tout Atlas, **tous thèmes et tous niveaux**, même quand un niveau est filtré : taper un nom le trouve à coup sûr.
- Dès qu'on tape, la liste des fiches trouvées apparaît sous le champ, chacune cliquable et avec son niveau, avec leur nombre, ou un message quand rien ne correspond. **La recherche n'estompe rien sur la carte** et ne change pas les nombres des territoires. Sur écran étroit, la même liste s'affiche sous le champ.
- Les boutons de filtre par thème disparaissent : les territoires jouent ce rôle.
- Le filtre par niveau reste, aux deux niveaux, et agit seul sur la carte : les points écartés s'estompent et les nombres comptent les fiches retenues. Sur écran étroit, il retire les fiches des listes.
- Recherche et niveau sont conservés d'un niveau à l'autre et au retour arrière (dans l'adresse).

## Ailleurs sur le site

- **Accueil :** se termine par la carte du niveau 1 ; la phrase sous le titre ne demande plus de « suivre le tracé » point par point.
- **En-tête d'une fiche :** la miniature reprend la disposition calculée de son territoire ; le nom du thème dans le fil d'Ariane devient un lien vers `/carte/<territoire>` ; « avant » et « après » ne changent pas.
- **Menu de gauche, toujours déplié** (votre idée) : plus de thèmes à ouvrir, toutes les fiches sont listées sous leur thème.
  - Le titre d'un thème n'est plus un bouton mais un lien vers `/carte/<territoire>`.
  - Il reste collé en haut du menu pendant qu'on fait défiler ses fiches.
  - À l'ouverture d'une fiche, le menu défile de lui-même pour la montrer, sans faire bouger la page.
  - Lignes plus serrées à la souris ; sur téléphone, le tiroir garde des lignes assez hautes pour le doigt.
  - Mesuré aujourd'hui, tout déplié, à 1440 × 900 : 1 661 px de menu pour 870 visibles, 16 fiches sur 35 sans défiler. À une centaine de fiches, compter environ quatre écrans (estimation) : le menu sert à voir et à parcourir, la recherche et la carte à retrouver.
- **Écran étroit (1100 px ou moins, seuil actuel) :** pas de carte dessinée. Niveau 1 : une carte de visite par territoire (petit symbole de courbes, nom, nombre de fiches), reliées par le pointillé. Niveau 2 : la liste actuelle (`RouteList`), limitée à ce territoire. L'accueil montre le niveau 1 à la place de la liste de tous les noms.

## Ajouter une fiche, après ce changement

1. Une entrée dans le catalogue (`catalog.ts`).
2. Sa vignette (`Thumb.tsx`).
3. Sa page, et sa ligne dans la table des routes (`App.tsx`).

La liste des adresses (`paths.ts`) se déduit du catalogue ; un test refuse une adresse sans page. La position sur la carte se calcule. Les tests tirent les nombres du catalogue. `PRODUCT.md` ne cite plus de nombre de fiches.

## Contraintes

- Entièrement dans le navigateur, déploiement statique GitHub Pages ; chaque adresse a son fichier HTML à la construction (`pageFiles.ts`).
- Français, vouvoiement.
- Direction visuelle de `DESIGN.md` conservée ; thèmes sombre et clair.
- Développement piloté par les tests.

## Réussite

- Tests : placement sans recouvrement pour 1 à 24 fiches ; aucun chevauchement de territoires au niveau 1, y compris à 24 fiches partout ; chaque fiche atteignable depuis `/fiches` ; chaque adresse a une page.
- Vérification dans le navigateur à 1440 × 900, 1101 px (la carte la plus petite), 1100 px (écran étroit) et 375 px, sombre et clair, au clavier ; la fiche ouverte est visible dans le menu.
- `DESIGN.md`, `PRODUCT.md` et `A-FAIRE.md` à jour.

## Laissé à la réalisation

Algorithme de placement, découpage des composants, emplacement exact de l'aperçu (dans le respect de l'objectif 3), formes et tailles des territoires, texte exact des libellés.
