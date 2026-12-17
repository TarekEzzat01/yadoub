const { getSentryExpoConfig } = require('@sentry/react-native/metro');

/** @type {import('expo/metro-config').MetroConfig} */
// Sentry wrapper = Expo default + debug IDs so uploaded source maps match the bundle.
const config = getSentryExpoConfig(__dirname);

config.resolver.sourceExts.push('sql'); // drizzle migrations

module.exports = config;
