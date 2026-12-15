# Modèle de menaces — GestCom Mali

Responsable : Moh · Issues #9 (diagramme et frontières) et #10 (STRIDE priorisé)

**Résultat en une phrase :** la menace la plus grave est un caissier qui change un prix ou supprime une vente (priorité 9/9). Viennent ensuite le vol de compte par mot de passe deviné ou lu en clair, et l'injection SQL dans la recherche (6/9). Ces trois menaces deviennent les failles notées SEC-02, SEC-01 et SEC-03.

## 1. Diagramme de flux de données (issue #9)

![Diagramme de flux de données de GestCom Mali](dfd.png)

Source du diagramme : [`dfd.dot`](dfd.dot) (Graphviz). Pour le régénérer : `dot -Tpng docs/dfd.dot -o docs/dfd.png`.

### Éléments du diagramme

| Type | Élément | Rôle |
| --- | --- | --- |
| Entité externe | Caissier | Enregistre les ventes ; poste partagé, connaissance informatique limitée |
| Entité externe | Gérant / Admin | Gère les produits, les prix, les utilisateurs et consulte les rapports |
| Entité externe | Opérateur Mobile Money | Orange Money / Moov Money (simulé dans le projet) |
| Processus 1 | Authentification + session | Vérifie téléphone et mot de passe, crée la session |
| Processus 2 | Produits + recherche | Liste, recherche et modification des produits |
| Processus 3 | Ventes + factures | Enregistre une vente, diminue le stock, génère le PDF |
| Processus 4 | Clients + crédits | Carnet de dettes et remboursements |
| Processus 5 | Modifier un prix / supprimer une vente | Actions réservées à l'admin et au gérant |
| Processus 6 | Tableau de bord + journal | Chiffre d'affaires, historique des actions |
| Processus 7 | Sauvegarde | Copie de la base vers un support externe |
| Stockage D1 | `gestcom.db` (SQLite) | Utilisateurs, produits, ventes, clients, crédits, journal |
| Stockage D2 | Copie de sauvegarde | Clé USB ou autre PC |

### Frontières de confiance

Une frontière de confiance est un endroit où une donnée passe d'une zone qu'on ne contrôle pas à une zone qu'on doit protéger. Toute donnée qui franchit une frontière doit être vérifiée **côté serveur**.

| Frontière | Entre | Ce qui la traverse | Pourquoi c'est une frontière |
| --- | --- | --- | --- |
| **F1** | Navigateur → serveur Express | Identifiants, texte de recherche, montants, prix | Tout ce qui vient du navigateur peut être modifié par l'utilisateur (Burp, outils du navigateur) |
| **F2** | Rôle caissier → fonctions admin / gérant | Changement de prix, suppression de vente, journal | Le caissier est un utilisateur légitime, mais il ne doit pas avoir les droits du propriétaire |
| **F3** | Serveur → base SQLite | Requêtes SQL, mots de passe | Une donnée mal filtrée peut devenir du code SQL ; la base contient tout |
| **F4** | Serveur → support de sauvegarde | Copie complète de la base | La copie quitte le PC et peut être perdue ou volée |
| **F5** | Serveur → opérateur Mobile Money | Demande et confirmation de paiement | Une fausse confirmation peut faire accepter un paiement jamais reçu |

## 2. Analyse STRIDE et priorités (issue #10)

### Méthode

- **STRIDE** : S = usurpation d'identité, T = altération, R = répudiation, I = fuite d'information, D = déni de service, E = élévation de privilèges.
- **Probabilité (P)** : 1 = rare, demande des compétences ou un accès physique ; 2 = possible ; 3 = très probable dans une boutique.
- **Impact (I)** : 1 = gêne ; 2 = perte limitée ou fuite de quelques données ; 3 = perte d'argent directe ou fuite de toutes les données clients.
- **Priorité = P × I** : 9 = critique · 6 = élevée · 3 ou 4 = moyenne · 1 ou 2 = faible.

### Tableau des menaces (triées par priorité)

