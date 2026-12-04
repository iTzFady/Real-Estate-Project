const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
function candidate(run,jobs,repository,branch){
 if(run.path!=='.github/workflows/android-production.yml'||run.head_repository?.full_name!==repository||run.head_branch!==branch||!['workflow_dispatch','workflow_run'].includes(run.event)||!['success','failure'].includes(run.conclusion)||!/^[a-f0-9]{40}$/.test(run.head_sha)||!Number.isSafeInteger(run.run_number)||run.run_number<1)
  throw Error('Select a completed trusted production build');
 for(const name of ['revision','build','runtime'])
  if(!jobs.some(job=>job.name===name&&job.conclusion==='success'))throw Error('Signing and startup verification must have succeeded');
 return {sha:run.head_sha,version:run.run_number};
}
const operationsOnly=new Set(['apps/mobile/vercel.json','apps/mobile/.vercelignore','scripts/trigger-vercel-web.cjs','scripts/vercel-web-preflight.cjs','scripts/vercel-serial-deploy.test.cjs','scripts/android-production-version.cjs','scripts/android-signing.test.cjs','scripts/android-release-recovery.cjs','scripts/android-release-recovery.test.cjs']);
function unchangedRuntime(files){
 if(files.some(file=>!operationsOnly.has(file)))throw Error('Application, dependency or native build sources changed; build a new candidate');
}
async function prepare(env=process.env){
 if(!/^\d+$/.test(env.CANDIDATE_RUN_ID||'')||!/^[-\w.]+\/[-\w.]+$/.test(env.GITHUB_REPOSITORY||'')||!env.GH_TOKEN||!env.DEFAULT_BRANCH)throw Error('Invalid recovery context');
 const request=async endpoint=>{
  const response=await fetch('https://api.github.com/repos/'+env.GITHUB_REPOSITORY+endpoint,{redirect:'error',headers:{Authorization:`Bearer ${env.GH_TOKEN}`,Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Cannot verify original CI evidence');return response.json();
 };
 const run=await request(`/actions/runs/${env.CANDIDATE_RUN_ID}`);
 const jobs=[];
 for(let page=1;;page++){
  const result=await request(`/actions/runs/${env.CANDIDATE_RUN_ID}/jobs?filter=latest&per_page=100&page=${page}`);
  jobs.push(...result.jobs);if(result.jobs.length<100)break;
 }
 const selected=candidate(run,jobs,env.GITHUB_REPOSITORY,env.DEFAULT_BRANCH);
 execFileSync('git',['merge-base','--is-ancestor',selected.sha,'HEAD']);
 const changed=execFileSync('git',['diff','--name-only','-z',selected.sha,'HEAD','--','apps','package.json','package-lock.json','scripts','.github/workflows/android-production.yml'],{encoding:'utf8'}).split('\0').filter(Boolean);
 unchangedRuntime(changed);
 fs.appendFileSync(env.GITHUB_ENV,`BUILD_SHA=${selected.sha}\nANDROID_VERSION_CODE=${selected.version}\n`);
 fs.appendFileSync(env.GITHUB_OUTPUT,`version=${selected.version}\nrun=${env.CANDIDATE_RUN_ID}\n`);
 console.log('Original CI signing/startup evidence and unchanged runtime sources verified');
}
function verify(env=process.env){
 const directory='artifacts/production',original=fs.readFileSync(path.join(directory,'build.json'),'utf8'),manifest=JSON.parse(original);
 if(manifest.sourceRevision!==env.BUILD_SHA||manifest.versionCode!==Number(env.ANDROID_VERSION_CODE)||manifest.package!=='com.faaady.realestateapp'||manifest.certificateSha256!==env.EXPECTED_SIGNER_SHA256||!['hosted','accounts'].includes(manifest.mode))throw Error('Original candidate identity mismatch');
 for(const [name,target] of [['real-estate.apk','apk/release/app-release.apk'],['real-estate.aab','bundle/release/app-release.aab']]){
  const destination=path.join('apps/mobile/android/app/build/outputs',target);
  fs.mkdirSync(path.dirname(destination),{recursive:true});fs.copyFileSync(path.join(directory,name),destination,fs.constants.COPYFILE_EXCL);
 }
 const originalSums=fs.readFileSync(path.join(directory,'SHA256SUMS'),'utf8');
 require('./verify-android-production.cjs').verify({...env,APP_RELEASE_MODE:manifest.mode});
 if(fs.readFileSync(path.join(directory,'build.json'),'utf8')!==original||fs.readFileSync(path.join(directory,'SHA256SUMS'),'utf8')!==originalSums)throw Error('Original artifact identity or checksums differ');
 console.log('Recovered original APK/AAB signatures and checksums independently verified');
}
if(require.main===module)(async()=>{
 if(process.argv[2]==='prepare')await prepare();else if(process.argv[2]==='verify')verify();else throw Error('Use prepare or verify');
})().catch(()=>{console.error('Verified release recovery refused; inspect CI evidence, runtime source changes and candidate identity');process.exitCode=1});
module.exports={candidate,unchangedRuntime,prepare,verify};
