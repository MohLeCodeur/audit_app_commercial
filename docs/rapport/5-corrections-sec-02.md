# 5.2 Corrections — SEC-02 : contrôle des rôles et du propriétaire côté serveur

Correction : Kelly (issue #16, PR #41) · Rédaction de la section : Moh (issue #23)

> Même plan que les sections 5.1 (SEC-01) et 5.3 (SEC-03) : cause racine → mauvaise correction → bonne correction → code avant / après → tests rouge puis vert.

## 5.2.1 Cause racine

```js
// v1 — src/middlewares/auth.js
function requireRole(...rolesAutorises) {
  return (req, res, next) => next();   // laisse tout passer
}
```

La v1 décidait des droits **dans les pages** : elle cachait le formulaire de prix et le bouton « Supprimer » au caissier. Le **serveur**, lui, acceptait toute requête d'un utilisateur connecté. Deux contrôles manquaient :

1. **Le rôle :** certaines actions sont réservées à l'admin ou au gérant (changer un prix, ajouter un produit, réapprovisionner, supprimer une vente).
2. **Le propriétaire :** un caissier ne doit voir que **ses** ventes et **ses** factures (IDOR sur `/ventes/:id` et `/factures/:id`).

## 5.2.2 Mauvaises corrections (symptôme) et bonne correction (cause)

| | Ce qu'elle fait | Pourquoi |
| --- | --- | --- |
| ❌ Cacher encore mieux les boutons | L'interface ne montre rien au caissier | C'était déjà le cas en v1 : une requête envoyée à la main passe toujours |
| ❌ Envoyer le rôle dans un champ caché du formulaire | Le serveur lit `role=caissier` dans la requête | Le caissier remplace la valeur par `admin` : on fait confiance au navigateur |
| ❌ Rendre les numéros de vente « difficiles à deviner » | Plus d'énumération facile `/ventes/1, 2, 3…` | Un numéro vu une fois (sur un ticket) reste utilisable : le contrôle manque toujours |
| ✅ **Vérifier le rôle et le propriétaire sur le serveur, refus par défaut** | Chaque route sensible vérifie le rôle stocké **dans la session** ; le détail d'une vente vérifie son propriétaire | La décision est prise là où le caissier ne peut rien modifier |

## 5.2.3 Code après correction

```js
// src/middlewares/auth.js
const ROLES_GESTION = ['admin', 'gerant'];

function requireRole(...rolesAutorises) {
  return (req, res, next) => {
    const role = req.session.utilisateur && req.session.utilisateur.role;   // jamais une valeur du navigateur
    if (!role || !rolesAutorises.includes(role)) return refuserAcces(res);  // 403 par défaut
    next();
  };
}

// IDOR : l'admin et le gérant voient tout ; le caissier, uniquement ses propres ventes
function peutVoirVente(utilisateur, vente) {
  if (!utilisateur || !vente) return false;
  return ROLES_GESTION.includes(utilisateur.role) || vente.utilisateur_id === utilisateur.id;
}
```

```js
// routes : avant → après
router.post('/:id/prix', ...)          →  router.post('/:id/prix', requireRole(...GESTION), ...)
router.post('/:id/supprimer', ...)     →  router.post('/:id/supprimer', requireRole('admin'), ...)
// GET /ventes/:id et GET /factures/:id :
if (!peutVoirVente(req.session.utilisateur, vente)) return refuserAcces(res);
```

Le refus renvoie toujours la même page 403 « Accès refusé ». Elle ne révèle rien de la ressource demandée (ni montant, ni client).

## 5.2.4 Tests rouge puis vert

Fichier : `tests/securite/sec-02.test.js` (9 tests).

| # | Vérification | v1 (`04be841`) | v2 (`9afda27`) |
| --- | --- | --- | --- |
| 1 | Le caissier envoie `POST /produits/:id/prix` | ✕ prix changé | ✓ 403, prix intact |
| 2 | Le caissier ajoute un produit ou réapprovisionne | ✕ accepté | ✓ 403 |
| 3 | Le caissier supprime une vente encaissée | ✕ supprimée | ✓ 403 |
| 4 | Le gérant supprime une vente (réservé à l'admin) | ✕ supprimée | ✓ 403 |
| 5 | Le caissier ouvre `/ventes/:id` d'un collègue | ✕ 200 | ✓ 403 |
| 6 | Le caissier télécharge `/factures/:id` d'un collègue | ✕ PDF | ✓ 403 |
| 7-9 | Non-régression : le caissier voit sa vente, le gérant change un prix, l'admin supprime | ✓ | ✓ |

**6 échecs sur la v1, 9 réussites sur la v2.** Les tests 7 à 9 prouvent que la correction ne bloque pas l'usage normal.

![Tests SEC-02 sur la v1 : rouge](../preuves-tests/sec-02-rouge.png)

![Tests SEC-02 sur la v2 : vert](../preuves-tests/sec-02-vert.png)

## 5.2.5 Vérification par l'attaque

Les attaques de la section 4.2, rejouées sur la v2 avec le compte caissier, reçoivent toutes `403`. Le prix reste à 17 500 FCFA et la vente est conservée ([`attaques-sec01-sec02-v2.txt`](../audit/rapports-outils/attaques-sec01-sec02-v2.txt)).

Le module clients (#7), ajouté après la v1, s'appuie sur le même `requireRole('admin', 'gerant')`. Le tableau de bord (#8) montre au caissier uniquement ses propres chiffres, et le journal lui est refusé (403).