| # | STRIDE | Menace | Frontière | P | I | P×I | Priorité | Justification | Suite donnée |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M1 | E | Un caissier change le prix d'un produit (ex. baisse le prix, encaisse le vrai prix et garde la différence) | F2 | 3 | 3 | **9** | Critique | Le caissier est souvent seul à la caisse ; le serveur ne vérifie pas son rôle ; perte d'argent directe et invisible | **SEC-02** (faille notée) |
| M2 | E | Un caissier supprime une vente déjà encaissée | F2 | 2 | 3 | **6** | Élevée | Même cause que M1 ; l'argent de la vente disparaît des comptes | **SEC-02** |
| M3 | S | Deviner le mot de passe de l'admin ou du gérant | F1 | 2 | 3 | **6** | Élevée | Mots de passe courts et partagés au Mali (ex. « admin123 ») ; aucune limite d'essais ; on obtient tous les droits | **SEC-01** (faille notée) |
| M4 | I | Lire les mots de passe stockés en clair dans la base | F3 | 2 | 3 | **6** | Élevée | Le fichier `gestcom.db` est sur un PC partagé ; les mêmes mots de passe servent souvent pour Mobile Money | **SEC-01** |
| M5 | I | Injection SQL dans la recherche de produits | F1, F3 | 2 | 3 | **6** | Élevée | Champ utilisé toute la journée par tous ; permet de lire toute la base (mots de passe, dettes, ventes) — l'écriture s'est révélée impossible pendant l'audit | **SEC-03** (faille notée, [dossier](audit/sec-03.md)) |
| M6 | S | Accepter une fausse confirmation Mobile Money (faux SMS montré par un client) | F5 | 2 | 3 | **6** | Élevée | Fraude courante au Mali ; pas d'attaque sur le code, mais une procédure à vérifier | Recommandation (guide du commerçant) |
| M7 | D | Perte de données après une coupure de courant, sans sauvegarde | F4 | 2 | 3 | **6** | Élevée | Coupures fréquentes ; perte du carnet de dettes = argent non récupérable | Recommandation (sauvegarde automatique) |
| M8 | I | Un caissier consulte la facture ou les dettes d'un client qui n'est pas le sien en changeant l'identifiant dans l'adresse (IDOR) | F2 | 2 | 2 | 4 | Moyenne | Données personnelles exposées (loi 2013-015), sans perte d'argent directe | **SEC-02** |
| M9 | R | Un employé nie avoir supprimé une vente ou changé un prix | F2 | 2 | 2 | 4 | Moyenne | Sans journal fiable, impossible de prouver qui a fait quoi | Journal d'activité (bonus) |
| M10 | I | Vol de la copie de sauvegarde (clé USB) | F4 | 1 | 3 | 3 | Moyenne | Demande un accès physique, mais la copie contient tout et n'est pas chiffrée | Bonus : sauvegarde chiffrée |
| M11 | T | Modification directe du fichier `gestcom.db` | F3 | 1 | 3 | 3 | Moyenne | Demande un accès au PC et des connaissances techniques | Recommandation (session Windows protégée) |
| M12 | S | Vol de session sur le Wi-Fi de la boutique (cookie sans `secure` / `httpOnly`) | F1 | 1 | 3 | 3 | Moyenne | Application utilisée en local ; risque faible mais réel si le Wi-Fi est ouvert | Bonus : cookies sécurisés + HTTPS |
| M13 | T | Script injecté dans le nom d'un client (XSS) | F1 | 1 | 2 | 2 | Faible | Demande un utilisateur malveillant connecté ; impact limité à l'affichage | Bonus : échappement EJS |
| M14 | T | Action déclenchée à l'insu de l'utilisateur depuis un autre site (CSRF) | F1 | 1 | 2 | 2 | Faible | Peu probable : application locale, peu de navigation externe sur le poste | Bonus : jeton CSRF |

## 3. Des menaces aux trois failles notées

| Faille notée | Menaces couvertes | Priorité maximale | Pourquoi elle est retenue |
| --- | --- | --- | --- |
| **SEC-02** Contrôle d'accès | M1, M2, M8 | 9 (critique) | Menace la plus grave pour un commerçant : la fraude interne du caissier |
| **SEC-01** Authentification | M3, M4 | 6 (élevée) | Un mot de passe volé donne tous les droits, et les habitudes de mots de passe sont faibles |
| **SEC-03** Injection SQL | M5 | 6 (élevée) | Une seule faille suffit pour lire toute la base, y compris le mot de passe du patron |

M6 et M7 ont aussi une priorité élevée, mais elles ne se corrigent pas dans le code. Elles sont traitées par des recommandations dans le guide du commerçant (vérifier chaque paiement dans l'application Orange Money ou Moov Money, sauvegarde automatique quotidienne).
