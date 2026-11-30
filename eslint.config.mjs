import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/** Packages the rules in src/domain may never depend on. */
const frameworkPaths = ['react', 'react-dom', 'fastify', 'drizzle-orm', 'pg'];
const frameworkPatterns = ['@fastify/*', 'drizzle-orm/*'];
const message = 'src/domain holds pure rules: no framework, database, server or web imports.';

function boundary(patterns) {
  return [
    'error',
    {
      paths: frameworkPaths.map((name) => ({ name, message })),
      patterns: [{ group: patterns, message }],
    },
  ];
}

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules', 'test-results', 'playwright-report', '.vercel'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/domain/**'],
    rules: {
      'no-restricted-imports': boundary([...frameworkPatterns, '**/server/**', '**/web/**']),
    },
  },
  {
    // Domain tests may read the seed data in src/server, and nothing else outside the rules.
    files: ['src/domain/**/*.test.ts'],
    rules: {
      'no-restricted-imports': boundary([...frameworkPatterns, '**/web/**']),
    },
  },
);
