// Tests de base des routes. Base SQLite en mémoire : n'utilise pas gestcom.db.
process.env.DB_PATH = ':memory:';

const request = require('supertest');
const app = require('../src/app');
const { initDb } = require('../src/config/db');
const { seed } = require('../src/config/seed');
const { connecter } = require('./helpers/session');

beforeAll(async () => {
  await initDb();
  await seed();
});

describe('GestCom Mali — routes de base', () => {
  test("la page d'accueil répond 200", async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('GestCom Mali');
  });

  test('la page de connexion répond 200', async () => {
    const res = await request(app).get('/auth/login');
    expect(res.statusCode).toBe(200);
  });

  test.each(['/produits', '/ventes', '/clients', '/dashboard'])(
    '%s redirige vers la connexion sans être connecté',
    async (url) => {
      const res = await request(app).get(url);
      expect(res.statusCode).toBe(302);
      expect(res.headers.location).toBe('/auth/login');
    }
  );

  test.each(['/produits', '/ventes', '/clients', '/dashboard'])(
    '%s répond 200 une fois connecté (gérant)',
    async (url) => {
      // Gérant : /clients est réservé à l'admin et au gérant (cahier des charges, §3 ; SEC-02).
      const agent = await connecter(app, '70000002', 'gerant123');
      const res = await agent.get(url);
      expect(res.statusCode).toBe(200);
    }
  );

  test('une page inconnue répond 404', async () => {
    const res = await request(app).get('/page-qui-n-existe-pas');
    expect(res.statusCode).toBe(404);
  });
});
