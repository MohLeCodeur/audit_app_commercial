// Tableau de bord + journal d'activité — Kelly (issue #8)
const express = require('express');
const { requireRole, ROLES_GESTION } = require('../middlewares/auth');
const { indicateursBoutique, indicateursCaissier, lireJournal } = require('../models/dashboard.model');
const { MODES_PAIEMENT } = require('../models/vente.model');

const router = express.Router();

// Tableau de bord : chaque rôle arrive ici après la connexion.
// - admin / gérant : chiffres de toute la boutique ;
// - caissier : uniquement ses propres ventes (il ne voit pas le chiffre d'affaires global, SEC-02).
router.get('/', async (req, res, next) => {
  try {
    const { utilisateur } = req.session;
    if (ROLES_GESTION.includes(utilisateur.role)) {
      const indicateurs = await indicateursBoutique();
      return res.render('dashboard/boutique', { titre: 'Tableau de bord', ...indicateurs, modes: MODES_PAIEMENT });
    }
    const indicateurs = await indicateursCaissier(utilisateur.id);
    return res.render('dashboard/caissier', { titre: 'Mon tableau de bord', ...indicateurs, modes: MODES_PAIEMENT });
  } catch (err) {
    next(err);
  }
});

// Journal d'activité : réservé à l'admin et au gérant (contrôle côté serveur).
// Le journal est en lecture seule dans la base (déclencheurs SQLite, src/config/db.js) :
// personne, même l'admin, ne peut modifier ou effacer une ligne depuis l'application.
router.get('/journal', requireRole(...ROLES_GESTION), async (req, res, next) => {
  try {
    const filtres = {
      action: typeof req.query.action === 'string' ? req.query.action.slice(0, 60) : '',
      utilisateurId: typeof req.query.utilisateur === 'string' ? req.query.utilisateur : '',
    };
    const journal = await lireJournal(filtres);
    res.render('dashboard/journal', { titre: "Journal d'activité", ...journal, filtres });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
