const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
function canPromote(version,tags) {
  if(!Number.isInteger(version)||version<1||version>2100000000)throw new Error('Invalid production version');
  let highest=0;
  for(const tag of tags) {
    if(!tag.startsWith('android-production-'))continue;
    const parsed=tag.match(/^android-production-v([1-9]\d*)-\d+$/);
    if(!parsed)throw new Error('Unrecognized production version tag; coordinate the release channel');
    const value=Number(parsed[1]);
    if(value>2100000000)throw new Error('Invalid published production version');
    highest=Math.max(highest,value);
  }
  return version>highest;
}
if(require.main===module)try{
 const build=JSON.parse(fs.readFileSync('artifacts/production/build.json','utf8'));
 if(build.package!=='com.faaady.realestateapp')throw new Error('Wrong production package');
 const tags=JSON.parse(execFileSync('gh',['api',`repos/${process.env.GITHUB_REPOSITORY}/releases`,'--paginate','--slurp','--jq','[.[][]|select(.draft==false and .prerelease==false)|.tag_name]'],{encoding:'utf8'}));
 console.log(canPromote(build.versionCode,tags)?'true':'false');
}catch{console.error('Could not verify published production version history');process.exitCode=1}
module.exports={canPromote};
