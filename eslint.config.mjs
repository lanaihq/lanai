/**
 * Root ESLint flat config. Each Interlace plugin is wired on its own, through its own
 * `recommended` preset. maintainability and operability ship a broken published `recommended`,
 * so their rules are listed by hand.
 */
import { configs as browserSecurity } from 'eslint-plugin-browser-security';
import { configs as secureCoding } from 'eslint-plugin-secure-coding';
import { configs as conventions } from 'eslint-plugin-conventions';
import { configs as importNext } from 'eslint-plugin-import-next';
import { configs as reliability } from 'eslint-plugin-reliability';
import maintainability from 'eslint-plugin-maintainability';
import operability from 'eslint-plugin-operability';
import { parser as tsParser } from 'typescript-eslint';

export default [
  { ignores: ['**/node_modules/**', '**/dist/**', '**/.claude/**', 'vrt/**'] },
  { files: ['**/*.ts'], languageOptions: { parser: tsParser } },
  browserSecurity.recommended,
  secureCoding.recommended,
  conventions.recommended,
  importNext.recommended,
  reliability.recommended,
  {
    plugins: { maintainability, operability },
    rules: {
      'maintainability/cognitive-complexity': 'warn',
      'maintainability/identical-functions': 'warn',
      'maintainability/max-parameters': 'warn',
      'maintainability/no-nested-ternary': 'warn',
      'operability/no-console-log': 'warn',
      'operability/no-debug-code-in-production': 'warn',
      'operability/no-verbose-error-messages': 'warn',
    },
  },
  // Scripts and tests are CLIs: printing is their output.
  {
    files: ['scripts/**', '**/*.test.ts', 'evals/**'],
    rules: { 'operability/no-console-log': 'off', 'operability/no-debug-code-in-production': 'off' },
  },
];
