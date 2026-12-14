# 6.1 Vérification continue (CI GitHub Actions)

Rédacteur : Moh · Issue #23 (partie 6 du rapport, section CI) · Mise en place : issues #1 et #20

> La comparaison des scans avant / après (ESLint, Semgrep, ZAP) est présentée par Kelly en section 6.2.

À chaque envoi de code (`push`) et à chaque Pull Request vers `develop` ou `main`, GitHub Actions lance automatiquement les vérifications du fichier `.github/workflows/securite.yml`. **Une Pull Request n'est fusionnée que si toutes les étapes sont vertes.**

| Étape | Commande | Ce qu'elle bloque |
| --- | --- | --- |
| Tests | `npm test` | Toute correction qui casse un test de sécurité (SEC-01, SEC-03…) ou une fonction existante |
| Analyse statique | `npm run lint` (ESLint + eslint-plugin-security) | Code JavaScript dangereux (expressions régulières vulnérables, `eval`, accès objet non sûr…) |
| Dépendances de production | `npm audit --omit=dev --audit-level=low` | **Toute** faille connue dans un paquet livré au commerçant |
| Toutes les dépendances | `npm audit --audit-level=high` | Faille élevée ou critique, même dans les outils de développement |

## 6.1.1 Rendre l'audit des dépendances bloquant (issue #20)

Pendant le développement de la v1, l'étape `npm audit` était en `continue-on-error` : elle signalait les failles sans arrêter la CI. Pour la v2, elle est devenue bloquante. Il a d'abord fallu corriger les dépendances :

| | Total | Élevée | Modérée | Dépendances de production |
| --- | --- | --- | --- | --- |
| Avant | 20 | 1 (`tar`) | 19 | 1 faille élevée |
| Après | 19 | 0 | 19 | **0 faille** |

- **`tar`** (faille élevée) est utilisé par `sqlite3` pour installer son module natif. Plusieurs failles connues permettaient, avec une archive piégée, d'écrire des fichiers hors du dossier prévu. La correction force la version 8 via `overrides` dans `package.json`. Les 68 tests restent verts.
- **Les 19 failles modérées restantes** concernent uniquement Jest et nodemon, des outils de test et de développement. Ils ne servent pas à faire tourner l'application et ne sont pas installés sur le PC du commerçant (`npm install --omit=dev`). Nous utilisons déjà leurs dernières versions, et npm ne propose pas de correction compatible : c'est pour cette raison que le seuil est `high` pour cette deuxième étape.

Preuves : [`npm-audit-avant.txt`](../audit/rapports-outils/npm-audit-avant.txt) et [`npm-audit-apres.txt`](../audit/rapports-outils/npm-audit-apres.txt).

## 6.1.2 Ce que la CI garantit

- Une faille corrigée **ne peut pas revenir** sans que la CI devienne rouge : les tests SEC-01 et SEC-03 tournent à chaque envoi.
- Un paquet vulnérable ajouté par erreur est **refusé** avant d'atteindre `develop`.
- L'historique des exécutions (onglet *Actions* du dépôt) montre les tests en rouge sur les commits « test rouge », puis en vert après chaque correction.
