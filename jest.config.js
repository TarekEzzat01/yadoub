/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: 'core',
      preset: 'jest-expo/node',
      testMatch: ['<rootDir>/src/core/**/*.test.ts', '<rootDir>/src/data/**/*.test.ts', '<rootDir>/src/services/**/*.test.ts', '<rootDir>/supabase/**/*.test.ts'],
    },
    {
      displayName: 'ui',
      preset: 'jest-expo/ios',
      testMatch: ['<rootDir>/src/**/*.test.tsx'],
    },
  ],
};
