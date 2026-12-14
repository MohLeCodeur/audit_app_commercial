# Crée les 24 issues du projet sur GitHub et les assigne (à lancer une seule fois par Moh).
# Prérequis : GitHub CLI installé (https://cli.github.com) puis "gh auth login".
# Dia et Kelly doivent avoir accepté l'invitation de collaborateur avant.
# Usage (PowerShell, à la racine du projet) :  .\scripts\creer-issues.ps1

# --- À REMPLIR : pseudos GitHub ---
$MOH   = "pseudo-github-moh"
$DIA   = "pseudo-github-dia"
$KELLY = "pseudo-github-kelly"

$issues = @(
  @{ t = "Créer le dépôt, structure Express, README, CONTRIBUTING"; a = @($MOH); p = 1 },
  @{ t = "Cahier des charges + rôles utilisateurs"; a = @($MOH); p = 1 },
  @{ t = "Modèles de données + connexion SQLite"; a = @($DIA); p = 1 },
  @{ t = "Authentification + rôles (v1 : mots de passe en clair, essais illimités = SEC-01)"; a = @($MOH); p = 2 },
  @{ t = "Produits et stock + recherche (v1 : SQL concaténé = SEC-03, prix modifiable par tous = SEC-02)"; a = @($DIA); p = 2 },
  @{ t = "Ventes, factures PDF, paiement espèces/Mobile Money simulé"; a = @($DIA); p = 2 },
  @{ t = "Clients et crédits (carnet de dettes)"; a = @($KELLY); p = 2 },
  @{ t = "Tableau de bord + journal d'activité"; a = @($KELLY); p = 2 },
  @{ t = "Diagramme de flux avec frontières de confiance"; a = @($MOH); p = 3 },
  @{ t = "STRIDE : menaces par frontière, priorités justifiées"; a = @($MOH); p = 3 },
  @{ t = "Scans : ESLint security, Semgrep, npm audit, gitleaks"; a = @($KELLY); p = 3 },
  @{ t = "SEC-01 : reproduire, preuve, vecteur CVSS"; a = @($KELLY); p = 3 },
  @{ t = "SEC-02 : reproduire, preuve, vecteur CVSS"; a = @($KELLY); p = 3 },
  @{ t = "SEC-03 : reproduire, preuve, vecteur CVSS"; a = @($MOH); p = 3 },
  @{ t = "SEC-01 : test rouge, puis bcrypt + blocage après 5 échecs"; a = @($MOH); p = 4 },
  @{ t = "SEC-02 : test rouge, puis contrôle des rôles et du propriétaire"; a = @($KELLY); p = 4 },
  @{ t = "SEC-03 : test rouge, puis requêtes paramétrées"; a = @($DIA); p = 4 },
  @{ t = "Durcissement (bonus) : helmet, .env, cookies sécurisés, CSRF"; a = @($DIA); p = 4 },
  @{ t = "Dossier des preuves : captures rouge/vert + tableau récapitulatif"; a = @($DIA); p = 4 },
  @{ t = "CI GitHub Actions : tests, lint, npm audit"; a = @($MOH); p = 5 },
  @{ t = "Nouveau scan de la v2 et comparaison avant/après"; a = @($KELLY); p = 5 },
  @{ t = "Guide du commerçant + recommandations (loi 2013-015)"; a = @($KELLY); p = 5 },
  @{ t = "Rapport final PDF"; a = @($MOH, $DIA, $KELLY); p = 6 },
  @{ t = "Slides + scénario de démonstration"; a = @($MOH, $DIA, $KELLY); p = 6 }
)

# Labels de phase (ignore l'erreur s'ils existent déjà)
1..6 | ForEach-Object { gh label create "phase-$_" --color "0E8A16" 2>$null }
gh label create "securite" --color "D93F0B" 2>$null

foreach ($i in $issues) {
  $assignees = $i.a -join ","
  gh issue create --title $i.t --body "Phase $($i.p) — voir le plan du projet." --assignee $assignees --label "phase-$($i.p)"
}

Write-Host "Issues créées."
