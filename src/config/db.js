// Connexion SQLite + création des tables — Dia (issue #3)
//
// Modèle de données de GestCom Mali (7 tables) :
//   utilisateurs  comptes (admin, gérant, caissier)
//   produits      catalogue, prix en FCFA, stock, seuil d'alerte de rupture
//   clients       fiche client (nom, téléphone, quartier)
//   ventes        en-tête de vente : vendeur, client, total, mode de paiement
//   lignes_vente  détail d'une vente (produit, quantité, prix au moment de la vente)
//   credits       carnet de dettes (vente à crédit, montant remboursé, échéance)
//   journal       qui a fait quoi et quand
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', '..', 'gestcom.db');

const db = new sqlite3.Database(DB_PATH);

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS utilisateurs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nom           TEXT NOT NULL,
  telephone     TEXT UNIQUE NOT NULL,
  mot_de_passe  TEXT NOT NULL,            -- hash bcrypt (SEC-01 corrigée ; en clair dans la v1)
  role          TEXT NOT NULL CHECK (role IN ('admin', 'gerant', 'caissier')),
  echecs_connexion INTEGER NOT NULL DEFAULT 0,   -- essais ratés consécutifs (SEC-01)
  bloque_jusqu_a   TEXT,                         -- date ISO de fin de blocage (SEC-01)
  cree_le       TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS produits (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nom           TEXT NOT NULL,
  categorie     TEXT,
  prix_fcfa     INTEGER NOT NULL CHECK (prix_fcfa >= 0),
  stock         INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  seuil_alerte  INTEGER NOT NULL DEFAULT 5 CHECK (seuil_alerte >= 0)
);

CREATE TABLE IF NOT EXISTS clients (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nom           TEXT NOT NULL,
  telephone     TEXT,
  quartier      TEXT
);

CREATE TABLE IF NOT EXISTS ventes (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  utilisateur_id      INTEGER NOT NULL REFERENCES utilisateurs(id),  -- vendeur (propriétaire de la facture)
  client_id           INTEGER REFERENCES clients(id),
  total_fcfa          INTEGER NOT NULL CHECK (total_fcfa >= 0),
  mode_paiement       TEXT NOT NULL CHECK (mode_paiement IN ('especes', 'orange_money', 'moov_money', 'credit')),
  telephone_paiement  TEXT,               -- numéro Orange Money / Moov Money du client
  reference_paiement  TEXT,               -- référence de transaction (simulée)
  date_vente          TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lignes_vente (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  vente_id        INTEGER NOT NULL REFERENCES ventes(id) ON DELETE CASCADE,
  produit_id      INTEGER NOT NULL REFERENCES produits(id),
  quantite        INTEGER NOT NULL CHECK (quantite > 0),
  prix_unitaire   INTEGER NOT NULL CHECK (prix_unitaire >= 0)
);

CREATE TABLE IF NOT EXISTS credits (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id       INTEGER NOT NULL REFERENCES clients(id),
  vente_id        INTEGER REFERENCES ventes(id) ON DELETE CASCADE,
  montant_fcfa    INTEGER NOT NULL CHECK (montant_fcfa >= 0),
  rembourse_fcfa  INTEGER NOT NULL DEFAULT 0 CHECK (rembourse_fcfa >= 0),
  echeance        TEXT
);

CREATE TABLE IF NOT EXISTS journal (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  utilisateur_id  INTEGER REFERENCES utilisateurs(id),
  action          TEXT NOT NULL,
  details         TEXT,
  date_action     TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Journal en lecture seule (issue #8, menace M9 « répudiation ») : une fois écrite, une ligne
-- ne peut plus être modifiée ni effacée, même par l'admin. On ne peut qu'ajouter.
CREATE TRIGGER IF NOT EXISTS journal_sans_modification BEFORE UPDATE ON journal
BEGIN
  SELECT RAISE(ABORT, 'Le journal est en lecture seule');
END;
CREATE TRIGGER IF NOT EXISTS journal_sans_suppression BEFORE DELETE ON journal
BEGIN
  SELECT RAISE(ABORT, 'Le journal est en lecture seule');
END;

CREATE INDEX IF NOT EXISTS idx_produits_nom ON produits(nom);
CREATE INDEX IF NOT EXISTS idx_ventes_date ON ventes(date_vente);
CREATE INDEX IF NOT EXISTS idx_ventes_utilisateur ON ventes(utilisateur_id);
CREATE INDEX IF NOT EXISTS idx_lignes_vente ON lignes_vente(vente_id);
CREATE INDEX IF NOT EXISTS idx_credits_client ON credits(client_id);
`;

// --- Petites fonctions utilitaires en promesses (utilisables par tous les modules) ---
// Les paramètres passent toujours par "?" : sqlite3 les échappe lui-même.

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

// Migration douce : une base créée avec l'ancien schéma (avant l'issue #3)
// reçoit les nouvelles colonnes sans perdre ses données.
const COLONNES_AJOUTEES = [
  { table: 'ventes', colonne: 'telephone_paiement', type: 'TEXT' },
  { table: 'ventes', colonne: 'reference_paiement', type: 'TEXT' },
  { table: 'utilisateurs', colonne: 'echecs_connexion', type: 'INTEGER NOT NULL DEFAULT 0' },
  { table: 'utilisateurs', colonne: 'bloque_jusqu_a', type: 'TEXT' },
];

// Un hash bcrypt commence par $2a$, $2b$ ou $2y$ suivi du coût (ex. $2b$10$).
const FORMAT_BCRYPT = /^\$2[aby]\$\d{2}\$/;

async function migrer() {
  for (const { table, colonne, type } of COLONNES_AJOUTEES) {
    // Noms de table/colonne fixés dans le code ci-dessus, jamais saisis par l'utilisateur.
    const colonnes = await all(`PRAGMA table_info(${table})`);
    if (!colonnes.some((c) => c.name === colonne)) {
      await run(`ALTER TABLE ${table} ADD COLUMN ${colonne} ${type}`);
    }
  }

  // SEC-01 : une base créée avec la v1 contient des mots de passe en clair.
  // On les remplace par leur hash bcrypt au démarrage : plus aucun mot de passe lisible.
  const utilisateurs = await all('SELECT id, mot_de_passe FROM utilisateurs');
  for (const u of utilisateurs) {
    if (!FORMAT_BCRYPT.test(u.mot_de_passe)) {
      await run('UPDATE utilisateurs SET mot_de_passe = ? WHERE id = ?', [await bcrypt.hash(u.mot_de_passe, 10), u.id]);
    }
  }
}

function initDb() {
  return new Promise((resolve, reject) => {
    db.exec(SCHEMA, (err) => (err ? reject(err) : resolve()));
  }).then(migrer);
}

module.exports = { db, initDb, run, get, all };
