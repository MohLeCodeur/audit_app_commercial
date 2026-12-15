# 6.2 Vérification — attaques et scans avant / après

Rédacteur : Moh · Issues #11, #21, #23 · Détail : [`docs/audit/comparaison-avant-apres.md`](../audit/comparaison-avant-apres.md)

**Résultat :** sur la v1, toutes les attaques réussissent, et les règles Semgrep du projet signalent les trois failles. Sur la v2, plus aucune attaque ne passe et Semgrep ne signale plus rien. Les outils génériques (ESLint, gitleaks) n'avaient vu aucune des trois failles.

## 6.2.1 Attaques rejouées

| Faille | Attaque | v1 | v2 |
| --- | --- | --- | --- |
| SEC-01 | Lecture de la table `utilisateurs` | Mots de passe en clair | Hash bcrypt |
| SEC-01 | Dictionnaire de 16 mots de passe sur l'admin | Trouvé au 16e essai (229 ms) | Bloqué au 6e (429), même le bon mot de passe |
| SEC-02 | Caissier : changement de prix | 17 500 → 1 000 FCFA | 403, prix intact |
| SEC-02 | Caissier : vente et facture d'un collègue | Facture PDF obtenue | 403 |
| SEC-02 | Caissier : suppression d'une vente | Vente effacée | 403, vente conservée |
| SEC-03 | `zzz' OR 1=1--` puis `UNION` | Tous les produits, puis les mots de passe | « Aucun produit » |
| SEC-03 | sqlmap | 2 techniques, table `utilisateurs` extraite | « not injectable » |

## 6.2.2 Outils automatiques

| Outil | v1 | v2 |
| --- | --- | --- |
| Semgrep 1.189 — 4 règles écrites pour le projet ([`semgrep-gestcom.yml`](../audit/semgrep-gestcom.yml)) | **4 alertes** : SEC-01, SEC-02, SEC-03, secret de session | **0** |
| ESLint + eslint-plugin-security | 0 | 0 |
| npm audit — dépendances de production | 1 élevée (`tar`) | **0** |
| npm audit — toutes les dépendances | 20 (1 élevée, 19 modérées) | 19 modérées (outils de test seulement) |
| gitleaks 8.24 — historique Git (28 commits) | Aucun secret | Aucun secret |
| Tests Jest | Tests de sécurité rouges (2 + 6 + 4 échecs) | **109 tests verts** |

## 6.2.3 Enseignements

- **L'analyse générique ne remplace pas l'audit.** ESLint n'a pas de règle pour le SQL construit par concaténation. SEC-01 et SEC-02 sont des défauts de logique : ce qui est stocké, qui a le droit. Les trois failles ont été trouvées par la revue de code et les attaques.
- **Écrire ses propres règles est efficace.** Une fois la faille comprise, une règle Semgrep de quelques lignes la retrouve automatiquement. La règle d'injection suit la donnée depuis `req.query` ou `req.body` jusqu'à la requête SQL. Ajoutées à la CI, ces règles empêcheraient la faille de revenir.
- **Un faux positif a été corrigé.** La première règle d'injection signalait `MESSAGES.get(req.query.ok)`, une lecture dans un `Map`. Elle a été restreinte aux appels à la base de données.
- **Limite.** OWASP ZAP n'a pas été lancé. Les tests dynamiques ont été faits à la main et avec sqlmap, en ciblant les trois failles.
