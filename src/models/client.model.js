// Modèle clients et crédits (carnet de dettes) — Kelly (issue #7)
//
// Un crédit (table credits) naît :
//   - d'une vente à crédit (module ventes de Dia : vente_id renseigné) ;
//   - ou de la reprise d'une dette notée dans l'ancien cahier papier (vente_id vide).
// Un remboursement augmente credits.rembourse_fcfa, sans jamais dépasser le montant dû.
// Chaque action est tracée dans la table journal (qui, quoi, quand).
//
// Toutes les requêtes passent leurs valeurs par « ? » (requêtes paramétrées).
const { db } = require('../config/db');

// Petites fonctions en promesses, locales au module pour ne pas modifier db.js.
function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
  });
}

// Erreur de saisie : message affichable tel quel au commerçant.
class ErreurClient extends Error {}

const MONTANT_MAX = 100000000; // 100 millions de FCFA : garde-fou contre une faute de frappe

function texte(valeur, max) {
  return String(valeur ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, max);
}

// Numéro malien : 8 chiffres, avec ou sans +223 / 00223 et espaces. Renvoie « 76 12 34 56 ».
function normaliserTelephone(valeur) {
  const brut = String(valeur ?? '').replace(/[\s.-]/g, '');
  if (!brut) return null;
  const chiffres = brut.replace(/^(\+223|00223)/, '');
  if (!/^\d{8}$/.test(chiffres)) {
    throw new ErreurClient('Le téléphone doit contenir 8 chiffres (exemple : 76 12 34 56).');
  }
  return chiffres.replace(/(\d{2})(?=\d)/g, '$1 ');
}

// Montant en FCFA : entier strictement positif, sans décimales.
function lireMontant(valeur) {
  const brut = String(valeur ?? '').replace(/[\s.]/g, '');
  if (!/^\d{1,9}$/.test(brut)) {
    throw new ErreurClient('Le montant doit être un nombre entier de FCFA (sans virgule).');
  }
  const montant = Number(brut);
  if (montant <= 0) throw new ErreurClient('Le montant doit être supérieur à 0 FCFA.');
  if (montant > MONTANT_MAX) throw new ErreurClient('Montant trop élevé : vérifiez la saisie.');
  return montant;
}

function lireDate(valeur) {
  const brut = String(valeur ?? '').trim();
  if (!brut) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(brut) || Number.isNaN(Date.parse(brut))) {
    throw new ErreurClient("La date d'échéance n'est pas valide.");
  }
  return brut;
}

function lireId(valeur) {
  const brut = String(valeur ?? '');
  return /^\d{1,9}$/.test(brut) ? Number(brut) : null;
}

function journaliser(utilisateurId, action, details) {
  return run('INSERT INTO journal (utilisateur_id, action, details) VALUES (?, ?, ?)', [
    utilisateurId,
    action,
    details,
  ]);
}

// --- Clients ---

// Liste des clients avec ce qu'ils doivent encore. Recherche facultative par nom, téléphone ou quartier.
async function listerClients(recherche = '') {
  const q = texte(recherche, 50);
  const filtre = q ? 'WHERE c.nom LIKE ? OR c.telephone LIKE ? OR c.quartier LIKE ?' : '';
  const motif = `%${q}%`;
  return all(
    `SELECT c.id, c.nom, c.telephone, c.quartier,
            COALESCE(SUM(cr.montant_fcfa - cr.rembourse_fcfa), 0) AS reste_fcfa,
            SUM(CASE WHEN cr.montant_fcfa > cr.rembourse_fcfa THEN 1 ELSE 0 END) AS nb_credits_ouverts
       FROM clients c
       LEFT JOIN credits cr ON cr.client_id = c.id
       ${filtre}
      GROUP BY c.id
      ORDER BY reste_fcfa DESC, c.nom`,
    q ? [motif, motif, motif] : []
  );
}

async function creerClient({ nom, telephone, quartier }, utilisateurId) {
  const n = texte(nom, 100);
  if (n.length < 2) throw new ErreurClient('Le nom du client est obligatoire (2 caractères minimum).');
  const tel = normaliserTelephone(telephone);
  const q = texte(quartier, 60) || null;

  if (tel) {
    const existant = await get('SELECT id, nom FROM clients WHERE telephone = ?', [tel]);
    if (existant) {
      throw new ErreurClient(`Ce numéro est déjà enregistré pour le client « ${existant.nom} ».`);
    }
  }

  const { lastID } = await run('INSERT INTO clients (nom, telephone, quartier) VALUES (?, ?, ?)', [n, tel, q]);
  await journaliser(utilisateurId, 'client_ajoute', `Client n° ${lastID} ajouté : ${n}`);
  return lastID;
}

// Fiche client : identité, crédits (du plus récent au plus ancien) et totaux.
async function chargerClient(id) {
  const clientId = lireId(id);
  if (!clientId) return null;
  const client = await get('SELECT id, nom, telephone, quartier FROM clients WHERE id = ?', [clientId]);
  if (!client) return null;

  const credits = await all(
    `SELECT cr.id, cr.vente_id, cr.montant_fcfa, cr.rembourse_fcfa, cr.echeance,
            cr.montant_fcfa - cr.rembourse_fcfa AS reste_fcfa,
            v.date_vente
       FROM credits cr
       LEFT JOIN ventes v ON v.id = cr.vente_id
      WHERE cr.client_id = ?
      ORDER BY cr.id DESC`,
    [clientId]
  );

  const totaux = credits.reduce(
    (acc, c) => ({
      du: acc.du + c.montant_fcfa,
      rembourse: acc.rembourse + c.rembourse_fcfa,
      reste: acc.reste + c.reste_fcfa,
    }),
    { du: 0, rembourse: 0, reste: 0 }
  );

  return { ...client, credits, totaux };
}

