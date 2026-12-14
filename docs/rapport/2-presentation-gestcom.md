# 2. Présentation de GestCom Mali

Rédactrice : Dia · Issue #23 (partie 2 du rapport)

## 2.1 À quoi sert l'application

GestCom Mali remplace le cahier de caisse d'une boutique malienne (alimentation, quincaillerie, boutique de quartier). Elle tourne sur le PC de la boutique, en réseau local, parce que la connexion internet est instable. Elle permet :

| Besoin du commerçant | Fonction de GestCom Mali | Module |
| --- | --- | --- |
| Savoir ce qu'il reste en rayon | Liste des produits, stock, **alerte de rupture** quand le stock passe sous un seuil | Produits et stock |
| Retrouver vite un article | Recherche par nom | Produits et stock |
| Encaisser | Vente de plusieurs produits, stock diminué automatiquement | Ventes |
| Être payé par Orange Money / Moov Money | Paiement Mobile Money **simulé** avec numéro du client et référence de transaction | Ventes |
| Vendre à crédit | Vente à crédit liée à un client → ligne dans le **carnet de dettes** | Ventes + Clients et crédits |
| Donner un justificatif | **Facture PDF** (format A5, imprimable) | Ventes |
| Suivre les dettes | Fiche client, dettes en cours, remboursements | Clients et crédits |
| Savoir combien on a gagné | Chiffre d'affaires du jour et du mois, produits en rupture | Tableau de bord |
| Savoir qui a fait quoi | **Journal** : connexions, ventes, changements de prix, suppressions de vente | Journal d'activité |

Les montants sont en **FCFA sans décimales** (« 17 500 FCFA »), l'interface est entièrement en français.

## 2.2 Les rôles

| Rôle | Qui | Droits |
| --- | --- | --- |
| **Admin** | Le propriétaire | Tout : utilisateurs, prix, rapports, **suppression de ventes**, journal |
| **Gérant** | Le bras droit | Produits, stock, prix, ventes, clients, rapports |
| **Caissier** | L'employé à la caisse | Enregistrer des ventes et encaisser, consulter les produits — **rien d'autre** |

Règle métier centrale (cahier des charges §3) : *un caissier ne doit jamais pouvoir modifier un prix ni supprimer une vente.* C'est la principale source de fraude interne dans une boutique ; c'est aussi la menace la mieux classée du modèle de menaces (M1, priorité 9/9).

## 2.3 Architecture

```
 Navigateur (PC ou tablette de la boutique)
        │  HTTP (réseau local)          ── frontière F1
        ▼
 ┌────────────────────────── Serveur Node.js 20+ / Express 5 ──────────────────────────┐
 │  Middlewares : sessions (express-session) · requireLogin · requireRole               │
 │                                                                                      │
 │  /auth        /produits         /ventes  /factures      /clients       /dashboard    │
 │  (Moh)        (Dia)             (Dia)                   (Kelly)        (Kelly)        │
 │                                                                                      │
 │  Vues EJS + Bootstrap 5        Factures PDF (pdfkit)     Mobile Money simulé ── F5  │
 └──────────────────────────────────────┬───────────────────────────────────────────────┘
                                        │ requêtes SQL     ── frontière F3
                                        ▼
                              gestcom.db (SQLite)  ──copie──►  sauvegarde (clé USB) ── F4
```

| Couche | Choix | Pourquoi |
| --- | --- | --- |
| Serveur | Node.js 20+, Express 5 | Léger, tourne sur un vieux PC Windows |
| Pages | EJS + Bootstrap 5 | Rendu côté serveur, pas de compilation, lisible sur tablette |
| Base de données | SQLite (`sqlite3`) | Un seul fichier, facile à **copier pour la sauvegarde** (coupures de courant) |
| Sessions | `express-session` | Connexion par téléphone + mot de passe |
| Factures | `pdfkit` | PDF généré sur le serveur, imprimable |
| Tests | Jest + Supertest | Tests fonctionnels et tests d'attaque (rouge / vert) |
| Analyse | ESLint + `eslint-plugin-security`, Semgrep, `npm audit`, gitleaks, OWASP ZAP, Burp | Voir parties 4 et 6 |

