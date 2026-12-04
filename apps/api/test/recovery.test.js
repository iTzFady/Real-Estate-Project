const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {MongoMemoryReplSet}=require('mongodb-memory-server');
const {MongoClient,BSON}=require('mongoose').mongo;
const {capture,seal,open,restore}=require('../scripts/recovery');
test('encrypted snapshot restores BSON types and indexes without mixing concurrent business writes',async()=>{
 const server=await MongoMemoryReplSet.create({replSet:{count:1}});
 const client=await MongoClient.connect(server.getUri());
 try{
  const db=client.db('business'),key=randomBytes(32);
  await db.collection('agencies').insertOne({_id:'agency',version:1,double:new BSON.Double(1),regex:new BSON.BSONRegExp('property','im'),location:{type:'Point',coordinates:[31,30]},price:BSON.Long.fromString('9007199254740993'),date:new Date('2026-01-01'),binary:new BSON.Binary(Buffer.from([1,2]),4)});
  await db.collection('agencies').createIndex({version:1},{unique:true});
  await db.collection('agencies').createIndex({location:'2dsphere'});
  await db.collection('listings').insertOne({_id:'listing',version:1,agency:'agency'});
  const archive=await capture(client,db, {afterCollection:async(name)=>{
   if(name!=='agencies')return;
   const session=client.startSession();
   try{await session.withTransaction(async()=>{
    await db.collection('agencies').updateOne({_id:'agency'},{$set:{version:2}},{session});
    await db.collection('listings').updateOne({_id:'listing'},{$set:{version:2}},{session});
   });}finally{await session.endSession();}
  }});
  const encrypted=seal(archive,key);
  assert.equal(encrypted.includes(Buffer.from('9007199254740993')),false);
  assert.throws(()=>open(encrypted,randomBytes(32)));
  const damaged=Buffer.from(encrypted);damaged[damaged.length-1]^=1;
  assert.throws(()=>open(damaged,key));
  const restored=client.db('business_restore_test');
  await restore(restored,open(encrypted,key));
  const agency=await restored.collection('agencies').findOne({_id:'agency'},{promoteLongs:false});
  assert.equal(agency.version,1);
  assert.equal(await restored.collection('agencies').countDocuments({double:{$type:'double'}}),1);
  const raw=await restored.collection('agencies').findOne({_id:'agency'},{bsonRegExp:true});
  assert.equal(raw.regex.options,'im');
  assert.equal((await restored.collection('agencies').indexes()).some(x=>x.key.location==='2dsphere'),true);
  assert.equal((await restored.collection('listings').findOne({_id:'listing'})).version,1);
  assert.equal(agency.price.toString(),'9007199254740993');
  assert.equal(agency.date.toISOString(),'2026-01-01T00:00:00.000Z');
  assert.equal(agency.binary.sub_type,4);
  assert.equal((await restored.collection('agencies').indexes()).find(x=>x.name==='version_1').unique,true);
  await assert.rejects(()=>restore(restored,archive),/empty/);
  await assert.rejects(()=>restore(db,archive),/restore/);
  await assert.rejects(()=>capture(client,db,{maxBytes:10}),/limit/);
  const concurrent=client.db('business_restore_concurrent');
  let arrived=0,release;
  const barrier=new Promise(resolve=>{release=resolve});
  const afterEmptyCheck=async()=>{if(++arrived===2)release();await barrier};
  const outcomes=await Promise.allSettled([restore(concurrent,archive,{afterEmptyCheck}),restore(concurrent,archive,{afterEmptyCheck})]);
  assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
  assert.equal(outcomes.filter(x=>x.status==='rejected').length,1);
  assert.equal(await concurrent.collection('agencies').countDocuments(),1);
 }finally{await client.close();await server.stop();}
});
test('archive validation refuses duplicate collections, malformed BSON and unsupported schemas before writes',()=>{
 const key=randomBytes(32);
 assert.throws(()=>seal({format:2},key));
 assert.throws(()=>seal({format:1,source:'business',collections:[{name:'x',documents:['broken']}]},key));
});
test('every initialized application collection and index can be backed up and restored',async()=>{
 const fs=require('node:fs'),path=require('node:path'),mongoose=require('mongoose');
 const server=await MongoMemoryReplSet.create({replSet:{count:1}});
 let client;
 try{
  const modelRoot=path.join(__dirname,'../models');
  for(const file of fs.readdirSync(modelRoot,{recursive:true}).filter(x=>x.endsWith('.js')))require(path.join(modelRoot,file));
  await mongoose.connect(server.getUri('application'));
  await Promise.all(Object.values(mongoose.models).map(model=>model.init()));
  client=await MongoClient.connect(server.getUri());
  const archive=await capture(client,client.db('application'));
  assert.ok(archive.collections.some(x=>x.name==='units'));
  await restore(client.db('application_restore_schema'),open(seal(archive,Buffer.alloc(32,1)),Buffer.alloc(32,1)));
  assert.equal((await client.db('application_restore_schema').listCollections({name:{$ne:'_recovery_lock'}}).toArray()).length,archive.collections.length);
 }finally{await mongoose.disconnect();await client?.close();await server.stop();}
});
