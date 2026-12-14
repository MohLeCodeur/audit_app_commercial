# 4.3 Vulnérabilité SEC-03 — Injection SQL dans la recherche de produits

Rédacteur : Moh · Issue #23 (partie 4 du rapport, section SEC-03) · Dossier complet : [`docs/audit/sec-03.md`](../audit/sec-03.md) (issue #14)

> Les sections 4.1 (SEC-01) et 4.2 (SEC-02) sont rédigées par Kelly selon le même plan.

**En une phrase :** dans la v1, un simple caissier connecté peut lire toute la base de données, y compris le mot de passe du patron, en tapant une phrase spéciale dans la recherche de produits.

| Élément | Valeur |
| --- | --- |
| Catégorie | OWASP A03:2021 Injection |
| Emplacement (v1) | `src/routes/produits.routes.js`, ligne 69 — `GET /produits/recherche?q=` |
| Compte nécessaire | n'importe lequel, même caissier |
| Vecteur CVSS 3.1 | `CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N` |
| Score | **6,5 (moyen)** |

## 4.3.1 Reproduction (tag `v1-vulnerable`, compte caissier `70000003`)

| Étape | Saisie dans la recherche | Résultat observé |
| --- | --- | --- |
| 1. Référence | `Riz` | 1 produit : *Riz parfumé 25 kg* |
| 2. Confirmer l'injection | `zzz' OR 1=1--` | **Les 6 produits** s'affichent, alors qu'aucun ne contient « zzz » |
| 3. Lire les comptes | `zzz' UNION SELECT id, telephone \|\| ' / ' \|\| mot_de_passe \|\| ' / ' \|\| role, nom, 0, 0, 0 FROM utilisateurs--` | **Téléphones, mots de passe et rôles** de tous les comptes, dont `70000001 / admin123 / admin` |
| 4. Découvrir la base | `zzz' UNION SELECT name, sql, type, 0, 0, 0 FROM sqlite_master WHERE type='table'--` | Structure de toutes les tables (clients, crédits, ventes…) |
| 5. Outil d'audit | sqlmap, avec le cookie de session du caissier | 2 techniques confirmées (booléenne, UNION sur 6 colonnes) ; table `utilisateurs` extraite |

Preuve outil : [`docs/audit/rapports-outils/sqlmap-sec03-v1.txt`](../audit/rapports-outils/sqlmap-sec03-v1.txt).

**Ce qui a été vérifié comme impossible :** une deuxième instruction (`zzz'; UPDATE produits SET prix_fcfa=1;--`) ne modifie rien, car la fonction `db.all()` du pilote SQLite n'exécute que la première instruction. L'injection permet de lire, mais pas d'écrire.

## 4.3.2 Impact pour le commerçant

- Le caissier obtient le **mot de passe du patron**, et donc ensuite tous les droits.
- Les **noms, téléphones et dettes de tous les clients** peuvent être copiés, en violation de la loi n°2013-015.
- Un mot de passe réutilisé ailleurs (Mobile Money, e-mail) étend la fuite au-delà de GestCom.

## 4.3.3 Justification du vecteur CVSS

| Métrique | Valeur | Justification |
| --- | --- | --- |
| AV | N | Une requête HTTP vers le serveur, depuis tout poste du réseau de la boutique |
| AC | L | Une ligne tapée dans un champ ; aucune condition particulière |
| PR | L | Il faut un compte, mais le plus petit (caissier) suffit |
| UI | N | Aucune action d'une autre personne n'est nécessaire |
| S | U | L'attaque reste dans GestCom et sa base |
| C | H | Toute la base est lisible |
| I | N | Écriture testée et impossible (voir 4.3.1) |
| A | N | L'application continue de fonctionner |

Le guide de départ proposait `I:H` (score 8,1). Nous avons retenu `I:N` parce que le score doit refléter ce qui a été **prouvé**. La prise de contrôle du compte admin grâce au mot de passe volé est une conséquence en chaîne : elle est décrite dans l'impact, mais n'entre pas dans le score de base de cette faille.

La correction et ses tests sont présentés en partie 5.3 (Dia).