### Organisation du code

```
server.js                     démarre le serveur (lit .env)
src/app.js                    application Express : middlewares, routes, 404
src/config/db.js              connexion SQLite, schéma des 7 tables, helpers run/get/all
src/middlewares/auth.js       requireLogin, requireRole
src/routes/*.routes.js        une route par module
src/models/vente.model.js     logique des ventes (transaction, stock, crédit, paiement simulé)
src/views/                    pages EJS
tests/                        tests fonctionnels ; tests/securite/ : tests d'attaque
```

## 2.4 Modèle de données

7 tables (`src/config/db.js`) :

| Table | Contenu | Liens |
| --- | --- | --- |
| `utilisateurs` | nom, téléphone (identifiant), mot de passe, rôle | — |
| `produits` | nom, catégorie, prix FCFA, stock, seuil d'alerte | — |
| `clients` | nom, téléphone, quartier | — |
| `ventes` | vendeur, client, total, mode de paiement, n° et référence Mobile Money, date | → `utilisateurs`, → `clients` |
| `lignes_vente` | produit, quantité, **prix au moment de la vente** | → `ventes`, → `produits` |
| `credits` | montant dû, montant remboursé, échéance | → `clients`, → `ventes` |
| `journal` | qui, quelle action, détails, date | → `utilisateurs` |

Choix d'intégrité :

- **Contraintes `CHECK`** : prix, stocks, quantités et montants jamais négatifs ; mode de paiement limité à `especes`, `orange_money`, `moov_money`, `credit`.
- **Clés étrangères activées** (`PRAGMA foreign_keys = ON`) : impossible d'enregistrer une vente pour un vendeur ou un client qui n'existe pas.
- Le **prix unitaire est recopié** dans `lignes_vente` : si le prix change demain, les anciennes factures restent justes.

## 2.5 Le module ventes en détail

1. Le caissier choisit jusqu'à 5 produits et leurs quantités, le client (facultatif, obligatoire pour le crédit) et le mode de paiement.
2. Le serveur **relit le prix de chaque produit dans la base** : un prix envoyé par le navigateur est ignoré (testé : `tests/ventes.test.js`).
3. Tout est fait dans **une transaction** : création de la vente, des lignes, baisse du stock (`UPDATE … WHERE stock >= quantité`), dette éventuelle, ligne de journal. Si un produit manque, **rien** n'est enregistré.
4. **Paiement Mobile Money simulé** : on vérifie le numéro (8 chiffres) et on génère une référence `OM20261214.3E3D2DE1` (Orange) ou `MM…` (Moov). L'écran rappelle au caissier de vérifier la réception dans sa propre application : un SMS montré par le client peut être faux (menace M6).
5. **Vente à crédit** : une ligne est créée dans `credits` ; le module Clients et crédits gère ensuite les remboursements.
6. La **facture PDF** (`/factures/:id`) reprend la boutique, le vendeur, le client, les lignes, le total et la référence de paiement.

## 2.6 Les deux versions

| Version | Tag Git | Contenu |
| --- | --- | --- |
| v1 | `v1-vulnerable` | Application complète avec **3 failles volontaires** (SEC-01, SEC-02, SEC-03). Jamais mise en ligne. |
| v2 | `v2-securisee` | Même application, les 3 failles corrigées à la racine, chacune prouvée par un test rouge sur la v1 et vert sur la v2 ; durcissement en bonus. |

Où sont les failles de la v1 :

| Faille | OWASP | Emplacement |
| --- | --- | --- |
| SEC-01 | A07 Authentification | `src/routes/auth.routes.js` — mots de passe en clair, essais illimités |
| SEC-02 | A01 Contrôle d'accès | `src/routes/produits.routes.js` `POST /produits/:id/prix` sans contrôle du rôle ; `src/routes/ventes.routes.js` `POST /ventes/:id/supprimer` ; `src/routes/factures.routes.js` `GET /factures/:id` sans contrôle du vendeur (IDOR) |
| SEC-03 | A03 Injection SQL | `src/routes/produits.routes.js` `GET /produits/recherche` — texte collé dans la requête |
