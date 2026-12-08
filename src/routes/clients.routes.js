// Module clients et crédits (carnet de dettes) — Kelly (issue #7)
const express = require('express');

const router = express.Router();

// TODO issue #7 : liste des clients, ajout, crédits en cours, remboursements.
router.get('/', (req, res) => {
  res.render('module', {
    titre: 'Clients et crédits',
    responsable: 'Kelly',
    issue: 7,
  });
});

module.exports = router;
