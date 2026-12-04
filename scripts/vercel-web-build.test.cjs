const {test}=require('node:test');
const assert=require('node:assert/strict');
const {settings,build}=require('./vercel-web-build.cjs');
const env={VERCEL_GIT_COMMIT_SHA:'a'.repeat(40),EXPO_PUBLIC_API_URL:'https://api.example.com',EXPO_PUBLIC_SHOWCASE_MODE:'true',EXPO_PUBLIC_DEMO_MODE:'false'};
test('native Git web publication waits for matching API revision and a real isolated guest smoke',async()=>{
 const calls=[];
 await build(env,{
  spawnSync:(cmd,args,options)=>{assert.equal(options.env.EXPO_PUBLIC_WEB_API_PROXY,'true');calls.push('export');return{status:0}},
  prepareWeb:async()=>calls.push('prepare'),revision:async()=>calls.push('revision'),smokeShowcase:async()=>calls.push('business-smoke'),
 });
 assert.deepEqual(calls,['export','prepare','revision','business-smoke']);
 await assert.rejects(()=>build(env,{spawnSync:()=>({status:1})}),/export failed/);
 assert.throws(()=>settings({...env,VERCEL_GIT_COMMIT_SHA:''}));
 assert.throws(()=>settings({...env,EXPO_PUBLIC_API_URL:'http://localhost:3000'}));
});
