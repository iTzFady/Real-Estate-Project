const { test } = require('node:test');
const assert = require('node:assert/strict');
const { applyReleaseSigning } = require('../apps/mobile/plugins/withReleaseSigning.cjs');
const fixture = `android {
  signingConfigs { debug { storeFile file('debug.keystore') } }
  buildTypes {
    debug { signingConfig signingConfigs.debug }
    release { signingConfig signingConfigs.debug; minifyEnabled true }
  }
}`;
test('production signing changes only release and keeps secrets out of generated Gradle', () => {
  const result = applyReleaseSigning(fixture);
  assert.match(result, /debug \{ signingConfig signingConfigs.debug \}/);
  assert.match(result, /release \{ signingConfig signingConfigs.release/);
  assert.match(result, /System.getenv\("ANDROID_KEYSTORE_PATH"\)/);
  assert.match(result, /minifyEnabled true/);
  assert.equal(applyReleaseSigning(result), result);
});
test('production signing refuses unknown native templates instead of falling back to a test key', () => {
  assert.throws(() => applyReleaseSigning('android {}'), /signing template/);
});
const { encryptedBackup, decryptBackup } = require('./setup-android-signing.cjs');
const crypto = require('node:crypto');
test('encrypted signing backups round-trip and reject tampering or a different recovery key', () => {
  const key=crypto.randomBytes(32), state={keystore:'test-private-key',password:'test-only-password'};
  const backup=encryptedBackup(state,key);
  assert.ok(!backup.includes(state.password));
  assert.deepEqual(decryptBackup(backup,key),state);
  assert.throws(()=>decryptBackup(backup,crypto.randomBytes(32)));
  const data=JSON.parse(backup);data.body=Buffer.from('tampered').toString('base64');
  assert.throws(()=>decryptBackup(JSON.stringify(data),key));
});
const { verifyIdentity } = require('./setup-android-signing.cjs');
test('signing bootstrap refuses missing or different remote identity before replacing secrets', () => {
  const original='a'.repeat(64),different='b'.repeat(64);
  assert.throws(()=>verifyIdentity(true,original,different),/Existing production signing identity/);
  assert.throws(()=>verifyIdentity(true,undefined,original),/Existing production signing identity/);
  assert.throws(()=>verifyIdentity(false,original,different),/Existing production signing identity/);
  assert.doesNotThrow(()=>verifyIdentity(true,original,original));
  assert.doesNotThrow(()=>verifyIdentity(false,undefined,original));
});
const { settings } = require('./prepare-android-production.cjs');
test('production preparation requires an explicit HTTPS mode and complete signing credentials', () => {
  const env={APP_RELEASE_MODE:'hosted',APP_API_URL:'https://api.example.com',EXPECTED_SIGNER_SHA256:'a'.repeat(64),ANDROID_RELEASE_KEYSTORE_B64:Buffer.alloc(2048).toString('base64'),ANDROID_KEYSTORE_PASSWORD:'a'.repeat(64),ANDROID_KEY_PASSWORD:'a'.repeat(64),ANDROID_KEY_ALIAS:'realestate'};
  assert.equal(settings(env).showcase,true);
  assert.equal(settings({...env,APP_RELEASE_MODE:'accounts',PRODUCTION_API_URL:'https://accounts.example.com'}).showcase,false);
  assert.throws(()=>settings({...env,EXPECTED_SIGNER_SHA256:''}));
  assert.throws(()=>settings({...env,ANDROID_KEYSTORE_PASSWORD:''}));
  assert.throws(()=>settings({...env,APP_API_URL:'http://localhost:3000'}));
});
const {canPromote}=require('./android-production-version.cjs');
test('a rerun cannot promote a version below or equal to an already published production release',()=>{
 const tags=['android-hotfix-existing','android-production-v12-1234'];
 assert.equal(canPromote(11,tags),false);
 assert.equal(canPromote(12,tags),false);
 assert.equal(canPromote(13,tags),true);
 assert.equal(canPromote(1,['android-hotfix-existing']),true);
 assert.throws(()=>canPromote(13,['android-production-unknown']));
});

const {publishedTags}=require('./android-production-version.cjs');
test('release history uses CLI-compatible pagination and excludes drafts and prereleases across pages',()=>{
 const execute=(command,args)=>{
  assert.equal(command,'gh');assert.ok(args.includes('--paginate'));assert.ok(args.includes('--slurp'));assert.ok(!args.includes('--jq'));
  return JSON.stringify([[{draft:false,prerelease:false,tag_name:'android-production-v12-123'}],[{draft:true,prerelease:false,tag_name:'android-production-v99-456'},{draft:false,prerelease:true,tag_name:'android-production-v98-789'}]]);
 };
 assert.deepEqual(publishedTags('owner/repo',execute),['android-production-v12-123']);
 assert.throws(()=>publishedTags('owner/repo',()=>JSON.stringify([{}])));
});
