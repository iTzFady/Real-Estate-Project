const {test}=require('node:test'),assert=require('node:assert/strict');
const {shouldBuild}=require('./vercel-web-preflight.cjs');
const {deploy,hookUrl}=require('./trigger-vercel-web.cjs');
const sha='a'.repeat(40),env={DEPLOY_SHA:sha,GITHUB_REPOSITORY:'owner/repo',GH_TOKEN:'fixture-token',DEFAULT_BRANCH:'master',APP_API_URL:'https://api.example.com',APP_WEB_URL:'https://web.example.com',VERCEL_WEB_DEPLOY_HOOK:'https://api.vercel.com/v1/integrations/deploy/prj_fixture/fixture_hook'};
test('web releases the only Vercel build slot while its API is queued or unhealthy',async()=>{
 const config={VERCEL_GIT_COMMIT_SHA:sha,EXPO_PUBLIC_API_URL:env.APP_API_URL};
 assert.equal(await shouldBuild(config,async()=>({ok:true,json:async()=>({status:'ok',revision:'b'.repeat(40)})})),false);
 assert.equal(await shouldBuild(config,async()=>({ok:false})),false);
 assert.equal(await shouldBuild(config,async()=>{throw Error('offline')}),false);
 assert.equal(await shouldBuild(config,async()=>({ok:true,json:async()=>({status:'ok',revision:sha})})),true);
});
test('GitHub waits outside the Vercel build slot, then triggers only the current verified source',async()=>{
 const calls=[];
 const request=async(url,options)=>{
  if(url.startsWith('https://api.github.com/'))return{ok:true,json:async()=>({object:{sha}})};
  if(url.includes('/release.json'))return{ok:true,json:async()=>({revision:'old'})};
  assert.equal(options.method,'POST');calls.push('hook');return{ok:true};
 };
 assert.equal(await deploy(env,{fetch:request,revision:async url=>calls.push(url.includes('/health')?'api-ready':'web-ready')}),'deployed');
 assert.deepEqual(calls,['api-ready','hook','web-ready']);
 let lookups=0,triggered=false;
 assert.equal(await deploy(env,{fetch:async url=>{
  if(url.startsWith('https://api.github.com/'))return{ok:true,json:async()=>({object:{sha:++lookups===1?sha:'newer'}})};
  triggered=true;throw Error('must not trigger');
 },revision:async()=>{}}),'superseded');
 assert.equal(triggered,false);
 assert.throws(()=>hookUrl('https://attacker.example/hook'));
 assert.throws(()=>hookUrl(env.VERCEL_WEB_DEPLOY_HOOK+'?secret=x'));
});
