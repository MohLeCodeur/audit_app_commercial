# Tableau des vulnérabilités

Responsable : Kelly (issue #14)

| ID | Catégorie OWASP | Emplacement | Risque (P×I) | CVSS | Statut | Commit de correction |
| --- | --- | --- | --- | --- | --- | --- |
| SEC-01 | A07 Authentification | | | | Ouverte | |
| SEC-02 | A01 Contrôle d'accès | | | | Ouverte | |
| SEC-03 | A03 Injection SQL | `src/routes/produits.routes.js` l. 69, `GET /produits/recherche` ([dossier](sec-03.md)) | 2 × 3 = 6 | 6,5 `AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N` | Corrigée | `5401b65` (test rouge `92d272e`) |
| SEC-04 | A03 XSS | | | | Ouverte | |
| SEC-05 | A01 CSRF | | | | Ouverte | |
| SEC-06 | A05 Mauvaise configuration | `src/app.js` (secret de session) | | | Ouverte | |
| SEC-07 | A04 Conception | | | | Ouverte | |
| SEC-08 | A09 Journalisation | | | | Ouverte | |
| SEC-09 | A06 Composants vulnérables | | | | Ouverte | |
| SEC-10 | A02 Cryptographie | | | | Ouverte | |
