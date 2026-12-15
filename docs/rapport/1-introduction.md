# 1. Introduction

Rédacteur : Moh · Issue #23 (partie 1 du rapport)

## 1.1 Contexte

Au Mali, l'essentiel du commerce de détail passe par de petites boutiques : alimentations, quincailleries, boutiques de quartier. Leur gestion repose encore souvent sur un cahier : le stock, les ventes du jour, et surtout le **carnet de dettes**, où le commerçant note ce que chaque client lui doit.

Trois évolutions changent ce paysage :

- **le paiement mobile** (Orange Money, Moov Money) est devenu courant, même pour de petits montants ;
- **les commerçants s'équipent** d'un PC ou d'une tablette pour remplacer le cahier ;
- **les données manipulées sont sensibles** : argent de la caisse, dettes des clients, numéros de téléphone.

Une application de gestion commerciale apporte donc un vrai gain au commerçant, mais elle concentre aussi tous les risques en un seul endroit. Un caissier malhonnête, un mot de passe deviné ou une faille dans le code peuvent coûter directement de l'argent au commerçant, ou exposer les données de ses clients. Au Mali, ces données sont protégées par la loi n°2013-015 sur la protection des données à caractère personnel, sous le contrôle de l'APDP.

## 1.2 Problématique

> **Comment vérifier qu'une application de gestion commerciale destinée aux commerçants maliens est sûre, et comment corriger ses failles de manière prouvée ?**

Répondre à cette question demande plus qu'une liste de bonnes pratiques. Il faut :

1. identifier **où** l'application peut être attaquée et **ce qui compte le plus** pour un commerçant ;
2. **démontrer** les failles par des attaques reproductibles, et mesurer leur gravité de façon standard ;
3. corriger la **cause** de chaque faille, pas seulement le symptôme ;
4. **prouver** que la correction fonctionne, avec un test qui échoue avant et réussit après.

## 1.3 Démarche

Nous avons développé **GestCom Mali**, une application web de gestion commerciale (Node.js, Express, SQLite) : produits et stock, ventes et factures, clients et carnet de dettes, paiements simulés, tableau de bord et journal d'activité. L'application existe en deux versions, conservées par des tags Git :

| Version | Tag | Rôle dans le projet |
| --- | --- | --- |
| v1 | `v1-vulnerable` | Application complète contenant **trois failles volontaires et réalistes**, choisies d'après le modèle de menaces. C'est la cible de l'audit. |
| v2 | `v2-securisee` | Même application, failles corrigées à la racine, chaque correction prouvée par un test automatisé |

Le travail s'est déroulé en quatre étapes, qui structurent ce rapport :

| Étape | Résultat | Partie du rapport |
| --- | --- | --- |
| Modèle de menaces | Diagramme de flux, 5 frontières de confiance, 14 menaces STRIDE priorisées | 3 |
| Audit | 3 failles reproduites avec preuves et vecteur CVSS 3.1 | 4 |
| Corrections | Pour chaque faille : test rouge, correction de la cause, test vert | 5 |
| Vérification | Intégration continue, nouveaux scans, comparaison avant / après | 6 |

## 1.4 Les trois failles étudiées

| ID | Faille | Catégorie OWASP Top 10 (2021) | Menace d'origine |
| --- | --- | --- | --- |
| SEC-01 | Mots de passe stockés en clair, essais de connexion illimités | A07 Identification et authentification | M3, M4 |
| SEC-02 | Un caissier peut changer un prix, supprimer une vente ou voir les factures des autres | A01 Contrôle d'accès | M1, M2, M8 |
| SEC-03 | Injection SQL dans la recherche de produits | A03 Injection | M5 |

## 1.5 Organisation de l'équipe

| Membre | Rôle principal | Contributions principales |
| --- | --- | --- |
| Moh | Chef de projet | Dépôt et CI, authentification, tableau de bord et journal, modèle de menaces, audit des trois failles, correction de SEC-01, scans, guide du commerçant |
| Dia | Développeur principal | Produits, ventes et factures, correction de SEC-03, durcissement, preuves rouge / vert |
| Kelly | Développeuse et sécurité | Clients et carnet de dettes, correction de SEC-02 (contrôle des rôles et du propriétaire) |

Tout le travail est tracé dans le dépôt GitHub : une issue par tâche, une branche et une Pull Request relue par tâche, et une intégration continue qui lance les tests, l'analyse statique et l'audit des dépendances à chaque envoi.
