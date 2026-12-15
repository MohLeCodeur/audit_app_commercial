# 7. Recommandations au commerçant et conformité

Rédacteur : Moh · Issues #22, #23 · Guide complet à imprimer : [`docs/guide-commercant.md`](../guide-commercant.md)

**Résultat :** les corrections du code ne suffisent pas. Deux menaces de priorité élevée (faux SMS Mobile Money, perte de données après une coupure) se traitent par des habitudes, et l'usage du journal par le patron rend la fraude interne visible.

## 7.1 Ce que l'application fait seule, et ce qui reste au commerçant

| Menace | Ce que fait GestCom (v2) | Ce que doit faire le commerçant |
| --- | --- | --- |
| M3/M4 Mot de passe volé | Hash bcrypt, blocage après 5 essais, alerte sur le tableau de bord | Un mot de passe long et unique par personne, différent du code Mobile Money |
| M1/M2 Fraude du caissier | Rôles vérifiés par le serveur, journal en lecture seule | Bon rôle pour chacun ; lire le journal chaque soir (`modification_prix`, `suppression_vente`) |
| M6 Faux paiement Mobile Money | Paiement seulement simulé dans cette version | Vérifier l'arrivée de l'argent dans **son propre** téléphone avant de valider la vente |
| M7 Perte de données | Base dans un seul fichier, facile à copier | Copier `gestcom.db` chaque soir sur une clé USB rangée en lieu sûr |
| M10/M11 Vol ou modification du fichier | (sauvegarde chiffrée non réalisée) | Mot de passe de session Windows ; ne pas laisser le PC en réparation avec la base |
| Appareil partagé | Déconnexion automatique après inactivité, cookie de session protégé | Se déconnecter en quittant la caisse |

## 7.2 Les 10 règles du guide

1. Un compte par personne, jamais de compte partagé.
2. Le bon rôle pour chacun ; jamais « gérant » pour un caissier.
3. Un mot de passe d'au moins 10 caractères, différent du code Mobile Money.
4. Un compte bloqué est un signal : vérifier le journal.
5. Se déconnecter en quittant la caisse.
6. Vérifier chaque paiement Mobile Money dans son propre téléphone.
7. Lire le journal d'activité chaque soir (2 minutes).
8. Comparer la caisse et les « Ventes du jour ».
9. Sauvegarder `gestcom.db` chaque soir et ranger la copie en lieu sûr.
10. Protéger l'ordinateur : mot de passe Windows, mises à jour, pas de logiciels douteux.

Le guide est écrit en français simple, pour être imprimé et affiché près de la caisse.

## 7.3 Conformité à la loi n°2013-015

GestCom enregistre des **données personnelles** (nom, téléphone, quartier et dettes des clients). Au Mali, elles sont protégées par la loi n°2013-015 du 21 mai 2013, sous le contrôle de l'APDP. Ce que le projet met en place :

| Principe | Mise en œuvre |
| --- | --- |
| Sécurité des données | Contrôle d'accès (SEC-02), aucune injection (SEC-03), mots de passe hachés (SEC-01), protection CSRF et en-têtes de sécurité |
| Accès limité au strict nécessaire | Le caissier ne voit ni le carnet de dettes ni les ventes de ses collègues |
| Traçabilité | Journal en lecture seule de toutes les actions sensibles |
| Minimisation | Seuls le nom, le téléphone, le quartier et les dettes sont enregistrés |
| Information du commerçant | Guide : ne jamais communiquer la liste des clients ; répondre aux demandes d'accès et de correction d'un client |

Une boutique qui utiliserait GestCom en vrai devrait aussi vérifier auprès de l'APDP les formalités qui s'appliquent à ce type de fichier de clients.
