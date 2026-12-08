# Règles de contribution

## Branches

- `main` : versions rendues uniquement (tags `v1-vulnerable`, `v2-securisee`). Personne ne pousse directement dessus.
- `develop` : branche de travail commune.
- Une branche par issue, créée depuis `develop` :
  - `feature/...` nouvelle fonctionnalité (ex. `feature/produits-stock`)
  - `audit/...` documents et résultats d'audit (ex. `audit/sast`)
  - `fix/sec-XX-...` correction de la faille SEC-XX (ex. `fix/sec-03-injection`)
  - `test/...`, `docs/...`, `ci/...`

## Cycle de travail

```bash
git checkout develop
git pull origin develop
git checkout -b feature/ma-tache
# ... coder ...
git add .
git commit -m "feat(produits): ajout de la liste des produits (#5)"
git push -u origin feature/ma-tache
```

Puis sur GitHub : **Compare & pull request** vers `develop`, écrire `Closes #<numéro>` dans la description, demander la relecture d'un coéquipier.

## Messages de commit

Format : `type(module): description (#issue)`

Types : `feat`, `fix`, `security`, `test`, `docs`, `chore`, `ci`.

## Interdits

- Pousser sur `main` sans Pull Request
- Commiter `.env`, un fichier `.db`, un mot de passe ou une clé
- Commiter `node_modules/`
