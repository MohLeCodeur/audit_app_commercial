// Remplit la base locale avec les comptes de test et des produits.
// Usage : npm run seed
require('dotenv').config();

const { initDb } = require('../src/config/db');
const { seed, UTILISATEURS } = require('../src/config/seed');

initDb()
  .then(seed)
  .then(() => {
    console.log('Base remplie. Comptes de test :');
    UTILISATEURS.forEach((u) => console.log(`  ${u.role.padEnd(9)} ${u.telephone} / ${u.mot_de_passe}`));
    process.exit(0);
  })
  .catch((err) => {
    console.error('Erreur pendant le remplissage de la base :', err);
    process.exit(1);
  });
