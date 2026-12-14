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

const app = express();

// --- Vues EJS ---
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// --- Middlewares de base ---
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// SEC-06 (faille volontaire de la v1) : secret de repli écrit dans le code
// et cookie de session sans options de sécurité. À corriger dans la v2 (issue #19).
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'gestcom-secret-123',
    resave: false,
    saveUninitialized: false,
  })
);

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

module.exports = app;
