// Aide pour les tests : navigateur simulé qui gère le jeton CSRF (issue #18).
//
//   const { nouvelAgent, connecter } = require('./helpers/session');
//   const caissier = await connecter(app, '70000003', 'caisse123');
//   await caissier.post('/ventes').type('form').send({...});   // jeton ajouté tout seul
//
// Le jeton est lu dans la balise <meta name="csrf-token"> d'une page, puis envoyé
// dans l'en-tête X-CSRF-Token de toutes les requêtes suivantes de cet agent.
const request = require('supertest');

async function rafraichirJeton(agent) {
  const res = await agent.get('/');
  const jeton = (res.text.match(/<meta name="csrf-token" content="([^"]+)">/) || [])[1];
  if (jeton) agent.set('X-CSRF-Token', jeton);
  return jeton;
}

// Agent non connecté, prêt à envoyer des formulaires (ex. tentatives de connexion).
async function nouvelAgent(app) {
  const agent = request.agent(app);
  await rafraichirJeton(agent);
  return agent;
}

// Agent connecté. Renvoie aussi la réponse de connexion dans agent.reponseConnexion.
async function connecter(app, telephone, motDePasse) {
  const agent = await nouvelAgent(app);
  agent.reponseConnexion = await agent.post('/auth/login').type('form').send({ telephone, mot_de_passe: motDePasse });
  // La session est régénérée à la connexion : il faut le jeton de la nouvelle session.
  await rafraichirJeton(agent);
  return agent;
}

module.exports = { nouvelAgent, connecter, rafraichirJeton };
