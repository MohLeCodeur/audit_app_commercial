# 9. Annexes

## 9.1 Dépôt et versions

| Élément | Valeur |
| --- | --- |
| Dépôt GitHub | https://github.com/MohLeCodeur/audit_app_commercial |
| Version vulnérable | tag `v1-vulnerable` (commit `d32a613`) |
| Version sécurisée | tag `v2-securisee` (commit `8bab33f`) |
| Technologies | Node.js 22, Express 5, EJS, SQLite, bcryptjs, helmet ; tests Jest + Supertest |
| Intégration continue | GitHub Actions : tests, ESLint, npm audit bloquant (`.github/workflows/securite.yml`) |

## 9.2 Rejouer l'audit

```powershell
git clone https://github.com/MohLeCodeur/audit_app_commercial.git
cd audit_app_commercial
git checkout v1-vulnerable        # ou v2-securisee
npm install
npm run seed                      # comptes de test et produits
npm run dev                       # http://localhost:3000
npm test                          # tests ; sur la v1 les tests de sécurité n'existent pas encore
```

Comptes de test (base locale uniquement) : admin `70000001` / `admin123`, gérant `70000002` / `gerant123`, caissier `70000003` / `caisse123`.

Pour voir un test passer du rouge au vert : `git checkout 6796d81` puis `npm test -- sec-01` (rouge), et `git checkout 580c97d` puis `npm test -- sec-01` (vert). Même principe pour SEC-02 (`04be841` puis `9afda27`) et SEC-03 (`92d272e` puis `5401b65`).

## 9.3 Tableau des vulnérabilités

| ID | OWASP | Emplacement (v1) | P × I | CVSS 3.1 | Statut |
| --- | --- | --- | --- | --- | --- |
| SEC-01 | A07 Authentification | `auth.routes.js` l. 25, `seed.js` l. 17-19 | 6 | 7,4 — `AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:N` | Corrigée (`580c97d`) |
| SEC-02 | A01 Contrôle d'accès | `middlewares/auth.js` l. 15-16 et 4 routes | 9 | 7,1 — `AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:H/A:N` | Corrigée (`9afda27`) |
| SEC-03 | A03 Injection SQL | `produits.routes.js` l. 69 | 6 | 6,5 — `AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N` | Corrigée (`5401b65`) |

Failles bonus (hors grille) : CSRF, configuration (secret de session) et dépendance `tar` sont corrigés. La journalisation est renforcée (journal en lecture seule). XSS et montants négatifs n'étaient pas exploitables. La sauvegarde chiffrée reste à faire.

## 9.4 Preuves

| Preuve | Fichier dans le dépôt |
| --- | --- |
| Dossiers d'audit | `docs/audit/sec-01.md`, `sec-02.md`, `sec-03.md` |
| Attaques SEC-01 et SEC-02 (v1 / v2) | `docs/audit/rapports-outils/attaques-sec01-sec02-v1.txt`, `-v2.txt` |
| sqlmap SEC-03 (v1 / v2) | `docs/audit/rapports-outils/sqlmap-sec03-v1.txt`, `-v2.txt` |
| Semgrep (règles et résultats) | `docs/audit/semgrep-gestcom.yml`, `rapports-outils/semgrep-v1.txt`, `-v2.txt` |
| ESLint, npm audit, gitleaks | `docs/audit/rapports-outils/eslint-v1-v2.txt`, `npm-audit-avant.txt`, `npm-audit-apres.txt`, `gitleaks.txt` |
| Tests rouge / vert | `docs/preuves-tests/` (texte et image pour chaque faille) |
| Modèle de menaces | `docs/modele-menaces.md`, `docs/dfd.png` |
| Guide du commerçant | `docs/guide-commercant.md` |
