const {test}=require('node:test');
const assert=require('node:assert/strict');
const {check}=require('./check-hosted-health.cjs');
test('hosted health refuses split releases and unavailable dependencies',async()=>{
 const env={APP_API_URL:'https://api.example.com',APP_WEB_URL:'https://web.example.com'};
 const request=async url=>({ok:true,json:async()=>url.endsWith('/health')?{status:'ok',revision:'a'.repeat(40)}:{revision:'b'.repeat(40)}});
 await assert.rejects(()=>check(env,request),/mismatch/);
 await assert.rejects(()=>check(env,async()=>({ok:false,status:503})),/503/);
 await check(env,async()=>({ok:true,json:async()=>({status:'ok',revision:'a'.repeat(40)})}));
});
