# SEC-02 — Contrôle d'accès absent côté serveur (rôles et propriétaire)

Audit : issue #13 · Code concerné : Moh (middleware), Dia (produits, ventes, factures) · Correction : Kelly (#16, PR #41)

**Résultat en une phrase :** dans la v1, un caissier peut **changer un prix, supprimer une vente encaissée et lire les factures de ses collègues** en envoyant lui-même les requêtes que l'interface lui cache. Score CVSS 3.1 : **7,1 (élevé)**, vecteur `CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:H/A:N`.

| Élément | Valeur |
| --- | --- |
| Catégorie OWASP | A01:2021 Broken Access Control (rôles + IDOR) |
| Version vulnérable | tag `v1-vulnerable` (commit `d32a613`) |
| Cause | `src/middlewares/auth.js` lignes 15-16 : `requireRole()` renvoie `next()` sans rien vérifier |
| Routes exposées | `POST /produits/:id/prix` (ligne 141, sans `requireRole`), `POST /ventes/:id/supprimer` (ligne 143), `GET /ventes/:id` (ligne 122), `GET /factures/:id` (`factures.routes.js` ligne 80) |
| Compte nécessaire | caissier (le plus petit rôle) |
| Statut | **Corrigée** dans la v2 (commits `04be841` test rouge, `9afda27` correction) |

## 1. Le défaut

```js
// src/middlewares/auth.js — v1
function requireRole(...rolesAutorises) {
  return (req, res, next) => next();   // laisse tout passer
}
```

La v1 « protège » les actions sensibles **seulement dans les pages**. Le caissier ne voit qu'une fiche produit en lecture, et aucun bouton « Supprimer ». Mais le serveur accepte la requête de n'importe quel utilisateur connecté. Une requête envoyée à la main (curl, Burp Suite, outils du navigateur) passe donc.

## 2. Reproduction pas à pas

Préparation : `git checkout v1-vulnerable`, `npm install`, `npm run seed`, `npm run dev`. Le gérant (`70000002` / `gerant123`) enregistre une vente (n°1 : 2 × Huile Dinor 5 L, espèces, 13 000 FCFA). On se connecte ensuite en **caissier** (`70000003` / `caisse123`), et on récupère son cookie de session dans les outils du navigateur (onglet Application → Cookies → `connect.sid`).

**Attaque A — changer un prix (menace M1, critique).**

```bash
curl -b "connect.sid=<cookie caissier>" -d "prix_fcfa=1000" http://localhost:3000/produits/1/prix
```

→ `302` et, dans la base, **Riz parfumé 25 kg passe de 17 500 à 1 000 FCFA.** Le caissier peut vendre le sac à 1 000 FCFA dans le système, encaisser 17 500 FCFA et garder la différence.

**Attaque B — lire la vente et la facture d'un collègue (IDOR, menace M8).** Dans le navigateur du caissier, ouvrir `http://localhost:3000/ventes/1`, puis `/factures/1`.

→ `200` pour les deux. Le PDF de la facture du gérant est téléchargé (« Facture n° 000001 — Vendeur : Awa Diarra — TOTAL : 13 000 FCFA »). En changeant le numéro dans l'adresse, on parcourt toutes les ventes, avec les noms et téléphones des clients.

**Attaque C — supprimer une vente encaissée (menace M2).**

```bash
curl -b "connect.sid=<cookie caissier>" -X POST http://localhost:3000/ventes/1/supprimer
```

→ `302` et **la vente disparaît de la base** (0 vente). L'argent de cette vente n'apparaît plus dans les comptes.

Le journal enregistre bien les actions (`modification_prix`, `suppression_vente`), mais seulement **après coup**. Rien ne les a empêchées.

Sortie complète : [`rapports-outils/attaques-sec01-sec02-v1.txt`](rapports-outils/attaques-sec01-sec02-v1.txt).

## 3. Impact pour le commerçant

- **Fraude interne directe et discrète :** baisse de prix ou vente effacée, l'argent manque dans la caisse et les comptes ont l'air justes.
- **Fuite de données clients :** tout caissier peut lire toutes les factures (noms, téléphones), en violation de la loi n°2013-015.
- C'est la menace **la plus probable** dans une boutique malienne. Le caissier est souvent seul, et le patron ne vérifie pas chaque vente.

## 4. Score CVSS 3.1

**Vecteur : `CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:H/A:N` → 7,1 (élevé)**

| Métrique | Valeur | Justification |
| --- | --- | --- |
| AV | **N** | Requêtes HTTP vers le serveur |
| AC | **L** | Une seule requête, aucune condition particulière |
| PR | **L** | Il faut un compte, mais le plus petit (caissier) suffit |
| UI | **N** | Personne d'autre n'a besoin d'agir |
| S | **U** | L'attaque reste dans GestCom |
| C | **L** | Accès aux ventes et factures des autres (noms, téléphones, montants), mais pas aux mots de passe ni à toute la base |
| I | **H** | Modification des prix et suppression de ventes, vérifiées dans la base |
| A | **N** | L'application reste disponible |

Calculateur FIRST : https://www.first.org/cvss/calculator/3.1#CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:H/A:N

## 5. Correction et vérification

- **Cause :** les droits sont vérifiés dans les pages, pas par le serveur.
- **Correction (#16)** : `requireRole()` refuse par défaut (403) tout rôle non autorisé, en se fondant sur le rôle stocké **dans la session**, jamais sur une valeur envoyée par le navigateur. La fonction `peutVoirVente()` limite le caissier à **ses propres** ventes et factures. La suppression d'une vente est réservée à l'admin. Voir le rapport, partie 5.2.
- **Test rouge puis vert** : `tests/securite/sec-02.test.js`, 6 échecs puis 9 réussites ([preuves](../preuves-tests/README.md)).
- **Nouvelle attaque sur la v2** : A → `403`, prix inchangé (17 500) ; B → `403` sur `/ventes/1` et `/factures/1` ; C → `403`, vente conservée. Sortie : [`rapports-outils/attaques-sec01-sec02-v2.txt`](rapports-outils/attaques-sec01-sec02-v2.txt).
