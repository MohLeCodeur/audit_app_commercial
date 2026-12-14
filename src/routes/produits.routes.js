// Module produits et stock — Dia (issue #5)
//
// Routes (toutes exigent d'être connecté, voir src/app.js) :
//   GET  /produits                  liste + alerte de rupture de stock
//   GET  /produits/recherche?q=     recherche par nom            (SEC-03 corrigée en v2)
//   GET  /produits/nouveau          formulaire d'ajout           (admin, gérant)
//   POST /produits                  ajout d'un produit           (admin, gérant)
//   GET  /produits/:id/modifier     fiche du produit, prix et stock
//   POST /produits/:id/prix         changement de prix           (SEC-02 volontaire en v1)
//   POST /produits/:id/stock        réapprovisionnement          (admin, gérant)
const express = require('express');
const { run, get, all } = require('../config/db');
const { requireRole } = require('../middlewares/auth');

const router = express.Router();

const GESTION = ['admin', 'gerant'];

function journaliser(req, action, details) {
  return run('INSERT INTO journal (utilisateur_id, action, details) VALUES (?, ?, ?)', [
    req.session.utilisateur.id,
    action,
    details,
  ]);
}

// Entier positif ou nul (montants en FCFA sans décimales, quantités).
function entierPositif(valeur) {
  const texte = String(valeur ?? '').replace(/\s/g, '');
  if (!/^\d{1,9}$/.test(texte)) return null;
  return Number(texte);
}

function enRupture(produit) {
  return produit.stock <= produit.seuil_alerte;
}

async function afficherListe(req, res, { produits, recherche = '', erreur = null, message = null }) {
  const alertes = await all('SELECT * FROM produits WHERE stock <= seuil_alerte ORDER BY stock');
  res.render('produits/liste', {
    titre: 'Produits et stock',
    produits,
    alertes,
    recherche,
    erreur,
    message,
    enRupture,
    peutGerer: GESTION.includes(req.session.utilisateur.role),
  });
}

router.get('/', async (req, res, next) => {
  try {
    const produits = await all('SELECT * FROM produits ORDER BY nom');
    const message = req.query.ok === 'ajout' ? 'Produit ajouté.' : null;
    await afficherListe(req, res, { produits, message });
  } catch (err) {
    next(err);
  }
});

// SEC-03 corrigée (OWASP A03 Injection) — issue #17.
// v1 : le texte saisi était COLLÉ dans la requête SQL ("... LIKE '%" + q + "%'"),
// donc une apostrophe permettait d'écrire du SQL (' OR '1'='1, UNION SELECT...).
// v2 : requête paramétrée. Le texte est envoyé à SQLite SÉPARÉMENT de la requête,
// comme une simple valeur : il ne peut plus jamais devenir du code SQL.
// En plus, les jokers % et _ du LIKE sont échappés pour être cherchés tels quels.
const LONGUEUR_MAX_RECHERCHE = 100;

function motifLike(texte) {
  return `%${texte.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

router.get('/recherche', async (req, res, next) => {
  const q = String(req.query.q || '').trim().slice(0, LONGUEUR_MAX_RECHERCHE);
  try {
    const produits = await all("SELECT * FROM produits WHERE nom LIKE ? ESCAPE '\\' ORDER BY nom", [motifLike(q)]);
    await afficherListe(req, res, { produits, recherche: q });
  } catch (err) {
    next(err);
  }
});

router.get('/nouveau', requireRole(...GESTION), (req, res) => {
  res.render('produits/nouveau', { titre: 'Nouveau produit', erreur: null, valeurs: {} });
});

router.post('/', requireRole(...GESTION), async (req, res, next) => {
  const nom = String(req.body.nom || '').trim();
  const categorie = String(req.body.categorie || '').trim();
  const prix = entierPositif(req.body.prix_fcfa);
  const stock = entierPositif(req.body.stock);
  const seuil = entierPositif(req.body.seuil_alerte === '' ? 5 : req.body.seuil_alerte);

  if (!nom || nom.length > 100 || prix === null || stock === null || seuil === null) {
    return res.status(400).render('produits/nouveau', {
      titre: 'Nouveau produit',
      erreur: 'Vérifiez les champs : nom obligatoire, prix, stock et seuil en nombres entiers positifs.',
      valeurs: req.body,
    });
  }

  try {
    const { lastID } = await run(
      'INSERT INTO produits (nom, categorie, prix_fcfa, stock, seuil_alerte) VALUES (?, ?, ?, ?, ?)',
      [nom, categorie || null, prix, stock, seuil]
    );
    await journaliser(req, 'ajout_produit', `Produit #${lastID} « ${nom} » ajouté à ${prix} FCFA`);
    res.redirect('/produits?ok=ajout');
  } catch (err) {
    next(err);
  }
});

