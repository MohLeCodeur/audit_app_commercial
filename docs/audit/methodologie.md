# Méthodologie d'audit

Responsables : Moh, Kelly · Référentiel : OWASP Top 10 (2021) · Score : CVSS 3.1 et priorité Probabilité × Impact

| Étape | Méthode | Outils | Résultat |
| --- | --- | --- | --- |
| 1. Modèle de menaces | Diagramme de flux, frontières de confiance, STRIDE priorisé | Graphviz | [modele-menaces.md](../modele-menaces.md) |
| 2. Revue de code manuelle | Lecture des routes qui franchissent une frontière (F1, F2, F3) : d'où vient la donnée, qui a le droit | VS Code | SEC-01, SEC-02, SEC-03 identifiées |
| 3. Analyse statique | Règles génériques, puis règles écrites pour le projet | ESLint + eslint-plugin-security, Semgrep 1.189 ([règles](semgrep-gestcom.yml)) | [semgrep-v1.txt](rapports-outils/semgrep-v1.txt), [eslint-v1-v2.txt](rapports-outils/eslint-v1-v2.txt) |
| 4. Dépendances et secrets | Failles connues des paquets, secrets dans l'historique Git | npm audit, gitleaks 8.24 | [npm-audit-avant.txt](rapports-outils/npm-audit-avant.txt), [gitleaks.txt](rapports-outils/gitleaks.txt) |
| 5. Tests dynamiques | Attaques réelles sur l'application en local, avec un compte caissier | curl, navigateur, sqlmap 1.9 | [sec-01.md](sec-01.md), [sec-02.md](sec-02.md), [sec-03.md](sec-03.md) |
| 6. Cotation | Vecteur CVSS 3.1 justifié métrique par métrique, d'après ce qui a été **prouvé** | Calculateur FIRST | [vulnerabilites.md](vulnerabilites.md) |
| 7. Vérification | Mêmes attaques et mêmes scans rejoués sur la v2 ; tests rouge puis vert | Jest + Supertest, CI GitHub Actions | [comparaison-avant-apres.md](comparaison-avant-apres.md) |

Revue croisée : SEC-03 (code de Dia) a été auditée par Moh ; SEC-02 (code de Moh et Dia) a été corrigée par Kelly. Faute de temps dans l'équipe, SEC-01 a été auditée par son propre auteur (Moh) : les preuves brutes sont fournies pour que chacun puisse refaire l'attaque.

Les outils d'attaque (sqlmap, requêtes forgées) n'ont été utilisés que sur notre propre application, en local. La v1 n'a jamais été mise en ligne.
