// Tests de base des routes. Base SQLite en mémoire : n'utilise pas gestcom.db.
process.env.DB_PATH = ':memory:';

const request = require('supertest');
const app = require('../src/app');
const { initDb } = require('../src/config/db');
const { seed } = require('../src/config/seed');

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
    '%s répond 200 une fois connecté',
    async (url) => {
      const agent = request.agent(app);
      await agent.post('/auth/login').type('form').send({ telephone: '70000003', mot_de_passe: 'caisse123' });
      const res = await agent.get(url);
      expect(res.statusCode).toBe(200);
    }
  );

  test('une page inconnue répond 404', async () => {
    const res = await request(app).get('/page-qui-n-existe-pas');
    expect(res.statusCode).toBe(404);
  });
});
