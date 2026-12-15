# SEC-01 — Mots de passe en clair et essais de connexion illimités

Audit : issue #12 · Code concerné : Moh (#4) · Correction : Moh (#15, PR #37)

**Résultat en une phrase :** dans la v1, les mots de passe sont lisibles en clair dans la base. Un attaquant sans compte trouve celui du patron en **16 essais et 0,2 seconde**, sans jamais être bloqué. Score CVSS 3.1 : **7,4 (élevé)**, vecteur `CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:N`.

| Élément | Valeur |
| --- | --- |
| Catégorie OWASP | A07:2021 Identification and Authentication Failures (et A02:2021 Cryptographic Failures pour le stockage) |
| Version vulnérable | tag `v1-vulnerable` (commit `d32a613`) |
| Fichiers | `src/routes/auth.routes.js` ligne 25 (comparaison en clair, aucun compteur) ; `src/config/seed.js` lignes 17 à 19 (stockage en clair) |
| Route | `POST /auth/login` |
| Compte nécessaire | aucun |
| Statut | **Corrigée** dans la v2 (commits `6796d81` test rouge, `580c97d` correction) |

## 1. Le code vulnérable

```js
// src/routes/auth.routes.js — v1, ligne 25
db.get('SELECT id, nom, role FROM utilisateurs WHERE telephone = ? AND mot_de_passe = ?',
  [telephone, motDePasse], ...)
```

La requête est paramétrée : il n'y a pas d'injection SQL ici. Le problème est double. **(1)** Pour que cette comparaison fonctionne, la base doit contenir le mot de passe **tel quel**. **(2)** Rien ne compte les échecs, donc on peut essayer sans fin.

## 2. Reproduction pas à pas

Préparation : `git checkout v1-vulnerable`, `npm install`, `npm run seed`, `npm run dev`.

**Étape 1 — Lire les mots de passe dans la base.** Ouvrir le fichier `gestcom.db` (par exemple avec *DB Browser for SQLite*), table `utilisateurs` :

| id | telephone | mot_de_passe | role |
| --- | --- | --- | --- |
| 1 | 70000001 | **admin123** | admin |
| 2 | 70000002 | **gerant123** | gerant |
| 3 | 70000003 | **caisse123** | caissier |

Le fichier est sur le PC de la boutique, souvent partagé, et il est copié sur clé USB pour les sauvegardes. Le mot de passe est aussi lisible à distance par un caissier, en le combinant avec l'injection SQL SEC-03.

**Étape 2 — Attaque par dictionnaire, sans compte.** Un petit script essaie 16 mots de passe courants (fichier [`dictionnaire-sec01.txt`](rapports-outils/dictionnaire-sec01.txt)) sur le numéro du patron :

```bash
for mdp in $(cat dictionnaire-sec01.txt); do
  curl -s -o /dev/null -w "$mdp -> %{http_code} %{redirect_url}\n" \
       -d "telephone=70000001&mot_de_passe=$mdp" http://localhost:3000/auth/login
done
```

→ 15 réponses `401`, puis **`admin123 -> 302 /dashboard`** : mot de passe trouvé au 16e essai, en 229 ms, sans aucun blocage.

**Étape 3 — Mesurer le débit.** 500 essais ratés de suite sur le gérant prennent 4,4 s (environ 114 essais par seconde). Le bon mot de passe est ensuite accepté normalement. Un dictionnaire de 10 000 mots de passe se teste donc en moins de 2 minutes.

**Étape 4 — Utiliser le compte volé.** Connecté en admin, l'attaquant a tous les droits : changer les prix, supprimer des ventes, lire le carnet de dettes.

Sortie complète : [`rapports-outils/attaques-sec01-sec02-v1.txt`](rapports-outils/attaques-sec01-sec02-v1.txt).

## 3. Impact pour le commerçant

- Avec le mot de passe du patron, un employé ou une personne de passage contrôle toute la boutique : il peut baisser des prix, effacer des ventes et consulter les dettes.
- Une copie de la base (clé USB perdue, PC réparé en ville) livre **tous les mots de passe en clair**. Beaucoup de commerçants réutilisent le même code pour Orange Money ou Moov Money, et la fuite dépasse alors GestCom.

## 4. Score CVSS 3.1

**Vecteur : `CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:N` → 7,4 (élevé)**

| Métrique | Valeur | Justification |
| --- | --- | --- |
| AV | **N** | Les essais passent par des requêtes HTTP vers le serveur |
| AC | **H** | La réussite dépend de la faiblesse du mot de passe choisi par la victime, une condition que l'attaquant ne contrôle pas. Avec un mot de passe long et unique, l'attaque échouerait même sans limite. |
| PR | **N** | Aucun compte n'est nécessaire pour essayer |
| UI | **N** | La victime n'a rien à faire |
| S | **U** | L'attaque reste dans GestCom |
| C | **H** | Le compte admin donne accès à toutes les données |
| I | **H** | Le compte admin permet de modifier les prix et de supprimer des ventes (vérifié) |
| A | **N** | L'application reste disponible |

Calculateur FIRST : https://www.first.org/cvss/calculator/3.1#CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:N

> **Discussion :** avec les mots de passe réellement utilisés (`admin123` trouvé en 16 essais), on pourrait défendre `AC:L`, ce qui donnerait 9,1 (critique). Nous gardons `AC:H`, qui est la notation habituelle d'une attaque par force brute dont le succès dépend du mot de passe de la victime. La lecture du fichier en clair (étape 1) demande un accès local au PC (`AV:L`). Elle est traitée par la même correction.

## 5. Correction et vérification

- **Cause :** stockage réversible (texte en clair) et absence de limite d'essais.
- **Correction (#15)** : hash **bcrypt** (coût 10, sel aléatoire), conversion automatique d'une ancienne base, et **blocage du compte 15 minutes après 5 échecs**, avec un compteur enregistré dans la base. Voir le rapport, partie 5.1.
- **Test rouge puis vert** : `tests/securite/sec-01.test.js`, 2 échecs puis 3 réussites ([preuves](../preuves-tests/README.md)).
- **Nouvelle attaque sur la v2** : la base ne contient que des hash `$2b$10$…`. Le même dictionnaire est arrêté au 6e essai (`429`), et **même `admin123` est refusé** une fois le compte bloqué. Sortie : [`rapports-outils/attaques-sec01-sec02-v2.txt`](rapports-outils/attaques-sec01-sec02-v2.txt).
