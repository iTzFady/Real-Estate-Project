// Local, owner-operated bootstrap. Credentials never enter command arguments or logs.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
function encryptedBackup(value, key) {
  const iv = crypto.randomBytes(12), cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
  return JSON.stringify({ version: 1, iv: iv.toString('hex'), tag: cipher.getAuthTag().toString('hex'), body: body.toString('base64') });
}
function decryptBackup(value, key) {
  const data = JSON.parse(value);
  if (data.version !== 1) throw new Error('Unsupported signing backup');
  const cipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(data.iv, 'hex'));
  cipher.setAuthTag(Buffer.from(data.tag, 'hex'));
  return JSON.parse(Buffer.concat([cipher.update(Buffer.from(data.body, 'base64')), cipher.final()]).toString());
}
function command(program, args, options = {}) {
  const result = spawnSync(program, args, { encoding: 'utf8', ...options });
  if (result.status !== 0) throw new Error(`${program} failed; credentials were not printed`);
  return result.stdout;
}
function verifyIdentity(hasRemoteKey, remoteFingerprint, localFingerprint) {
  if ((hasRemoteKey || remoteFingerprint) && (!remoteFingerprint || remoteFingerprint !== localFingerprint))
    throw new Error("Existing production signing identity is missing or different; restore the original key instead of replacing it");
}
function setup() {
  if (process.env.CI) throw new Error('Generate signing credentials on the owner machine, not in CI');
  const repo = JSON.parse(command('gh', ['repo','view','--json','nameWithOwner'])).nameWithOwner;
  const branch = JSON.parse(command('gh', ['repo','view','--json','defaultBranchRef'])).defaultBranchRef.name;
  const environment = JSON.parse(command('gh',['api',`repos/${repo}/environments/production`]));
  const policies = JSON.parse(command('gh',['api',`repos/${repo}/environments/production/deployment-branch-policies`]));
  if (!environment.deployment_branch_policy?.custom_branch_policies || !policies.branch_policies?.some(p=>p.name===branch && p.type==='branch'))
    throw new Error('Restrict the production environment to the default branch before provisioning signing secrets');
  const secrets = JSON.parse(command('gh', ['secret','list','--env','production','--json','name']));
  const directory = path.join(os.homedir(), '.local','share','real-estate','android-signing');
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  if (fs.lstatSync(directory).isSymbolicLink()) throw new Error('Signing directory must not be a symlink');
  fs.chmodSync(directory, 0o700);
  const file = path.join(directory, 'release.p12'), record = path.join(directory, 'credentials.json');
  if (fs.existsSync(file) !== fs.existsSync(record)) throw new Error('Incomplete signing credentials; recover them instead of generating a different identity');
  if (secrets.some(x=>x.name === 'ANDROID_RELEASE_KEYSTORE_B64') && !fs.existsSync(file))
    throw new Error('A remote signing identity already exists. Restore the original local backup before continuing');
  let state;
  if (fs.existsSync(record)) state = JSON.parse(fs.readFileSync(record, 'utf8'));
  else {
    state = { alias: 'realestate', password: crypto.randomBytes(32).toString('hex'), repository: repo };
    const keytool = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME,'bin','keytool') : 'keytool';
    command(keytool, ['-genkeypair','-storetype','PKCS12','-keystore',file,'-alias',state.alias,'-keyalg','RSA','-keysize','4096','-validity','10000','-dname','CN=Real Estate Android Release','-storepass:env','REAL_ESTATE_STORE_PASS','-keypass:env','REAL_ESTATE_STORE_PASS','-noprompt'], { env: { ...process.env, REAL_ESTATE_STORE_PASS: state.password } });
    fs.writeFileSync(record, JSON.stringify(state), { flag:'wx',mode:0o600 });
  }
  if (state.repository !== repo || state.alias !== 'realestate' || !/^[a-f0-9]{64}$/.test(state.password))
    throw new Error('Signing identity metadata does not match this repository');
  fs.chmodSync(file,0o600);fs.chmodSync(record,0o600);
  const keytool = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME,'bin','keytool') : 'keytool';
  const certificate = command(keytool,['-exportcert','-rfc','-keystore',file,'-storetype','PKCS12','-alias',state.alias,'-storepass:env','REAL_ESTATE_STORE_PASS'],{env:{...process.env,REAL_ESTATE_STORE_PASS:state.password}});
  const fingerprint = new crypto.X509Certificate(certificate).fingerprint256.replaceAll(':','').toLowerCase();
  const variables = JSON.parse(command('gh', ['variable','list','--env','production','--json','name,value']));
  const remoteFingerprint = variables.find(x=>x.name === 'ANDROID_RELEASE_CERT_SHA256')?.value;
  verifyIdentity(secrets.some(x=>x.name === 'ANDROID_RELEASE_KEYSTORE_B64'), remoteFingerprint, fingerprint);
  const keyPath = path.join(directory,'recovery-key');
  if (!fs.existsSync(keyPath)) fs.writeFileSync(keyPath, crypto.randomBytes(32).toString('hex'), {flag:'wx',mode:0o600});
  const recoveryKey = Buffer.from(fs.readFileSync(keyPath,'utf8').trim(),'hex');
  const backup = encryptedBackup({...state,keystore:fs.readFileSync(file).toString('base64')},recoveryKey);
  const recovered = decryptBackup(backup,recoveryKey);
  if(recovered.keystore !== fs.readFileSync(file).toString('base64'))throw new Error('Signing backup restore validation failed');
  fs.writeFileSync(path.join(directory,'release-signing.backup.enc'),backup,{mode:0o600});
  command('gh',['variable','set','ANDROID_RELEASE_CERT_SHA256','--env','production','--repo',repo,'--body',fingerprint]);
  for(const [name,value] of Object.entries({ANDROID_RELEASE_KEYSTORE_B64:fs.readFileSync(file).toString('base64'),ANDROID_KEYSTORE_PASSWORD:state.password,ANDROID_KEY_PASSWORD:state.password}))
    command('gh',['secret','set',name,'--env','production','--repo',repo],{input:value});
  console.log(JSON.stringify({repository:repo,branch,certificateSha256:fingerprint,credentialsConfigured:true,privateBackupDirectory:directory,backupRestoreValidated:true}));
}
if(require.main === module)try{setup()}catch(error){console.error(error.message);process.exitCode=1}
module.exports = { encryptedBackup, decryptBackup, verifyIdentity };
