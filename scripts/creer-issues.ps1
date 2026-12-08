# Crée les 26 issues du projet sur GitHub et les assigne (à lancer une seule fois par Moh).
# Prérequis : GitHub CLI installé (https://cli.github.com) puis "gh auth login".
# Dia et Kelly doivent avoir accepté l'invitation de collaborateur avant.
# Usage (PowerShell, à la racine du projet) :  .\scripts\creer-issues.ps1

# --- À REMPLIR : pseudos GitHub ---
$MOH   = "pseudo-github-moh"
$DIA   = "pseudo-github-dia"
$KELLY = "pseudo-github-kelly"

$issues = @(
  @{ t = "Créer le dépôt, package.json, structure Express, README, CONTRIBUTING, .gitignore"; a = @($MOH); p = 1 },
  @{ t = "Cahier des charges + rôles utilisateurs"; a = @($MOH); p = 1 },
  @{ t = "Modèles de données + connexion SQLite"; a = @($DIA); p = 1 },
  @{ t = "Module authentification + rôles (v1, mots de passe en clair)"; a = @($MOH); p = 2 },
  @{ t = "Module produits et stock"; a = @($DIA); p = 2 },
  @{ t = "Module ventes, factures PDF, paiement espèces/Mobile Money simulé"; a = @($DIA); p = 2 },
  @{ t = "Module clients et crédits (carnet de dettes)"; a = @($KELLY); p = 2 },
  @{ t = "Tableau de bord + journal d'activité"; a = @($KELLY); p = 2 },
  @{ t = "Modèle de menaces STRIDE + diagramme de flux de données"; a = @($MOH); p = 3 },
  @{ t = "Revue de code manuelle : auth + ventes"; a = @($KELLY); p = 3 },
  @{ t = "Revue de code manuelle : produits + clients"; a = @($MOH); p = 3 },
  @{ t = "Scans automatiques : ESLint security, Semgrep, npm audit, gitleaks"; a = @($KELLY); p = 3 },
  @{ t = "Test dynamique : OWASP ZAP + tests manuels (SQLi, XSS, IDOR, CSRF)"; a = @($KELLY, $DIA); p = 3 },
  @{ t = "Tableau des vulnérabilités avec score CVSS et priorité"; a = @($KELLY); p = 3 },
  @{ t = "SEC-01 : bcrypt, politique de mots de passe, verrouillage après 5 échecs"; a = @($MOH); p = 4 },
  @{ t = "SEC-02 : middleware de rôles + correction IDOR"; a = @($MOH); p = 4 },
  @{ t = "SEC-03 : injections SQL (requêtes paramétrées) + express-validator"; a = @($DIA); p = 4 },
  @{ t = "SEC-04/05 : XSS (EJS), jetons CSRF, helmet"; a = @($DIA); p = 4 },
  @{ t = "SEC-06 : secrets dans .env, cookies sécurisés, HTTPS, express-rate-limit"; a = @($KELLY); p = 4 },
  @{ t = "SEC-08/10 : journal d'audit infalsifiable + sauvegarde chiffrée"; a = @($KELLY); p = 4 },
  @{ t = "Tests automatisés de sécurité (Jest + Supertest)"; a = @($DIA); p = 5 },
  @{ t = "Pipeline GitHub Actions : tests, lint, npm audit bloquant"; a = @($MOH); p = 5 },
  @{ t = "Re-scan de la v2 et comparaison avant/après"; a = @($KELLY); p = 5 },
  @{ t = "Guide de sécurité pour le commerçant"; a = @($KELLY); p = 5 },
  @{ t = "Rapport final PDF"; a = @($MOH, $DIA, $KELLY); p = 6 },
  @{ t = "Slides + scénario de démo de soutenance"; a = @($MOH, $DIA, $KELLY); p = 6 }
)

# Labels de phase (ignore l'erreur s'ils existent déjà)
1..6 | ForEach-Object { gh label create "phase-$_" --color "0E8A16" 2>$null }
gh label create "securite" --color "D93F0B" 2>$null

foreach ($i in $issues) {
  $assignees = $i.a -join ","
  gh issue create --title $i.t --body "Phase $($i.p) — voir le plan du projet." --assignee $assignees --label "phase-$($i.p)"
}

Write-Host "Issues créées."
