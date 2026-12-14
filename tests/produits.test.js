// Tests fonctionnels du module produits et stock (issue #5). Base SQLite en mémoire.
// Ces tests vérifient l'usage normal ; les tests d'attaque sont dans tests/securite/.
process.env.DB_PATH = ':memory:';

const request = require('supertest');
const app = require('../src/app');
const { initDb, get, all } = require('../src/config/db');
const { seed } = require('../src/config/seed');

async function connecter(telephone, motDePasse) {
  const agent = request.agent(app);
  await agent.post('/auth/login').type('form').send({ telephone, mot_de_passe: motDePasse });
  return agent;
}

let admin;
let gerant;
let caissier;

beforeAll(async () => {
  await initDb();
  await seed();
  admin = await connecter('70000001', 'admin123');
  gerant = await connecter('70000002', 'gerant123');
  caissier = await connecter('70000003', 'caisse123');
});

describe('Produits et stock', () => {
  test('la liste affiche les produits avec leur prix en FCFA', async () => {
    const res = await caissier.get('/produits');
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('Riz parfumé 25 kg');
    expect(res.text).toContain('17 500 FCFA');
  });

  test('les produits sous le seuil apparaissent dans l’alerte de rupture', async () => {
    const res = await caissier.get('/produits');
    expect(res.text).toContain('Alerte de rupture');
    expect(res.text).toMatch(/Alerte de rupture :<\/strong>[\s\S]*Lait en poudre 400 g/);
  });

  test('la recherche par nom trouve le bon produit', async () => {
    const res = await caissier.get('/produits/recherche').query({ q: 'Riz' });
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('Riz parfumé 25 kg');
    expect(res.text).not.toContain('Ciment CIMAF 50 kg');
  });

  test('une recherche sans résultat affiche « Aucun produit »', async () => {
    const res = await caissier.get('/produits/recherche').query({ q: 'chocolat' });
    expect(res.text).toContain('Aucun produit.');
  });

  test('le gérant ajoute un produit', async () => {
    const res = await gerant
      .post('/produits')
      .type('form')
      .send({ nom: 'Thé vert Chine 250 g', categorie: 'Alimentation', prix_fcfa: '1000', stock: '30', seuil_alerte: '5' });
    expect(res.statusCode).toBe(302);
    const produit = await get('SELECT * FROM produits WHERE nom = ?', ['Thé vert Chine 250 g']);
    expect(produit).toMatchObject({ prix_fcfa: 1000, stock: 30 });
  });

  test('un ajout avec un prix invalide est refusé', async () => {
    const res = await gerant.post('/produits').type('form').send({ nom: 'Produit faux', prix_fcfa: '-5', stock: '1' });
    expect(res.statusCode).toBe(400);
    expect(await get('SELECT * FROM produits WHERE nom = ?', ['Produit faux'])).toBeUndefined();
  });

  test("l'admin modifie un prix et le changement est journalisé", async () => {
    const savon = await get('SELECT * FROM produits WHERE nom = ?', ['Savon Koto']);
    const res = await admin.post(`/produits/${savon.id}/prix`).type('form').send({ prix_fcfa: '300' });
    expect(res.statusCode).toBe(302);
    expect((await get('SELECT prix_fcfa FROM produits WHERE id = ?', [savon.id])).prix_fcfa).toBe(300);
    const journal = await all("SELECT * FROM journal WHERE action = 'modification_prix'");
    expect(journal.some((l) => l.details.includes('Savon Koto') && l.details.includes('300'))).toBe(true);
  });

  test('le bouton « Modifier le prix » n’est pas affiché au caissier', async () => {
    const savon = await get('SELECT * FROM produits WHERE nom = ?', ['Savon Koto']);
    const pageCaissier = await caissier.get(`/produits/${savon.id}/modifier`);
    const pageAdmin = await admin.get(`/produits/${savon.id}/modifier`);
    expect(pageCaissier.text).not.toContain('Modifier le prix');
    expect(pageAdmin.text).toContain('Modifier le prix');
  });

  test('le gérant réapprovisionne le stock', async () => {
    const lait = await get('SELECT * FROM produits WHERE nom = ?', ['Lait en poudre 400 g']);
    await gerant.post(`/produits/${lait.id}/stock`).type('form').send({ quantite: '20' });
    expect((await get('SELECT stock FROM produits WHERE id = ?', [lait.id])).stock).toBe(lait.stock + 20);
  });

  test('un produit inexistant répond 404', async () => {
    const res = await caissier.get('/produits/99999/modifier');
    expect(res.statusCode).toBe(404);
  });
});
