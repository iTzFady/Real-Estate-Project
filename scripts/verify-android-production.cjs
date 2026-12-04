const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
function verify(env = process.env) {
  const root = env.ANDROID_HOME || env.ANDROID_SDK_ROOT;
  if (!root || !/^[a-f\d]{64}$/i.test(env.EXPECTED_SIGNER_SHA256 || '')) throw new Error('Configure the SDK and permanent certificate fingerprint');
  if (!/^[a-f\d]{40}$/i.test(env.BUILD_SHA || '')) throw new Error('Production source revision is required');
  const tools = fs.readdirSync(path.join(root,'build-tools')).filter(n=>/^\d+\.\d+\.\d+$/.test(n)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).at(-1);
  if(!tools)throw new Error('Install stable Android build tools');
  const tool = name=>path.join(root,'build-tools',tools,name);
  const apk='apps/mobile/android/app/build/outputs/apk/release/app-release.apk';
  const bundle='apps/mobile/android/app/build/outputs/bundle/release/app-release.aab';
  const output=execFileSync(tool('apksigner'),['verify','--print-certs',apk],{encoding:'utf8'});
  const fingerprint=output.match(/certificate SHA-256 digest: ([a-f\d]+)/i)?.[1]?.toLowerCase();
  if(fingerprint !== env.EXPECTED_SIGNER_SHA256.toLowerCase())throw new Error('APK signer differs from permanent release identity');
  const metadata=execFileSync(tool('aapt'),['dump','badging',apk],{encoding:'utf8'});
  if(!metadata.includes("name='com.faaady.realestateapp'"))throw new Error('Refusing to publish a preview application as production');
  if(!metadata.includes(`versionCode='${env.ANDROID_VERSION_CODE}'`))throw new Error('Wrong production version code');
  const architectures=metadata.split('\n').find(line=>line.startsWith('native-code:')) || '';
  for(const abi of ['armeabi-v7a','arm64-v8a','x86','x86_64'])
    if(!architectures.includes("'"+abi+"'"))throw new Error('Universal production APK is missing an architecture');
  const signature=execFileSync('jarsigner',['-J-Duser.language=en','-verify',bundle],{encoding:'utf8'});
  if(!signature.includes('jar verified.'))throw new Error('Play bundle signature is missing or invalid');
  const certificate=execFileSync('keytool',['-printcert','-rfc','-jarfile',bundle],{encoding:'utf8'});
  if(new crypto.X509Certificate(certificate).fingerprint256.replaceAll(':','').toLowerCase() !== fingerprint)
    throw new Error('Play bundle signer differs from APK signer');
  const directory='artifacts/production';fs.mkdirSync(directory,{recursive:true});
  const sums=[];
  for(const [source,name] of [[apk,'real-estate.apk'],[bundle,'real-estate.aab']]) {
    fs.copyFileSync(source,path.join(directory,name));
    sums.push(crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex')+'  '+name);
  }
  fs.writeFileSync(path.join(directory,'SHA256SUMS'),sums.join('\n')+'\n');
  fs.writeFileSync(path.join(directory,'build.json'),JSON.stringify({sourceRevision:env.BUILD_SHA,package:'com.faaady.realestateapp',versionCode:Number(env.ANDROID_VERSION_CODE),mode:env.APP_RELEASE_MODE,certificateSha256:fingerprint},null,2)+'\n');
  console.log('Production APK and Play bundle verified against permanent signing identity');
}
if(require.main === module)try{verify()}catch{console.error('Production artifact verification failed; inspect source revision, application ID and signing identity');process.exitCode=1}
module.exports = { verify };
