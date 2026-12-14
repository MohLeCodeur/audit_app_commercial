// Durcissement de l'application (bonus) — Dia (issue #18)
//   - en-têtes de sécurité HTTP (helmet + politique de contenu)
//   - secret de session lu dans .env, jamais écrit dans le code
//   - cookie de session httpOnly, SameSite=Strict, secure en production, expiration après inactivité
//   - protection CSRF par jeton synchronisé stocké dans la session
//   - page d'erreur générique (pas de pile d'appels montrée à l'utilisateur)
const crypto = require('crypto');
const helmet = require('helmet');

const EN_PRODUCTION = process.env.NODE_ENV === 'production';

// Déconnexion automatique après 30 minutes sans activité : les PC des boutiques
// sont souvent partagés entre le patron et les employés.
const INACTIVITE_MAX_MS = 30 * 60 * 1000;

// --- En-têtes de sécurité ---
function entetesSecurite() {
  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: EN_PRODUCTION ? [] : null,
      },
    },
    // L'application tourne aussi en HTTP sur le réseau local de la boutique.
    strictTransportSecurity: EN_PRODUCTION,
  });
}

// --- Secret de session ---
const SECRETS_INTERDITS = ['', 'gestcom-secret-123', 'remplacer-par-une-longue-chaine-aleatoire'];

function secretSession() {
  const secret = process.env.SESSION_SECRET || '';
  if (!SECRETS_INTERDITS.includes(secret) && secret.length >= 32) return secret;
  if (EN_PRODUCTION) {
    throw new Error('SESSION_SECRET absent ou trop faible dans .env (32 caractères minimum).');
  }
  // Développement et tests : secret aléatoire, différent à chaque démarrage.
  if (process.env.NODE_ENV !== 'test') {
    console.warn('Attention : SESSION_SECRET absent ou faible dans .env, un secret temporaire est utilisé.');
  }
  return crypto.randomBytes(32).toString('hex');
}

function optionsSession() {
  return {
    name: 'gestcom.sid', // ne révèle pas la technologie (au lieu de connect.sid)
    secret: secretSession(),
    resave: false,
    saveUninitialized: false,
    rolling: true, // l'expiration repart à chaque requête : c'est un délai d'INACTIVITÉ
    cookie: {
      httpOnly: true, // illisible par JavaScript (vol de session par XSS)
      sameSite: 'strict', // jamais envoyé depuis un autre site (CSRF)
      secure: EN_PRODUCTION, // HTTPS uniquement en production
      maxAge: INACTIVITE_MAX_MS,
    },
  };
}

// --- Protection CSRF ---
// Un jeton aléatoire est gardé dans la session et ajouté à chaque formulaire
// (<%- include('partials/csrf') %>) et dans la balise <meta name="csrf-token">.
// Toute requête qui modifie des données (POST...) doit le renvoyer, dans le champ
// _csrf ou l'en-tête X-CSRF-Token. Un site malveillant ne peut pas le lire.
const METHODES_SURES = ['GET', 'HEAD', 'OPTIONS'];

function jetonCsrf(req) {
  if (!req.session.csrf) {
    req.session.csrf = crypto.randomBytes(32).toString('hex');
  }
  return req.session.csrf;
}

function egaliteConstante(a, b) {
  const tamponA = Buffer.from(String(a));
  const tamponB = Buffer.from(String(b));
  return tamponA.length === tamponB.length && crypto.timingSafeEqual(tamponA, tamponB);
}

function protectionCsrf(req, res, next) {
  res.locals.csrfToken = () => jetonCsrf(req);
  if (METHODES_SURES.includes(req.method)) return next();

  const attendu = req.session.csrf;
  const recu = (req.body && req.body._csrf) || req.get('x-csrf-token');
  if (attendu && recu && egaliteConstante(attendu, recu)) return next();

  res.status(403).render('erreur', {
    titre: 'Action refusée',
    message: 'La page a expiré ou la demande ne vient pas de GestCom Mali. Rechargez la page et recommencez.',
  });
}

// --- Erreurs ---
// Ne jamais montrer la pile d'appels ni les messages SQLite à l'utilisateur (OWASP A05).
// eslint-disable-next-line no-unused-vars
function gestionErreurs(err, req, res, next) {
  const statut = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (statut === 500) console.error(err);
  // L'erreur peut survenir avant les middlewares qui préparent les vues.
  res.locals.utilisateur = res.locals.utilisateur || null;
  res.locals.csrfToken = res.locals.csrfToken || (() => '');
  res.status(statut).render('erreur', {
    titre: 'Erreur',
    message:
      statut === 500
        ? 'Une erreur est survenue. Réessayez ou contactez le gérant.'
        : 'La demande envoyée est incorrecte.',
  });
}

module.exports = { entetesSecurite, optionsSession, protectionCsrf, gestionErreurs, INACTIVITE_MAX_MS };
