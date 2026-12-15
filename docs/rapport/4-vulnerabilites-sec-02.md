# 4.2 Vulnérabilité SEC-02 — Contrôle d'accès absent côté serveur

Rédacteur : Moh · Issue #23 (partie 4 du rapport, section SEC-02) · Dossier complet : [`docs/audit/sec-02.md`](../audit/sec-02.md) (issue #13)

**En une phrase :** dans la v1, un caissier peut changer un prix, supprimer une vente encaissée et lire les factures de ses collègues en envoyant lui-même les requêtes que l'interface lui cache.

| Élément | Valeur |
| --- | --- |
| Catégorie | OWASP A01:2021 Broken Access Control (rôles + IDOR) |
| Cause (v1) | `src/middlewares/auth.js` lignes 15-16 : `requireRole()` renvoie `next()` sans rien vérifier |
| Routes exposées | `POST /produits/:id/prix`, `POST /ventes/:id/supprimer`, `GET /ventes/:id`, `GET /factures/:id` |
| Compte nécessaire | caissier |
| Vecteur CVSS 3.1 | `CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:H/A:N` |
| Score | **7,1 (élevé)** |

## 4.2.1 Reproduction (tag `v1-vulnerable`, compte caissier `70000003`)

Le gérant a enregistré la vente n°1 (2 × Huile Dinor 5 L, 13 000 FCFA). Dans les pages, le caissier ne voit ni formulaire de prix ni bouton « Supprimer ». Il envoie donc les requêtes lui-même, avec son cookie de session :

| Attaque | Requête du caissier | Résultat observé |
| --- | --- | --- |
| A. Changer un prix (M1) | `POST /produits/1/prix` avec `prix_fcfa=1000` | `302` ; **Riz parfumé 25 kg : 17 500 → 1 000 FCFA** dans la base |
| B. Lire la vente d'un collègue (IDOR, M8) | `GET /ventes/1` puis `GET /factures/1` | `200` ; facture PDF du gérant téléchargée (« Vendeur : Awa Diarra — TOTAL : 13 000 FCFA ») |
| C. Supprimer une vente encaissée (M2) | `POST /ventes/1/supprimer` | `302` ; **0 vente** dans la base |

Le journal enregistre les actions, mais seulement **après coup**. Rien ne les a empêchées.

Preuve : [`attaques-sec01-sec02-v1.txt`](../audit/rapports-outils/attaques-sec01-sec02-v1.txt).

## 4.2.2 Impact pour le commerçant

- **Fraude interne discrète :** l'argent manque dans la caisse, mais les comptes ont l'air justes, puisque le prix a été baissé ou la vente effacée.
- **Fuite des données clients :** toutes les factures (noms, téléphones) sont lisibles par tout caissier, en violation de la loi n°2013-015.
- C'est la menace **la plus probable** du modèle de menaces (M1, priorité 9/9).

## 4.2.3 Justification du vecteur CVSS

| Métrique | Valeur | Justification |
| --- | --- | --- |
| AV | N | Requêtes HTTP |
| AC | L | Une seule requête, sans condition particulière |
| PR | L | Le plus petit compte (caissier) suffit |
| UI | N | Personne d'autre n'a besoin d'agir |
| S | U | Reste dans GestCom |
| C | L | Ventes et factures des autres (noms, téléphones, montants), mais pas toute la base |
| I | H | Prix modifiés et ventes supprimées, vérifiés dans la base |
| A | N | L'application reste disponible |

La correction est présentée en partie 5.2.
