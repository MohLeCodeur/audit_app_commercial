// Module authentification — Moh (issue #4 en v1, issue #15 en v2)
const express = require('express');
const { db } = require('../config/db');

const router = express.Router();

function journaliser(utilisateurId, action, details) {
  db.run('INSERT INTO journal (utilisateur_id, action, details) VALUES (?, ?, ?)', [utilisateurId, action, details]);
}

router.get('/login', (req, res) => {
  if (req.session.utilisateur) return res.redirect('/dashboard');
  res.render('login', { titre: 'Connexion', erreur: null });
});

// SEC-01 (faille volontaire de la v1, A07 Identification et authentification) :
//   1. le mot de passe est comparé EN CLAIR avec celui stocké dans la base ;
//   2. aucune limite au nombre d'essais : on peut deviner un mot de passe sans être bloqué.
// Correction prévue dans la v2 (issue #15) : bcrypt + blocage du compte après 5 échecs.
router.post('/login', (req, res, next) => {
  const telephone = (req.body.telephone || '').trim();
  const motDePasse = req.body.mot_de_passe || '';

  db.get(
    'SELECT id, nom, role FROM utilisateurs WHERE telephone = ? AND mot_de_passe = ?',
    [telephone, motDePasse],
    (err, utilisateur) => {
      if (err) return next(err);

      if (!utilisateur) {
        return res.status(401).render('login', {
          titre: 'Connexion',
          erreur: 'Téléphone ou mot de passe incorrect.',
        });
      }

      req.session.regenerate((errSession) => {
        if (errSession) return next(errSession);
        req.session.utilisateur = { id: utilisateur.id, nom: utilisateur.nom, role: utilisateur.role };
        journaliser(utilisateur.id, 'connexion', `Connexion de ${utilisateur.nom}`);
        res.redirect('/dashboard');
      });
    }
  );
});

router.get('/logout', (req, res) => {
  const utilisateur = req.session.utilisateur;
  if (utilisateur) journaliser(utilisateur.id, 'deconnexion', `Déconnexion de ${utilisateur.nom}`);
  req.session.destroy(() => res.redirect('/auth/login'));
});

module.exports = router;
