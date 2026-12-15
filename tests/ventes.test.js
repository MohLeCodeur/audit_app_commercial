// Tests fonctionnels des ventes, factures et paiements (issue #6). Base SQLite en mémoire.
process.env.DB_PATH = ':memory:';

const app = require('../src/app');
const { initDb, run, get, all } = require('../src/config/db');
const { seed } = require('../src/config/seed');
const { connecter: connecterAgent } = require('./helpers/session');

const connecter = (telephone, motDePasse) => connecterAgent(app, telephone, motDePasse);

const produit = (nom) => get('SELECT * FROM produits WHERE nom = ?', [nom]);
const derniereVente = () => get('SELECT * FROM ventes ORDER BY id DESC LIMIT 1');

let admin;
let caissier;
let clientId;

beforeAll(async () => {
  await initDb();
  await seed();
  ({ lastID: clientId } = await run('INSERT INTO clients (nom, telephone, quartier) VALUES (?, ?, ?)', [
    'Fatoumata Keïta',
    '76123456',
    'Hamdallaye',
  ]));
  admin = await connecter('70000001', 'admin123');
  caissier = await connecter('70000003', 'caisse123');
});

describe('Ventes', () => {
  test('le formulaire de vente s’affiche avec les produits en stock', async () => {
    const res = await caissier.get('/ventes/nouvelle');
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('Riz parfumé 25 kg');
    expect(res.text).toContain('Fatoumata Keïta');
  });

  test('une vente en espèces de plusieurs produits diminue le stock et calcule le total', async () => {
    const riz = await produit('Riz parfumé 25 kg');
    const sucre = await produit('Sucre en morceaux 1 kg');
    const res = await caissier
      .post('/ventes')
      .type('form')
      .send(`produit_id=${riz.id}&quantite=2&produit_id=${sucre.id}&quantite=3&produit_id=&quantite=&mode_paiement=especes`);
    expect(res.statusCode).toBe(302);

    const vente = await derniereVente();
    expect(vente.total_fcfa).toBe(2 * riz.prix_fcfa + 3 * sucre.prix_fcfa);
    expect(vente.mode_paiement).toBe('especes');
    expect((await produit('Riz parfumé 25 kg')).stock).toBe(riz.stock - 2);
    expect((await produit('Sucre en morceaux 1 kg')).stock).toBe(sucre.stock - 3);
    expect(await all('SELECT * FROM lignes_vente WHERE vente_id = ?', [vente.id])).toHaveLength(2);
    expect(res.headers.location).toBe(`/ventes/${vente.id}?ok=1`);
  });

  test('le prix envoyé par le navigateur est ignoré : le prix vient de la base', async () => {
    const savon = await produit('Savon Koto');
    await caissier
      .post('/ventes')
      .type('form')
      .send({ produit_id: String(savon.id), quantite: '1', mode_paiement: 'especes', prix_unitaire: '1', total_fcfa: '1' });
    expect((await derniereVente()).total_fcfa).toBe(savon.prix_fcfa);
  });

  test('un paiement Orange Money simulé reçoit une référence de transaction', async () => {
    const huile = await produit('Huile Dinor 5 L');
    const res = await caissier
      .post('/ventes')
      .type('form')
      .send({ produit_id: String(huile.id), quantite: '1', mode_paiement: 'orange_money', telephone_paiement: '76 12 34 56' });
    expect(res.statusCode).toBe(302);
    const vente = await derniereVente();
    expect(vente.telephone_paiement).toBe('76123456');
    expect(vente.reference_paiement).toMatch(/^OM\d{8}\.[0-9A-F]{8}$/);
  });

  test('un paiement Mobile Money sans numéro valide est refusé', async () => {
    const avant = await derniereVente();
    const huile = await produit('Huile Dinor 5 L');
    const res = await caissier
      .post('/ventes')
      .type('form')
      .send({ produit_id: String(huile.id), quantite: '1', mode_paiement: 'moov_money', telephone_paiement: '123' });
    expect(res.statusCode).toBe(400);
    expect(res.text).toContain('Numéro Mobile Money invalide');
    expect((await derniereVente()).id).toBe(avant.id);
  });

  test('une vente à crédit crée une dette dans le carnet du client', async () => {
    const ciment = await produit('Ciment CIMAF 50 kg');
    await caissier.post('/ventes').type('form').send({
      produit_id: String(ciment.id),
      quantite: '2',
      mode_paiement: 'credit',
      client_id: String(clientId),
      echeance: '2027-01-31',
    });
    const vente = await derniereVente();
    const credit = await get('SELECT * FROM credits WHERE vente_id = ?', [vente.id]);
    expect(credit).toMatchObject({ client_id: clientId, montant_fcfa: 2 * ciment.prix_fcfa, rembourse_fcfa: 0, echeance: '2027-01-31' });
  });

  test('une vente à crédit sans client est refusée', async () => {
    const ciment = await produit('Ciment CIMAF 50 kg');
    const res = await caissier.post('/ventes').type('form').send({ produit_id: String(ciment.id), quantite: '1', mode_paiement: 'credit' });
    expect(res.statusCode).toBe(400);
    expect(res.text).toContain('doit être liée à un client');
  });

  test('une vente supérieure au stock est refusée et rien n’est enregistré', async () => {
    const avant = await derniereVente();
    const lait = await produit('Lait en poudre 400 g');
    const res = await caissier
      .post('/ventes')
      .type('form')
      .send({ produit_id: String(lait.id), quantite: String(lait.stock + 1), mode_paiement: 'especes' });
    expect(res.statusCode).toBe(400);
    expect(res.text).toContain('Stock insuffisant');
    expect((await derniereVente()).id).toBe(avant.id);
    expect((await produit('Lait en poudre 400 g')).stock).toBe(lait.stock);
  });

  test('une vente vide est refusée', async () => {
    const res = await caissier.post('/ventes').type('form').send({ mode_paiement: 'especes' });
    expect(res.statusCode).toBe(400);
  });

  test('la vente est enregistrée dans le journal', async () => {
    const lignes = await all("SELECT * FROM journal WHERE action = 'vente'");
    expect(lignes.length).toBeGreaterThan(0);
  });

  test('la liste du caissier ne montre que ses ventes ; l’admin voit tout', async () => {
    await admin.post('/ventes').type('form').send({ produit_id: '5', quantite: '1', mode_paiement: 'especes' });
    const venteAdmin = await derniereVente();
    const listeCaissier = await caissier.get('/ventes');
    const listeAdmin = await admin.get('/ventes');
    expect(listeCaissier.text).not.toContain(`href="/ventes/${venteAdmin.id}"`);
    expect(listeAdmin.text).toContain(`href="/ventes/${venteAdmin.id}"`);
    expect(listeAdmin.text).toContain('Bakary Coulibaly');
  });

  test('le détail d’une vente affiche les lignes et le total', async () => {
    const vente = await derniereVente();
    const res = await admin.get(`/ventes/${vente.id}`);
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain(`Vente n° ${vente.id}`);
  });

  test('la facture est un PDF', async () => {
    const vente = await derniereVente();
    const res = await admin
      .get(`/factures/${vente.id}`)
      .buffer(true)
      .parse((r, cb) => {
        const morceaux = [];
        r.on('data', (m) => morceaux.push(m));
        r.on('end', () => cb(null, Buffer.concat(morceaux)));
      });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.body.subarray(0, 5).toString()).toBe('%PDF-');
  });

  test('une facture inexistante répond 404', async () => {
    const res = await admin.get('/factures/99999');
    expect(res.statusCode).toBe(404);
  });

  test("l'admin supprime une vente : le stock est remis et la suppression journalisée", async () => {
    const savon = await produit('Savon Koto');
    await admin.post('/ventes').type('form').send({ produit_id: String(savon.id), quantite: '4', mode_paiement: 'especes' });
    const vente = await derniereVente();
    expect((await produit('Savon Koto')).stock).toBe(savon.stock - 4);

    const res = await admin.post(`/ventes/${vente.id}/supprimer`);
    expect(res.statusCode).toBe(302);
    expect(await get('SELECT * FROM ventes WHERE id = ?', [vente.id])).toBeUndefined();
    expect(await all('SELECT * FROM lignes_vente WHERE vente_id = ?', [vente.id])).toHaveLength(0);
    expect((await produit('Savon Koto')).stock).toBe(savon.stock);
    const journal = await all("SELECT * FROM journal WHERE action = 'suppression_vente'");
    expect(journal.some((l) => l.details.includes(`#${vente.id}`))).toBe(true);
  });

  test('le bouton « Supprimer » est réservé à l’admin dans la page', async () => {
    // Vente du caissier : il a le droit de voir la page (SEC-02), mais pas le bouton.
    await caissier.post('/ventes').type('form').send({ produit_id: '5', quantite: '1', mode_paiement: 'especes' });
    const vente = await derniereVente();
    expect((await admin.get(`/ventes/${vente.id}`)).text).toContain('Supprimer cette vente');
    const pageCaissier = await caissier.get(`/ventes/${vente.id}`);
    expect(pageCaissier.statusCode).toBe(200);
    expect(pageCaissier.text).not.toContain('Supprimer cette vente');
  });
});
