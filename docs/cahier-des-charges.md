# Cahier des charges — GestCom Mali

Responsable : Moh (issue #2) · Projet de Sécurité logicielle (Moh, Dia, Kelly)

## 1. Contexte

Au Mali, la plupart des boutiques, alimentations et quincailleries gèrent encore leurs ventes dans un cahier : stock, ventes au comptant, ventes à crédit (« carnet de dettes ») et paiements Orange Money ou Moov Money. Cette gestion manuelle provoque des erreurs de caisse, des dettes oubliées et des fraudes difficiles à prouver.

GestCom Mali est une application web simple qui remplace ce cahier. Elle sert aussi de support au projet de sécurité : la version 1 contient volontairement trois failles, que l'équipe audite puis corrige dans la version 2.

## 2. Objectifs

| # | Objectif |
| --- | --- |
| O1 | Enregistrer les produits, les prix en FCFA et le stock, avec alerte de rupture |
| O2 | Enregistrer les ventes et imprimer une facture |
| O3 | Suivre les clients et leurs dettes (ventes à crédit, remboursements) |
| O4 | Donner au propriétaire une vue du chiffre d'affaires du jour et du mois |
| O5 | Limiter ce que chaque employé peut faire selon son rôle |
| O6 | Garder une trace de qui a fait quoi (journal d'activité) |

## 3. Utilisateurs et rôles

| Rôle | Qui | Droits |
| --- | --- | --- |
| Admin | Le propriétaire de la boutique | Tout : utilisateurs, prix, suppression de ventes, rapports, journal |
| Gérant | Le bras droit du propriétaire | Produits, stock, prix, ventes, clients, rapports |
| Caissier | L'employé à la caisse | Enregistrer des ventes et encaisser ; consulter les produits ; rien d'autre |

Règle importante : **un caissier ne doit jamais pouvoir modifier un prix ni supprimer une vente.** C'est la principale source de fraude interne dans une boutique.

## 4. Exigences fonctionnelles

| ID | Module | Exigence | Responsable |
| --- | --- | --- | --- |
| F1 | Authentification | Connexion par numéro de téléphone et mot de passe | Moh |
| F2 | Authentification | Déconnexion ; pages protégées inaccessibles sans connexion | Moh |
| F3 | Authentification | Chaque utilisateur a un seul rôle (admin, gérant, caissier) | Moh |
| F4 | Produits | Lister, ajouter et modifier un produit (nom, catégorie, prix en FCFA, stock, seuil d'alerte) | Dia |
| F5 | Produits | Rechercher un produit par son nom | Dia |
| F6 | Ventes | Créer une vente de plusieurs produits ; le stock diminue automatiquement | Dia |
| F7 | Ventes | Mode de paiement : espèces, Orange Money, Moov Money (simulés) ou crédit | Dia |
| F8 | Ventes | Générer la facture en PDF | Dia |
| F9 | Clients | Lister et ajouter des clients (nom, téléphone, quartier) | Kelly |
| F10 | Crédits | Une vente à crédit crée une dette ; enregistrer les remboursements | Kelly |
| F11 | Tableau de bord | Chiffre d'affaires du jour et du mois, produits en rupture, dettes en cours | Kelly |
| F12 | Journal | Enregistrer connexions, ventes, changements de prix et suppressions | Kelly |

## 5. Exigences non fonctionnelles

- **Langue :** interface en français, montants en FCFA sans décimales.
- **Simplicité :** utilisable par un commerçant peu habitué à l'informatique, sur un PC ou une tablette.
- **Fonctionnement local :** l'application tourne sur le PC de la boutique, car la connexion internet est instable.
- **Sauvegarde :** la base doit pouvoir être copiée facilement (coupures d'électricité).
- **Données personnelles :** les noms, téléphones et dettes des clients sont protégés par la loi n°2013-015 (contrôle de l'APDP).

## 6. Exigences de sécurité (version 2)

Ces exigences ne sont **volontairement pas respectées dans la v1**. Chacune correspond à une faille notée, corrigée et testée en v2.

| ID | Exigence de sécurité | Faille v1 | Tâche de correction |
| --- | --- | --- | --- |
| S1 | Les mots de passe sont hachés (bcrypt) ; le compte est bloqué après 5 essais ratés | SEC-01 | #15 (Moh) |
| S2 | Le serveur vérifie le rôle et le propriétaire avant chaque action sensible | SEC-02 | #16 (Kelly) |
| S3 | Toutes les requêtes SQL sont paramétrées | SEC-03 | #17 (Dia) |

Exigences complémentaires (bonus, tâche #18) : en-têtes de sécurité (helmet), secrets dans `.env`, cookies `httpOnly` et `secure`, protection CSRF.

## 7. Comptes de test

Créés par `npm run seed` (base locale uniquement, jamais en production) :

| Rôle | Téléphone | Mot de passe |
| --- | --- | --- |
| Admin | 70000001 | admin123 |
| Gérant | 70000002 | gerant123 |
| Caissier | 70000003 | caisse123 |

## 8. Hors périmètre

- Vraie connexion aux API Orange Money et Moov Money (paiements simulés).
- Application mobile.
- Gestion de plusieurs boutiques.
- Mise en ligne sur internet (la v1 est volontairement vulnérable).
