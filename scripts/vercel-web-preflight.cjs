const {validatePublicApiUrl}=require('./release-config.cjs');
async function shouldBuild(env=process.env,request=fetch){
 if(!/^[a-f0-9]{40}$/.test(env.VERCEL_GIT_COMMIT_SHA||''))return false;
 try{
  const api=validatePublicApiUrl(env.EXPO_PUBLIC_API_URL);
  const response=await request(`${api}/health`,{redirect:'error',headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(5000)});
  if(!response.ok)return false;
  const body=await response.json();
  return body.status==='ok'&&body.revision===env.VERCEL_GIT_COMMIT_SHA;
 }catch{return false;}
}
if(require.main===module)shouldBuild().then(ready=>{
 console.log(ready?'Matching API is ready; web build may use the slot':'API is not ready; release the build slot and let GitHub trigger web later');
 // Vercel ignore commands use the inverse of normal success semantics.
 process.exitCode=ready?1:0;
});
module.exports={shouldBuild};
