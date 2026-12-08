// Module ventes, factures et paiements — Dia (issue #6)
const express = require('express');

const router = express.Router();

// TODO issue #6 : nouvelle vente, facture PDF (pdfkit), paiement espèces / Orange Money / Moov Money (simulé).
router.get('/', (req, res) => {
  res.render('module', {
    titre: 'Ventes et factures',
    responsable: 'Dia',
    issue: 6,
  });
});

module.exports = router;
