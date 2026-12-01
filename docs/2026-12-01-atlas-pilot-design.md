# Atlas — design du pilote (fiche LASSO / Ridge)

Statut : à valider avec Camille avant tout code.

## 1. Intention

Atlas est un dictionnaire vivant des modèles, méthodes et outils de ML : pas un outil de travail (comme Argus/qplat, utilisé pour pricer), mais une encyclopédie personnelle pour condenser ce qu'on apprend en cours/projets et pouvoir y repiocher plus tard sans tout redécouvrir.

Le cœur du produit : comprendre un modèle **en le manipulant**, pas en le lisant — on bouge un paramètre ou une donnée, on voit l'effet en direct sur un vrai calcul (pas une animation simulée).

Avant de généraliser à d'autres thèmes, ce document couvre uniquement le **pilote** : une fiche complète sur **LASSO / Ridge** (vu en Quantitative Portfolio Management), pour valider que le gabarit à 5 éléments tient la route.

## 2. Objectifs / non-objectifs / anti-objectifs

**Objectifs du pilote**
- Une fiche LASSO/Ridge avec les 5 éléments (cours, implémentation, schéma, exemple dynamique synthétique, test sur données réelles/importées), tous réellement fonctionnels.
- Un gabarit de fiche (structure de dossier, conventions moteur/web) réutilisable tel quel pour les thèmes suivants.
- Une infra technique validée et la plus simple possible (voir §5) — pas de dette à rattraper quand on généralisera.

**Non-objectifs (pas pour ce pilote)**
- Pas de design system finalisé (palette, identité visuelle "carte/exploration") — ça viendra dans une passe de design dédiée une fois le pilote validé, comme pour Argus (brief §4).
- Pas de couverture d'autres thèmes (Intro to ML, outils stochastiques, papier ML for Finance...) — généralisation après coup.
- Pas de backend "métier" (pas de données de marché live, pas d'appel à Claude en continu) : Atlas n'a pas besoin de ça.

**Anti-objectifs (ce qui ferait échouer le pilote même si "ça marche")**
- Une fiche où l'implémentation est une boîte noire (`sklearn.fit()` et c'est tout) — interdit par le brief, et ça tue l'intérêt pédagogique.
- Un exemple "dynamique" qui est en fait une animation préenregistrée plutôt qu'un vrai calcul relancé à chaque changement de paramètre.
- Une fiche qui invente son propre style web plutôt que de poser des conventions réutilisables.

## 3. Contraintes

- Réutiliser l'infra Argus/qplat (confirmé par Camille) : moteur Python pur, Pyodide pour l'exécution client, React + TypeScript, graphiques, formules en KaTeX. Argus/qplat se trouve dans ce même dossier Edhec, sous `Projet Perso Quant/` (voir en particulier `web/src/engine/` pour le worker Pyodide et `docs/METHODOLOGIE.md`/`DESIGN.md` pour les conventions à reprendre).
- Chaque module moteur doit être testé contre une référence connue (ici : scikit-learn, sur les mêmes données).
- Note de méthodologie citant la source exacte (cours QPM — slides/formules) comme `docs/METHODOLOGIE.md` dans Argus.
- Dépôt GitHub **privé**.

## 4. Approches envisagées

- **Repartir de zéro, stack libre** (ex. tout en Observable/D3 notebook, ou tout en Streamlit) — écarté : Streamlit veut un serveur Python qui tourne en continu, incompatible avec "pas de serveur" et avec l'hébergement statique GitHub Pages ; un notebook Observable casse l'objectif d'un vrai moteur Python testé.
- **Reprendre l'infra Argus telle quelle, backend compris (FastAPI + mode local + mode statique Pyodide)** — c'est ce que propose le brief, mais Argus a ce double mode (serveur local réactif + export statique) parce qu'il doit rafraîchir des données de marché et appeler Claude pour le sentiment. Atlas n'a aucune donnée live à rafraîchir : ce double mode serait de la complexité sans bénéfice.
- **Reprendre l'infra Argus en gardant uniquement la partie qui a résolu le problème dur (Pyodide dans le navigateur, React/TS, ECharts, KaTeX), sans FastAPI ni mode serveur** — retenu (voir §5). On garde les conventions (moteur pur testé, `docs/METHODOLOGIE.md`, une page par fiche) mais on simplifie l'exécution : un seul mode, toujours client-side.

## 5. Décisions arrêtées

- **Pas de FastAPI, pas de mode "serveur local".** Atlas tourne exclusivement dans le navigateur via Pyodide, en dev comme en prod (GitHub Pages). Le moteur Python est un package testé en local avec `pytest`, puis chargé par le worker Pyodide côté web — même mécanisme que `web/src/engine/` dans Argus, sans la partie FastAPI/`api/browser.py`.
- **Dev workflow** : Vite pour le web (hot reload), `pytest` pour le moteur. Pas d'équivalent `run.py --dev` à deux process puisqu'il n'y a pas d'API à servir.
- **Structure de dossier** (gabarit, à répéter pour chaque futur thème) :
  ```
  engine/<theme>/<modele>.py        # un module par modèle (ex. lasso.py, ridge.py)
  engine/<theme>/tests/test_*.py    # comparaison contre sklearn (ou référence du cours)
  web/src/pages/<Fiche>.tsx         # la fiche (5 éléments) — une page par fiche, pas par modèle
  web/src/engine/                   # worker Pyodide (repris d'Argus)
  docs/METHODOLOGIE.md              # une entrée par fiche, citant la source exacte
  ```
  **Une fiche ≠ un modèle.** Le moteur a un module par modèle (`lasso.py`, `ridge.py`), mais la fiche visible dans l'interface est l'unité pédagogique du brief, et une fiche peut regrouper plusieurs modèles étroitement liés quand ils se comprennent par comparaison — c'est le cas ici : LASSO et Ridge sont enseignés ensemble, et voir L1 et L2 réagir différemment au *même* curseur λ sur les *mêmes* données est le point pédagogique central (pas une fiche puis l'autre, séparément). Le pilote est donc **une seule page `LassoRidge.tsx`**, avec les deux modèles sélectionnables (toggle L1/L2) sur les mêmes graphiques. Ce sera l'exception documentée du gabarit : par défaut une fiche = un modèle, sauf quand la comparaison directe est le cœur du sujet (ça arrivera encore, ex. Bagging vs Boosting).
