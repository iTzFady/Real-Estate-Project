// Rehearse a real encrypted snapshot on a disposable local replica set only.
const fs=require('node:fs/promises');
const apiRequire=require('node:module').createRequire(require('node:path').resolve(__dirname,'../apps/api/package.json'));
const {MongoMemoryReplSet}=apiRequire('mongodb-memory-server');
const {MongoClient}=apiRequire('mongoose').mongo;
const {open,restore}=require('../apps/api/scripts/recovery');
async function main(){
 if(!/^[a-f0-9]{64}$/i.test(process.env.BACKUP_ENCRYPTION_KEY||''))throw new Error('Configure recovery key');
 const file=process.argv[2];
 if(!file||(await fs.stat(file)).size>128*1024*1024)throw new Error('Select bounded recovery archive');
 const key=Buffer.from(process.env.BACKUP_ENCRYPTION_KEY,'hex');
 const archive=open(await fs.readFile(file),key);key.fill(0);
 const server=await MongoMemoryReplSet.create({replSet:{count:1}});
 let client;
 try{
  client=await MongoClient.connect(server.getUri());
  await restore(client.db('recovery_restore_rehearsal'),archive);
  console.log('Encrypted archive restored successfully on an isolated disposable replica set');
 }finally{await client?.close();await server.stop();}
}
main().catch(()=>{console.error('Isolated recovery rehearsal failed; no customer records or credentials are logged');process.exitCode=1});
