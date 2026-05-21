module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  collectCoverageFrom: ['src/**/*.js', '!src/index.js'],
  coverageThreshold: { global: { branches: 60, functions: 70, lines: 70, statements: 70 } },
  clearMocks: true,
};
