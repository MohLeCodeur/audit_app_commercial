// Module clients et crédits (carnet de dettes) — Kelly (issue #7)
//
// Routes (toutes exigent d'être connecté, voir src/app.js) :
//   GET  /clients                          liste des clients + ce qu'ils doivent (recherche ?q=)
//   GET  /clients/nouveau                  formulaire d'ajout
//   POST /clients                          ajoute un client
//   GET  /clients/credits                  carnet de dettes : toutes les dettes en cours
//   GET  /clients/:id                      fiche client : dettes, remboursements
//   POST /clients/:id/dettes               reprise d'une dette de l'ancien cahier papier
//   POST /clients/credits/:id/rembourser   enregistre un remboursement
//
// Droits (cahier des charges, §3) : clients et dettes sont réservés à l'admin et au gérant.
// Le caissier choisit le client au moment d'une vente à crédit (module ventes), sans voir
// le carnet de dettes.
//
// SEC-02 (faille volontaire de la v1, OWASP A01) : requireRole laisse tout passer en v1
// (src/middlewares/auth.js). Un caissier peut donc ouvrir /clients/1, /clients/2... et lire
// le nom, le téléphone et les dettes de chaque client (menace M8 du modèle de menaces).
// La correction de requireRole dans la v2 (issue #16) ferme aussi ce module, sans rien
// changer ici.
const express = require('express');
const { requireRole } = require('../middlewares/auth');
const {
  ErreurClient,
  listerClients,
  creerClient,
  chargerClient,
  clientDuCredit,
  listerCreditsOuverts,
  ajouterDette,
  enregistrerRemboursement,
  historiqueClient,
} = require('../models/client.model');

const router = express.Router();

router.use(requireRole('admin', 'gerant'));

// Montant en FCFA sans décimales : 17500 -> « 17 500 FCFA »
const formatFcfa = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
function fcfa(montant) {
  return `${formatFcfa.format(Number(montant) || 0).replace(/\s/g, ' ')} FCFA`;
}

const MESSAGES = new Map([
  ['ajout', 'Client ajouté.'],
  ['dette', 'Dette ajoutée au carnet.'],
  ['remboursement', 'Remboursement enregistré.'],
]);

function introuvable(res) {
  return res.status(404).render('404', { titre: 'Client introuvable' });
}

async function afficherFiche(req, res, id, { erreur = null, statut = 200 } = {}) {
  const client = await chargerClient(id);
  if (!client) return introuvable(res);
  const historique = await historiqueClient(client.credits.map((c) => c.id));
  res.status(statut).render('clients/fiche', {
    titre: client.nom,
    client,
    historique,
    erreur,
    message: MESSAGES.get(req.query.ok) || null,
    fcfa,
  });
}

router.get('/', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const clients = await listerClients(q);
    const totalDu = clients.reduce((s, c) => s + c.reste_fcfa, 0);
    res.render('clients/liste', { titre: 'Clients et crédits', clients, totalDu, q, fcfa });
  } catch (err) {
    next(err);
  }
});

router.get('/nouveau', (req, res) => {
  res.render('clients/nouveau', { titre: 'Nouveau client', erreur: null, valeurs: {} });
});

router.post('/', async (req, res, next) => {
  try {
    const id = await creerClient(req.body, req.session.utilisateur.id);
    res.redirect(`/clients/${id}?ok=ajout`);
  } catch (err) {
    if (err instanceof ErreurClient) {
      return res.status(400).render('clients/nouveau', {
        titre: 'Nouveau client',
        erreur: err.message,
        valeurs: req.body,
      });
    }
    next(err);
  }
});

router.get('/credits', async (req, res, next) => {
  try {
    const credits = await listerCreditsOuverts();
    const totalReste = credits.reduce((s, c) => s + c.reste_fcfa, 0);
    res.render('clients/credits', { titre: 'Carnet de dettes', credits, totalReste, fcfa });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    await afficherFiche(req, res, req.params.id);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/dettes', async (req, res, next) => {
  try {
    const { clientId } = await ajouterDette(req.params.id, req.body, req.session.utilisateur.id);
    res.redirect(`/clients/${clientId}?ok=dette`);
  } catch (err) {
    if (err instanceof ErreurClient) {
      try {
        return await afficherFiche(req, res, req.params.id, { erreur: err.message, statut: 400 });
      } catch (e) {
        return next(e);
      }
    }
    next(err);
  }
});

router.post('/credits/:id/rembourser', async (req, res, next) => {
  try {
    const { clientId } = await enregistrerRemboursement(req.params.id, req.body.montant, req.session.utilisateur.id);
    res.redirect(`/clients/${clientId}?ok=remboursement`);
  } catch (err) {
    if (err instanceof ErreurClient) {
      try {
        const clientId = await clientDuCredit(req.params.id);
        if (!clientId) return introuvable(res);
        return await afficherFiche(req, res, clientId, { erreur: err.message, statut: 400 });
      } catch (e) {
        return next(e);
      }
    }
    next(err);
  }
});

module.exports = router;
