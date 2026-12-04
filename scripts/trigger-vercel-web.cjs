const {validatePublicApiUrl}=require('./release-config.cjs');
const {revision}=require('./deploy-application.cjs');
function hookUrl(value){
 let url;try{url=new URL(value)}catch{throw Error('Configure the protected web deploy hook secret')}
 if(url.origin!=='https://api.vercel.com'||url.username||url.password||url.search||url.hash||!/^\/v1\/integrations\/deploy\/prj_[A-Za-z0-9]+\/[A-Za-z0-9_-]+$/.test(url.pathname))
  throw Error('Invalid web deploy hook configuration');
 return url.href;
}
async function deploy(env=process.env,overrides={}){
 const run={fetch,revision,sleep:ms=>new Promise(resolve=>setTimeout(resolve,ms)),...overrides};
 if(!/^[a-f0-9]{40}$/.test(env.DEPLOY_SHA||'')||!/^[-\w.]+\/[-\w.]+$/.test(env.GITHUB_REPOSITORY||'')||!env.GH_TOKEN||!env.DEFAULT_BRANCH)
  throw Error('Verified Git source context is required');
 const api=validatePublicApiUrl(env.APP_API_URL),web=validatePublicApiUrl(env.APP_WEB_URL),hook=hookUrl(env.VERCEL_WEB_DEPLOY_HOOK);
 const current=async()=>{
  const response=await run.fetch(`https://api.github.com/repos/${env.GITHUB_REPOSITORY}/git/ref/heads/${encodeURIComponent(env.DEFAULT_BRANCH)}`,{redirect:'error',headers:{Authorization:`Bearer ${env.GH_TOKEN}`,Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Cannot verify current source revision');
  return (await response.json()).object?.sha===env.DEPLOY_SHA;
 };
 if(!await current())return 'superseded';
 await run.revision(`${api}/health`,env.DEPLOY_SHA,{fetch:run.fetch,sleep:run.sleep,healthAttempts:120});
 if(!await current())return 'superseded';
 try{
  const response=await run.fetch(`${web}/release.json`,{redirect:'error',headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(10000)});
  if(response.ok&&(await response.json()).revision===env.DEPLOY_SHA)return 'already deployed';
 }catch{/* A missing previous manifest must not prevent the first publication. */}
 let response;
 try{response=await run.fetch(hook,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000)})}
 catch{throw Error('Web deployment trigger failed')}
 if(!response.ok)throw Error('Web deployment trigger was rejected');
 await run.revision(`${web}/release.json`,env.DEPLOY_SHA,{fetch:run.fetch,sleep:run.sleep,healthAttempts:120});
 return 'deployed';
}
if(require.main===module)deploy().then(result=>console.log(`Verified web publication: ${result}`)).catch(()=>{console.error('Web publication failed; check API readiness, source revision and the protected hook configuration. No secret URL is logged.');process.exitCode=1});
module.exports={deploy,hookUrl};
