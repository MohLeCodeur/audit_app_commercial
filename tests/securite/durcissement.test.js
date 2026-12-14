// Durcissement (bonus) — issue #18 (Dia) : en-têtes, cookies, CSRF, secret, erreurs.
process.env.DB_PATH = ':memory:';

const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../../src/app');
const { initDb, get } = require('../../src/config/db');
const { seed } = require('../../src/config/seed');
const { nouvelAgent, connecter } = require('../helpers/session');

beforeAll(async () => {
  await initDb();
  await seed();
});

describe('Durcissement : en-têtes HTTP de sécurité', () => {
  test('helmet ajoute les en-têtes de protection', async () => {
    const res = await request(app).get('/');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
  });

  test("l'en-tête X-Powered-By ne révèle plus Express", async () => {
    const res = await request(app).get('/');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('Durcissement : cookie de session', () => {
  test('le cookie est httpOnly, SameSite=Strict, expire après inactivité et ne s’appelle plus connect.sid', async () => {
    const res = await request(app).get('/');
    const cookie = (res.headers['set-cookie'] || []).find((c) => c.startsWith('gestcom.sid='));
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).toMatch(/Expires=/i);
  });

  test('aucun secret de session n’est écrit dans le code', () => {
    const code = fs.readFileSync(path.join(__dirname, '../../src/app.js'), 'utf8');
    expect(code).not.toContain('gestcom-secret-123');
  });
});

describe('Durcissement : protection CSRF', () => {
  test('une connexion sans jeton CSRF est refusée (403)', async () => {
    const res = await request(app).post('/auth/login').type('form').send({ telephone: '70000001', mot_de_passe: 'admin123' });
    expect(res.statusCode).toBe(403);
  });

  test("un changement de prix envoyé depuis un autre site (sans jeton) est refusé", async () => {
    const admin = await connecter(app, '70000001', 'admin123');
    const avant = await get('SELECT prix_fcfa FROM produits WHERE id = 1');
    const res = await admin
      .post('/produits/1/prix')
      .set('X-CSRF-Token', '') // le site pirate ne connaît pas le jeton
      .type('form')
      .send({ prix_fcfa: '1' });
    expect(res.statusCode).toBe(403);
    expect((await get('SELECT prix_fcfa FROM produits WHERE id = 1')).prix_fcfa).toBe(avant.prix_fcfa);
  });

  test('un faux jeton est refusé', async () => {
    const admin = await connecter(app, '70000001', 'admin123');
    const res = await admin.post('/produits/1/prix').set('X-CSRF-Token', 'a'.repeat(64)).type('form').send({ prix_fcfa: '1' });
    expect(res.statusCode).toBe(403);
  });

  test('le jeton d’une autre session est refusé', async () => {
    const autre = await nouvelAgent(app);
    const jetonAutre = (await autre.get('/').then((r) => r.text.match(/name="csrf-token" content="([^"]+)"/)))[1];
    const admin = await connecter(app, '70000001', 'admin123');
    const res = await admin.post('/produits/1/prix').set('X-CSRF-Token', jetonAutre).type('form').send({ prix_fcfa: '1' });
    expect(res.statusCode).toBe(403);
  });

  test('chaque formulaire contient le champ caché _csrf', async () => {
    const admin = await connecter(app, '70000001', 'admin123');
    for (const url of ['/produits/nouveau', '/produits/1/modifier', '/ventes/nouvelle']) {
      const res = await admin.get(url);
      const formulaires = (res.text.match(/<form[^>]*method="POST"/g) || []).length;
      const jetons = (res.text.match(/name="_csrf"/g) || []).length;
      expect(jetons).toBe(formulaires);
    }
  });

  test('avec le bon jeton dans le formulaire, la demande est acceptée', async () => {
    const admin = await connecter(app, '70000001', 'admin123');
    const page = await admin.get('/produits/1/modifier');
    const jeton = page.text.match(/name="_csrf" value="([^"]+)"/)[1];
    const res = await admin.post('/produits/1/stock').set('X-CSRF-Token', '').type('form').send({ quantite: '1', _csrf: jeton });
    expect(res.statusCode).toBe(302);
  });
});

describe('Durcissement : erreurs', () => {
  test('une erreur serveur affiche un message générique, sans pile d’appels', async () => {
    const admin = await connecter(app, '70000001', 'admin123');
    // Un corps JSON mal formé provoque une erreur dans Express avant même les routes.
    const res = await admin.post('/ventes').set('Content-Type', 'application/json').send('{"invalide":');
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
    expect(res.text).not.toMatch(/at .*\.js:\d+/);
    expect(res.text).not.toContain('SyntaxError');
  });
});
