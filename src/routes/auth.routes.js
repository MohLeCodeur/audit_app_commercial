// Module authentification — Moh (issue #4 en v1, issue #15 en v2)
const express = require('express');
const bcrypt = require('bcryptjs');
const { db, get, run } = require('../config/db');

const router = express.Router();

// SEC-01 corrigée (OWASP A07 Identification et authentification) — issue #15.
// v1 : mot de passe comparé EN CLAIR dans la requête SQL, et essais illimités.
// v2 : la cause est traitée à deux endroits :
//   1. stockage : la base ne contient que des hash bcrypt (src/config/seed.js, src/config/db.js) ;
//      à la connexion, on compare avec bcrypt.compare(), jamais avec le texte du mot de passe ;
//   2. essais : après MAX_ECHECS essais ratés consécutifs, le compte est bloqué
//      DUREE_BLOCAGE_MINUTES minutes, même si le bon mot de passe est ensuite saisi.
//      Le compteur est en base : redémarrer le serveur ne débloque pas le compte.
const MAX_ECHECS = 5;
const DUREE_BLOCAGE_MINUTES = 15;

// Hash factice : quand le téléphone n'existe pas, on fait quand même un calcul bcrypt,
// pour que le temps de réponse ne révèle pas si le numéro existe.
const HASH_FACTICE = bcrypt.hashSync('compte-inexistant', 10);

function journaliser(utilisateurId, action, details) {
  db.run('INSERT INTO journal (utilisateur_id, action, details) VALUES (?, ?, ?)', [utilisateurId, action, details]);
}

function afficherErreur(res, statut, erreur) {
  return res.status(statut).render('login', { titre: 'Connexion', erreur });
}

function minutesRestantes(finBlocage) {
  return Math.max(1, Math.ceil((new Date(finBlocage) - Date.now()) / 60000));
}

router.get('/login', (req, res) => {
  if (req.session.utilisateur) return res.redirect('/dashboard');
  res.render('login', { titre: 'Connexion', erreur: null });
});

router.post('/login', async (req, res, next) => {
  const telephone = String(req.body.telephone || '').trim();
  const motDePasse = String(req.body.mot_de_passe || '');

  try {
    const utilisateur = await get(
      'SELECT id, nom, role, mot_de_passe, echecs_connexion, bloque_jusqu_a FROM utilisateurs WHERE telephone = ?',
      [telephone]
    );

    // Compte bloqué : on refuse AVANT de vérifier le mot de passe (429 = trop de tentatives).
    if (utilisateur && utilisateur.bloque_jusqu_a && new Date(utilisateur.bloque_jusqu_a) > new Date()) {
      journaliser(utilisateur.id, 'connexion_refusee_compte_bloque', `Tentative sur le compte bloqué de ${utilisateur.nom}`);
      return afficherErreur(
        res,
        429,
        `Compte bloqué après ${MAX_ECHECS} essais ratés. Réessayez dans ${minutesRestantes(utilisateur.bloque_jusqu_a)} min ou contactez le propriétaire.`
      );
    }

    const motDePasseCorrect = await bcrypt.compare(motDePasse, utilisateur ? utilisateur.mot_de_passe : HASH_FACTICE);

    if (!utilisateur || !motDePasseCorrect) {
      if (utilisateur) {
        const echecs = utilisateur.echecs_connexion + 1;
        if (echecs >= MAX_ECHECS) {
          const finBlocage = new Date(Date.now() + DUREE_BLOCAGE_MINUTES * 60000).toISOString();
          await run('UPDATE utilisateurs SET echecs_connexion = 0, bloque_jusqu_a = ? WHERE id = ?', [finBlocage, utilisateur.id]);
          journaliser(utilisateur.id, 'blocage_compte', `Compte de ${utilisateur.nom} bloqué ${DUREE_BLOCAGE_MINUTES} min après ${MAX_ECHECS} essais ratés`);
        } else {
          await run('UPDATE utilisateurs SET echecs_connexion = ? WHERE id = ?', [echecs, utilisateur.id]);
        }
      }
      // Même message que le téléphone existe ou non : on ne révèle pas les comptes existants.
      return afficherErreur(res, 401, 'Téléphone ou mot de passe incorrect.');
    }

    // Connexion réussie : on remet le compteur à zéro.
    await run('UPDATE utilisateurs SET echecs_connexion = 0, bloque_jusqu_a = NULL WHERE id = ?', [utilisateur.id]);

    req.session.regenerate((errSession) => {
      if (errSession) return next(errSession);
      req.session.utilisateur = { id: utilisateur.id, nom: utilisateur.nom, role: utilisateur.role };
      journaliser(utilisateur.id, 'connexion', `Connexion de ${utilisateur.nom}`);
      res.redirect('/dashboard');
    });
  } catch (err) {
    next(err);
  }
});

router.get('/logout', (req, res) => {
  const utilisateur = req.session.utilisateur;
  if (utilisateur) journaliser(utilisateur.id, 'deconnexion', `Déconnexion de ${utilisateur.nom}`);
  req.session.destroy(() => res.redirect('/auth/login'));
});

module.exports = router;
