// Analyse statique (SAST) : ESLint + eslint-plugin-security
const js = require('@eslint/js');
const globals = require('globals');
const pluginSecurity = require('eslint-plugin-security');

module.exports = [
  js.configs.recommended,
  pluginSecurity.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      globals: { ...globals.node, ...globals.jest },
    },
  },
];
