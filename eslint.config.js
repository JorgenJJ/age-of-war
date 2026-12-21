import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'node_modules', 'public'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // The simulation must stay headless (testable in Node, reusable for replays/multiplayer).
      // These restrictions are scoped to src/sim, src/ai and src/content data below.
    },
  },
  {
    // Architectural guard rail: game logic may not depend on rendering, UI or the browser.
    files: ['src/sim/**/*.ts', 'src/ai/**/*.ts', 'src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/render/*', '@/ui/*', '@/input/*', '@/game/*', '@/pwa/*', '**/art/*'],
              message: 'Game logic must not import rendering, UI or browser-only modules.',
            },
          ],
        },
      ],
      'no-restricted-globals': ['error', 'window', 'document', 'navigator', 'localStorage'],
    },
  },
);
