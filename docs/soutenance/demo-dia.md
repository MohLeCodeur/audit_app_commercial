# Soutenance — partie 3 (Dia) : tests rouges sur la v1, verts sur la v2

Issue #24 · Durée : **4 minutes** · Juste après les attaques en direct de Kelly (partie 2).

Message à faire passer : *« Les mêmes tests d'attaque échouent sur la v1 et passent sur la v2 : la correction est prouvée, et elle traite la cause. »*

## Préparation (avant la soutenance)

- [ ] Tags `v1-vulnerable` et `v2-securisee` posés par Moh, dépôt à jour : `git fetch --tags`
- [ ] Deux terminaux ouverts côte à côte, police agrandie (Ctrl + molette), `npm install` déjà fait
- [ ] Terminal **gauche** = v1 :
  ```bash
  git checkout v1-vulnerable
  git checkout v2-securisee -- tests/securite tests/helpers
  ```
- [ ] Terminal **droit** = v2 : un deuxième dossier cloné (`git clone … gestcom-v2 && cd gestcom-v2 && git checkout v2-securisee && npm install`)
- [ ] Slide « Rouge → Vert » prête avec les images `docs/preuves-tests/sec-0X-rouge.png` / `-vert.png` (au cas où)
- [ ] **Vidéo de secours** de cette partie enregistrée (Win + G sous Windows, ou OBS)

## Déroulé

| Temps | Action à l'écran | Ce que je dis |
| --- | --- | --- |
| 0:00 | Slide « Rouge avant, vert après » | « Pour chaque faille, nous avons écrit le test d'attaque **avant** de corriger. Le test reste dans le projet : on peut le lancer sur les deux versions. » |
| 0:30 | Terminal gauche : `npm test -- securite` | « Voici la v1. Les tests d'attaque SEC-01, SEC-02 et SEC-03 sont **rouges** : chaque attaque réussit. » |
| 1:00 | Montrer les ✕ de SEC-03 | « Par exemple pour l'injection SQL : `' OR '1'='1` affiche tout le catalogue, et `UNION SELECT` affiche les mots de passe. Le 4ᵉ test est intéressant : une recherche normale, *Huile d'arachide*, fait planter la v1 avec une erreur 500. » |
| 1:30 | Terminal droit : `npm test -- securite` | « Même fichier de tests sur la v2 : tout est **vert**. » |
| 2:00 | Slide code avant / après SEC-03 | « La cause était de coller le texte saisi dans la requête SQL. Nous ne l'avons pas corrigée en interdisant l'apostrophe : le test *Huile d'arachide* l'aurait refusé. Nous utilisons une **requête paramétrée** : la saisie ne peut plus devenir du code. » |
| 2:45 | GitHub → branche `fix/sec-03-injection` → Commits | « L'ordre des commits le prouve : d'abord `test(sec-03) … rouge`, ensuite `fix(sec-03) …`. Même chose pour SEC-01 et SEC-02. » |
| 3:15 | Navigateur sur la v2 : rejouer `' OR '1'='1` dans la recherche | « Et en direct, la même attaque que Kelly vient de montrer : aucun produit. » |
| 3:45 | Passer la parole à Moh | « Moh va maintenant présenter l'organisation et nos recommandations. » |

## Commandes de secours

```bash
# Si un terminal est perdu : relancer seulement SEC-03
npm test -- sec-03
# Si le réseau tombe : tout fonctionne en local (base SQLite en mémoire pour les tests)
# Si le PC plante : lancer la vidéo de secours
```

## Questions probables du jury

| Question | Réponse courte |
| --- | --- |
| « Pourquoi ne pas filtrer les caractères dangereux ? » | Une liste noire oublie toujours un cas et casse des saisies normales (*d'arachide*). La requête paramétrée sépare code et données : il n'y a plus rien à filtrer. |
| « Votre test prouve-t-il qu'il n'y a plus aucune injection ? » | Il prouve que les attaques connues échouent sur cette route. Nous avons aussi vérifié qu'aucune autre requête de `src/` n'est construite avec une saisie ; le nouveau scan de Kelly (Semgrep, partie 6) sert de contre-vérification. *(Adapter selon son résultat.)* |
| « Et sqlmap ? » | Moh le lance en local sur la v1 (partie 4, issue #14). *(Reprendre ici son résultat sur la v1 et sur la v2.)* |
| « Pourquoi échapper `%` et `_` ? » | Ce n'est pas de l'injection SQL, mais sans cela une recherche `%` listerait tout le catalogue : la saisie doit être cherchée telle quelle. |
| « Le CSRF, c'est grave pour une boutique ? » | Faible probabilité (M14), mais la correction est simple : un jeton secret par session sur chaque formulaire, et un cookie `SameSite=Strict`. |
