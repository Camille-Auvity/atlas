# Atlas — Navigation multi-fiches & nouvelle identité visuelle (design doc)

## Intent & pourquoi

Le design actuel (univers "relevé hydrographique" : cartouche, rose des vents, isobaths) ne convient plus — Camille ne l'aime pas. Elle veut qu'Atlas devienne, structurellement, ce qu'Argus est déjà : un site à sidebar fixe listant les méthodes/modèles, chaque entrée ouvrant une page avec un petit cours, des visuels et des graphiques dynamiques. C'est aussi l'étape que PRODUCT.md annonçait déjà ("ce repo ne contient qu'une fiche pilote, destinée à être répétée pour d'autres modèles au fil des cours") — on la fait maintenant plutôt que plus tard.

## Goals

- Coquille de navigation façon Argus : sidebar persistante groupée par sections, zone de contenu à droite, routing côté client (react-router).
- Migrer la fiche Ridge/Lasso existante (moteur Pyodide inchangé) comme première entrée réelle de la sidebar.
- Ajouter 5 nouvelles fiches "cours léger", une par session de cours restante (S01, S02, S04, S05, S06), chacune avec : un texte pédagogique concis, les formules clés en KaTeX, un diagramme, et au moins une démo interactive **réellement calculée en TypeScript dans le navigateur** (pas de moteur Python requis pour ces 5-là).
- Nouvelle identité visuelle, propre à Atlas, pensée pour un site de référence multi-pages à sidebar — distincte à la fois de l'ancien univers hydrographique (rejeté) et de l'identité visuelle d'Argus (motif ocelli, palette), comme l'exige déjà PRODUCT.md.

## Non-goals / anti-goals

- Pas de moteur Python validé (Pyodide + comparaison scikit-learn) pour les 5 nouveaux thèmes maintenant — reporté explicitement (choix de Camille parmi 3 options proposées).
- Pas de fiche "Texte & LLMs en finance" — aucun support de cours n'existe encore pour ce thème.
- Pas de backend, pas de recherche, pas d'auth.
- Ne pas reprendre l'identité visuelle d'Argus — seul le patron structurel (sidebar + contenu) est partagé.

## Contraintes

- 100% client-side, déploiement statique GitHub Pages, aucun backend (inchangé).
- Français partout dans l'UI.
- Principe produit n°1 : ne jamais simuler un calcul. Les démos des fiches légères doivent être de vrais calculs TypeScript exécutés en direct (k-means réel, descente de gradient réelle, etc.), pas des animations préenregistrées.
- La fiche Ridge/Lasso (moteur, tests, contenu) n'est pas réécrite — seulement déplacée dans la nouvelle coquille.

## Approches considérées

1. **Coquille + cours légers partout (choisi)** — livre toute la structure de navigation et un vrai contenu pédagogique sur les 6 thèmes rapidement ; reporte le travail le plus lourd (moteurs Python validés) à des itérations futures.
2. Coquille + une fiche de preuve supplémentaire au niveau Ridge/Lasso — plus rigoureux sur un thème de plus, mais laisse 4 thèmes non construits ce tour-ci.
3. Tout au niveau Ridge/Lasso pour les 6 thèmes — rigueur maximale partout, mais plusieurs semaines de travail ; non retenu maintenant.

Camille a choisi l'option 1 via une question à choix multiples.

## Comment c'est construit

- Ajout de `react-router-dom`. Nouveau `web/src/components/Layout.tsx` (sidebar + zone de contenu), `web/src/lib/nav.ts` (données de navigation), une page par fiche sous `web/src/pages/`.
- Sections de la sidebar, dans l'ordre du cours :
  - **Fondations** → Pipeline ML (S01)
  - **Régression** → Régression linéaire & logistique (S02), Ridge & Lasso (S03, existant — migré)
  - **Arbres** → Arbres de décision & forêts aléatoires (S04)
  - **Réseaux** → Descente de gradient & réseaux de neurones (S05)
  - **Non supervisé** → PCA, k-means & détection de régimes (S06)
- Patron commun des fiches légères : Cours (texte + KaTeX) → Diagramme → Démo interactive (calcul TS réel, un contrôle que le visiteur manipule) → Pour aller plus loin (source : "Introduction to Machine Learning, Session N").
- Identité visuelle : nouvelle passe de design via le skill impeccable (mode redesign — l'univers hydrographique actuel sert de preuve/anti-référence), produisant un nouveau DESIGN.md adapté à une appli multi-pages à sidebar persistante. La fiche Ridge/Lasso migrée n'échappe pas à cette passe : "moteur, tests, contenu" (le moteur Python/Pyodide, la suite de tests, le texte de cours et les formules) reste intact, mais la couche de présentation actuelle (`Cartouche`, `CompassToggle`, `LegendBox`, les classes `chart-plate`/hydrographiques) est reconstruite sous le nouveau système visuel comme les 5 autres fiches — elle ne doit pas survivre, puisque c'est elle que Camille rejette. (Vérifié : `LassoRidge.test.tsx` fait ses assertions par texte/role, pas par nom de classe, donc ce restyle ne casse pas les tests existants.)
- Déploiement GitHub Pages multi-routes : contrairement à Argus (qui n'a pas de fallback SPA et 404 sur un lien direct), Atlas ajoute un `404.html` de fallback (copie d'`index.html` au build) pour que les liens profonds vers une fiche précise et les rechargements de page fonctionnent — cohérent avec le positionnement "dictionnaire" dans lequel on partage l'entrée d'une méthode précise.
- PRODUCT.md mis à jour : Product Purpose/Operating Context notent que le site est désormais multi-fiches avec coquille de nav persistante, et distinguent "fiche complète" (Ridge/Lasso) vs "fiche cours léger" (les 5 autres).

## Précision sur le périmètre de la fiche S06

`S06_IML.pdf` couvre en réalité 5 parties : (A) apprentissage sans cible, (B) **PCA sur la courbe des taux**, (C) k-means sur des industries, (D) détection de régimes sur les rendements de marché, (E) autoencodeurs (PCA non linéaire), (F) discussion LLM. La fiche "cours léger" couvre A à D (apprentissage non supervisé, PCA, k-means, régimes) avec deux démos réelles (une PCA, une k-means) et la détection de régimes comme fil pédagogique qui relie les deux. Les autoencodeurs et la discussion LLM sont explicitement hors périmètre pour cette passe (pas de fiche "Texte & LLMs" non plus, cf. Non-goals) — à ne pas backfiller sans nouvelle décision.

## Ce qui reste à l'exécutant

- Le texte exact de chaque fiche légère (à partir des slides des sessions S01/S02/S04/S05/S06 + connaissances ML générales).
- Les choix visuels précis (couleurs/typo) dans le cadre de la passe impeccable.
- La forme exacte de la démo interactive de chaque thème (ex. descente de gradient : marche interactive sur une surface de perte 2D ; k-means : clustering en direct avec points cliquables ; PCA : projection 2D animée) — à choisir pour qu'elle soit réellement calculée et fidèle au principe "manipuler, pas seulement lire".
