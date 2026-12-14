// Données de démonstration : comptes de test et quelques produits.
// Base locale uniquement. Lancer avec : npm run seed
const bcrypt = require('bcryptjs');
const { db } = require('./db');

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      resolve(this);
    });
  });
}

// SEC-01 corrigée (issue #15) : les mots de passe sont enregistrés sous forme de hash bcrypt.
// Les mots de passe ci-dessous restent faibles : ce sont des COMPTES DE TEST, base locale uniquement.
const UTILISATEURS = [
  { nom: 'Moussa Traoré', telephone: '70000001', mot_de_passe: 'admin123', role: 'admin' },
  { nom: 'Awa Diarra', telephone: '70000002', mot_de_passe: 'gerant123', role: 'gerant' },
  { nom: 'Bakary Coulibaly', telephone: '70000003', mot_de_passe: 'caisse123', role: 'caissier' },
];

const PRODUITS = [
  { nom: 'Riz parfumé 25 kg', categorie: 'Alimentation', prix_fcfa: 17500, stock: 40, seuil_alerte: 5 },
  { nom: 'Huile Dinor 5 L', categorie: 'Alimentation', prix_fcfa: 6500, stock: 25, seuil_alerte: 5 },
  { nom: 'Sucre en morceaux 1 kg', categorie: 'Alimentation', prix_fcfa: 800, stock: 100, seuil_alerte: 10 },
  { nom: 'Lait en poudre 400 g', categorie: 'Alimentation', prix_fcfa: 2500, stock: 3, seuil_alerte: 5 },
  { nom: 'Savon Koto', categorie: 'Hygiène', prix_fcfa: 250, stock: 200, seuil_alerte: 20 },
  { nom: 'Ciment CIMAF 50 kg', categorie: 'Quincaillerie', prix_fcfa: 5500, stock: 12, seuil_alerte: 3 },
];

// Clients de démonstration (issue #7) et dettes reprises de l'ancien cahier papier.
const CLIENTS = [
  { nom: 'Fatoumata Keïta', telephone: '76 12 34 56', quartier: 'Badalabougou', dette: 12500, echeance: '2026-12-31' },
  { nom: 'Seydou Diallo', telephone: '66 45 78 90', quartier: 'Hamdallaye', dette: 35000, echeance: '2026-11-30' },
  { nom: 'Aminata Sangaré', telephone: '79 98 76 54', quartier: 'Kalaban Coura', dette: 0, echeance: null },
];

async function seed() {
  for (const u of UTILISATEURS) {
    await run(
      'INSERT OR IGNORE INTO utilisateurs (nom, telephone, mot_de_passe, role) VALUES (?, ?, ?, ?)',
      [u.nom, u.telephone, await bcrypt.hash(u.mot_de_passe, 10), u.role]
    );
  }
  for (const p of PRODUITS) {
    await run(
      `INSERT INTO produits (nom, categorie, prix_fcfa, stock, seuil_alerte)
       SELECT ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM produits WHERE nom = ?)`,
      [p.nom, p.categorie, p.prix_fcfa, p.stock, p.seuil_alerte, p.nom]
    );
  }
  for (const c of CLIENTS) {
    const { lastID, changes } = await run(
      `INSERT INTO clients (nom, telephone, quartier)
       SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM clients WHERE telephone = ?)`,
      [c.nom, c.telephone, c.quartier, c.telephone]
    );
    if (changes === 1 && c.dette > 0) {
      await run('INSERT INTO credits (client_id, montant_fcfa, echeance) VALUES (?, ?, ?)', [
        lastID,
        c.dette,
        c.echeance,
      ]);
    }
  }
}

module.exports = { seed, UTILISATEURS, CLIENTS };
