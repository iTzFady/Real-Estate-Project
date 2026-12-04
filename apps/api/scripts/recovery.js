// Small-database recovery: bounded snapshots, authenticated encryption, empty-target restore.
const fs = require('node:fs/promises');
const {randomBytes,createCipheriv,createDecipheriv,createHash}=require('node:crypto');
const {gzipSync,gunzipSync}=require('node:zlib');
const {MongoClient,BSON}=require('mongoose').mongo;
const MAX_BYTES=128*1024*1024;
const MAGIC=Buffer.from('REDB001');
const pack=value=>BSON.serialize(value).toString('base64');
function unpack(value,lossless=false){
 if(typeof value!=='string'||value.length>MAX_BYTES*2)throw new Error('Invalid BSON archive');
 const bytes=Buffer.from(value,'base64');
 if(bytes.toString('base64')!==value)throw new Error('Invalid BSON archive');
 return BSON.deserialize(bytes,{promoteLongs:false,promoteBuffers:false,promoteValues:!lossless,bsonRegExp:lossless});
}
function name(value){
 if(typeof value!=='string'||!value||/[\0$]/.test(value)||value.startsWith('system.')||value==='_recovery_lock')
  throw new Error('Unsupported collection in recovery archive');
}
const collectionOptions=new Set(['validator','validationLevel','validationAction','collation']);
const indexOptions=new Set(['v','key','name','unique','sparse','expireAfterSeconds','partialFilterExpression','collation','hidden','wildcardProjection','background','ns','2dsphereIndexVersion','2dIndexVersion','textIndexVersion','weights','default_language','language_override','bits','min','max','bucketSize']);
function validate(archive){
 if(archive?.format!==1||typeof archive.source!=='string'||!Array.isArray(archive.collections))throw new Error('Unsupported recovery archive');
 const names=new Set();
 for(const collection of archive.collections){
  name(collection.name);
  if(names.has(collection.name))throw new Error('Duplicate recovery collection');
  names.add(collection.name);
  const options=unpack(collection.options);
  if(Object.keys(options).some(key=>!collectionOptions.has(key)))throw new Error('Unsupported collection options');
  if(!Array.isArray(collection.documents)||!Array.isArray(collection.indexes))throw new Error('Invalid collection archive');
  for(const doc of collection.documents)unpack(doc,true);
  for(const index of collection.indexes){
   const spec=unpack(index);
   if(!spec.key||typeof spec.name!=='string'||Object.keys(spec).some(key=>!indexOptions.has(key)))throw new Error('Unsupported recovery index');
  }
 }
 return archive;
}
async function catalog(db){
 const collections=await db.listCollections({},{nameOnly:false}).toArray();
 const result=[];
 for(const info of collections.sort((a,b)=>a.name.localeCompare(b.name))){
  if(info.name==='_recovery_lock')continue;
  name(info.name);
  if(info.type!=='collection')throw new Error('Views and time-series collections need a dedicated backup strategy');
  result.push({name:info.name,options:pack(info.options||{}),identity:pack(info.info||{}),indexes:(await db.collection(info.name).indexes()).map(pack)});
 }
 return result;
}
async function capture(client,db,{maxBytes=MAX_BYTES,afterCollection=async()=>{}}={}){
 if(['admin','local','config'].includes(db.databaseName))throw new Error('Select an application database');
 const before=await catalog(db);
 const archive={format:1,source:db.databaseName,createdAt:new Date().toISOString(),collections:[]};
 const session=client.startSession({snapshot:true});
 let bytes=Buffer.byteLength(JSON.stringify(before));
 try{
  for(const info of before){
   const collection={name:info.name,options:info.options,indexes:info.indexes,documents:[]};
   for await(const raw of db.collection(info.name).find({},{session,raw:true,maxTimeMS:30000})){
    const encoded=raw.toString('base64');
    bytes+=Buffer.byteLength(encoded)+4;
    if(bytes>maxBytes)throw new Error('Backup exceeds the configured size limit');
    collection.documents.push(encoded);
   }
   archive.collections.push(collection);
   await afterCollection(info.name);
  }
  if(JSON.stringify(before)!==JSON.stringify(await catalog(db)))throw new Error('Database schema changed during backup; retry without schema changes');
  return validate(archive);
 }finally{await session.endSession();}
}
function validKey(key){if(!Buffer.isBuffer(key)||key.length!==32)throw new Error('Use a 32-byte recovery key');}
function seal(archive,key){
 validKey(key);validate(archive);
 const plaintext=Buffer.from(JSON.stringify(archive));
 if(plaintext.length>MAX_BYTES)throw new Error('Backup exceeds the configured size limit');
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
 cipher.setAAD(MAGIC);
 const ciphertext=Buffer.concat([cipher.update(gzipSync(plaintext)),cipher.final()]);
 return Buffer.concat([MAGIC,iv,cipher.getAuthTag(),ciphertext]);
}
function open(encrypted,key){
 validKey(key);
 if(encrypted.length>MAX_BYTES||encrypted.length<35||!encrypted.subarray(0,7).equals(MAGIC))throw new Error('Invalid encrypted recovery file');
 const decipher=createDecipheriv('aes-256-gcm',key,encrypted.subarray(7,19));
 decipher.setAAD(MAGIC);decipher.setAuthTag(encrypted.subarray(19,35));
 // Authenticate the entire archive before any restore writes can begin.
 const compressed=Buffer.concat([decipher.update(encrypted.subarray(35)),decipher.final()]);
 return validate(JSON.parse(gunzipSync(compressed,{maxOutputLength:MAX_BYTES}).toString('utf8')));
}
async function restore(db,archive,{afterEmptyCheck=async()=>{}}={}){
 validate(archive);
 if(db.databaseName===archive.source||!/^[A-Za-z0-9_-]+_restore_[A-Za-z0-9_-]+$/.test(db.databaseName))
  throw new Error('Use a new database named <name>_restore_<rehearsal>');
 if((await db.listCollections({},{nameOnly:true}).toArray()).length)throw new Error('Restore target must be empty');
 // The fixed _id is the atomic lock: MongoDB createCollection alone is idempotent.
 await afterEmptyCheck();
 await db.collection('_recovery_lock').insertOne({_id:'exclusive-restore',startedAt:new Date()});
 try{
  for(const collection of archive.collections){
   await db.createCollection(collection.name,unpack(collection.options));
   const target=db.collection(collection.name);
   for(let offset=0;offset<collection.documents.length;offset+=100)
    await target.insertMany(collection.documents.slice(offset,offset+100).map(doc=>unpack(doc,true)),{ordered:true});
   if(await target.countDocuments()!==collection.documents.length)throw new Error('Restored document count mismatch');
  }
  // Recreate TTL indexes last so expiry cannot interrupt count verification.
  for(const collection of archive.collections){
   for(const encoded of collection.indexes){
    const {key,v,ns,background,...options}=unpack(encoded);
    if(options.name==='_id_')continue;
    await db.collection(collection.name).createIndex(key,options);
   }
  }
  // Retain the unique marker: a contender delayed after its empty check must never acquire a later lock.
  await db.collection('_recovery_lock').updateOne({_id:'exclusive-restore'},{$set:{state:'complete',completedAt:new Date()}});
 }catch(error){
  // Keep the lock and partial database for investigation; never erase a target automatically.
  throw error;
 }
}
async function main(){
 const [command,file]=process.argv.slice(2);
 if(!['backup','restore'].includes(command)||!file?.endsWith('.enc'))throw new Error('Usage: recovery.js backup|restore <file.enc>');
 if(!/^[a-f0-9]{64}$/i.test(process.env.BACKUP_ENCRYPTION_KEY||''))throw new Error('Set BACKUP_ENCRYPTION_KEY to 64 hexadecimal characters');
 if(!process.env.BACKUP_MONGO_URL)throw new Error('Set BACKUP_MONGO_URL with an explicit application database');
 const key=Buffer.from(process.env.BACKUP_ENCRYPTION_KEY,'hex');
 // Parse/authenticate before connecting to the restore target.
 let archive;
 if(command==='restore'){
  const stat=await fs.stat(file);if(stat.size>MAX_BYTES)throw new Error('Recovery file exceeds size limit');
  archive=open(await fs.readFile(file),key);
 }
 const client=new MongoClient(process.env.BACKUP_MONGO_URL,{serverSelectionTimeoutMS:10000,maxPoolSize:2});
 try{
  await client.connect();
  const db=client.db();
  if(db.databaseName==='test')throw new Error('Select an explicit application database in BACKUP_MONGO_URL');
  if(command==='restore')await restore(db,archive);
  else{
   const encrypted=seal(await capture(client,db),key);
   const temporary=`${file}.${randomBytes(8).toString('hex')}.partial`;
   try{
    await fs.writeFile(temporary,encrypted,{mode:0o600,flag:'wx'});
    await fs.link(temporary,file); // Atomic, refuses overwriting an existing recovery point.
   }finally{await fs.rm(temporary,{force:true});}
   console.log(JSON.stringify({status:'encrypted_backup_created',bytes:encrypted.length,sha256:createHash('sha256').update(encrypted).digest('hex')}));
  }
  if(command==='restore')console.log('Recovery completed in the isolated restore database');
 }finally{await client.close();key.fill(0);}
}
if(require.main===module)main().catch(()=>{console.error('Recovery failed; check configuration, permissions, archive/key and target. No credentials or records are logged.');process.exitCode=1;});
module.exports={capture,seal,open,restore};
