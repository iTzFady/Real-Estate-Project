const {test}=require('node:test'),assert=require('node:assert/strict');
const {candidate,unchangedRuntime}=require('./android-release-recovery.cjs');
test('publication recovery requires trusted source plus successful signing and actual runtime evidence',()=>{
 const run={path:'.github/workflows/android-production.yml',head_repository:{full_name:'owner/repo'},head_branch:'master',event:'workflow_dispatch',conclusion:'failure',head_sha:'a'.repeat(40),run_number:9};
 const jobs=['revision','build','runtime'].map(name=>({name,conclusion:'success'}));
 assert.deepEqual(candidate(run,jobs,'owner/repo','master'),{sha:run.head_sha,version:9});
 assert.throws(()=>candidate(run,jobs.filter(x=>x.name!=='runtime'),'owner/repo','master'));
 assert.throws(()=>candidate({...run,event:'pull_request'},jobs,'owner/repo','master'));
 assert.throws(()=>candidate({...run,head_repository:{full_name:'attacker/fork'}},jobs,'owner/repo','master'));
 assert.throws(()=>unchangedRuntime(['apps/mobile/components/CatalogScreen.jsx']));
 assert.throws(()=>unchangedRuntime(['package-lock.json']));
 assert.throws(()=>unchangedRuntime(['apps/api/services/browserSession.js']));
 assert.doesNotThrow(()=>unchangedRuntime(['apps/mobile/vercel.json','scripts/android-production-version.cjs']));
});
