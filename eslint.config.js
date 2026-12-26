const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

/** The owner wants no em dash anywhere on the site. Written as a code here, so that this file passes its own rule. */
const EM_DASH = new RegExp(`${String.fromCharCode(0x2014)}|\\\\u2014|\\\\u\\{2014\\}|\\\\x\\{2014\\}|&mdash;|&#8212;|&#x2014;`, 'gi');

const noEmDash = {
  meta: { type: 'problem', schema: [], messages: { found: 'No em dash, please. Use a comma, a colon or two sentences.' } },
  create: ({ sourceCode, report }) => ({
    Program() {
      for (const { index, 0: found } of sourceCode.text.matchAll(EM_DASH)) {
        report({
          messageId: 'found',
          loc: { start: sourceCode.getLocFromIndex(index), end: sourceCode.getLocFromIndex(index + found.length) },
        });
      }
    },
  }),
};

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', '.expo/*', 'supabase/functions/*', 'server/*'] },
  {
    files: ['src/**/*.{ts,tsx,js,jsx,mjs,cjs}'],
    plugins: { site: { rules: { 'no-em-dash': noEmDash } } },
    rules: { 'site/no-em-dash': 'error' },
  },
]);
