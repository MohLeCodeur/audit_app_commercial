# Dossier des preuves : tests rouges avant, verts après

Responsable : Dia · Issue #19 · Critère de la grille : **Corrections et tests (3 points)** — « cause traitée, tests rouges avant et verts après ».

## Principe

Pour chaque faille notée, sur sa branche `fix/sec-XX-…` :

1. **Commit 1 — `test(sec-XX): … - rouge`** : on ajoute seulement le test d'attaque dans `tests/securite/`. Le code est encore celui de la v1 → le test **échoue** (la faille existe).
2. **Commit 2 — `fix(sec-XX): …`** : on corrige seulement la cause dans `src/`. Le même test **passe** (l'attaque échoue).

L'ordre des deux commits dans l'historique Git est la preuve que le test a été écrit **avant** la correction.

## Tableau récapitulatif

| Faille | OWASP | Test d'attaque | Nb tests | Commit rouge | Commit vert | Preuve rouge | Preuve verte | Statut |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SEC-01 | A07 Authentification | [`tests/securite/sec-01.test.js`](../../tests/securite/sec-01.test.js) | 3 | `6796d81` | `580c97d` | [txt](sec-01-rouge.txt) · [image](sec-01-rouge.png) | [txt](sec-01-vert.txt) · [image](sec-01-vert.png) | ✅ Corrigée (#15, PR #37) |
| SEC-02 | A01 Contrôle d'accès | [`tests/securite/sec-02.test.js`](../../tests/securite/sec-02.test.js) | 9 | `04be841` | `9afda27` | [txt](sec-02-rouge.txt) · [image](sec-02-rouge.png) | [txt](sec-02-vert.txt) · [image](sec-02-vert.png) | ✅ Corrigée (#16, PR #41) |
| SEC-03 | A03 Injection SQL | [`tests/securite/sec-03.test.js`](../../tests/securite/sec-03.test.js) | 4 | `92d272e` | `5401b65` | [txt](sec-03-rouge.txt) · [image](sec-03-rouge.png) | [txt](sec-03-vert.txt) · [image](sec-03-vert.png) | ✅ Corrigée (#17, PR #31) |

### SEC-01 — détail

| Test d'attaque | v1 (`6796d81`) | v2 (`580c97d`) |
| --- | --- | --- |
| Le mot de passe de l'admin n'est pas stocké en clair (hash bcrypt) | ✕ la base contient `admin123` | ✓ `$2b$10$…` |
| 5 essais ratés, puis le bon mot de passe : connexion refusée (429) | ✕ connexion réussie (302 vers le tableau de bord) | ✓ 429 « Compte bloqué » |
| Non-régression : un caissier se connecte normalement | ✓ | ✓ |

Le troisième test vérifie que la correction ne casse pas l'usage normal.

![SEC-01 rouge](sec-01-rouge.png)

![SEC-01 vert](sec-01-vert.png)

### SEC-03 — détail

| Test d'attaque | v1 (`92d272e`) | v2 (`5401b65`) |
| --- | --- | --- |
| `' OR '1'='1` n'affiche aucun produit | ✕ les 6 produits s'affichent | ✓ « Aucun produit » |
| `UNION SELECT … FROM utilisateurs` ne montre pas les mots de passe | ✕ `admin123` s'affiche dans la liste | ✓ |
| Injection booléenne à l'aveugle (technique de sqlmap) | ✕ la réponse révèle la 1ʳᵉ lettre du mot de passe admin | ✓ |
| Recherche légitime `d'arachide` | ✕ erreur 500 | ✓ « Huile d'arachide 1 L » trouvée |

Le dernier test vérifie que la **cause** est corrigée et pas seulement le symptôme : la « mauvaise correction » (interdire l'apostrophe) aurait bloqué l'attaque mais cassé cette recherche normale.

![SEC-03 rouge](sec-03-rouge.png)

![SEC-03 vert](sec-03-vert.png)

### SEC-02 — détail

| Test d'attaque | v1 (`04be841`) | v2 (`9afda27`) |
| --- | --- | --- |
| Le caissier envoie lui-même `POST /produits/:id/prix` | ✕ prix changé (302) | ✓ 403 « Accès refusé », prix intact |
| Le caissier ajoute un produit ou réapprovisionne le stock | ✕ formulaire ouvert (200), ajout et stock acceptés | ✓ 403 |
| Le caissier supprime une vente encaissée (menace M2) | ✕ vente supprimée (302) | ✓ 403, vente conservée |
| Le gérant supprime une vente (réservé à l'admin) | ✕ vente supprimée (302) | ✓ 403 |
| Le caissier ouvre `/ventes/:id` d'un collègue (IDOR) | ✕ 200, nom et téléphone du client affichés | ✓ 403 |
| Le caissier télécharge `/factures/:id` d'un collègue (IDOR) | ✕ 200, PDF envoyé | ✓ 403 |
| Non-régression : le caissier voit sa vente et sa facture | ✓ | ✓ |
| Non-régression : le gérant voit toutes les ventes et change un prix | ✓ | ✓ |
| Non-régression : l'admin supprime une vente | ✓ | ✓ |

La cause est traitée côté serveur : `requireRole` vérifie le rôle de la session et `peutVoirVente` vérifie le propriétaire. Cacher un bouton dans la page (la « mauvaise correction ») ne bloquait aucune de ces requêtes envoyées à la main.

![SEC-02 rouge](sec-02-rouge.png)

![SEC-02 vert](sec-02-vert.png)

## Produire les preuves d'une faille (Moh pour SEC-01, Kelly pour SEC-02)

```bash
# Sur la branche fix/sec-XX-…, juste après le commit du test rouge :
node scripts/preuve-tests.js sec-01        # écrit docs/preuves-tests/sec-01-rouge.txt
# … corriger, committer le fix, puis :
node scripts/preuve-tests.js sec-01        # écrit docs/preuves-tests/sec-01-vert.txt
# Images pour le rapport et les slides (Python + Pillow) :
python scripts/capture-preuve.py docs/preuves-tests/sec-01-rouge.txt
python scripts/capture-preuve.py docs/preuves-tests/sec-01-vert.txt
```

Le script lance uniquement `tests/securite/sec-XX*.test.js` et choisit tout seul le suffixe `-rouge` ou `-vert` selon le résultat. Il note la branche, le commit et le tag testés. Envoyez-moi les fichiers (ou faites une PR sur `docs/preuves-tests`) et je complète le tableau.

## Rejouer la preuve sur les tags (démonstration de soutenance)

Une fois les tags posés par Moh, le **même** fichier de test est lancé sur les deux versions :

```bash
# v1 : le code vulnérable avec les tests de la v2 → ROUGE
git checkout v1-vulnerable
git checkout v2-securisee -- tests/securite
npm test -- securite

# v2 : → VERT
git checkout v2-securisee
npm test -- securite
```

À la fin, `git checkout develop` pour revenir à la branche de travail (le `git checkout v2-securisee -- tests/securite` sur la v1 ne modifie qu'une copie locale, rien n'est commité).

## Captures d'écran à ajouter au rapport

Les images `sec-XX-rouge.png` / `sec-XX-vert.png` sont générées à partir de la vraie sortie des tests. Pour le rapport, ajouter aussi des captures prises à la main :

- [ ] terminal VS Code : `npm test -- securite` sur `v1-vulnerable` (rouge) ;
- [ ] terminal VS Code : `npm test -- securite` sur `v2-securisee` (vert) ;
- [ ] onglet **Actions** de GitHub : CI verte sur `develop` après les 3 corrections ;
- [ ] historique Git des 3 branches `fix/` montrant le commit `test(…) - rouge` avant le commit `fix(…)`.