- **Deux méthodes numériques distinctes, pas une seule** : Ridge a une solution analytique (équations normales, `β = (XᵀX + αI)⁻¹Xᵀy` — juste `numpy.linalg.solve`) ; LASSO n'en a pas (la pénalité L1 n'est pas différentiable en 0), d'où la descente de coordonnées avec seuillage doux. On implémente les deux, chacun validé contre sa référence `sklearn` correspondante (`Ridge`, `Lasso`). Ça donne aussi un deuxième angle pédagogique pour l'élément "cours" : pourquoi Ridge se résout en une étape alors que LASSO doit itérer.
- **Pyodide ne charge que numpy** (pas scipy, pas scikit-learn côté navigateur) : les deux solveurs sont écrits en numpy pur, donc le bundle client reste léger — scikit-learn ne sert que côté `pytest`, en local, pour valider.
- **Données du pilote** :
  - Synthétique : génération maison (numpy) de données de régression linéaire à features corrélées, coefficients connus — pour montrer LASSO qui annule certains coefficients et Ridge qui les rétrécit sans les annuler, en bougeant λ/α en direct.
  - "Test sur données réelles" : jeu fourni par défaut (`diabetes` de scikit-learn — petit, propre, domaine public, régression), exporté une fois en CSV statique (`web/public/data/diabetes.csv`, via un petit script, généré en local où scikit-learn est disponible) plutôt que chargé dynamiquement — pas besoin de scikit-learn dans Pyodide juste pour lire un jeu de données fixe. S'ajoute l'import CSV par l'utilisatrice pour ses propres données, lu directement en JS/Pyodide.
  - Référence de validation : LASSO (descente de coordonnées) comparé à `sklearn.linear_model.Lasso`, Ridge (équations normales) comparé à `sklearn.linear_model.Ridge`, sur les mêmes données, tolérance numérique définie dans le test.
- **Dépôt** : nouveau repo GitHub privé, séparé d'Argus (pas un fork, pas un sous-dossier).
- **Pas de déploiement GitHub Pages pour le pilote.** "Infra validée" (§2) veut dire : tourne correctement en dev local (Vite + Pyodide). La mise en ligne statique (et les éventuels pièges Pyodide propres à l'hébergement statique — CORS, type MIME du `.wasm`) est une tâche de la phase de généralisation, pas du pilote.

## 6. Ce que couvre la fiche LASSO/Ridge (concret)

1. **Cours** — pénalisation L1 vs L2, formulation, lien avec le compromis biais/variance ; *et* pourquoi les deux se résolvent différemment (Ridge : équations normales en une étape ; LASSO : pas de solution fermée, d'où la descente de coordonnées) ; source citée (slides QPM).
2. **Implémentation** — les deux solveurs from scratch (numpy pur), lisibles, commentés sur le *pourquoi* (ex. pourquoi l'opérateur de seuillage doux pour L1, pourquoi une simple résolution linéaire suffit pour Ridge), pas juste un appel `sklearn.fit()`.
3. **Schéma** — diagramme **statique et conceptuel**, indépendant des données : la vue géométrique classique du "losange" (contrainte L1) vs "cercle" (contrainte L2) qui explique *pourquoi* L1 produit des coefficients exactement nuls et L2 non. Distinct de l'élément 4 (qui est piloté par de vraies données et change avec le curseur).
4. **Exemple dynamique** — curseur λ/α sur données synthétiques, avec un toggle LASSO/Ridge : on voit les coefficients bouger en direct sur le *même* graphique coefficients-vs-λ (et, pour LASSO, certains tomber à zéro, pas pour Ridge) + la courbe d'erreur. C'est un vrai calcul relancé à chaque mouvement du curseur, pas une animation.
5. **Test sur données réelles** — même toggle LASSO/Ridge, relancé sur `diabetes` (CSV statique) ou un CSV importé ; mêmes graphiques (coefficients, erreur) mais sur des données réelles.

## 7. Ce qui reste au constructeur (détails d'implémentation)

- Nom exact des composants React, découpage fichier par fichier au-delà de la page principale.
- Choix précis de la librairie de graphes pour le "chemin de régularisation" (ECharts suffit probablement, à confirmer en codant).
- Mise en page exacte de la fiche (ordre visuel des 5 blocs) — en respectant un style minimal cohérent, sans design system définitif (reporté, voir §2).
- Paramètres par défaut du jeu de données synthétique (nombre de features, bruit, corrélation) — à choisir pour que l'effet LASSO soit visuellement clair.
