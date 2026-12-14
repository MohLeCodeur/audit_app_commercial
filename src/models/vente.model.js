// Logique des ventes — Dia (issue #6)
// Créer une vente (stock, crédit, paiement simulé), la lire, la supprimer.
const crypto = require('crypto');
const { run, get, all } = require('../config/db');

const MODES_PAIEMENT = {
  especes: 'Espèces',
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
  credit: 'Crédit (carnet de dettes)',
};

const LIBELLES = new Map(Object.entries(MODES_PAIEMENT));
const libelle = (mode) => LIBELLES.get(mode) || mode;

const MOBILE_MONEY = ['orange_money', 'moov_money'];

class ErreurVente extends Error {}

// --- Transactions ---
// SQLite n'a qu'une connexion ici : on exécute les transactions l'une après l'autre
// pour qu'une vente ne se mélange jamais avec une autre (stock juste, même si deux
// caisses valident en même temps).
let fileTransactions = Promise.resolve();

function enTransaction(travail) {
  const resultat = fileTransactions.then(async () => {
    await run('BEGIN IMMEDIATE');
    try {
      const valeur = await travail();
      await run('COMMIT');
      return valeur;
    } catch (err) {
      await run('ROLLBACK');
      throw err;
    }
  });
  fileTransactions = resultat.catch(() => {});
  return resultat;
}

// --- Paiement Mobile Money SIMULÉ ---
// Pas d'appel à l'API d'Orange ou de Moov (hors périmètre) : on vérifie le numéro
// du client et on génère une référence de transaction, comme le ferait l'opérateur.
function simulerPaiementMobile(mode, telephone) {
  const numero = String(telephone || '').replace(/\s/g, '');
  if (!/^\d{8}$/.test(numero)) {
    throw new ErreurVente('Numéro Mobile Money invalide : 8 chiffres attendus (ex. 76 12 34 56).');
  }
  const prefixe = mode === 'orange_money' ? 'OM' : 'MM';
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const reference = `${prefixe}${date}.${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  return { telephone: numero, reference };
}

// lignes : [{ produitId, quantite }] (déjà convertis en entiers)
async function creerVente({ utilisateurId, clientId, modePaiement, telephonePaiement, echeance, lignes }) {
  if (!LIBELLES.has(modePaiement)) {
    throw new ErreurVente('Mode de paiement inconnu.');
  }
  if (!lignes.length) {
    throw new ErreurVente('Ajoutez au moins un produit à la vente.');
  }
  if (modePaiement === 'credit' && !clientId) {
    throw new ErreurVente('Une vente à crédit doit être liée à un client (carnet de dettes).');
  }

  // Regroupe les lignes du même produit
  const quantites = new Map();
  for (const { produitId, quantite } of lignes) {
    quantites.set(produitId, (quantites.get(produitId) || 0) + quantite);
  }

  const paiement = MOBILE_MONEY.includes(modePaiement)
    ? simulerPaiementMobile(modePaiement, telephonePaiement)
    : { telephone: null, reference: null };

  return enTransaction(async () => {
    if (clientId && !(await get('SELECT id FROM clients WHERE id = ?', [clientId]))) {
      throw new ErreurVente('Client introuvable.');
    }

    // Le prix vient TOUJOURS de la base, jamais du navigateur.
    const details = [];
    for (const [produitId, quantite] of quantites) {
      const produit = await get('SELECT * FROM produits WHERE id = ?', [produitId]);
      if (!produit) throw new ErreurVente('Produit introuvable.');
      if (produit.stock < quantite) {
        throw new ErreurVente(`Stock insuffisant pour « ${produit.nom} » : ${produit.stock} disponible(s).`);
      }
      details.push({ produit, quantite });
    }
    const total = details.reduce((somme, d) => somme + d.produit.prix_fcfa * d.quantite, 0);

    const { lastID: venteId } = await run(
      `INSERT INTO ventes (utilisateur_id, client_id, total_fcfa, mode_paiement, telephone_paiement, reference_paiement)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [utilisateurId, clientId || null, total, modePaiement, paiement.telephone, paiement.reference]
    );

    for (const { produit, quantite } of details) {
      await run('INSERT INTO lignes_vente (vente_id, produit_id, quantite, prix_unitaire) VALUES (?, ?, ?, ?)', [
        venteId,
        produit.id,
        quantite,
        produit.prix_fcfa,
      ]);
      const { changes } = await run('UPDATE produits SET stock = stock - ? WHERE id = ? AND stock >= ?', [
        quantite,
        produit.id,
        quantite,
      ]);
      if (changes !== 1) throw new ErreurVente(`Stock insuffisant pour « ${produit.nom} ».`);
    }

    if (modePaiement === 'credit') {
      await run('INSERT INTO credits (client_id, vente_id, montant_fcfa, echeance) VALUES (?, ?, ?, ?)', [
        clientId,
        venteId,
        total,
        echeance || null,
      ]);
    }

    await run('INSERT INTO journal (utilisateur_id, action, details) VALUES (?, ?, ?)', [
      utilisateurId,
      'vente',
      `Vente #${venteId} : ${total} FCFA (${libelle(modePaiement)})`,
    ]);

    return { venteId, total, reference: paiement.reference };
  });
}

// Charge une vente complète (en-tête, vendeur, client, lignes).
// Ne vérifie pas qui la demande : ce contrôle (SEC-02) est fait par les routes avec peutVoirVente().
async function chargerVente(id) {
  const vente = await get(
    `SELECT v.*, u.nom AS vendeur, c.nom AS client_nom, c.telephone AS client_telephone, c.quartier AS client_quartier
       FROM ventes v
       JOIN utilisateurs u ON u.id = v.utilisateur_id
       LEFT JOIN clients c ON c.id = v.client_id
      WHERE v.id = ?`,
    [id]
  );
  if (!vente) return null;
  vente.lignes = await all(
    `SELECT l.*, p.nom AS produit_nom
       FROM lignes_vente l JOIN produits p ON p.id = l.produit_id
      WHERE l.vente_id = ? ORDER BY l.id`,
    [id]
  );
  return vente;
}

// Supprime une vente : le stock est remis, la dette liée disparaît (ON DELETE CASCADE).
async function supprimerVente(id, utilisateurId) {
  return enTransaction(async () => {
    const vente = await get('SELECT * FROM ventes WHERE id = ?', [id]);
    if (!vente) return false;
    const lignes = await all('SELECT * FROM lignes_vente WHERE vente_id = ?', [id]);
    for (const l of lignes) {
      await run('UPDATE produits SET stock = stock + ? WHERE id = ?', [l.quantite, l.produit_id]);
    }
    await run('DELETE FROM ventes WHERE id = ?', [id]);
    await run('INSERT INTO journal (utilisateur_id, action, details) VALUES (?, ?, ?)', [
      utilisateurId,
      'suppression_vente',
      `Vente #${id} supprimée (${vente.total_fcfa} FCFA, ${libelle(vente.mode_paiement)})`,
    ]);
    return true;
  });
}

module.exports = { MODES_PAIEMENT, libelle, ErreurVente, creerVente, chargerVente, supprimerVente };
