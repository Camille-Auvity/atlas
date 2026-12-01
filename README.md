# Atlas — pilote LASSO / Ridge

Atlas est un dictionnaire vivant des modèles, méthodes et outils de ML : une fiche
par modèle (ou groupe de modèles étroitement liés), où l'on comprend en
manipulant — un paramètre ou une donnée bouge, l'effet se voit en direct sur un
vrai calcul, pas une animation.

Ce dépôt couvre le pilote : une fiche complète sur **LASSO / Ridge**, pour
valider le gabarit (cours, implémentation, schéma, exemple dynamique,
test sur données réelles) avant de généraliser à d'autres thèmes. Voir
[`docs/2026-12-01-atlas-pilot-design.md`](docs/2026-12-01-atlas-pilot-design.md)
pour le design complet du pilote.

## Structure

```
engine/regularization/   # moteur Python pur (numpy) : solveurs Ridge/LASSO
engine/regularization/tests/   # tests pytest, comparés à scikit-learn
web/                      # app Vite + React + TypeScript (la fiche)
docs/                     # design, plan, méthodologie
```

Aucun backend : le moteur Python tourne dans le navigateur via Pyodide
(chargé uniquement avec numpy), en dev comme en "prod" (pas de déploiement
prévu pour ce pilote — voir le design doc §5).

## Moteur Python

```bash
pip install -r requirements.txt
pytest
```

## App web

⚠️ Avant `npm run dev`/`npm run build`, générer les deux artefacts dont
dépend l'app web — ils sont ignorés par git (`.gitignore`) et ne sont donc
**pas** présents sur un clone frais :

```bash
# depuis la racine du dépôt
python scripts/bundle_engine.py    # produit web/public/engine/regularization.zip
python scripts/export_diabetes.py  # produit web/public/data/diabetes.csv
```

Sans ces deux fichiers, l'app affiche une erreur explicite (plutôt qu'un
échec silencieux ou un message cryptique) demandant de lancer ces scripts.

```bash
cd web
npm install
npm run dev      # serveur de dev avec hot reload
npm run build    # build de production
npm run test -- --run   # tests vitest
```
