# 5. Corrections — SEC-03 : injection SQL dans la recherche

Rédactrice : Dia · Issue #23 (partie 5 du rapport, section SEC-03) · Correction : issue #17, PR #31 · Durcissement : issue #18, PR #33

> Les sections SEC-01 (Moh) et SEC-02 (Kelly) suivent le même plan : cause racine → mauvaise correction → bonne correction → code avant / après → tests rouge puis vert.

## 5.3.1 Cause racine

Dans la v1, la recherche de produits construit la requête SQL en **collant le texte saisi** au milieu de la requête :

```js
// v1 — src/routes/produits.routes.js, GET /produits/recherche
const q = String(req.query.q || '');
const sql = "SELECT * FROM produits WHERE nom LIKE '%" + q + "%' ORDER BY nom";
db.all(sql, ...);
```

SQLite reçoit une seule chaîne de caractères et ne peut pas savoir quelle partie a été écrite par le développeur et quelle partie a été tapée par l'utilisateur. Une apostrophe dans la saisie **ferme la chaîne** et tout ce qui suit est exécuté comme du SQL. La cause n'est donc pas « l'apostrophe » : c'est le **mélange du code et des données** dans la même chaîne.

## 5.3.2 Mauvaise correction (symptôme) et bonne correction (cause)

| | Ce qu'elle fait | Pourquoi |
| --- | --- | --- |
| ❌ Interdire l'apostrophe | Bloque `' OR '1'='1` | Casse les recherches normales (« Huile d'arachide », « Pâte d'arachide ») et oublie les autres façons d'injecter (autres champs, encodages). Ne traite que l'attaque montrée. |
| ✅ **Requête paramétrée** | Le texte est envoyé à SQLite **séparément** de la requête, comme une valeur | La saisie ne peut plus jamais devenir du code SQL, quelle qu'elle soit |

## 5.3.3 Code après correction

```js
// v2 — src/routes/produits.routes.js
const LONGUEUR_MAX_RECHERCHE = 100;

function motifLike(texte) {
  return `%${texte.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

router.get('/recherche', async (req, res, next) => {
  const q = String(req.query.q || '').trim().slice(0, LONGUEUR_MAX_RECHERCHE);
  try {
    const produits = await all("SELECT * FROM produits WHERE nom LIKE ? ESCAPE '\\' ORDER BY nom", [motifLike(q)]);
    await afficherListe(req, res, { produits, recherche: q });
  } catch (err) {
    next(err);
  }
});
```

- `?` : emplacement de la valeur ; `[motifLike(q)]` : la valeur, transmise à part.
- `ESCAPE '\'` et `motifLike` : les jokers `%` et `_` tapés par l'utilisateur sont cherchés tels quels (une recherche `%` ne liste plus tout le catalogue).
- Saisie limitée à 100 caractères.

**Vérification sur tout le code** : après la correction, plus aucune requête SQL de `src/` n'est construite avec une donnée venant de l'utilisateur. Toutes passent par `?` via les fonctions `run`, `get`, `all` de `src/config/db.js`. Les deux seules requêtes dynamiques restantes (`PRAGMA table_info`, `ALTER TABLE` de la migration) utilisent des noms de tables écrits en dur dans le code.

## 5.3.4 Tests rouge puis vert

Fichier : `tests/securite/sec-03.test.js` (4 tests, Jest + Supertest, connecté en caissier).

| # | Attaque | Résultat attendu |
| --- | --- | --- |
| 1 | `' OR '1'='1` | Aucun produit affiché |
| 2 | `zzz' UNION SELECT id, telephone, mot_de_passe, 0, 0, 0 FROM utilisateurs--` | `admin123` et `70000001` n'apparaissent pas |
| 3 | Injection booléenne à l'aveugle (technique de sqlmap) : `Riz%' AND (SELECT substr(mot_de_passe,1,1) FROM utilisateurs WHERE role='admin')='a' AND '%'='` | La réponse ne révèle rien (le riz n'apparaît pas) |
| 4 | Recherche **légitime** `d'arachide` | « Huile d'arachide 1 L » est trouvée (refuse la mauvaise correction) |

Historique Git de la branche `fix/sec-03-injection` :

| Ordre | Commit | Fichiers modifiés | `npm test -- sec-03` |
| --- | --- | --- | --- |
| 1 | `92d272e test(sec-03): injection SQL dans la recherche - rouge (#17)` | `tests/securite/sec-03.test.js` uniquement | **4 échecs** (rouge) |
| 2 | `5401b65 fix(sec-03): requête paramétrée dans la recherche de produits (#17)` | `src/routes/produits.routes.js` uniquement | **4 réussites** (vert) |

![Tests SEC-03 sur la v1 : rouge](../preuves-tests/sec-03-rouge.png)

*Figure — `npm test -- sec-03` sur le commit du test (code v1) : les 4 attaques réussissent, donc les 4 tests échouent. Le test 4 reçoit une erreur 500 : l'apostrophe casse la requête.*

![Tests SEC-03 sur la v2 : vert](../preuves-tests/sec-03-vert.png)

*Figure — même commande après le commit de correction : les 4 tests passent.*

Les preuves texte complètes sont dans `docs/preuves-tests/` (dossier des preuves, issue #19).

## 5.4 Durcissement (bonus, issue #18)

Après les trois failles notées, la v2 ajoute des protections générales :

| Mesure | Avant (v1) | Après (v2) | Menace du modèle traitée |
| --- | --- | --- | --- |
| En-têtes HTTP | aucun | helmet + politique de contenu (CSP) | M13 (XSS), clickjacking |
| Secret de session | écrit dans le code (`gestcom-secret-123`) | lu dans `.env`, refusé en production s'il est faible | SEC-06 |
| Cookie de session | sans options | `httpOnly`, `SameSite=Strict`, `secure` en production | M12 (vol de session) |
| Postes partagés | session sans fin | **déconnexion après 30 min d'inactivité** | contexte malien (§7.6) |
| CSRF | aucune protection | jeton aléatoire en session sur chaque formulaire | M14 |
| Erreurs | pile d'appels affichée | message générique | fuite d'information |

Ces mesures sont vérifiées par 11 tests (`tests/securite/durcissement.test.js`), par exemple : un changement de prix envoyé sans jeton CSRF est refusé (403) et le prix ne change pas.
