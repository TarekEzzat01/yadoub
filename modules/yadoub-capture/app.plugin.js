/**
 * yadoub-capture config plugin.
 * iOS: App Group entitlement + Info.plist key, and copies the App Intents source into the app target
 *      (App Intents must be compiled in the app target for Shortcuts to discover them).
 * Android: bakes the notification allowlist into the manifest (used until JS sets it at runtime).
 */
const { withEntitlementsPlist, withInfoPlist, withDangerousMod, withXcodeProject, withAndroidManifest, AndroidConfig, IOSConfig } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const INTENTS_FILE = 'YadoubIntents.swift';

const withAppGroup = (config, { appGroup }) => {
  config = withEntitlementsPlist(config, (c) => {
    const key = 'com.apple.security.application-groups';
    const groups = new Set(c.modResults[key] ?? []);
    groups.add(appGroup);
    c.modResults[key] = [...groups];
    return c;
  });
  return withInfoPlist(config, (c) => {
    c.modResults.YadoubAppGroup = appGroup;
    return c;
  });
};

const withIntentsSource = (config) => {
  config = withDangerousMod(config, [
    'ios',
    async (c) => {
      const target = path.join(c.modRequest.platformProjectRoot, c.modRequest.projectName, INTENTS_FILE);
      fs.copyFileSync(path.join(__dirname, 'plugin', 'ios-app', INTENTS_FILE), target);
      return c;
    },
  ]);
  return withXcodeProject(config, (c) => {
    const project = c.modResults;
    const name = c.modRequest.projectName;
    const rel = `${name}/${INTENTS_FILE}`;
    if (!project.hasFile(rel)) {
      IOSConfig.XcodeUtils.addBuildSourceFileToGroup({ filepath: rel, groupName: name, project });
    }
    return c;
  });
};

const withAllowlist = (config, { androidAllowlist }) =>
  withAndroidManifest(config, (c) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, 'yadoub.capture.allowlist', androidAllowlist.join(','));
    return c;
  });

module.exports = function withYadoubCapture(config, props = {}) {
  const appGroup = props.appGroup ?? `group.${config.ios?.bundleIdentifier ?? 'app.yadoub'}`;
  const androidAllowlist = props.androidAllowlist ?? [];
  config = withAppGroup(config, { appGroup });
  config = withIntentsSource(config);
  config = withAllowlist(config, { androidAllowlist });
  return config;
};
