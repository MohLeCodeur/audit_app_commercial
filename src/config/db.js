// Connexion SQLite + création des tables.
// Issue #3 (Dia) : compléter/ajuster le modèle de données si besoin.
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', '..', 'gestcom.db');

const db = new sqlite3.Database(DB_PATH);

const SCHEMA = `
CREATE TABLE IF NOT EXISTS utilisateurs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nom           TEXT NOT NULL,
  telephone     TEXT UNIQUE NOT NULL,
  mot_de_passe  TEXT NOT NULL,            -- v1 : en clair (SEC-01), v2 : hash bcrypt
  role          TEXT NOT NULL CHECK (role IN ('admin', 'gerant', 'caissier')),
  cree_le       TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS produits (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nom           TEXT NOT NULL,
  categorie     TEXT,
  prix_fcfa     INTEGER NOT NULL,
  stock         INTEGER NOT NULL DEFAULT 0,
  seuil_alerte  INTEGER NOT NULL DEFAULT 5
);

CREATE TABLE IF NOT EXISTS clients (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nom           TEXT NOT NULL,
  telephone     TEXT,
  quartier      TEXT
);

CREATE TABLE IF NOT EXISTS ventes (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  utilisateur_id  INTEGER NOT NULL REFERENCES utilisateurs(id),
  client_id       INTEGER REFERENCES clients(id),
  total_fcfa      INTEGER NOT NULL,
  mode_paiement   TEXT NOT NULL CHECK (mode_paiement IN ('especes', 'orange_money', 'moov_money', 'credit')),
  date_vente      TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lignes_vente (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  vente_id        INTEGER NOT NULL REFERENCES ventes(id),
  produit_id      INTEGER NOT NULL REFERENCES produits(id),
  quantite        INTEGER NOT NULL,
  prix_unitaire   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS credits (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id       INTEGER NOT NULL REFERENCES clients(id),
  vente_id        INTEGER REFERENCES ventes(id),
  montant_fcfa    INTEGER NOT NULL,
  rembourse_fcfa  INTEGER NOT NULL DEFAULT 0,
  echeance        TEXT
);

CREATE TABLE IF NOT EXISTS journal (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  utilisateur_id  INTEGER REFERENCES utilisateurs(id),
  action          TEXT NOT NULL,
  details         TEXT,
  date_action     TEXT DEFAULT CURRENT_TIMESTAMP
);
`;

function initDb() {
  return new Promise((resolve, reject) => {
    db.exec(SCHEMA, (err) => (err ? reject(err) : resolve()));
  });
}

module.exports = { db, initDb };
