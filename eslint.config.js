// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // `src/escritorio`: copias exactas de `terminal-desk/src/shared` (se revisan en ese repositorio).
    ignores: ['dist/*', 'src/escritorio/**'],
  },
]);
