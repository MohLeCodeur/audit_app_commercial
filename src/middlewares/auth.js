// Middlewares d'authentification et de rôles — Moh.

// Vérifie qu'un utilisateur est connecté.
function requireLogin(req, res, next) {
  if (!req.session.utilisateur) {
    return res.redirect('/auth/login');
  }
  next();
}

// TODO (issue #16, v2) : vérifier le rôle de l'utilisateur.
// En v1, ce middleware laisse tout passer : c'est la faille SEC-02 (contrôle d'accès).
// Exemple d'usage : router.post('/:id/prix', requireLogin, requireRole('admin', 'gerant'), ...)
// eslint-disable-next-line no-unused-vars
function requireRole(...rolesAutorises) {
  return (req, res, next) => next();
}

module.exports = { requireLogin, requireRole };
