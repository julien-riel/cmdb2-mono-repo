module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'],
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  moduleNameMapper: {
    'jwks-client': '<rootDir>/src/test/setup/__mocks__/jwks-client.ts',
  },
  setupFilesAfterEnv: ['<rootDir>/src/test/setup/setup.ts'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/test/**',
    '!src/migrations/**',
    '!src/config/testConfig.ts', // Configuration de test, pas un test
  ],
  testPathIgnorePatterns: [
    '<rootDir>/src/config/testConfig.ts', // Exclure le fichier de config de test
    '<rootDir>/src/test/manual/', // Exclure les tests manuels
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  forceExit: true,
};