// --- Crédits (carnet de dettes) ---

// Toutes les dettes non soldées, les échéances dépassées en premier.
async function listerCreditsOuverts() {
  return all(
    `SELECT cr.id, cr.client_id, cr.vente_id, cr.montant_fcfa, cr.rembourse_fcfa, cr.echeance,
            cr.montant_fcfa - cr.rembourse_fcfa AS reste_fcfa,
            c.nom AS client_nom, c.telephone AS client_telephone,
            CASE WHEN cr.echeance IS NOT NULL AND cr.echeance < date('now') THEN 1 ELSE 0 END AS en_retard
       FROM credits cr
       JOIN clients c ON c.id = cr.client_id
      WHERE cr.montant_fcfa > cr.rembourse_fcfa
      ORDER BY en_retard DESC, cr.echeance IS NULL, cr.echeance, cr.id`
  );
}

// Reprise d'une dette notée dans l'ancien cahier (pas de vente liée dans l'application).
async function ajouterDette(clientIdBrut, { montant, echeance, motif }, utilisateurId) {
  const clientId = lireId(clientIdBrut);
  const client = clientId ? await get('SELECT id, nom FROM clients WHERE id = ?', [clientId]) : null;
  if (!client) throw new ErreurClient('Client introuvable.');
  const m = lireMontant(montant);
  const e = lireDate(echeance);
  const note = texte(motif, 100);

  const { lastID } = await run('INSERT INTO credits (client_id, montant_fcfa, echeance) VALUES (?, ?, ?)', [
    client.id,
    m,
    e,
  ]);
  await journaliser(
    utilisateurId,
    'dette_ajoutee',
    `Dette n° ${lastID} de ${m} FCFA pour ${client.nom}${note ? ` (${note})` : ''}`
  );
  return { creditId: lastID, clientId: client.id };
}

// Client à qui appartient un crédit (pour réafficher sa fiche après une erreur de saisie).
async function clientDuCredit(creditIdBrut) {
  const creditId = lireId(creditIdBrut);
  if (!creditId) return null;
  const ligne = await get('SELECT client_id FROM credits WHERE id = ?', [creditId]);
  return ligne ? ligne.client_id : null;
}

// Enregistre un remboursement. La mise à jour vérifie elle-même que le total remboursé
// ne dépasse pas le montant dû, même si deux remboursements arrivent en même temps.
async function enregistrerRemboursement(creditIdBrut, montantBrut, utilisateurId) {
  const creditId = lireId(creditIdBrut);
  const credit = creditId
    ? await get(
        `SELECT cr.id, cr.client_id, cr.montant_fcfa, cr.rembourse_fcfa, c.nom AS client_nom
           FROM credits cr JOIN clients c ON c.id = cr.client_id
          WHERE cr.id = ?`,
        [creditId]
      )
    : null;
  if (!credit) throw new ErreurClient('Crédit introuvable.');

  const montant = lireMontant(montantBrut);
  const reste = credit.montant_fcfa - credit.rembourse_fcfa;
  if (reste <= 0) throw new ErreurClient('Cette dette est déjà entièrement remboursée.');
  if (montant > reste) {
    throw new ErreurClient(`Le remboursement dépasse ce qui reste à payer (${reste} FCFA).`);
  }

  const { changes } = await run(
    `UPDATE credits SET rembourse_fcfa = rembourse_fcfa + ?
      WHERE id = ? AND rembourse_fcfa + ? <= montant_fcfa`,
    [montant, credit.id, montant]
  );
  if (changes !== 1) throw new ErreurClient('Le remboursement dépasse ce qui reste à payer.');

  const nouveauReste = reste - montant;
  await journaliser(
    utilisateurId,
    'remboursement',
    `Remboursement de ${montant} FCFA par ${credit.client_nom} sur la dette n° ${credit.id} (reste ${nouveauReste} FCFA)`
  );
  return { clientId: credit.client_id, reste: nouveauReste };
}

// Historique des dettes et remboursements d'un client, lu dans le journal
// (les lignes du journal citent toujours « dette n° X » suivi d'une espace).
async function historiqueClient(creditIds) {
  if (!creditIds.length) return [];
  const conditions = creditIds.map(() => 'details LIKE ?').join(' OR ');
  return all(
    `SELECT j.date_action, j.action, j.details, u.nom AS auteur
       FROM journal j LEFT JOIN utilisateurs u ON u.id = j.utilisateur_id
      WHERE j.action IN ('remboursement', 'dette_ajoutee') AND (${conditions})
      ORDER BY j.id DESC LIMIT 50`,
    creditIds.map((id) => `%dette n° ${id} %`)
  );
}

module.exports = {
  ErreurClient,
  normaliserTelephone,
  listerClients,
  creerClient,
  chargerClient,
  clientDuCredit,
  listerCreditsOuverts,
  ajouterDette,
  enregistrerRemboursement,
  historiqueClient,
};
