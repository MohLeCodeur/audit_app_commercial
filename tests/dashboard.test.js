// Tests du tableau de bord et du journal d'activité (issue #8). Base SQLite en mémoire.
process.env.DB_PATH = ':memory:';

const { connecter } = require('./helpers/session');
const app = require('../src/app');
const { run, get, initDb } = require('../src/config/db');
const { seed } = require('../src/config/seed');

let admin;
let gerant;
let caissier;

beforeAll(async () => {
  await initDb();
  await seed();
  admin = await connecter(app, '70000001', 'admin123');
  gerant = await connecter(app, '70000002', 'gerant123');
  caissier = await connecter(app, '70000003', 'caisse123');

  // Une vente du jour faite par le caissier, et une par le gérant
  const idCaissier = (await get("SELECT id FROM utilisateurs WHERE telephone = '70000003'")).id;
  const idGerant = (await get("SELECT id FROM utilisateurs WHERE telephone = '70000002'")).id;
  await run("INSERT INTO ventes (utilisateur_id, total_fcfa, mode_paiement) VALUES (?, 17500, 'especes')", [idCaissier]);
  await run("INSERT INTO ventes (utilisateur_id, total_fcfa, mode_paiement) VALUES (?, 6500, 'orange_money')", [idGerant]);
});

describe('Tableau de bord', () => {
  test("l'admin voit les chiffres de toute la boutique", async () => {
    const res = await admin.get('/dashboard');
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('Ventes du jour');
    expect(res.text).toContain('24 000 FCFA'); // 17 500 + 6 500
    expect(res.text).toContain('Dettes clients en cours');
    expect(res.text).toContain('Produits à commander');
    expect(res.text).toContain('Lait en poudre 400 g'); // stock 3 <= seuil 5
  });

  test('le caissier ne voit que ses propres ventes, pas le chiffre de la boutique', async () => {
    const res = await caissier.get('/dashboard');
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('Mon tableau de bord');
    expect(res.text).toContain('17 500 FCFA');
    expect(res.text).not.toContain('24 000 FCFA');
    expect(res.text).not.toContain('Dettes clients en cours');
    expect(res.text).not.toContain('/dashboard/journal');
  });

  test('une tentative de connexion bloquée apparaît en alerte sur le tableau de bord', async () => {
    await run("INSERT INTO journal (utilisateur_id, action, details) VALUES (1, 'blocage_compte', 'test')");
    const res = await gerant.get('/dashboard');
    expect(res.text).toContain('tentative(s) de connexion bloquée(s)');
  });
});

describe("Journal d'activité", () => {
  test('le gérant voit le journal, avec les connexions', async () => {
    const res = await gerant.get('/dashboard/journal');
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('connexion');
    expect(res.text).toContain('Moussa Traoré');
  });

  test('le caissier ne peut pas ouvrir le journal (403, contrôle côté serveur)', async () => {
    const res = await caissier.get('/dashboard/journal');
    expect(res.statusCode).toBe(403);
  });

  test('le filtre par action fonctionne', async () => {
    const res = await admin.get('/dashboard/journal').query({ action: 'blocage_compte' });
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('<code>blocage_compte</code>');
    expect(res.text).not.toContain('<code>connexion</code>');
  });

  test("un filtre piégé n'est pas exécuté comme du SQL", async () => {
    const res = await admin.get('/dashboard/journal').query({ action: "x' OR 1=1--", utilisateur: '1 OR 1=1' });
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('Aucune action enregistrée.');
  });

  test('le journal est en lecture seule : impossible de modifier une ligne', async () => {
    await expect(run("UPDATE journal SET details = 'falsifié'")).rejects.toThrow('lecture seule');
  });

  test("le journal est en lecture seule : impossible d'effacer une ligne", async () => {
    await expect(run('DELETE FROM journal')).rejects.toThrow('lecture seule');
    const reste = await get('SELECT COUNT(*) AS nb FROM journal');
    expect(reste.nb).toBeGreaterThan(0);
  });
});
