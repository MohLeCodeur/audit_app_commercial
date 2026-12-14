// Tests fonctionnels du module clients et crédits (issue #7). Base SQLite en mémoire.
process.env.DB_PATH = ':memory:';

const { connecter } = require('./helpers/session');
const app = require('../src/app');
const { db, initDb } = require('../src/config/db');
const { seed } = require('../src/config/seed');
const { normaliserTelephone } = require('../src/models/client.model');

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });
}

let gerant;

beforeAll(async () => {
  await initDb();
  await seed();
  gerant = await connecter(app, '70000002', 'gerant123');
});

async function creerClient(donnees) {
  const res = await gerant.post('/clients').type('form').send(donnees);
  expect(res.statusCode).toBe(302);
  return Number(res.headers.location.match(/\/clients\/(\d+)/)[1]);
}

async function ajouterDette(clientId, montant, echeance = '') {
  const res = await gerant.post(`/clients/${clientId}/dettes`).type('form').send({ montant, echeance });
  expect(res.statusCode).toBe(302);
  const credit = await get('SELECT id FROM credits WHERE client_id = ? ORDER BY id DESC', [clientId]);
  return credit.id;
}

describe('Clients', () => {
  test('la liste affiche les clients de démonstration et le total dû', async () => {
    const res = await gerant.get('/clients');
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('Fatoumata Keïta');
    expect(res.text).toContain('47 500 FCFA'); // 12 500 + 35 000
  });

  test('ajout d’un client avec un numéro malien normalisé', async () => {
    const id = await creerClient({ nom: '  Oumar   Touré ', telephone: '+223 70.11.22.33', quartier: 'Sogoniko' });
    const client = await get('SELECT nom, telephone, quartier FROM clients WHERE id = ?', [id]);
    expect(client).toEqual({ nom: 'Oumar Touré', telephone: '70 11 22 33', quartier: 'Sogoniko' });
  });

  test('ajout refusé sans nom, avec un mauvais téléphone ou un numéro déjà utilisé', async () => {
    let res = await gerant.post('/clients').type('form').send({ nom: '', telephone: '' });
    expect(res.statusCode).toBe(400);
    expect(res.text).toContain('nom du client est obligatoire');

    res = await gerant.post('/clients').type('form').send({ nom: 'Test', telephone: '1234' });
    expect(res.statusCode).toBe(400);
    expect(res.text).toContain('8 chiffres');

    res = await gerant.post('/clients').type('form').send({ nom: 'Doublon', telephone: '76123456' });
    expect(res.statusCode).toBe(400);
    expect(res.text).toContain('déjà enregistré');
  });

  test('la recherche filtre par nom, téléphone ou quartier', async () => {
    const res = await gerant.get('/clients?q=Hamdallaye');
    expect(res.text).toContain('Seydou Diallo');
    expect(res.text).not.toContain('Fatoumata Keïta');
  });

  test('le nom d’un client est échappé à l’affichage (pas de XSS)', async () => {
    const id = await creerClient({ nom: '<script>alert(1)</script>' });
    const res = await gerant.get(`/clients/${id}`);
    expect(res.text).not.toContain('<script>alert(1)</script>');
    expect(res.text).toContain('&lt;script&gt;');
  });

  test('un client inexistant ou un identifiant invalide donne 404', async () => {
    expect((await gerant.get('/clients/99999')).statusCode).toBe(404);
    expect((await gerant.get('/clients/abc')).statusCode).toBe(404);
  });
});

