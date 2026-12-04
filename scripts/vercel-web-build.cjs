const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {prepareWeb}=require('./prepare-web.cjs');
const {revision,smokeShowcase}=require('./deploy-application.cjs');
const {validatePublicApiUrl}=require('./release-config.cjs');
function settings(env){
 const sha=env.VERCEL_GIT_COMMIT_SHA;
 if(!/^[a-f0-9]{40}$/.test(sha||''))throw new Error('Git source revision is required');
 const api=validatePublicApiUrl(env.EXPO_PUBLIC_API_URL);
 if(env.EXPO_PUBLIC_SHOWCASE_MODE!=='true'||env.EXPO_PUBLIC_DEMO_MODE!=='false')throw new Error('This hosted deployment requires isolated guest mode');
 return {sha,api};
}
async function build(env=process.env,run={spawnSync,prepareWeb,revision,smokeShowcase}){
 const config=settings(env),root=path.resolve(__dirname,'..');
 const output=run.spawnSync('npm',['run','build:web'],{cwd:root,stdio:'inherit',env:{...env,APP_VARIANT:'production',EXPO_PUBLIC_WEB_API_PROXY:'true'}});
 if(output.status!==0)throw new Error('Web export failed');
 await run.prepareWeb(path.join(root,'apps/mobile/dist'),config.sha,config.api);
 // Vercel builds both projects concurrently. Do not publish this frontend until its API is live.
 await run.revision(`${config.api}/health`,config.sha,{fetch:global.fetch,sleep:ms=>new Promise(resolve=>setTimeout(resolve,ms)),healthAttempts:120});
 await run.smokeShowcase({apiOrigin:config.api});
 console.log(`Web release verified at ${config.sha}`);
}
if(require.main===module)build().catch(error=>{console.error(error.message);process.exitCode=1});
module.exports={settings,build};
