// Factures PDF — Dia (issue #6)
//   GET /factures/:id   facture PDF d'une vente (pdfkit)   (vendeur, gérant, admin — SEC-02 corrigée)
const express = require('express');
const PDFDocument = require('pdfkit');
const { libelle, chargerVente } = require('../models/vente.model');
const { peutVoirVente, refuserAcces } = require('../middlewares/auth');

const router = express.Router();

const NOM_BOUTIQUE = process.env.NOM_BOUTIQUE || 'Boutique GestCom Mali';

function fcfa(montant) {
  return `${new Intl.NumberFormat('fr-FR').format(montant).replace(/\s/g, ' ')} FCFA`;
}

function genererFacture(vente, sortie) {
  const doc = new PDFDocument({ size: 'A5', margin: 36, info: { Title: `Facture ${vente.id}` } });
  doc.pipe(sortie);

  doc.fontSize(16).font('Helvetica-Bold').text(NOM_BOUTIQUE);
  doc.fontSize(9).font('Helvetica').fillColor('#555').text('Facture générée par GestCom Mali');
  doc.moveDown();

  doc.fillColor('black').fontSize(12).font('Helvetica-Bold').text(`Facture n° ${String(vente.id).padStart(6, '0')}`);
  doc.font('Helvetica').fontSize(9);
  doc.text(`Date : ${vente.date_vente} (heure de Bamako)`);
  doc.text(`Vendeur : ${vente.vendeur}`);
  if (vente.client_nom) {
    const infos = [vente.client_nom, vente.client_telephone, vente.client_quartier].filter(Boolean).join(' - ');
    doc.text(`Client : ${infos}`);
  }
  doc.moveDown();

  // Tableau des lignes
  const x = { produit: 36, qte: 196, pu: 228, total: 296 };
  const largeur = doc.page.width - 72;
  let y = doc.y;
  doc.font('Helvetica-Bold');
  doc.text('Produit', x.produit, y);
  doc.text('Qté', x.qte, y);
  doc.text('Prix unit.', x.pu, y);
  doc.text('Total', x.total, y, { width: largeur + 36 - x.total, align: 'right' });
  y += 14;
  doc.moveTo(36, y).lineTo(36 + largeur, y).stroke();
  y += 4;

  doc.font('Helvetica');
  for (const l of vente.lignes) {
    doc.text(l.produit_nom, x.produit, y, { width: x.qte - x.produit - 6 });
    const hauteur = doc.y - y;
    doc.text(String(l.quantite), x.qte, y);
    doc.text(fcfa(l.prix_unitaire), x.pu, y);
    doc.text(fcfa(l.prix_unitaire * l.quantite), x.total, y, { width: largeur + 36 - x.total, align: 'right' });
    y += Math.max(hauteur, 12) + 4;
  }
  doc.moveTo(36, y).lineTo(36 + largeur, y).stroke();
  y += 6;
  doc.font('Helvetica-Bold').fontSize(11);
  doc.text(`TOTAL : ${fcfa(vente.total_fcfa)}`, 36, y, { width: largeur, align: 'right' });
  doc.moveDown();

  doc.font('Helvetica').fontSize(9);
  doc.text(`Paiement : ${libelle(vente.mode_paiement)}`, 36);
  if (vente.reference_paiement) {
    doc.text(`Référence de transaction : ${vente.reference_paiement} (n° ${vente.telephone_paiement})`);
  }
  if (vente.mode_paiement === 'credit') {
    doc.text('Montant inscrit au carnet de dettes du client.');
  }
  doc.moveDown(2);
  doc.fontSize(8).fillColor('#555').text('Merci pour votre achat. I ni ce !', { align: 'center' });

  doc.end();
}

// SEC-02 corrigée (OWASP A01 — IDOR) — issue #16.
// v1 : la facture était envoyée à tout utilisateur connecté ; un caissier lisait les
// factures (noms et téléphones des clients) de ses collègues en changeant le numéro.
// v2 : le serveur vérifie que l'utilisateur est le vendeur, le gérant ou l'admin (403 sinon).
router.get('/:id', async (req, res, next) => {
  try {
    const vente = await chargerVente(req.params.id);
    if (!vente) return res.status(404).render('404', { titre: 'Facture introuvable' });
    if (!peutVoirVente(req.session.utilisateur, vente)) return refuserAcces(res);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="facture-${vente.id}.pdf"`);
    genererFacture(vente, res);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