describe('Crédits et remboursements', () => {
  let clientId;
  let creditId;

  beforeAll(async () => {
    clientId = await creerClient({ nom: 'Mariam Coulibaly', telephone: '65 00 11 22' });
    creditId = await ajouterDette(clientId, '20 000', '2027-01-15');
  });

  test('la reprise d’une dette du cahier apparaît sur la fiche', async () => {
    const res = await gerant.get(`/clients/${clientId}`);
    expect(res.text).toContain('Reprise du cahier');
    expect(res.text).toContain('20 000 FCFA');
  });

  test('un remboursement partiel diminue le reste à payer et est journalisé', async () => {
    const res = await gerant.post(`/clients/credits/${creditId}/rembourser`).type('form').send({ montant: '5000' });
    expect(res.headers.location).toBe(`/clients/${clientId}?ok=remboursement`);
    const credit = await get('SELECT rembourse_fcfa FROM credits WHERE id = ?', [creditId]);
    expect(credit.rembourse_fcfa).toBe(5000);

    const fiche = await gerant.get(`/clients/${clientId}`);
    expect(fiche.text).toContain('15 000 FCFA');
    expect(fiche.text).toContain('Remboursement de 5000 FCFA');

    const ligne = await get("SELECT utilisateur_id FROM journal WHERE action = 'remboursement' ORDER BY id DESC");
    expect(ligne.utilisateur_id).toBe(2); // le gérant
  });

  test('un remboursement supérieur au reste est refusé', async () => {
    const res = await gerant.post(`/clients/credits/${creditId}/rembourser`).type('form').send({ montant: '15001' });
    expect(res.statusCode).toBe(400);
    expect(res.text).toContain('dépasse ce qui reste');
    const credit = await get('SELECT rembourse_fcfa FROM credits WHERE id = ?', [creditId]);
    expect(credit.rembourse_fcfa).toBe(5000);
  });

  test.each(['0', '-500', '1,5', 'abc', ''])('le montant « %s » est refusé', async (montant) => {
    const res = await gerant.post(`/clients/credits/${creditId}/rembourser`).type('form').send({ montant });
    expect(res.statusCode).toBe(400);
  });

  test('le dernier remboursement solde la dette, qui quitte le carnet', async () => {
    await gerant.post(`/clients/credits/${creditId}/rembourser`).type('form').send({ montant: '15000' });
    const fiche = await gerant.get(`/clients/${clientId}`);
    expect(fiche.text).toContain('Soldée');

    const carnet = await gerant.get('/clients/credits');
    expect(carnet.text).not.toContain('Mariam Coulibaly');

    const res = await gerant.post(`/clients/credits/${creditId}/rembourser`).type('form').send({ montant: '1' });
    expect(res.statusCode).toBe(400);
    expect(res.text).toContain('déjà entièrement remboursée');
  });

  test('le carnet de dettes affiche les échéances dépassées en premier', async () => {
    const res = await gerant.get('/clients/credits');
    expect(res.statusCode).toBe(200);
    const posSeydou = res.text.indexOf('Seydou Diallo'); // échéance 2026-11-30, dépassée
    const posFatoumata = res.text.indexOf('Fatoumata Keïta'); // échéance 2026-12-31
    expect(posSeydou).toBeGreaterThan(-1);
    expect(posSeydou).toBeLessThan(posFatoumata);
  });

  test('remboursement sur un crédit inexistant : 404', async () => {
    const res = await gerant.post('/clients/credits/99999/rembourser').type('form').send({ montant: '100' });
    expect(res.statusCode).toBe(404);
  });

  test('dette refusée si la date d’échéance est invalide', async () => {
    const res = await gerant.post(`/clients/${clientId}/dettes`).type('form').send({ montant: '1000', echeance: '2027-13-45' });
    expect(res.statusCode).toBe(400);
    expect(res.text).toContain('échéance');
  });
});

describe('normaliserTelephone', () => {
  test.each([
    ['76123456', '76 12 34 56'],
    ['00223 76 12 34 56', '76 12 34 56'],
    ['', null],
  ])('%s -> %s', (entree, attendu) => {
    expect(normaliserTelephone(entree)).toBe(attendu);
  });
});

describe('Protection CSRF du module clients', () => {
  test('un formulaire envoyé sans jeton CSRF est refusé', async () => {
    const sansJeton = await connecter(app, '70000002', 'gerant123');
    sansJeton.set('X-CSRF-Token', '');
    const res = await sansJeton.post('/clients').type('form').send({ nom: 'Client pirate' });
    expect(res.statusCode).toBe(403);
    expect(await get("SELECT id FROM clients WHERE nom = 'Client pirate'")).toBeUndefined();
  });

  test('les formulaires de la fiche contiennent le jeton CSRF', async () => {
    const res = await gerant.get('/clients/1');
    expect(res.text.match(/name="_csrf"/g).length).toBeGreaterThanOrEqual(2);
  });
});
