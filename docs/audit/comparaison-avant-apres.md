# Comparaison avant / après — v1 et v2

Issues #11 (scans) et #21 (nouveau scan de la v2) · Toutes les sorties brutes sont dans [`rapports-outils/`](rapports-outils/).

**Résultat :** les trois failles notées sont trouvées par les attaques et par les règles Semgrep sur la v1, et plus aucune ne passe sur la v2. Les dépendances livrées au commerçant passent de 1 faille élevée à 0.

| Version | Référence |
| --- | --- |
| v1 | tag `v1-vulnerable`, commit `d32a613` |
| v2 | tag `v2-securisee` (commit `8bab33f`) et `develop` avec le tableau de bord |

## 1. Attaques (tests dynamiques)

| Faille | Attaque | v1 | v2 | Preuve |
| --- | --- | --- | --- | --- |
| SEC-01 | Lire la table `utilisateurs` | `admin123`, `gerant123`, `caisse123` en clair | Hash bcrypt `$2b$10$…` | [v1](rapports-outils/attaques-sec01-sec02-v1.txt) · [v2](rapports-outils/attaques-sec01-sec02-v2.txt) |
| SEC-01 | Dictionnaire de 16 mots de passe sur l'admin | Trouvé au 16e essai en 229 ms | Bloqué au 6e essai (429), même le bon mot de passe est refusé | idem |
| SEC-01 | 500 essais de suite | Acceptés (~114 essais/s), aucun blocage | Bloqué après 5 | idem |
| SEC-02 | Caissier : `POST /produits/1/prix` | 302, prix 17 500 → 1 000 FCFA | 403, prix inchangé | idem |
| SEC-02 | Caissier : `/ventes/1` et `/factures/1` du gérant | 200, facture PDF téléchargée | 403 | idem |
| SEC-02 | Caissier : `POST /ventes/1/supprimer` | 302, vente effacée | 403, vente conservée | idem |
| SEC-03 | Recherche `zzz' OR 1=1--` | Les 6 produits | « Aucun produit » | [sec-03.md](sec-03.md) |
| SEC-03 | Recherche avec `UNION` | Téléphones et mots de passe affichés | « Aucun produit » | idem |
| SEC-03 | sqlmap (`--technique=BU`) | 2 techniques d'injection, table `utilisateurs` extraite | « not injectable » | [v1](rapports-outils/sqlmap-sec03-v1.txt) · [v2](rapports-outils/sqlmap-sec03-v2.txt) |

## 2. Analyse statique et dépendances

| Outil | Ce qu'il cherche | v1 | v2 | Preuve |
| --- | --- | --- | --- | --- |
| Semgrep 1.189 (règles du projet) | Injection SQL par suivi de la donnée, mot de passe comparé en clair, `requireRole` vide, secret dans le code | **4 alertes** (SEC-01, SEC-02, SEC-03, secret) | **0** | [v1](rapports-outils/semgrep-v1.txt) · [v2](rapports-outils/semgrep-v2.txt) · [règles](semgrep-gestcom.yml) |
| ESLint + eslint-plugin-security | Code JavaScript dangereux (règles génériques) | 0 | 0 | [eslint-v1-v2.txt](rapports-outils/eslint-v1-v2.txt) |
| npm audit (production) | Paquets livrés au commerçant | 1 élevée (`tar`) | **0** | [avant](rapports-outils/npm-audit-avant.txt) · [après](rapports-outils/npm-audit-apres.txt) |
| npm audit (tout) | Y compris les outils de test | 20 (1 élevée, 19 modérées) | 19 modérées (Jest, nodemon) | idem |
| gitleaks 8.24 | Secrets dans l'historique Git (28 commits) | Aucun | Aucun | [gitleaks.txt](rapports-outils/gitleaks.txt) |
| Tests Jest | Tests fonctionnels + 16 tests d'attaque | Tests SEC rouges (2 + 6 + 4 échecs) | **109 tests verts** | [preuves](../preuves-tests/README.md) |

## 3. Ce que montre la comparaison

- **Les outils génériques ne suffisent pas.** ESLint et gitleaks ne signalent aucune des trois failles. SEC-01 et SEC-02 sont des défauts de logique (ce qui est stocké, qui a le droit de faire quoi), invisibles pour une règle de syntaxe. ESLint n'a pas de règle pour les requêtes SQL. Les failles ont été trouvées par **la revue de code et les attaques**, puis confirmées par des **règles Semgrep écrites pour le projet**.
- **Un faux positif corrigé.** La première version de la règle d'injection signalait `MESSAGES.get(req.query.ok)`, une simple lecture dans un `Map`, comme une requête SQL. La règle a été restreinte aux fonctions de base de données. Elle trouve toujours SEC-03 sur la v1 et ne signale plus rien sur la v2.
- **Limite.** OWASP ZAP n'a pas été lancé. Les tests dynamiques ont été faits à la main (curl, navigateur) et avec sqlmap, ce qui couvre précisément les trois failles. Un scan ZAP complet reste une étape à faire avant tout déploiement réel.
