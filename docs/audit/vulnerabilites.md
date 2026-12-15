# Tableau des vulnérabilités

Responsables : Kelly (SEC-01, SEC-02), Moh (SEC-03) · issues #12, #13, #14. Les lignes « bonus » ne font pas partie des trois failles notées.

| ID | Catégorie OWASP | Emplacement | Risque (P×I) | CVSS | Statut | Commit de correction |
| --- | --- | --- | --- | --- | --- | --- |
| SEC-01 | A07 Authentification | `src/routes/auth.routes.js` l. 25 + stockage en clair, `POST /auth/login` ([dossier](sec-01.md)) | 2 × 3 = 6 | 7,4 `AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:N` | Corrigée | `580c97d` (test rouge `6796d81`) |
| SEC-02 | A01 Contrôle d'accès | `src/middlewares/auth.js` l. 15-16 ; prix, suppression de vente, IDOR ventes/factures ([dossier](sec-02.md)) | 3 × 3 = 9 | 7,1 `AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:H/A:N` | Corrigée | `9afda27` (test rouge `04be841`) |
| SEC-03 | A03 Injection SQL | `src/routes/produits.routes.js` l. 69, `GET /produits/recherche` ([dossier](sec-03.md)) | 2 × 3 = 6 | 6,5 `AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N` | Corrigée | `5401b65` (test rouge `92d272e`) |
| SEC-04 | A03 XSS (bonus) | Vues EJS | 1 × 2 = 2 | — | Non exploitable | Toutes les vues affichent avec `<%= %>` (échappement) ; vérifié par `tests/clients.test.js` ; CSP stricte ajoutée (`503dacd`) |
| SEC-05 | A01 CSRF (bonus) | Tous les formulaires | 1 × 2 = 2 | — | Corrigée | Jeton CSRF + cookie `SameSite=Strict` (`503dacd`, #18) |
| SEC-06 | A05 Mauvaise configuration (bonus) | `src/app.js` (secret de session écrit dans le code) | 1 × 3 = 3 | — | Corrigée | Secret obligatoire dans `.env`, helmet, erreurs sans détail (`503dacd`, #18) |
| SEC-07 | A04 Conception (bonus) | Montants des ventes | 1 × 2 = 2 | — | Non exploitable | Quantités et montants validés côté serveur + `CHECK (total_fcfa >= 0)` dans la base |
| SEC-08 | A09 Journalisation (bonus) | Table `journal` | 2 × 2 = 4 | — | Corrigée | Journal en lecture seule (déclencheurs SQLite) et consultable par le patron (#8) |
| SEC-09 | A06 Composants vulnérables (bonus) | `tar` (via `sqlite3`) | 1 × 3 = 3 | — | Corrigée | `tar` forcé en v8, `npm audit` bloquant en CI (`d6dd43c`, #20) |
| SEC-10 | A02 Cryptographie (bonus) | Cookie de session, sauvegardes | 1 × 3 = 3 | — | Partielle | Cookie `httpOnly` et `secure` en production (`503dacd`) ; sauvegarde chiffrée non réalisée (recommandation du guide) |
