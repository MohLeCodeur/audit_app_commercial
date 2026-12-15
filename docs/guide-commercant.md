# Guide de sécurité pour le commerçant — GestCom Mali

Issue #22 · À imprimer et à garder près de la caisse

Ce guide explique, en 10 règles simples, comment protéger votre argent et les données de vos clients avec GestCom Mali. L'application se protège déjà toute seule sur beaucoup de points. Ces règles couvrent ce qu'elle ne peut pas faire à votre place.

## Vos comptes et vos mots de passe

**1. Un compte par personne, jamais de compte partagé.**
Chaque employé a son propre numéro et son propre mot de passe. Si tout le monde utilise le compte du patron, le journal ne peut plus dire qui a fait quoi.

**2. Donnez à chacun le bon rôle.**

| Rôle | Pour qui | Ce qu'il peut faire |
| --- | --- | --- |
| Admin | Vous, le propriétaire | Tout, y compris supprimer une vente |
| Gérant | Votre bras droit de confiance | Produits, prix, stock, clients, tableau de bord, journal |
| Caissier | Les employés à la caisse | Vendre et encaisser, voir **ses** ventes |

Un caissier n'a pas besoin de changer les prix : ne lui donnez jamais le rôle de gérant « pour aller plus vite ».

**3. Un vrai mot de passe.**
Au moins 10 caractères, différent pour chaque personne. Évitez le nom de la boutique, votre nom, l'année ou « 123456 ». Une phrase facile à retenir fonctionne bien, par exemple `MonRizArriveLeLundi!`.
N'utilisez **jamais** le même code que pour Orange Money ou Moov Money.

**4. Si un compte est bloqué, demandez-vous pourquoi.**
Après 5 mauvais mots de passe, le compte est bloqué 15 minutes. Si ce n'est pas vous qui vous êtes trompé, quelqu'un a essayé de deviner votre mot de passe. Le tableau de bord affiche alors une alerte rouge. Regardez le journal et faites changer votre mot de passe.

**5. Déconnectez-vous quand vous quittez la caisse.**
Sur un ordinateur ou une tablette partagé, cliquez sur « Déconnexion » avant de partir, même pour quelques minutes. L'application vous déconnecte aussi toute seule après un moment d'inactivité.

## Votre argent

**6. Vérifiez chaque paiement Mobile Money dans votre propre téléphone.**
Un SMS montré par un client peut être faux. Avant de valider la vente et de remettre la marchandise, vérifiez que l'argent est bien arrivé dans **votre** application Orange Money ou Moov Money.

**7. Regardez le journal d'activité chaque soir (2 minutes).**
Menu Tableau de bord, puis Journal d'activité. Vérifiez surtout :
- `modification_prix` : qui a changé un prix, et à combien ?
- `suppression_vente` : seul l'admin peut supprimer une vente ; chaque suppression doit avoir une raison ;
- `blocage_compte` : quelqu'un a essayé de deviner un mot de passe.

Le journal ne peut être ni modifié ni effacé, même par l'admin. C'est votre preuve en cas de désaccord avec un employé.

**8. Comparez la caisse et le tableau de bord.**
Le soir, l'argent en caisse plus les paiements Mobile Money reçus doit correspondre aux « Ventes du jour », moins les ventes à crédit. Un écart répété est un signal d'alerte.

## Vos données

**9. Sauvegardez la base chaque soir, et gardez la copie en lieu sûr.**
Toutes vos données sont dans un seul fichier, `gestcom.db`. Copiez-le chaque soir sur une clé USB réservée à cet usage, et rangez la clé hors de la boutique ou dans un endroit fermé. Avec les coupures de courant, une sauvegarde peut sauver votre carnet de dettes.
Cette copie contient les noms, téléphones et dettes de vos clients : ne la prêtez pas et ne la laissez pas traîner.

**10. Protégez l'ordinateur lui-même.**
- Mettez un mot de passe sur la session Windows.
- Ne laissez pas réparer le PC « en ville » sans avoir retiré ou sauvegardé `gestcom.db`.
- Installez les mises à jour de Windows et de l'antivirus.
- N'installez pas de logiciels de provenance inconnue (clé USB d'un client, sites douteux).

## Les données de vos clients et la loi

Les noms, numéros de téléphone et dettes de vos clients sont des **données personnelles** protégées au Mali par la **loi n°2013-015 du 21 mai 2013** portant protection des données à caractère personnel, sous le contrôle de l'**APDP** (Autorité de Protection des Données à caractère Personnel). En pratique :

- n'enregistrez que ce qui est utile (nom, téléphone, quartier, dette) ;
- ne communiquez jamais la liste de vos clients ou de leurs dettes à quelqu'un d'autre ;
- un client peut vous demander ce que vous avez enregistré sur lui, et faire corriger une erreur.

## En cas de problème

| Situation | Que faire tout de suite |
| --- | --- |
| Un employé quitte la boutique | Faites désactiver son compte ou changer son mot de passe le jour même* |
| Vous pensez qu'on connaît votre mot de passe | Faites changer le mot de passe*, puis regardez le journal des derniers jours |
| Une vente a disparu ou un prix a changé sans raison | Ouvrez le journal : il indique qui, quand et quoi |
| Le PC est volé ou en panne | Réinstallez GestCom sur un autre PC et remettez la dernière sauvegarde `gestcom.db` |

\* Cette version n'a pas encore d'écran de gestion des comptes : c'est la personne qui a installé GestCom qui fait ce changement. Un écran « Mon mot de passe » est prévu dans les évolutions.
