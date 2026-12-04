const { randomBytes, createHash, createHmac } = require('node:crypto');
const jwt = require('jsonwebtoken');
const Session = require('../models/BrowserSession');
const User = require('../models/User');
const v = require('../lib/validation');
const secure = () => process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
const cookieName = () => secure() ? '__Host-realestate_session' : 'realestate_session';
function credential(req) {
  const parts = (req.get('Cookie') || '').split(';').map(s=>s.trim()).filter(s=>s.startsWith(cookieName()+'='));
  if (parts.length !== 1) return null;
  const value=parts[0].slice(cookieName().length+1);
  return /^[a-f0-9]{64}$/.test(value) ? value : null;
}
const signingKey = () => createHmac('sha256',process.env.JWT_SECRET).update('browser-session-key-v1').digest('hex');
const digest = value => createHash('sha256').update(value).digest('hex');
function requireOrigin(req) {
  if (!require('../lib/config').config().origins.includes(req.get('Origin')))
    v.fail('Request origin is not allowed',403);
}
function options() {
  return {httpOnly:true,secure:secure(),sameSite:'lax',path:'/'};
}
async function authenticate(req) {
  const value=credential(req);
  if(!value)return null;
  if(!['GET','HEAD','OPTIONS'].includes(req.method))requireOrigin(req);
  const session=await Session.findOne({_id:digest(value),signingKey:signingKey(),expiresAt:{$gt:new Date()}}).lean();
  if(!session)return null;
  req.browserSessionId=session._id;
  return {id:String(session.user),tokenVersion:session.tokenVersion,exp:Math.floor(session.expiresAt.getTime()/1000)};
}
async function response(req,res,data,{reuse=false}={}) {
  // Cookie authentication fixes the transport even if a caller omits the UI hint.
  if(!req.browserSessionId && req.get('X-Client-Platform')!=='web')return data;
  requireOrigin(req);
  const decoded=jwt.verify(data.token,process.env.JWT_SECRET,{algorithms:['HS256']});
  if(!decoded.exp || decoded.exp*1000<=Date.now())v.fail('Session expired',401);
  const user=await User.findById(decoded.id).select('_id tokenVersion showcaseSession');
  if(!user || (user.tokenVersion||0)!==(decoded.tokenVersion||0))v.fail('Session expired',401);
  const update={signingKey:signingKey(),user:user._id,tokenVersion:decoded.tokenVersion||0,showcaseSession:user.showcaseSession||null,expiresAt:new Date(decoded.exp*1000)};
  if(reuse && req.browserSessionId) {
    const result=await Session.updateOne({_id:req.browserSessionId,signingKey:signingKey(),expiresAt:{$gt:new Date()},showcaseSession:update.showcaseSession},{$set:update});
    if(!result.matchedCount)v.fail('Session expired',401);
  } else {
    const previous=credential(req);
    const value=randomBytes(32).toString('hex');
    await Session.create({_id:digest(value),...update});
    if(previous)await Session.deleteOne({_id:digest(previous)});
    res.cookie(cookieName(),value,{...options(),maxAge:Math.max(0,decoded.exp*1000-Date.now())});
  }
  const {token,...body}=data;
  return {...body,session:true};
}
async function clear(req,res) {
  const id=req.browserSessionId || (credential(req) ? digest(credential(req)) : null);
  if(id)await Session.deleteOne({_id:id});
  if(req.browserSessionId || req.get('X-Client-Platform')==='web')res.clearCookie(cookieName(),options());
}
module.exports={authenticate,response,clear,requireOrigin,credential};
