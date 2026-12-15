// Module ventes, factures et paiements — Dia (issue #6)
//
// Routes (toutes exigent d'être connecté, voir src/app.js) :
//   GET  /ventes                 liste (le caissier ne voit que ses ventes)
//   GET  /ventes/nouvelle        formulaire de vente
//   POST /ventes                 enregistre la vente, diminue le stock, paiement simulé
//   GET  /ventes/:id             détail d'une vente              (vendeur, gérant, admin — SEC-02 corrigée)
//   POST /ventes/:id/supprimer   supprime une vente              (admin seulement — SEC-02 corrigée)
// La facture PDF est servie par /factures/:id (factures.routes.js).
const express = require('express');
const { all } = require('../config/db');
const { MODES_PAIEMENT, ErreurVente, creerVente, chargerVente, supprimerVente } = require('../models/vente.model');
const { requireRole, peutVoirVente, refuserAcces, ROLES_GESTION: GESTION } = require('../middlewares/auth');

const router = express.Router();
const NB_LIGNES_FORMULAIRE = 5;

function entierStrictPositif(valeur) {
  const texte = String(valeur ?? '').trim();
  if (!/^\d{1,6}$/.test(texte)) return null;
  const n = Number(texte);
  return n > 0 ? n : null;
}

function enTableau(valeur) {
  if (valeur === undefined) return [];
  return Array.isArray(valeur) ? valeur : [valeur];
}

// Lit les lignes du formulaire : produit_id[] et quantite[] (lignes vides ignorées).
function lireLignes(body) {
  const produits = enTableau(body.produit_id);
  const quantites = enTableau(body.quantite);
  const lignes = [];
  for (let i = 0; i < produits.length; i += 1) {
    if (!produits.at(i)) continue;
    const produitId = entierStrictPositif(produits.at(i));
    const quantite = entierStrictPositif(quantites.at(i));
    if (!produitId || !quantite) {
      throw new ErreurVente('Chaque produit choisi doit avoir une quantité entière supérieure à 0.');
    }
    lignes.push({ produitId, quantite });
  }
  return lignes;
}

async function afficherFormulaire(res, { erreur = null, valeurs = {}, statut = 200 } = {}) {
  const produits = await all('SELECT id, nom, prix_fcfa, stock FROM produits WHERE stock > 0 ORDER BY nom');
  const clients = await all('SELECT id, nom, telephone FROM clients ORDER BY nom');
  res.status(statut).render('ventes/nouvelle', {
    titre: 'Nouvelle vente',
    produits,
    clients,
    modes: MODES_PAIEMENT,
    nbLignes: NB_LIGNES_FORMULAIRE,
    erreur,
    valeurs,
  });
}

router.get('/', async (req, res, next) => {
  try {
    const { id, role } = req.session.utilisateur;
    const toutes = GESTION.includes(role);
    const ventes = await all(
      `SELECT v.id, v.total_fcfa, v.mode_paiement, v.date_vente, u.nom AS vendeur, c.nom AS client_nom
         FROM ventes v
         JOIN utilisateurs u ON u.id = v.utilisateur_id
         LEFT JOIN clients c ON c.id = v.client_id
        ${toutes ? '' : 'WHERE v.utilisateur_id = ?'}
        ORDER BY v.id DESC LIMIT 200`,
      toutes ? [] : [id]
    );
    let message = null;
    if (req.query.ok === 'suppression') message = 'Vente supprimée, stock remis à jour.';
    res.render('ventes/liste', { titre: 'Ventes et factures', ventes, modes: MODES_PAIEMENT, toutes, message });
  } catch (err) {
    next(err);
  }
});

router.get('/nouvelle', async (req, res, next) => {
  try {
    await afficherFormulaire(res);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const lignes = lireLignes(req.body);
    const clientId = req.body.client_id ? entierStrictPositif(req.body.client_id) : null;
    const echeance = /^\d{4}-\d{2}-\d{2}$/.test(req.body.echeance || '') ? req.body.echeance : null;
    const { venteId } = await creerVente({
      utilisateurId: req.session.utilisateur.id,
      clientId,
      modePaiement: String(req.body.mode_paiement || ''),
      telephonePaiement: req.body.telephone_paiement,
      echeance,
      lignes,
    });
    res.redirect(`/ventes/${venteId}?ok=1`);
  } catch (err) {
    if (err instanceof ErreurVente) {
      try {
        return await afficherFormulaire(res, { erreur: err.message, valeurs: req.body, statut: 400 });
      } catch (e) {
        return next(e);
      }
    }
    next(err);
  }
});

// SEC-02 corrigée (OWASP A01 Contrôle d'accès — IDOR) — issue #16.
// v1 : n'importe quel utilisateur connecté voyait le détail de n'importe quelle vente en
// changeant le numéro dans l'adresse (/ventes/1, /ventes/2...), nom et téléphone du client compris.
// v2 : un caissier ne voit que SES ventes ; l'admin et le gérant voient tout (403 sinon).
router.get('/:id', async (req, res, next) => {
  try {
    const vente = await chargerVente(req.params.id);
    if (!vente) return res.status(404).render('404', { titre: 'Vente introuvable' });
    if (!peutVoirVente(req.session.utilisateur, vente)) return refuserAcces(res);
    res.render('ventes/detail', {
      titre: `Vente n° ${vente.id}`,
      vente,
      modes: MODES_PAIEMENT,
      nouvelle: req.query.ok === '1',
      peutSupprimer: req.session.utilisateur.role === 'admin',
    });
  } catch (err) {
    next(err);
  }
});

// SEC-02 corrigée — issue #16. Seul l'admin peut supprimer une vente (cahier des charges, §3).
// v1 : le bouton était caché aux autres, mais le serveur ne vérifiait pas le rôle : un caissier
// supprimait une vente déjà encaissée et gardait l'argent (menace M2 du modèle de menaces).
// v2 : requireRole('admin') refuse la requête (403) ; la vente et le stock restent intacts.
router.post('/:id/supprimer', requireRole('admin'), async (req, res, next) => {
  try {
    const supprimee = await supprimerVente(req.params.id, req.session.utilisateur.id);
    if (!supprimee) return res.status(404).render('404', { titre: 'Vente introuvable' });
    res.redirect('/ventes?ok=suppression');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
