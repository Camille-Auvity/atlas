# Documentation technique d'Atlas

Ce document décrit, pour chaque fiche, les formules et algorithmes implémentés par le moteur : d'où ils viennent (cours ou référence), comment ils sont dérivés, et comment ils correspondent au code. Chaque section renvoie au fichier qui l'implémente — même convention que `docs/METHODOLOGIE.md` dans Argus/qplat.

---

## LASSO / Ridge

*Fichiers : `engine/regularization/ridge.py`, `engine/regularization/lasso.py`*

### 1. Objectif pénalisé : L2 (Ridge) vs L1 (LASSO)

On part de la régression linéaire par moindres carrés ordinaires (OLS), qui minimise l'erreur quadratique :

$$
\hat\beta_{OLS} = \arg\min_{\beta} \ \lVert y - X\beta \rVert_2^2
$$

Quand les features sont corrélées ou nombreuses, l'OLS surajuste : les coefficients explosent en variance. On ajoute une pénalité sur la taille des coefficients, ce qui crée un compromis biais/variance :

$$
\textbf{Ridge (pénalité L2)} \qquad \hat\beta_{ridge} = \arg\min_{\beta} \ \lVert y - X\beta \rVert_2^2 + \alpha \lVert \beta \rVert_2^2 = \arg\min_{\beta} \ \lVert y - X\beta \rVert_2^2 + \alpha \sum_j \beta_j^2
$$

$$
\textbf{LASSO (pénalité L1)} \qquad \hat\beta_{lasso} = \arg\min_{\beta} \ \lVert y - X\beta \rVert_2^2 + \alpha \lVert \beta \rVert_1 = \arg\min_{\beta} \ \lVert y - X\beta \rVert_2^2 + \alpha \sum_j |\beta_j|
$$

La différence géométrique entre les deux pénalités (boule L2 = cercle/sphère, boule L1 = losange/diamant) explique pourquoi LASSO peut mettre des coefficients **exactement à zéro** (sélection de variables) alors que Ridge les rétrécit sans jamais les annuler — c'est le schéma conceptuel de la fiche (élément 3 du gabarit, §6 du design pilote).

**Convention de centrage.** Les deux solveurs centrent `X` et `y` sur leurs moyennes avant de résoudre, puis récupèrent l'intercept depuis les moyennes non centrées (`intercept = y_mean - x_mean @ coef`). L'intercept n'est donc jamais pénalisé — c'est la convention par défaut de `sklearn.linear_model.Ridge`/`Lasso` (`fit_intercept=True`), reprise ici pour que les tests comparent des quantités identiques.

### 2. Ridge : solution fermée

La pénalité L2 est différentiable partout : on peut annuler le gradient de l'objectif directement, ce qui donne les équations normales pénalisées :

$$
\left(X_c^\top X_c + \alpha I\right)\beta = X_c^\top y_c
$$

où $X_c$, $y_c$ désignent les données centrées. `ridge.py` résout ce système linéaire avec `np.linalg.solve` — pas d'itération, pas d'approximation : c'est une résolution en une étape, à la différence de LASSO (§3). Avec $\alpha = 0$, on retrouve exactement l'OLS.

### 3. LASSO : descente de coordonnées et seuillage doux

La pénalité L1, $\sum_j |\beta_j|$, n'est pas différentiable en $\beta_j = 0$ : il n'existe pas de solution fermée pour l'ensemble du vecteur $\beta$. `lasso.py` minimise l'objectif **une coordonnée à la fois** : à chaque étape, on fixe tous les coefficients sauf $\beta_j$, et on résout pour $\beta_j$ seul — ce sous-problème, lui, a une solution fermée simple, dérivée du sous-gradient de la valeur absolue. Répéter ce balayage coordonnée par coordonnée jusqu'à convergence trouve l'optimum global, car l'objectif est convexe.

**Résidu partiel.** Pour la coordonnée $j$, on calcule le résidu comme si $\beta_j$ était nul :

$$
\rho_j = x_j^\top \big(y_c - X_c\beta + x_j \beta_j\big)
$$

(dans le code : on ajoute la contribution de la colonne $j$ au résidu courant avant de calculer $\rho_j$, puis on la retire à nouveau une fois le nouveau coefficient appliqué).

**Opérateur de seuillage doux**, qui ramène à zéro tout ce qui est en dessous du seuil :

$$
S(z, t) = \operatorname{sign}(z) \cdot \max\big(|z| - t,\ 0\big)
$$

**Mise à jour du coefficient** :

$$
\beta_j \leftarrow \frac{S(\rho_j,\ t)}{\lVert x_j \rVert_2^2}
$$

Le balayage s'arrête quand le plus grand changement de coefficient sur un passage complet descend sous `tol`, ou après `max_iter` passages.

**Détail du seuil `t`.** `sklearn.linear_model.Lasso` minimise l'objectif avec le terme d'erreur quadratique *moyenné* sur les échantillons : $\frac{1}{2n}\lVert y - X\beta \rVert_2^2 + \alpha \lVert \beta \rVert_1$. Pour reproduire exactement cette convention avec un résidu non moyenné, `lasso.py` utilise le seuil $t = \alpha \cdot n$ (où $n$ est `n_samples`), appliqué à la corrélation résidu/feature non moyennée $\rho_j$ — c'est le détail qui fait correspondre le solveur maison à `sklearn.Lasso` à tolérance numérique près (validé dans `engine/regularization/tests/test_lasso.py`).

### 4. Source

Cours *Quantitative Portfolio Management* (EDHEC) — `[préciser : numéro de slide/séance]`.

*(Camille : merci de compléter la référence exacte — slide ou séance du cours QPM où la pénalisation L1/L2 et ces formules sont présentées.)*

---
