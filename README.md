# GestCom Mali — Audit et sécurisation d'une application de gestion commerciale

Projet du cours de **Sécurité logicielle**. GestCom Mali est une application web de gestion commerciale pour les commerçants au Mali : produits et stock, ventes et factures, clients et crédits (carnet de dettes), paiements en espèces et Mobile Money (Orange Money, Moov Money — simulés), tableau de bord.

Le projet se fait en deux versions :

| Version | Tag Git | Contenu |
| --- | --- | --- |
| v1 | `v1-vulnerable` | Application avec des failles **volontaires** (OWASP Top 10), utilisée pour l'audit |
| v2 | `v2-securisee` | Même application, failles corrigées et prouvées par des tests |

> ⚠️ La v1 est volontairement vulnérable. Ne jamais la déployer sur internet.

## Équipe

| Membre | Rôle |
| --- | --- |
| Moh | Chef de projet, authentification et rôles, CI GitHub Actions |
| Dia | Produits, ventes et factures, tests de sécurité |
| Kelly | Clients et crédits, tableau de bord, audit (outils et pentest), documentation |

## Installation

Prérequis : Node.js 20 ou plus, Git.

```bash
git clone https://github.com/<pseudo-moh>/gestcom-mali-securite.git
cd gestcom-mali-securite
npm install
cp .env.example .env      # sous Windows : copy .env.example .env
npm run seed              # crée les comptes de test et des produits
npm run dev               # ou : npm start
```

Ouvrir http://localhost:3000

## Comptes de test (base locale uniquement)

| Rôle | Téléphone | Mot de passe |
| --- | --- | --- |
| Admin | 70000001 | admin123 |
| Gérant | 70000002 | gerant123 |
| Caissier | 70000003 | caisse123 |

> Mots de passe faibles et stockés en clair : c'est la faille volontaire SEC-01 de la v1.

## Commandes utiles

| Commande | Rôle |
| --- | --- |
| `npm run seed` | Remplit la base locale (comptes de test, produits) |
| `npm run dev` | Démarre le serveur avec rechargement automatique |
| `npm test` | Lance les tests (Jest + Supertest) |
| `npm run lint` | Analyse statique ESLint + eslint-plugin-security |
| `npm run lint:rapport` | Génère le rapport ESLint HTML dans `docs/audit/rapports-outils/` |
| `npm audit` | Vérifie les dépendances vulnérables |

## Structure

```
server.js              point d'entrée
src/app.js             application Express
src/config/db.js       base SQLite et tables
src/middlewares/       authentification et rôles
src/routes/            un fichier par module
src/controllers/       logique des modules
src/views/             pages EJS
tests/                 tests Jest
docs/                  cahier des charges, modèle de menaces, audit, guide commerçant
.github/               CI et modèles d'issues / PR
```

## Contribuer

Lire [CONTRIBUTING.md](CONTRIBUTING.md) : une branche par issue, Pull Request vers `develop`, une relecture obligatoire.
