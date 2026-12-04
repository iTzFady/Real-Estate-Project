const fs = require('node:fs');
const path = require('node:path');
const { validatePublicApiUrl } = require('./release-config.cjs');
function releaseMode(env) {
  if (!['hosted','accounts'].includes(env.APP_RELEASE_MODE)) throw new Error('Select hosted or accounts release mode');
  const api = validatePublicApiUrl(env.APP_RELEASE_MODE === 'accounts' ? env.PRODUCTION_API_URL : env.APP_API_URL);
  return { api, showcase: env.APP_RELEASE_MODE === 'hosted' };
}
function settings(env) {
  const mode = releaseMode(env);
  if (!/^[a-f0-9]{64}$/i.test(env.EXPECTED_SIGNER_SHA256 || '')) throw new Error('Configure the permanent release certificate fingerprint');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(env.ANDROID_RELEASE_KEYSTORE_B64 || '')) throw new Error('Configure the production keystore secret');
  const keystore = Buffer.from(env.ANDROID_RELEASE_KEYSTORE_B64,'base64');
  if (keystore.length < 1024 || keystore.length > 32768 || keystore.toString('base64') !== env.ANDROID_RELEASE_KEYSTORE_B64)
    throw new Error('Invalid production keystore encoding');
  for (const name of ['ANDROID_KEYSTORE_PASSWORD','ANDROID_KEY_PASSWORD'])
    if (typeof env[name] !== 'string' || env[name].length < 32) throw new Error(`Configure ${name}`);
  if (!/^[\w-]{1,80}$/.test(env.ANDROID_KEY_ALIAS || '')) throw new Error('Configure the signing alias');
  return { ...mode, keystore };
}
function prepare(env = process.env, modeOnly = false) {
  const config = modeOnly ? releaseMode(env) : settings(env);
  if (!env.GITHUB_ENV) throw new Error('Run in the protected production GitHub environment');
  if (modeOnly) {
    fs.appendFileSync(env.GITHUB_ENV,`EXPO_PUBLIC_API_URL=${config.api}\nEXPO_PUBLIC_SHOWCASE_MODE=${config.showcase}\nEXPO_PUBLIC_DEMO_MODE=false\n`);
    if(env.GITHUB_OUTPUT)fs.appendFileSync(env.GITHUB_OUTPUT,`showcase=${config.showcase}\n`);
    return;
  }
  if (!env.GITHUB_ENV || !env.RUNNER_TEMP) throw new Error('Run in the protected production GitHub environment');
  const file = path.join(env.RUNNER_TEMP,'real-estate-release.p12');
  fs.writeFileSync(file,config.keystore,{flag:'wx',mode:0o600});
  fs.appendFileSync(env.GITHUB_ENV,`ANDROID_KEYSTORE_PATH=${file}\nEXPO_PUBLIC_API_URL=${config.api}\nEXPO_PUBLIC_SHOWCASE_MODE=${config.showcase}\nEXPO_PUBLIC_DEMO_MODE=false\n`);
  console.log('Production mode and private signing file configured');
}
if(require.main === module)try{prepare(process.env,process.argv.includes("--mode-only"))}catch(error){console.error(error.message);process.exitCode=1}
module.exports = { settings };
