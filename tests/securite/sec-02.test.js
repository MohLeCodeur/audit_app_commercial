// SEC-02 — A01 Contrôle d'accès défaillant (issue #16, Kelly)
//
// Ce test décrit le comportement SÉCURISÉ attendu : c'est le SERVEUR qui vérifie
// le rôle et le propriétaire, pas la page qui cache un bouton.
//   1. un caissier ne peut pas changer un prix, ajouter un produit ni réapprovisionner (réponse 403) ;
//   2. seul l'admin peut supprimer une vente (403 pour le caissier et le gérant) ;
//   3. un caissier ne voit ni le détail ni la facture d'une vente d'un collègue (IDOR, 403) ;
//   4. les utilisateurs autorisés gardent l'accès (pas de régression).
//
// Sur la v1 (tag v1-vulnerable) il est ROUGE : la faille existe.
// Après la correction (tag v2-securisee) il doit être VERT.
// Lancer uniquement ce test : npm test -- sec-02
process.env.DB_PATH = ':memory:';

const app = require('../../src/app');
const { initDb, run, get } = require('../../src/config/db');
const { seed } = require('../../src/config/seed');
const { connecter: connecterAgent } = require('../helpers/session');

const connecter = (telephone, motDePasse) => connecterAgent(app, telephone, motDePasse);
const produit = (nom) => get('SELECT * FROM produits WHERE nom = ?', [nom]);
const venteParId = (id) => get('SELECT * FROM ventes WHERE id = ?', [id]);
const derniereVente = () => get('SELECT * FROM ventes ORDER BY id DESC LIMIT 1');

let admin;
let gerant;
let caissier;
let venteDuGerant; // vente à crédit d'un client, faite par le gérant
let venteDuCaissier;

async function vendre(agent, champs) {
  const res = await agent.post('/ventes').type('form').send(champs);
  expect(res.statusCode).toBe(302);
  return derniereVente();
}

beforeAll(async () => {
  await initDb();
  await seed();
  const { lastID: clientId } = await run('INSERT INTO clients (nom, telephone, quartier) VALUES (?, ?, ?)', [
    'Mariam Sangaré',
    '66554433',
    'Badalabougou',
  ]);
  admin = await connecter('70000001', 'admin123');
  gerant = await connecter('70000002', 'gerant123');
  caissier = await connecter('70000003', 'caisse123');

  const riz = await produit('Riz parfumé 25 kg');
  const savon = await produit('Savon Koto');
  venteDuGerant = await vendre(gerant, {
    produit_id: String(riz.id),
    quantite: '1',
    mode_paiement: 'credit',
    client_id: String(clientId),
  });
  venteDuCaissier = await vendre(caissier, { produit_id: String(savon.id), quantite: '2', mode_paiement: 'especes' });
});

describe('SEC-02 : contrôle des rôles côté serveur', () => {
  test('le caissier ne peut pas changer un prix en envoyant lui-même la requête', async () => {
    const riz = await produit('Riz parfumé 25 kg');

    const res = await caissier.post(`/produits/${riz.id}/prix`).type('form').send({ prix_fcfa: '1' });

    expect(res.statusCode).toBe(403);
    expect((await produit('Riz parfumé 25 kg')).prix_fcfa).toBe(riz.prix_fcfa);
  });

  test("le caissier ne peut ni ajouter un produit ni réapprovisionner le stock", async () => {
    const ciment = await produit('Ciment CIMAF 50 kg');

    expect((await caissier.get('/produits/nouveau')).statusCode).toBe(403);
    const ajout = await caissier.post('/produits').type('form').send({ nom: 'Produit pirate', prix_fcfa: '10', stock: '1' });
    expect(ajout.statusCode).toBe(403);
    expect(await produit('Produit pirate')).toBeUndefined();

    const stock = await caissier.post(`/produits/${ciment.id}/stock`).type('form').send({ quantite: '500' });
    expect(stock.statusCode).toBe(403);
    expect((await produit('Ciment CIMAF 50 kg')).stock).toBe(ciment.stock);
  });

  test('le caissier ne peut pas supprimer une vente encaissée (menace M2)', async () => {
    const res = await caissier.post(`/ventes/${venteDuCaissier.id}/supprimer`);

    expect(res.statusCode).toBe(403);
    expect(await venteParId(venteDuCaissier.id)).toBeDefined();
  });

  test("le gérant non plus : la suppression d'une vente est réservée à l'admin", async () => {
    // Vente à part : sur la v1 l'attaque réussit et la supprime vraiment ;
    // la vente du gérant doit rester intacte pour les tests IDOR qui suivent.
    const sucre = await produit('Sucre en morceaux 1 kg');
    const vente = await vendre(gerant, { produit_id: String(sucre.id), quantite: '1', mode_paiement: 'especes' });

    const res = await gerant.post(`/ventes/${vente.id}/supprimer`);

    expect(res.statusCode).toBe(403);
    expect(await venteParId(vente.id)).toBeDefined();
  });
});

describe('SEC-02 : contrôle du propriétaire (IDOR)', () => {
  test("le caissier ne voit pas le détail de la vente d'un collègue en changeant le numéro", async () => {
    const res = await caissier.get(`/ventes/${venteDuGerant.id}`);

    expect(res.statusCode).toBe(403);
    expect(res.text).not.toContain('Mariam Sangaré');
    expect(res.text).not.toContain('66554433');
  });

  test("le caissier ne télécharge pas la facture PDF de la vente d'un collègue", async () => {
    const res = await caissier.get(`/factures/${venteDuGerant.id}`);

    expect(res.statusCode).toBe(403);
    expect(res.headers['content-type']).not.toBe('application/pdf');
  });
});

// Ces tests sont verts sur la v1 ET sur la v2 : la correction ne doit rien casser.
// Chacun crée sa propre vente, car sur la v1 les attaques ci-dessus ont réellement supprimé des ventes.
describe('SEC-02 : les accès légitimes sont conservés', () => {
  const venteDeSavon = async (agent) => {
    const savon = await produit('Savon Koto');
    return vendre(agent, { produit_id: String(savon.id), quantite: '1', mode_paiement: 'especes' });
  };

  test('le caissier voit le détail et la facture de SA vente', async () => {
    const vente = await venteDeSavon(caissier);
    expect((await caissier.get(`/ventes/${vente.id}`)).statusCode).toBe(200);
    const facture = await caissier.get(`/factures/${vente.id}`);
    expect(facture.statusCode).toBe(200);
    expect(facture.headers['content-type']).toBe('application/pdf');
  });

  test('le gérant voit les ventes du caissier et peut changer un prix', async () => {
    const vente = await venteDeSavon(caissier);
    expect((await gerant.get(`/ventes/${vente.id}`)).statusCode).toBe(200);
    const sucre = await produit('Sucre en morceaux 1 kg');
    const res = await gerant.post(`/produits/${sucre.id}/prix`).type('form').send({ prix_fcfa: '850' });
    expect(res.statusCode).toBe(302);
    expect((await produit('Sucre en morceaux 1 kg')).prix_fcfa).toBe(850);
  });

  test("l'admin peut supprimer une vente", async () => {
    const vente = await venteDeSavon(caissier);
    const res = await admin.post(`/ventes/${vente.id}/supprimer`);
    expect(res.statusCode).toBe(302);
    expect(await venteParId(vente.id)).toBeUndefined();
  });
});
