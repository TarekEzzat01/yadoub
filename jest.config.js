/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: 'core',
      preset: 'jest-expo/node',
      // @noble/* ships ESM only
      transformIgnorePatterns: ['node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@noble/.*|drizzle-orm))'],
      testMatch: ['<rootDir>/src/core/**/*.test.ts', '<rootDir>/src/data/**/*.test.ts', '<rootDir>/src/services/**/*.test.ts', '<rootDir>/supabase/**/*.test.ts'],
    },
    {
      displayName: 'ui',
      preset: 'jest-expo/ios',
      testMatch: ['<rootDir>/src/**/*.test.tsx'],
    },
  ],
};
