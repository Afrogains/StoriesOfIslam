const { AndroidConfig, withAndroidManifest } = require('@expo/config-plugins');

/**
 * Production Android manifest policy applied at prebuild time.
 * Cleartext HTTP is allowed only for local development and preview builds.
 * Release, staging, and any build that does not opt in uses HTTPS only.
 */
function withReleaseAndroid(config) {
  return withAndroidManifest(config, (cfg) => {
    const environment = process.env.EXPO_PUBLIC_ENVIRONMENT;
    const allowCleartext = environment === 'development' || environment === 'preview';
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    application.$['android:usesCleartextTraffic'] = allowCleartext ? 'true' : 'false';
    return cfg;
  });
}

module.exports = withReleaseAndroid;
