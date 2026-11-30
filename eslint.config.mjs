// @ts-check
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

/**
 * Architecture boundaries are enforced here (see .claude/rules/architecture.md).
 * A violation fails `npm run lint`, so the rules are checked, not just documented.
 */
export default tseslint.config(
  { ignores: ['dist/**', 'coverage/**', 'node_modules/**', '*.config.*'] },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  prettier,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
    },
  },
  {
    files: ['**/*.spec.ts'],
    rules: {
      '@typescript-eslint/unbound-method': 'off',
    },
  },
  {
    // Golden rule 2: the BFF never touches the database.
    files: ['apps/bff/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'typeorm', message: 'BFF must not access the database (golden rule 2).' },
            { name: '@nestjs/typeorm', message: 'BFF must not access the database (golden rule 2).' },
            { name: 'pg', message: 'BFF must not access the database (golden rule 2).' },
          ],
          patterns: [
            { group: ['**/core-api/**'], message: 'BFF talks to core-api only via @app/contracts.' },
          ],
        },
      ],
    },
  },
  {
    // Golden rule 2: core-api never exposes HTTP.
    files: ['apps/core-api/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: '@nestjs/platform-express', message: 'core-api must not expose HTTP (golden rule 2).' },
          ],
          patterns: [{ group: ['**/bff/**'], message: 'core-api must not depend on the BFF.' }],
        },
      ],
    },
  },
  {
    // Domain layer is pure: no framework, ORM or validation libraries.
    files: ['apps/core-api/src/**/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@nestjs/*'], message: 'domain/ must be framework-free.' },
            { group: ['typeorm', 'pg'], message: 'domain/ must not know persistence.' },
            { group: ['class-validator', 'class-transformer'], message: 'domain/ must not depend on DTO validation.' },
            { group: ['@app/contracts', '@app/contracts/*'], message: 'domain/ must not depend on transport contracts.' },
          ],
        },
      ],
    },
  },
);