router.get('/:id/modifier', async (req, res, next) => {
  try {
    const produit = await get('SELECT * FROM produits WHERE id = ?', [req.params.id]);
    if (!produit) return res.status(404).render('404', { titre: 'Produit introuvable' });
    res.render('produits/modifier', {
      titre: `Produit : ${produit.nom}`,
      produit,
      erreur: null,
      message: req.query.ok === 'prix' ? 'Prix modifié.' : req.query.ok === 'stock' ? 'Stock mis à jour.' : null,
      peutGerer: GESTION.includes(req.session.utilisateur.role),
    });
  } catch (err) {
    next(err);
  }
});

// SEC-02 (faille volontaire de la v1, OWASP A01 Contrôle d'accès) :
// le bouton « Modifier le prix » est caché au caissier dans la page, mais le SERVEUR
// ne vérifie pas le rôle : un caissier qui envoie lui-même la requête (Burp, curl,
// outils du navigateur) change le prix. Pas de requireRole ici, contrairement aux
// autres routes de gestion.
// Correction prévue dans la v2 (issue #16) : requireRole('admin', 'gerant') sur cette route.
router.post('/:id/prix', async (req, res, next) => {
  const prix = entierPositif(req.body.prix_fcfa);
  try {
    const produit = await get('SELECT * FROM produits WHERE id = ?', [req.params.id]);
    if (!produit) return res.status(404).render('404', { titre: 'Produit introuvable' });
    if (prix === null) {
      return res.status(400).render('produits/modifier', {
        titre: `Produit : ${produit.nom}`,
        produit,
        erreur: 'Le prix doit être un nombre entier positif (FCFA).',
        message: null,
        peutGerer: GESTION.includes(req.session.utilisateur.role),
      });
    }
    await run('UPDATE produits SET prix_fcfa = ? WHERE id = ?', [prix, produit.id]);
    await journaliser(
      req,
      'modification_prix',
      `Prix de « ${produit.nom} » : ${produit.prix_fcfa} → ${prix} FCFA`
    );
    res.redirect(`/produits/${produit.id}/modifier?ok=prix`);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/stock', requireRole(...GESTION), async (req, res, next) => {
  const quantite = entierPositif(req.body.quantite);
  try {
    const produit = await get('SELECT * FROM produits WHERE id = ?', [req.params.id]);
    if (!produit) return res.status(404).render('404', { titre: 'Produit introuvable' });
    if (!quantite) {
      return res.status(400).render('produits/modifier', {
        titre: `Produit : ${produit.nom}`,
        produit,
        erreur: 'La quantité reçue doit être un nombre entier supérieur à 0.',
        message: null,
        peutGerer: GESTION.includes(req.session.utilisateur.role),
      });
    }
    await run('UPDATE produits SET stock = stock + ? WHERE id = ?', [quantite, produit.id]);
    await journaliser(req, 'reapprovisionnement', `+${quantite} « ${produit.nom} » (stock : ${produit.stock + quantite})`);
    res.redirect(`/produits/${produit.id}/modifier?ok=stock`);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
