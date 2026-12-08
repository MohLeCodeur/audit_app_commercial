// Point d'entrée : démarre le serveur HTTP.
// L'application Express elle-même est dans src/app.js (pour pouvoir la tester avec Supertest).
require('dotenv').config();

const app = require('./src/app');
const { initDb } = require('./src/config/db');

const PORT = process.env.PORT || 3000;

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`GestCom Mali démarré sur http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Impossible d\'initialiser la base de données :', err);
    process.exit(1);
  });
