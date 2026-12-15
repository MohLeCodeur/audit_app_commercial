# 4.1 Vulnérabilité SEC-01 — Mots de passe en clair et essais illimités

Rédacteur : Moh · Issue #23 (partie 4 du rapport, section SEC-01) · Dossier complet : [`docs/audit/sec-01.md`](../audit/sec-01.md) (issue #12)

**En une phrase :** dans la v1, les mots de passe sont lisibles en clair dans la base, et un attaquant sans compte trouve celui du patron en 16 essais et 0,2 seconde, sans être bloqué.

| Élément | Valeur |
| --- | --- |
| Catégorie | OWASP A07:2021 (et A02:2021 pour le stockage) |
| Emplacement (v1) | `src/routes/auth.routes.js` ligne 25 (comparaison en clair, aucun compteur) ; `src/config/seed.js` lignes 17-19 (stockage) |
| Compte nécessaire | aucun |
| Vecteur CVSS 3.1 | `CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:N` |
| Score | **7,4 (élevé)** |

## 4.1.1 Reproduction (tag `v1-vulnerable`)

| Étape | Action | Résultat observé |
| --- | --- | --- |
| 1. Lire la base | Ouvrir `gestcom.db`, table `utilisateurs` | `admin123`, `gerant123`, `caisse123` en clair |
| 2. Dictionnaire | 16 mots de passe courants envoyés sur `POST /auth/login` pour `70000001` | 15 × `401`, puis **`admin123` → `302 /dashboard`** au 16e essai, en 229 ms |
| 3. Débit | 500 essais ratés de suite sur le gérant | 4,4 s (~114 essais/s), puis le bon mot de passe est accepté : **aucun blocage** |
| 4. Exploitation | Connexion avec le compte admin trouvé | Tous les droits : prix, suppression de ventes, carnet de dettes |

Preuve : [`attaques-sec01-sec02-v1.txt`](../audit/rapports-outils/attaques-sec01-sec02-v1.txt).

## 4.1.2 Impact pour le commerçant

- Un employé ou une personne de passage qui devine le mot de passe du patron contrôle toute la boutique.
- Une copie du fichier (clé USB de sauvegarde, PC réparé en ville) livre **tous** les mots de passe. Beaucoup de commerçants réutilisent le même code pour Mobile Money.

## 4.1.3 Justification du vecteur CVSS

| Métrique | Valeur | Justification |
| --- | --- | --- |
| AV | N | Les essais passent par HTTP |
| AC | H | La réussite dépend de la faiblesse du mot de passe choisi par la victime, une condition hors du contrôle de l'attaquant |
| PR | N | Aucun compte n'est nécessaire pour essayer |
| UI | N | La victime n'a rien à faire |
| S | U | Reste dans GestCom |
| C | H | Le compte admin donne accès à toutes les données |
| I | H | Le compte admin permet de changer les prix et de supprimer des ventes |
| A | N | L'application reste disponible |

Avec les mots de passe de test (`admin123` trouvé en 16 essais), on pourrait défendre `AC:L`, ce qui donnerait 9,1 (critique). Nous retenons `AC:H`, la notation habituelle d'une force brute dont le succès dépend du mot de passe de la victime.

La correction est présentée en partie 5.1.
