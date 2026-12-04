const {validatePublicApiUrl}=require('./release-config.cjs');
async function check(env=process.env,request=fetch){
 const api=validatePublicApiUrl(env.APP_API_URL),web=validatePublicApiUrl(env.APP_WEB_URL);
 const get=async url=>{
  const response=await request(url,{redirect:'error',headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error(`Service returned HTTP ${response.status}`);
  return response.json();
 };
 const [health,release]=await Promise.all([get(`${api}/health`),get(`${web}/release.json`)]);
 if(health.status!=='ok'||!/^[a-f0-9]{40}$/.test(health.revision)||health.revision!==release.revision)
  throw new Error('Web/API readiness or deployed revision mismatch');
 console.log('Web and API are healthy and serve the same release');
}
if(require.main===module)check().catch(error=>{console.error(error.message);process.exitCode=1});
module.exports={check};
