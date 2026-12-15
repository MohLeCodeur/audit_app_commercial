# 3. Modèle de menaces

Rédacteur : Moh · Issue #23 (partie 3 du rapport) · Travail détaillé : [`docs/modele-menaces.md`](../modele-menaces.md) (issues #9 et #10)

**Résultat :** la menace la plus grave pour un commerçant n'est pas un pirate extérieur, mais **son propre caissier qui change un prix ou supprime une vente** (priorité 9/9). Viennent ensuite le vol du mot de passe du patron (6/9) et l'injection SQL dans la recherche (6/9). Ces trois menaces sont devenues les failles étudiées SEC-02, SEC-01 et SEC-03.

## 3.1 Méthode

1. **Diagramme de flux de données** : qui envoie quelles données à quel composant.
2. **Frontières de confiance** : les endroits où une donnée passe d'une zone qu'on ne contrôle pas à une zone qu'on doit protéger. C'est là que les attaques ont lieu.
3. **STRIDE** appliqué à chaque frontière : usurpation (S), altération (T), répudiation (R), fuite d'information (I), déni de service (D), élévation de privilèges (E).
4. **Priorité = Probabilité (1 à 3) × Impact (1 à 3)**, justifiée pour le contexte d'une boutique au Mali : 9 = critique, 6 = élevée, 3 ou 4 = moyenne, 1 ou 2 = faible.

## 3.2 Diagramme de flux et frontières de confiance

![Diagramme de flux de données de GestCom Mali](../dfd.png)

| Frontière | Entre | Ce qui la traverse | Pourquoi c'est une frontière |
| --- | --- | --- | --- |
| **F1** | Navigateur → serveur | Identifiants, recherche, montants, prix | Tout ce qui vient du navigateur peut être modifié par l'utilisateur |
| **F2** | Rôle caissier → fonctions admin / gérant | Changement de prix, suppression de vente | Le caissier est légitime, mais il ne doit pas avoir les droits du propriétaire |
| **F3** | Serveur → base SQLite | Requêtes SQL, mots de passe | Une donnée mal filtrée peut devenir du code ; la base contient tout |
| **F4** | Serveur → sauvegarde | Copie complète de la base | La copie quitte le PC et peut être perdue ou volée |
| **F5** | Serveur → Mobile Money | Demande et confirmation de paiement | Une fausse confirmation peut faire accepter un paiement jamais reçu |

## 3.3 Menaces prioritaires

Le tableau complet compte 14 menaces (voir [`docs/modele-menaces.md`](../modele-menaces.md)). Les sept premières :

| # | STRIDE | Menace | Frontière | P × I | Priorité | Justification | Suite donnée |
| --- | --- | --- | --- | --- | --- | --- | --- |
| M1 | E | Un caissier change le prix d'un produit | F2 | 3 × 3 = 9 | Critique | Souvent seul à la caisse ; perte d'argent directe et invisible | SEC-02 |
| M2 | E | Un caissier supprime une vente encaissée | F2 | 2 × 3 = 6 | Élevée | L'argent de la vente disparaît des comptes | SEC-02 |
| M3 | S | Deviner le mot de passe de l'admin | F1 | 2 × 3 = 6 | Élevée | Mots de passe courts et partagés ; aucune limite d'essais | SEC-01 |
| M4 | I | Lire les mots de passe en clair dans la base | F3 | 2 × 3 = 6 | Élevée | Base sur un PC partagé ; mots de passe souvent réutilisés pour Mobile Money | SEC-01 |
| M5 | I | Injection SQL dans la recherche | F1, F3 | 2 × 3 = 6 | Élevée | Champ utilisé par tous ; permet de lire toute la base | SEC-03 |
| M6 | S | Accepter un faux SMS de paiement Mobile Money | F5 | 2 × 3 = 6 | Élevée | Fraude courante ; ne se corrige pas dans le code | Guide du commerçant |
| M7 | D | Perte de données après une coupure de courant | F4 | 2 × 3 = 6 | Élevée | Coupures fréquentes ; perte du carnet de dettes | Guide du commerçant |

## 3.4 Des menaces aux failles étudiées

| Faille | Menaces couvertes | Priorité max. | Pourquoi elle est retenue |
| --- | --- | --- | --- |
| **SEC-02** Contrôle d'accès | M1, M2, M8 | 9 | Fraude interne du caissier : la menace la plus grave pour un commerçant |
| **SEC-01** Authentification | M3, M4 | 6 | Un mot de passe volé donne tous les droits ; habitudes de mots de passe faibles |
| **SEC-03** Injection SQL | M5 | 6 | Une seule faille suffit pour lire toute la base, y compris le mot de passe du patron |

M6 et M7 ont aussi une priorité élevée, mais ce sont des risques d'organisation, pas des défauts du code. Ils sont traités par des recommandations dans le guide du commerçant (partie 7).
