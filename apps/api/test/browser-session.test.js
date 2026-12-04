const {before,after,test}=require('node:test');
const assert=require('node:assert/strict');
const mongoose=require('mongoose');
const request=require('supertest');
const bcrypt=require('bcrypt');
const {MongoMemoryReplSet}=require('mongodb-memory-server');
let database,app;
before(async()=>{
 process.env.NODE_ENV='test';process.env.JWT_SECRET='browser-session-test-secret-of-sufficient-length';
 process.env.CLIENT_URL='http://localhost:4173';process.env.SHOWCASE_ENABLED='true';process.env.SHOWCASE_ONLY='false';process.env.MARKETPLACE_COUNTRIES='EG,DE';
 database=await MongoMemoryReplSet.create({replSet:{count:1}});await mongoose.connect(database.getUri());app=require('../app');
 await require('../models/User').create({name:'Account owner',email:'owner@example.invalid',password:await bcrypt.hash('test-password',4)});
});
after(async()=>{await mongoose.disconnect();if(database)await database.stop()});
const web=req=>req.set('Origin','http://localhost:4173').set('X-Client-Platform','web');
test('browser login uses an HttpOnly cookie without returning a bearer credential',async()=>{
 const agent=request.agent(app);const response=await web(agent.post('/api/users/login')).send({email:'owner@example.invalid',password:'test-password'}).expect(200);
 assert.equal(response.body.session,true);assert.equal(response.body.token,undefined);
 assert.match(response.headers['set-cookie'][0],/HttpOnly/);assert.match(response.headers['set-cookie'][0],/SameSite=Lax/);
 await web(agent.get('/api/users/profile')).expect(200);
 await agent.post('/api/users/logout').set('Origin','http://untrusted.invalid').expect(403);
 await web(agent.get('/api/users/profile')).expect(200);
 await web(agent.post('/api/users/logout')).expect(204);
 await web(agent.get('/api/users/profile')).expect(401);
});
test('native login retains the existing bearer contract',async()=>{
 const response=await request(app).post('/api/users/login').send({email:'owner@example.invalid',password:'test-password'}).expect(200);
 assert.ok(response.body.token);assert.equal(response.headers['set-cookie'],undefined);
 await request(app).get('/api/users/profile').set('Authorization','Bearer '+response.body.token).expect(200);
});
test('guest browser role switching retains its opaque session and isolation; ending it revokes access',async()=>{
 const agent=request.agent(app);const start=await web(agent.post('/api/showcase/sessions')).send({}).expect(201);
 assert.equal(start.body.token,undefined);assert.equal(start.body.session,true);
 const cookie=start.headers['set-cookie'][0].split(';')[0];
 const role=start.body.roles.find(r=>r.label==='Egypt agency owner');
 const swapped=await web(agent.post('/api/showcase/role')).send({userId:role.id}).expect(200);
 assert.equal(swapped.body.token,undefined);assert.equal(swapped.body.session,true);
 assert.equal(swapped.headers['set-cookie'],undefined);
 const profile=await web(agent.get('/api/users/profile')).expect(200);assert.equal(String(profile.body.id),role.id);
 const withoutHint=await agent.post('/api/showcase/role').set('Origin','http://localhost:4173').send({userId:role.id}).expect(200);
 assert.equal(typeof withoutHint.body.token,'undefined');assert.equal(withoutHint.body.session,true);
 await web(agent.delete('/api/showcase/session')).expect(204);
 await request(app).get('/api/users/profile').set('Cookie',cookie).expect(401);
});
test('cookie-authenticated mutations require a trusted origin and expired sessions fail closed',async()=>{
 const agent=request.agent(app);await web(agent.post('/api/users/login')).send({email:'owner@example.invalid',password:'test-password'}).expect(200);
 await agent.post('/api/users/logout').expect(403);
 await require('../models/BrowserSession').updateMany({},{$set:{expiresAt:new Date(0)}});
 await web(agent.get('/api/users/profile')).expect(401);
});
test('session storage failures are server failures, not invalid-credential responses',async()=>{
 const agent=request.agent(app);await web(agent.post('/api/users/login')).send({email:'owner@example.invalid',password:'test-password'}).expect(200);
 const Model=require('../models/BrowserSession'),find=Model.findOne;
 Model.findOne=()=>{throw Error('private database details')};
 try{const response=await web(agent.get('/api/users/profile')).expect(500);assert.equal(response.body.message,'Server error')}
 finally{Model.findOne=find}
});
test('anonymous session discovery is a normal response and signing-key rotation invalidates cookies',async()=>{
 const anonymous=await request(app).get('/api/users/session').expect(200);assert.deepEqual(anonymous.body,{authenticated:false});
 const agent=request.agent(app);await web(agent.post('/api/users/login')).send({email:'owner@example.invalid',password:'test-password'}).expect(200);
 assert.equal((await agent.get('/api/users/session').expect(200)).body.authenticated,true);
 const original=process.env.JWT_SECRET;process.env.JWT_SECRET='a-different-sufficiently-long-session-signing-secret';
 try{assert.equal((await agent.get('/api/users/session').expect(200)).body.authenticated,false)}finally{process.env.JWT_SECRET=original}
});
test('login rotates an existing cookie identity so a fixed prior cookie cannot inherit authentication',async()=>{
 const agent=request.agent(app),credentials={email:'owner@example.invalid',password:'test-password'};
 const first=await web(agent.post('/api/users/login')).send(credentials).expect(200);
 const old=first.headers['set-cookie'][0].split(';')[0];
 const second=await web(agent.post('/api/users/login')).send(credentials).expect(200);
 assert.notEqual(second.headers['set-cookie'][0].split(';')[0],old);
 await request(app).get('/api/users/profile').set('Cookie',old).expect(401);
 await web(agent.get('/api/users/profile')).expect(200);
});
test('browser issuance cannot upgrade a JWT revoked by a concurrent password reset',async()=>{
 const User=require('../models/User'),user=await User.findOne({email:'owner@example.invalid'});
 const token=require('jsonwebtoken').sign({id:String(user._id),tokenVersion:user.tokenVersion||0},process.env.JWT_SECRET,{expiresIn:'1h'});
 await User.updateOne({_id:user._id},{$inc:{tokenVersion:1}});
 const req={get:name=>({'X-Client-Platform':'web',Origin:'http://localhost:4173'})[name]};
 await assert.rejects(require('../services/browserSession').response(req,{cookie:()=>assert.fail('No cookie may be issued')},{token}),error=>error.status===401);
});
test('an invalidated ambient cookie does not block fresh login credentials',async()=>{
 const agent=request.agent(app),credentials={email:'owner@example.invalid',password:'test-password'};
 await web(agent.post('/api/users/login')).send(credentials).expect(200);
 await require('../models/User').updateOne({email:credentials.email},{$inc:{tokenVersion:1}});
 assert.equal((await agent.get('/api/users/session').expect(200)).body.authenticated,false);
 await web(agent.post('/api/users/login')).send(credentials).expect(200);
 await web(agent.get('/api/users/profile')).expect(200);
});
test('a valid guest cookie still cannot register or log in as a permanent account',async()=>{
 const agent=request.agent(app);await web(agent.post('/api/showcase/sessions')).send({}).expect(201);
 await web(agent.post('/api/users/login')).send({email:'owner@example.invalid',password:'test-password'}).expect(403);
 await web(agent.post('/api/users/register')).send({name:'Blocked',email:'blocked@example.invalid',password:'test-password'}).expect(403);
 await web(agent.get('/api/users/profile')).expect(200);
 await web(agent.delete('/api/showcase/session')).expect(204);
});
