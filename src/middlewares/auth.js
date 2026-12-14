// Middlewares d'authentification et de rôles — Moh (connexion), Kelly (rôles, SEC-02).

// Vérifie qu'un utilisateur est connecté.
function requireLogin(req, res, next) {
  if (!req.session.utilisateur) {
    return res.redirect('/auth/login');
  }
  next();
}

// Rôles qui gèrent la boutique et voient toutes les ventes.
const ROLES_GESTION = ['admin', 'gerant'];

// Réponse commune à tout refus d'accès : 403, sans rien dévoiler de la ressource demandée.
function refuserAcces(res) {
  return res.status(403).render('erreur', {
    titre: 'Accès refusé',
    message: "Votre rôle ne vous permet pas de faire cette action. Demandez au gérant ou à l'administrateur.",
  });
}

// SEC-02 corrigée (OWASP A01 Contrôle d'accès) — issue #16.
// v1 : ce middleware laissait tout passer ; seuls les boutons étaient cachés dans les pages,
// donc une requête envoyée à la main (curl, Burp, outils du navigateur) était acceptée.
// v2 : le SERVEUR vérifie le rôle stocké dans la session (jamais une valeur envoyée par le
// navigateur) et répond 403 si ce rôle n'est pas dans la liste. Refus par défaut.
// Usage : router.post('/:id/prix', requireRole('admin', 'gerant'), ...)
function requireRole(...rolesAutorises) {
  return (req, res, next) => {
    const role = req.session.utilisateur && req.session.utilisateur.role;
    if (!role || !rolesAutorises.includes(role)) return refuserAcces(res);
    next();
  };
}

// Contrôle du propriétaire (IDOR) : l'admin et le gérant voient toutes les ventes,
// le caissier uniquement celles qu'il a lui-même enregistrées.
function peutVoirVente(utilisateur, vente) {
  if (!utilisateur || !vente) return false;
  return ROLES_GESTION.includes(utilisateur.role) || vente.utilisateur_id === utilisateur.id;
}

module.exports = { requireLogin, requireRole, peutVoirVente, refuserAcces, ROLES_GESTION };
