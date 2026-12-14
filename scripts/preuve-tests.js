// Génère une preuve lisible (rouge ou vert) des tests de sécurité d'une faille — Dia (issue #19)
//
// Usage :   node scripts/preuve-tests.js sec-03
// Résultat : docs/preuves-tests/sec-03-rouge.txt si au moins un test échoue,
//            docs/preuves-tests/sec-03-vert.txt si tous passent.
// Le fichier indique la version testée (commit, tag), la date, chaque test et son résultat.
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const motif = process.argv[2];
if (!/^sec-\d{2}$/.test(motif || '')) {
  console.error('Usage : node scripts/preuve-tests.js sec-XX');
  process.exit(2);
}

const racine = path.join(__dirname, '..');
const dossier = path.join(racine, 'docs', 'preuves-tests');
const rapportJson = path.join(dossier, `.${motif}.json`);

function git(...args) {
  try {
    return execFileSync('git', args, { cwd: racine, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

fs.mkdirSync(dossier, { recursive: true });
spawnSync(
  process.execPath,
  [require.resolve('jest/bin/jest'), '--runInBand', '--json', `--outputFile=${rapportJson}`, `tests/securite/${motif}`],
  { cwd: racine, stdio: 'ignore' }
);

const resultat = JSON.parse(fs.readFileSync(rapportJson, 'utf8'));
fs.unlinkSync(rapportJson);

// Première ligne utile du message d'erreur, sans les codes couleur ni le HTML reçu.
function raison(test) {
  const message = (test.failureMessages[0] || '').replace(/\u001b\[[0-9;]*m/g, '');
  const attendu = message.match(/Expected[^\n]*(\n\s*Received: [^\n]*)?/);
  return attendu ? attendu[0].replace(/\s+/g, ' ').trim() : message.split('\n')[0];
}

const tests = resultat.testResults.flatMap((f) => f.assertionResults);
const echecs = tests.filter((t) => t.status === 'failed').length;
const couleur = echecs > 0 ? 'rouge' : 'vert';
const tag = git('describe', '--tags', '--exact-match') || 'aucun';

const lignes = [
  `PREUVE ${motif.toUpperCase()} — ${couleur.toUpperCase()}`,
  '='.repeat(60),
  `Date       : ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC`,
  `Branche    : ${git('rev-parse', '--abbrev-ref', 'HEAD')}`,
  `Commit     : ${git('log', '-1', '--format=%h %s')}`,
  `Tag        : ${tag}`,
  `Commande   : npm test -- ${motif}`,
  '',
  ...tests.map((t) => {
    const ligne = `${t.status === 'passed' ? '✓ PASSE ' : '✕ ÉCHOUE'}  ${t.title}`;
    return t.status === 'passed' ? ligne : `${ligne}\n            → ${raison(t)}`;
  }),
  '',
  `Tests : ${tests.length - echecs} réussi(s), ${echecs} échoué(s), ${tests.length} au total`,
  echecs > 0
    ? 'Conclusion : ROUGE — la faille est présente dans cette version.'
    : 'Conclusion : VERT — l’attaque échoue, la faille est corrigée dans cette version.',
  '',
];

const fichier = path.join(dossier, `${motif}-${couleur}.txt`);
fs.writeFileSync(fichier, lignes.join('\n'));
console.log(lignes.join('\n'));
console.log(`Preuve enregistrée dans ${path.relative(racine, fichier)}`);
