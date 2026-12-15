// Tableau de bord et journal d'activité — Kelly (issue #8)
// Toutes les requêtes sont paramétrées : aucune valeur saisie n'est collée dans le SQL.
const { all, get } = require('../config/db');

// Les dates sont enregistrées en UTC par SQLite (CURRENT_TIMESTAMP) : c'est l'heure du Mali (UTC+0).
const AUJOURDHUI = "date(date_vente) = date('now')";
const CE_MOIS = "strftime('%Y-%m', date_vente) = strftime('%Y-%m', 'now')";

// --- Vue du propriétaire et du gérant : toute la boutique ---
async function indicateursBoutique() {
  const jour = await get(
    `SELECT COUNT(*) AS nb, COALESCE(SUM(total_fcfa), 0) AS total,
            COALESCE(SUM(CASE WHEN mode_paiement = 'credit' THEN total_fcfa ELSE 0 END), 0) AS a_credit
     FROM ventes WHERE ${AUJOURDHUI}`
  );
  const mois = await get(
    `SELECT COUNT(*) AS nb, COALESCE(SUM(total_fcfa), 0) AS total FROM ventes WHERE ${CE_MOIS}`
  );
  const paiementsMois = await all(
    `SELECT mode_paiement, COUNT(*) AS nb, SUM(total_fcfa) AS total
     FROM ventes WHERE ${CE_MOIS} GROUP BY mode_paiement ORDER BY total DESC`
  );
  const ruptures = await all(
    'SELECT id, nom, stock, seuil_alerte FROM produits WHERE stock <= seuil_alerte ORDER BY stock ASC, nom'
  );
  const dettes = await get(
    `SELECT COALESCE(SUM(montant_fcfa - rembourse_fcfa), 0) AS reste,
            COUNT(DISTINCT client_id) AS nb_clients
     FROM credits WHERE montant_fcfa > rembourse_fcfa`
  );
  const debiteurs = await all(
    `SELECT c.id, c.nom, c.telephone, SUM(cr.montant_fcfa - cr.rembourse_fcfa) AS reste,
            MIN(cr.echeance) AS prochaine_echeance
     FROM credits cr JOIN clients c ON c.id = cr.client_id
     WHERE cr.montant_fcfa > cr.rembourse_fcfa
     GROUP BY c.id ORDER BY reste DESC LIMIT 5`
  );
  const meilleursProduits = await all(
    `SELECT p.nom, SUM(l.quantite) AS quantite, SUM(l.quantite * l.prix_unitaire) AS total
     FROM lignes_vente l JOIN ventes v ON v.id = l.vente_id JOIN produits p ON p.id = l.produit_id
     WHERE strftime('%Y-%m', v.date_vente) = strftime('%Y-%m', 'now')
     GROUP BY p.id ORDER BY total DESC LIMIT 5`
  );
  const septJours = await all(
    `SELECT date(date_vente) AS jour, COUNT(*) AS nb, SUM(total_fcfa) AS total
     FROM ventes WHERE date(date_vente) >= date('now', '-6 days')
     GROUP BY date(date_vente) ORDER BY jour DESC`
  );
  const vendeursJour = await all(
    `SELECT u.nom, COUNT(*) AS nb, SUM(v.total_fcfa) AS total
     FROM ventes v JOIN utilisateurs u ON u.id = v.utilisateur_id
     WHERE date(v.date_vente) = date('now')
     GROUP BY u.id ORDER BY total DESC`
  );
  const alertesSecurite = await get(
    `SELECT COUNT(*) AS nb FROM journal
     WHERE action IN ('blocage_compte', 'connexion_refusee_compte_bloque')
       AND date(date_action) >= date('now', '-6 days')`
  );

  return { jour, mois, paiementsMois, ruptures, dettes, debiteurs, meilleursProduits, septJours, vendeursJour, alertesSecurite };
}

// --- Vue du caissier : uniquement SES ventes (pas de chiffres de toute la boutique, SEC-02) ---
async function indicateursCaissier(utilisateurId) {
  const jour = await get(
    `SELECT COUNT(*) AS nb, COALESCE(SUM(total_fcfa), 0) AS total
     FROM ventes WHERE utilisateur_id = ? AND ${AUJOURDHUI}`,
    [utilisateurId]
  );
  const dernieres = await all(
    `SELECT v.id, v.date_vente, v.total_fcfa, v.mode_paiement, c.nom AS client_nom
     FROM ventes v LEFT JOIN clients c ON c.id = v.client_id
     WHERE v.utilisateur_id = ? ORDER BY v.id DESC LIMIT 5`,
    [utilisateurId]
  );
  const ruptures = await all('SELECT nom, stock FROM produits WHERE stock <= seuil_alerte ORDER BY stock ASC, nom');
  return { jour, dernieres, ruptures };
}

// --- Journal d'activité (admin et gérant) ---
const LIMITE_JOURNAL = 200;

async function lireJournal({ action = '', utilisateurId = '' } = {}) {
  const conditions = [];
  const params = [];
  if (action) {
    conditions.push('j.action = ?');
    params.push(action);
  }
  if (/^\d+$/.test(String(utilisateurId))) {
    conditions.push('j.utilisateur_id = ?');
    params.push(Number(utilisateurId));
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const lignes = await all(
    `SELECT j.id, j.date_action, j.action, j.details, u.nom AS utilisateur, u.role
     FROM journal j LEFT JOIN utilisateurs u ON u.id = j.utilisateur_id
     ${where} ORDER BY j.id DESC LIMIT ${LIMITE_JOURNAL}`,
    params
  );
  const actions = await all('SELECT DISTINCT action FROM journal ORDER BY action');
  const utilisateurs = await all('SELECT id, nom, role FROM utilisateurs ORDER BY nom');
  return { lignes, actions: actions.map((a) => a.action), utilisateurs, limite: LIMITE_JOURNAL };
}

module.exports = { indicateursBoutique, indicateursCaissier, lireJournal };
