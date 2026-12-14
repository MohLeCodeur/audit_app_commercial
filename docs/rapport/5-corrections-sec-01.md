# 5.1 Corrections — SEC-01 : mots de passe en clair et essais illimités

Rédacteur : Moh · Issue #23 (partie 5 du rapport, section SEC-01) · Correction : issue #15, PR #37

> Même plan que les sections 5.2 (SEC-02, Kelly) et 5.3 (SEC-03, Dia) : cause racine → mauvaise correction → bonne correction → code avant / après → tests rouge puis vert.

## 5.1.1 Cause racine

La v1 avait **deux défauts** dans l'authentification :

```js
// v1 — src/routes/auth.routes.js, POST /auth/login
db.get(
  'SELECT id, nom, role FROM utilisateurs WHERE telephone = ? AND mot_de_passe = ?',
  [telephone, motDePasse], ...
);
```

1. **Stockage :** le mot de passe est enregistré tel quel dans la base, et la connexion le compare directement au texte saisi. Quiconque lit la base (copie du fichier `gestcom.db`, sauvegarde volée, ou injection SQL comme SEC-03) obtient tous les mots de passe.
2. **Essais :** rien ne compte les échecs. Un attaquant peut essayer autant de mots de passe qu'il veut, et les mots de passe courants dans une boutique (« admin123 », le nom du magasin, l'année) tombent vite.

La requête est bien paramétrée : il n'y a pas d'injection ici. Le problème est **ce qui est stocké** et **l'absence de limite**.

## 5.1.2 Mauvaises corrections (symptôme) et bonne correction (cause)

| | Ce qu'elle fait | Pourquoi |
| --- | --- | --- |
| ❌ Cacher la colonne mot de passe dans l'interface | Plus rien n'est affiché à l'écran | Le mot de passe reste en clair dans le fichier de la base et dans les sauvegardes |
| ❌ Chiffrer le mot de passe avec une clé (AES) | Le texte stocké est illisible | La clé est sur le même PC : qui vole la base vole souvent la clé. Un mot de passe doit être **haché** (irréversible), pas chiffré |
| ❌ Bloquer l'adresse IP après 5 essais | Freine un attaquant extérieur | Dans une boutique, tous les postes partagent la même connexion. Le patron serait bloqué avec l'attaquant, et un caissier sur le poste n'est pas freiné |
| ✅ **Hash bcrypt + blocage du compte** | La base ne contient que des empreintes irréversibles et salées ; après 5 échecs, le **compte** est bloqué 15 minutes | Traite les deux causes : rien d'exploitable n'est stocké, et deviner devient impraticable |

## 5.1.3 Code après correction

**Stockage** — `src/config/seed.js` et `src/config/db.js` :

```js
// les comptes sont créés avec un hash bcrypt (coût 10, sel aléatoire)
[u.nom, u.telephone, await bcrypt.hash(u.mot_de_passe, 10), u.role]

// au démarrage, une ancienne base v1 est convertie : plus aucun mot de passe lisible
if (!FORMAT_BCRYPT.test(u.mot_de_passe)) {
  await run('UPDATE utilisateurs SET mot_de_passe = ? WHERE id = ?', [await bcrypt.hash(u.mot_de_passe, 10), u.id]);
}
```

**Connexion** — `src/routes/auth.routes.js` :

```js
const MAX_ECHECS = 5;
const DUREE_BLOCAGE_MINUTES = 15;

// 1. compte bloqué ? refus AVANT de vérifier le mot de passe
if (utilisateur && utilisateur.bloque_jusqu_a && new Date(utilisateur.bloque_jusqu_a) > new Date()) {
  return afficherErreur(res, 429, 'Compte bloqué après 5 essais ratés. Réessayez dans … min');
}

// 2. comparaison avec le hash, jamais avec le texte
const motDePasseCorrect = await bcrypt.compare(motDePasse, utilisateur ? utilisateur.mot_de_passe : HASH_FACTICE);

// 3. échec : compteur en base ; au 5e, blocage 15 min + entrée dans le journal
// 4. succès : compteur remis à zéro
```

Choix de conception :

- **Compteur dans la base** (colonnes `echecs_connexion` et `bloque_jusqu_a`) : redémarrer le serveur ne débloque pas le compte.
- **Hash factice** quand le téléphone n'existe pas, et **même message d'erreur** dans tous les cas : le temps de réponse et le texte ne révèlent pas quels numéros ont un compte.
- **Journal** : chaque blocage et chaque tentative sur un compte bloqué sont enregistrés. Le patron peut voir qu'on a essayé de deviner son mot de passe.
- **Blocage temporaire (15 min)** plutôt que définitif : un attaquant ne peut pas bloquer le patron pour toute la journée en tapant 5 faux mots de passe.

## 5.1.4 Tests rouge puis vert

Fichier : `tests/securite/sec-01.test.js` (3 tests, Jest + Supertest ; récupère automatiquement le jeton CSRF ajouté par le durcissement).

| # | Vérification | v1 | v2 |
| --- | --- | --- | --- |
| 1 | Le mot de passe de l'admin en base n'est pas `admin123` et a le format bcrypt | ✕ `admin123` | ✓ `$2b$10$…` |
| 2 | 5 essais ratés sur le compte du gérant, puis **le bon mot de passe** : réponse 429 | ✕ 302, connexion réussie | ✓ 429 |
| 3 | Non-régression : le caissier se connecte normalement | ✓ | ✓ |

Historique Git de la branche `fix/sec-01-auth` :

| Ordre | Commit | Fichiers modifiés | `npm test -- sec-01` |
| --- | --- | --- | --- |
| 1 | `6796d81 test(sec-01): mots de passe en clair et essais illimités - rouge (#15)` | `tests/securite/sec-01.test.js`, preuve rouge | **2 échecs** (rouge) |
| 2 | `580c97d fix(sec-01): mots de passe hachés avec bcrypt et blocage du compte après 5 essais ratés (#15)` | `auth.routes.js`, `db.js`, `seed.js`, `package.json` | **3 réussites** (vert) |

![Tests SEC-01 sur la v1 : rouge](../preuves-tests/sec-01-rouge.png)

*Figure — `npm test -- sec-01` sur le commit du test : la base contient `admin123`, et le 6e essai réussit la connexion.*

![Tests SEC-01 sur la v2 : vert](../preuves-tests/sec-01-vert.png)

*Figure — même commande sur le commit de correction : les 3 tests passent. L'ensemble du projet (68 tests) reste vert.*

## 5.1.5 Limites

- Les comptes de test gardent des mots de passe faibles (`admin123`), pour la démonstration. En vrai, il faut imposer une longueur minimale à la création d'un compte. Ce n'est pas fait, car il n'y a pas encore d'écran de création de compte.
- Le blocage protège un compte précis. Un attaquant qui essaie **un** mot de passe sur **beaucoup** de comptes n'est pas freiné. Une limite par poste (express-rate-limit) compléterait la protection.
