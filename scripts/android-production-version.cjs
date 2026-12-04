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
function publishedTags(repository,execute=execFileSync){
 if(!/^[-\w.]+\/[-\w.]+$/.test(repository||''))throw new Error('Invalid repository');
 // gh rejects --slurp combined with --jq; parse complete paginated JSON here.
 const pages=JSON.parse(execute('gh',['api',`repos/${repository}/releases?per_page=100`,'--paginate','--slurp'],{encoding:'utf8'}));
 if(!Array.isArray(pages)||pages.some(page=>!Array.isArray(page)))throw new Error('Invalid release history');
 const releases=pages.flat();
 if(releases.some(release=>typeof release?.draft!=='boolean'||typeof release.prerelease!=='boolean'||typeof release.tag_name!=='string'))throw new Error('Invalid release history');
 return releases.filter(release=>!release.draft&&!release.prerelease).map(release=>release.tag_name);
}
if(require.main===module)try{
 const build=JSON.parse(fs.readFileSync('artifacts/production/build.json','utf8'));
 if(build.package!=='com.faaady.realestateapp')throw new Error('Wrong production package');
 const tags=publishedTags(process.env.GITHUB_REPOSITORY);
 console.log(canPromote(build.versionCode,tags)?'true':'false');
}catch{console.error('Could not verify published production version history');process.exitCode=1}
module.exports={canPromote,publishedTags};
