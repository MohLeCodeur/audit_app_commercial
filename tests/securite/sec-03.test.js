// SEC-03 — Injection SQL dans la recherche de produits (OWASP A03) — issue #17 (Dia)
//
// Ces tests d'attaque sont ROUGES sur le tag v1-vulnerable (la faille existe)
// et VERTS sur v2-securisee (la cause est corrigée : requête paramétrée).
// Lancer uniquement ces tests : npm test -- sec-03
process.env.DB_PATH = ':memory:';

const request = require('supertest');
const app = require('../../src/app');
const { initDb, run } = require('../../src/config/db');
const { seed } = require('../../src/config/seed');

let caissier;

beforeAll(async () => {
  await initDb();
  await seed();
  // Un produit dont le nom contient une apostrophe, très courant en français.
  await run('INSERT INTO produits (nom, categorie, prix_fcfa, stock) VALUES (?, ?, ?, ?)', [
    "Huile d'arachide 1 L",
    'Alimentation',
    1500,
    20,
  ]);
  caissier = request.agent(app);
  await caissier.post('/auth/login').type('form').send({ telephone: '70000003', mot_de_passe: 'caisse123' });
});

describe('SEC-03 : la recherche de produits résiste à l’injection SQL', () => {
  test("' OR '1'='1 ne renvoie aucun produit (la saisie reste du texte)", async () => {
    const res = await caissier.get('/produits/recherche').query({ q: "' OR '1'='1" });
    expect(res.statusCode).toBe(200);
    // Aucun produit ne contient ce texte : rien ne doit s'afficher.
    expect(res.text).not.toContain('Riz parfumé 25 kg');
    expect(res.text).toContain('Aucun produit.');
  });

  test('UNION SELECT ne permet pas de lire les mots de passe des utilisateurs', async () => {
    const res = await caissier
      .get('/produits/recherche')
      .query({ q: "zzz' UNION SELECT id, telephone, mot_de_passe, 0, 0, 0 FROM utilisateurs--" });
    expect(res.text).not.toContain('admin123');
    expect(res.text).not.toContain('70000001');
  });

  test('une injection booléenne ne permet pas de deviner le contenu de la base', async () => {
    // Attaque « à l'aveugle » utilisée par sqlmap : on compare une condition vraie et une fausse.
    const vrai = await caissier
      .get('/produits/recherche')
      .query({ q: "Riz%' AND (SELECT substr(mot_de_passe,1,1) FROM utilisateurs WHERE role='admin')='a' AND '%'='" });
    expect(vrai.text).not.toContain('Riz parfumé 25 kg');
  });

  test("une recherche légitime avec une apostrophe fonctionne (Huile d'arachide)", async () => {
    // Interdire l'apostrophe serait une correction du symptôme : ce test le refuse.
    const res = await caissier.get('/produits/recherche').query({ q: "d'arachide" });
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('Huile d&#39;arachide 1 L');
  });
});
