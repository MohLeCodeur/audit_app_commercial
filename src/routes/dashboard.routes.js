// Tableau de bord + journal d'activité — Kelly (issue #8)
const express = require('express');

const router = express.Router();

// TODO issue #8 : chiffre d'affaires du jour et du mois, produits en rupture, journal d'activité.
router.get('/', (req, res) => {
  res.render('module', {
    titre: 'Tableau de bord',
    responsable: 'Kelly',
    issue: 8,
  });
});

module.exports = router;
