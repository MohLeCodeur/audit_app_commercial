// SEC-01 — A07 Identification et authentification (issue #15, Moh)
//
// Ce test décrit le comportement SÉCURISÉ attendu :
//   1. les mots de passe ne sont jamais stockés en clair (hash bcrypt) ;
//   2. un compte est bloqué après 5 essais ratés (réponse 429), même si le 6e essai est le bon mot de passe.
//
// Sur la v1 (tag v1-vulnerable) il est ROUGE : la faille existe.
// Après la correction (tag v2-securisee) il doit être VERT.
// Lancer uniquement ce test : npm test -- sec-01
process.env.DB_PATH = ':memory:';

const request = require('supertest');
const app = require('../../src/app');
const { db, initDb } = require('../../src/config/db');
const { seed } = require('../../src/config/seed');

function lireUtilisateur(telephone) {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM utilisateurs WHERE telephone = ?', [telephone], (err, row) => (err ? reject(err) : resolve(row)));
  });
}

// Navigateur simulé. Si l'application protège les formulaires par un jeton CSRF
// (durcissement, issue #18), le jeton est lu dans la page et renvoyé à chaque requête.
// Sans cela, un refus « CSRF » (403) ferait croire à tort que le blocage fonctionne.
async function nouvelAgent() {
  const agent = request.agent(app);
  const page = await agent.get('/auth/login');
  const jeton = (page.text.match(/<meta name="csrf-token" content="([^"]+)">/) || [])[1];
  if (jeton) agent.set('X-CSRF-Token', jeton);
  return agent;
}

function connexion(agent, telephone, motDePasse) {
  return agent.post('/auth/login').type('form').send({ telephone, mot_de_passe: motDePasse });
}

beforeAll(async () => {
  await initDb();
  await seed();
});

describe('SEC-01 : authentification', () => {
  test('le mot de passe n\'est pas stocké en clair dans la base (hash bcrypt)', async () => {
    const admin = await lireUtilisateur('70000001');

    expect(admin.mot_de_passe).not.toBe('admin123');
    // Un hash bcrypt ressemble à : $2b$10$ suivi de 53 caractères
    expect(admin.mot_de_passe).toMatch(/^\$2[aby]\$\d{2}\$.{53}$/);
  });

  test('le compte est bloqué après 5 essais ratés, même avec le bon mot de passe ensuite', async () => {
    const attaquant = await nouvelAgent();

    // L'attaquant essaie 5 mots de passe courants sur le compte du gérant
    for (const essai of ['123456', 'password', 'gerant', 'awa2024', 'bamako']) {
      const res = await connexion(attaquant, '70000002', essai);
      expect(res.headers.location).not.toBe('/dashboard');
    }

    // 6e essai avec le VRAI mot de passe : la connexion doit être refusée
    const res = await connexion(attaquant, '70000002', 'gerant123');
    // 429 = « trop de tentatives » : le compte est bloqué
    expect(res.statusCode).toBe(429);
    expect(res.headers.location).not.toBe('/dashboard');
  });

  test('non-régression : un utilisateur normal se connecte toujours avec son mot de passe', async () => {
    const res = await connexion(await nouvelAgent(), '70000003', 'caisse123');
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe('/dashboard');
  });
});
