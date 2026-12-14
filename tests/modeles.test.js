// Tests du modèle de données (issue #3). Base SQLite en mémoire.
process.env.DB_PATH = ':memory:';

const { initDb, run, get, all } = require('../src/config/db');
const { seed } = require('../src/config/seed');

beforeAll(async () => {
  await initDb();
  await seed();
});

describe('Modèle de données', () => {
  test('les 7 tables existent', async () => {
    const tables = await all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'");
    const noms = tables.map((t) => t.name);
    expect(noms).toEqual(
      expect.arrayContaining(['utilisateurs', 'produits', 'clients', 'ventes', 'lignes_vente', 'credits', 'journal'])
    );
  });

  test('les clés étrangères sont activées', async () => {
    const { foreign_keys: actif } = await get('PRAGMA foreign_keys');
    expect(actif).toBe(1);
  });

  test("initDb peut être relancé sans erreur (création idempotente + migration)", async () => {
    await expect(initDb()).resolves.toBeUndefined();
  });

  test('la table ventes contient les colonnes Mobile Money', async () => {
    const colonnes = (await all('PRAGMA table_info(ventes)')).map((c) => c.name);
    expect(colonnes).toEqual(expect.arrayContaining(['telephone_paiement', 'reference_paiement']));
  });

  test('un prix négatif est refusé par la base', async () => {
    await expect(
      run('INSERT INTO produits (nom, prix_fcfa, stock) VALUES (?, ?, ?)', ['Test', -100, 1])
    ).rejects.toThrow(/CHECK/);
  });

  test('un stock négatif est refusé par la base', async () => {
    await expect(
      run('INSERT INTO produits (nom, prix_fcfa, stock) VALUES (?, ?, ?)', ['Test', 100, -1])
    ).rejects.toThrow(/CHECK/);
  });

  test('un mode de paiement inconnu est refusé', async () => {
    await expect(
      run('INSERT INTO ventes (utilisateur_id, total_fcfa, mode_paiement) VALUES (1, 1000, ?)', ['bitcoin'])
    ).rejects.toThrow(/CHECK/);
  });

  test('une vente liée à un vendeur inexistant est refusée', async () => {
    await expect(
      run("INSERT INTO ventes (utilisateur_id, total_fcfa, mode_paiement) VALUES (9999, 1000, 'especes')")
    ).rejects.toThrow(/FOREIGN KEY/);
  });
});
