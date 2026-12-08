// Tests de base. Dia complétera tests/securite.test.js (issue #21).
const request = require('supertest');
const app = require('../src/app');

describe('GestCom Mali — routes de base', () => {
  test('la page d\'accueil répond 200', async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('GestCom Mali');
  });

  test('la page de connexion répond 200', async () => {
    const res = await request(app).get('/auth/login');
    expect(res.statusCode).toBe(200);
  });

  test.each(['/produits', '/ventes', '/clients', '/dashboard'])('%s répond 200', async (url) => {
    const res = await request(app).get(url);
    expect(res.statusCode).toBe(200);
  });

  test('une page inconnue répond 404', async () => {
    const res = await request(app).get('/page-qui-n-existe-pas');
    expect(res.statusCode).toBe(404);
  });
});
