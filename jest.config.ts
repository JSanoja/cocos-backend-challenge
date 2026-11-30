import type { Config } from 'jest';

// core-api runs with TZ=UTC (ADR-014); tests use the same zone. Set before workers start.
process.env.TZ = 'UTC';

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  roots: ['<rootDir>/apps/', '<rootDir>/libs/'],
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.json' }],
  },
  moduleNameMapper: {
    '^@app/contracts(|/.*)$': '<rootDir>/libs/contracts/src/$1',
    '^@app/common(|/.*)$': '<rootDir>/libs/common/src/$1',
  },
  collectCoverageFrom: ['{apps,libs}/**/src/**/*.ts', '!**/main.ts', '!**/index.ts'],
  coverageDirectory: './coverage',
  testEnvironment: 'node',
};

export default config;
