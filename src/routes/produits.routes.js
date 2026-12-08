// Module produits et stock — Dia (issue #5)
const express = require('express');

const router = express.Router();

// TODO issue #5 : liste des produits, ajout, modification du prix, alerte de rupture de stock.
router.get('/', (req, res) => {
  res.render('module', {
    titre: 'Produits et stock',
    responsable: 'Dia',
    issue: 5,
  });
});

module.exports = router;
