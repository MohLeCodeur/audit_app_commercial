# Méthodologie d'audit

Responsable : Kelly

- Référentiel : OWASP Top 10
- Revue de code manuelle (issues #10, #11)
- Analyse statique : ESLint + eslint-plugin-security, Semgrep (issue #12)
- Dépendances : npm audit ; secrets : gitleaks (issue #12)
- Tests dynamiques : OWASP ZAP, Burp Suite Community, tests manuels (issue #13)
- Score : Risque = Probabilité (1–3) × Impact (1–3) ; CVSS v3.1
