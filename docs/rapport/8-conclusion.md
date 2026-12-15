# 8. Conclusion

Rédacteur : Moh · Issue #23 (partie 8 du rapport)

## 8.1 Bilan

Nous avons construit une application de gestion commerciale adaptée aux commerçants maliens, puis nous l'avons auditée et sécurisée selon une démarche vérifiable de bout en bout :

| Étape | Ce qui a été produit |
| --- | --- |
| Modèle de menaces | Diagramme de flux, 5 frontières de confiance, 14 menaces STRIDE priorisées et justifiées |
| Audit | 3 failles reproduites pas à pas, avec preuves (captures, sorties sqlmap) et vecteurs CVSS 3.1 justifiés |
| Corrections | Pour chaque faille : un commit de test rouge, puis un commit qui corrige la cause et rend le test vert |
| Vérification | CI bloquante (tests, analyse statique, audit des dépendances) ; mêmes attaques et scans rejoués sur la v2 ; 109 tests verts |

| Faille | Avant (v1) | Après (v2) | Preuve |
| --- | --- | --- | --- |
| SEC-01 Authentification | Mots de passe en clair ; admin trouvé en 16 essais (CVSS 7,4) | Hash bcrypt ; compte bloqué 15 min après 5 échecs | Test 2 échecs → 3 réussites |
| SEC-02 Contrôle d'accès | Un caissier change les prix, supprime des ventes, voit les factures des autres (CVSS 7,1) | Rôle et propriétaire vérifiés par le serveur ; refus 403 par défaut | Test 6 échecs → 9 réussites |
| SEC-03 Injection SQL | Toute la base lisible par un caissier (CVSS 6,5) | Requête paramétrée ; sqlmap ne trouve plus d'injection | Test 4 échecs → 4 réussites |

## 8.2 Ce que nous avons appris

- **La menace principale vient de l'intérieur.** Pour une boutique, le risque le plus grave n'est pas un pirate lointain, mais l'employé qui a déjà un compte. Le contrôle d'accès côté serveur compte plus que les protections contre l'extérieur.
- **Un score se mesure, il ne se suppose pas.** Pour SEC-03, nous pensions au départ que l'injection permettait de modifier la base (CVSS 8,1). L'audit a montré qu'elle ne permet que de lire, d'où un score de 6,5. Le score repose sur ce qui a été prouvé.
- **Corriger la cause, pas le symptôme.** Interdire l'apostrophe ou cacher un bouton aurait bloqué l'attaque montrée, mais pas la faille. Les tests « non-régression » vérifient que la correction ne casse pas l'usage normal (recherche de « d'arachide », connexion normale).
- **Les outils génériques ne suffisent pas.** ESLint et gitleaks n'ont vu aucune des trois failles. La revue de code et les attaques les ont trouvées, puis quatre règles Semgrep écrites pour le projet les ont retrouvées automatiquement.
- **Le test rouge d'abord.** Écrire l'attaque sous forme de test avant de corriger oblige à définir précisément ce qu'est la faille, et empêche qu'elle revienne.

## 8.3 Limites

- Les paiements Orange Money et Moov Money sont **simulés**. Une vraie intégration exposerait de nouvelles frontières : clés d'API, notifications de paiement à vérifier.
- L'application a été testée en **local**. Une mise en ligne demanderait HTTPS avec un vrai certificat, une sauvegarde hors site et une surveillance.
- Les 19 failles modérées des outils de développement restent signalées, en attente de versions corrigées par leurs auteurs.
- Le blocage par compte ne freine pas un attaquant qui essaie un seul mot de passe sur beaucoup de comptes. Une limite par poste compléterait la protection.
- OWASP ZAP n'a pas été lancé : les tests dynamiques ont été faits à la main et avec sqlmap, en ciblant les trois failles.
- Il n'existe pas encore d'écran de gestion des comptes (création, changement de mot de passe) : c'est l'installateur qui s'en charge.

## 8.4 Perspectives

- Intégrer les **API officielles** des opérateurs Mobile Money, avec vérification de chaque transaction côté serveur.
- Proposer une **application mobile hors ligne** qui se synchronise quand le réseau revient, adaptée aux coupures fréquentes.
- Ajouter la **sauvegarde chiffrée automatique** et un écran de restauration simple pour le commerçant.
- Faire relire l'application par un **audit externe** avant tout déploiement chez de vrais commerçants.
