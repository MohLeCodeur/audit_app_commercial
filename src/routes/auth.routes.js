// Module authentification — Moh (issue #4 en v1, issues #15 et #16 en v2)
const express = require('express');

const router = express.Router();

router.get('/login', (req, res) => {
  res.render('login', { titre: 'Connexion', erreur: null });
});

// TODO issue #4 : vérifier téléphone + mot de passe dans la table utilisateurs,
// puis enregistrer { id, nom, role } dans req.session.utilisateur.
router.post('/login', (req, res) => {
  res.render('login', { titre: 'Connexion', erreur: 'Connexion pas encore implémentée (issue #4).' });
});

router.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

module.exports = router;
