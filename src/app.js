const path = require('path');
const express = require('express');
const session = require('express-session');

const authRoutes = require('./routes/auth.routes');
const produitsRoutes = require('./routes/produits.routes');
const ventesRoutes = require('./routes/ventes.routes');
const facturesRoutes = require('./routes/factures.routes');
const clientsRoutes = require('./routes/clients.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const { requireLogin } = require('./middlewares/auth');
const { entetesSecurite, optionsSession, protectionCsrf, gestionErreurs } = require('./middlewares/securite');

const app = express();

// --- Vues EJS ---
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// --- Middlewares de base ---
// Durcissement (issue #18) : en-têtes de sécurité, en-tête X-Powered-By retiré.
app.use(entetesSecurite());
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// SEC-06 corrigée (issue #18) : le secret vient de .env (plus de secret de repli dans
// le code) et le cookie de session est httpOnly, SameSite=Strict, secure en production,
// avec déconnexion automatique après 30 minutes d'inactivité.
app.use(session(optionsSession()));

// Formate un montant en FCFA sans décimales : 17500 -> « 17 500 FCFA »
const formatFcfa = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
function fcfa(montant) {
  return `${formatFcfa.format(Number(montant) || 0).replace(/\s/g, ' ')} FCFA`;
}

// Rend l'utilisateur connecté et le formateur FCFA disponibles dans toutes les vues
app.use((req, res, next) => {
  res.locals.utilisateur = req.session.utilisateur || null;
  res.locals.fcfa = fcfa;
  next();
});

// Protection CSRF : jeton obligatoire pour toute requête qui modifie des données.
app.use(protectionCsrf);

// --- Routes ---
app.get('/', (req, res) => {
  res.render('index', { titre: 'Accueil' });
});

app.use('/auth', authRoutes); // Moh
// Toutes les pages des modules exigent d'être connecté (issue #4).
app.use('/produits', requireLogin, produitsRoutes); // Dia
app.use('/ventes', requireLogin, ventesRoutes); // Dia
app.use('/factures', requireLogin, facturesRoutes); // Dia
app.use('/clients', requireLogin, clientsRoutes); // Kelly
app.use('/dashboard', requireLogin, dashboardRoutes); // Kelly

// --- Page 404 ---
app.use((req, res) => {
  res.status(404).render('404', { titre: 'Page introuvable' });
});

// --- Erreurs : message générique, sans détail technique ---
app.use(gestionErreurs);

module.exports = app;
