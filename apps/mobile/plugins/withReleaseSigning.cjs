const { withAppBuildGradle } = require('expo/config-plugins');
const marker = '// Real Estate permanent release signing';
function applyReleaseSigning(source) {
  if (source.includes(marker)) {
    if (!/buildTypes\s*\{[\s\S]*?\brelease\s*\{[\s\S]*?signingConfig signingConfigs\.release/.test(source))
      throw new Error('Invalid permanent signing template; refusing a test-signed production build');
    return source;
  }
  const release = /(buildTypes\s*\{[\s\S]*?\brelease\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
  if (!/signingConfigs\s*\{/.test(source) || !release.test(source))
    throw new Error('Unsupported Android signing template; refusing a test-signed production build');
  const configured = source.replace(release, '$1signingConfig signingConfigs.release');
  return configured.replace(/signingConfigs\s*\{/, `signingConfigs {
        ${marker}
        release {
            storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
            storeType "PKCS12"
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }`);
}
module.exports = config => withAppBuildGradle(config, result => {
  if (result.modResults.language !== 'groovy') throw new Error('Unsupported Android signing language');
  for (const name of ['ANDROID_KEYSTORE_PATH','ANDROID_KEYSTORE_PASSWORD','ANDROID_KEY_ALIAS','ANDROID_KEY_PASSWORD'])
    if (!process.env[name]) throw new Error(`Configure ${name} for permanent Android signing`);
  result.modResults.contents = applyReleaseSigning(result.modResults.contents);
  return result;
});
module.exports.applyReleaseSigning = applyReleaseSigning;
