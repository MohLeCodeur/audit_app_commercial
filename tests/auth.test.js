// Tests fonctionnels de l'authentification (issue #4). Base SQLite en mémoire.
process.env.DB_PATH = ':memory:';

const request = require('supertest');
const app = require('../src/app');
const { db, initDb } = require('../src/config/db');
const { seed } = require('../src/config/seed');

beforeAll(async () => {
  await initDb();
  await seed();
});

describe('Authentification', () => {
  test('connexion réussie avec le bon mot de passe', async () => {
    const res = await request(app)
      .post('/auth/login')
      .type('form')
      .send({ telephone: '70000001', mot_de_passe: 'admin123' });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe('/dashboard');
  });

  test('connexion refusée avec un mauvais mot de passe', async () => {
    const res = await request(app)
      .post('/auth/login')
      .type('form')
      .send({ telephone: '70000001', mot_de_passe: 'faux' });
    expect(res.statusCode).toBe(401);
    expect(res.text).toContain('incorrect');
  });

  test("l'utilisateur connecté et son nom apparaissent dans le menu", async () => {
    const agent = request.agent(app);
    await agent.post('/auth/login').type('form').send({ telephone: '70000002', mot_de_passe: 'gerant123' });
    const res = await agent.get('/dashboard');
    expect(res.text).toContain('Awa Diarra');
  });

  test('la déconnexion ramène à la page de connexion', async () => {
    const agent = request.agent(app);
    await agent.post('/auth/login').type('form').send({ telephone: '70000003', mot_de_passe: 'caisse123' });
    const res = await agent.get('/auth/logout');
    expect(res.headers.location).toBe('/auth/login');
    const apres = await agent.get('/dashboard');
    expect(apres.statusCode).toBe(302);
  });

  test('la connexion est enregistrée dans le journal', async () => {
    const lignes = await new Promise((resolve, reject) => {
      db.all("SELECT * FROM journal WHERE action = 'connexion'", (err, rows) => (err ? reject(err) : resolve(rows)));
    });
    expect(lignes.length).toBeGreaterThan(0);
  });
});
