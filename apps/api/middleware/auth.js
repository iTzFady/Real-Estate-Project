const jwt = require("jsonwebtoken");
const { createHash } = require("node:crypto");
const RevokedToken = require("../models/RevokedToken");
const User = require("../models/User");
const browserSession = require("../services/browserSession");
function invalid(reason) {
  throw Object.assign(new Error('Authentication required'),{status:401,reason,code:'INVALID_TOKEN'});
}
async function resolve(req) {
  const header=req.header('Authorization');
  let decoded;
  if(header) {
    if(!/^Bearer \S+$/.test(header))invalid('Invalid token');
    try{decoded=jwt.verify(header.slice(7),process.env.JWT_SECRET,{algorithms:['HS256']})}
    catch{invalid('Invalid token')}
  } else decoded=await browserSession.authenticate(req);
  if(!decoded)invalid('Bearer token required');
  if(typeof decoded.id!=='string'||!/^[a-f\d]{24}$/i.test(decoded.id))invalid('Invalid token');
  req.tokenHash=req.browserSessionId||createHash('sha256').update(header.slice(7)).digest('hex');
  req.tokenExpiresAt=decoded.exp;
  if(!req.browserSessionId&&await RevokedToken.exists({_id:req.tokenHash}))invalid('Token revoked');
  const user=await User.findById(decoded.id).select('-password');
  if(!user)invalid('User not found');
  if((decoded.tokenVersion||0)!==(user.tokenVersion||0))invalid('Session expired');
  if(user.showcaseSession) {
    if(process.env.SHOWCASE_ENABLED!=='true')invalid('Guest session is no longer available');
    await require('../services/showcase').active(user);
    const permitted=req.baseUrl==='/api/marketplace'||req.baseUrl==='/api/showcase'||
      (req.baseUrl==='/api/users'&&['/profile','/logout','/verify','/session'].includes(req.path.replace(/\/+$/,'').toLowerCase()));
    if(!permitted)throw Object.assign(new Error('This feature is not available to guest accounts'),{status:403});
  } else if(process.env.SHOWCASE_ONLY==='true')throw Object.assign(new Error('Open a guest workspace to continue'),{status:403});
  req.user=user;
  return user;
}
module.exports=async(req,res,next)=>{
  try{await resolve(req);next()}
  catch(error){
    if(error.status===401)return res.status(401).json({message:'Authentication required',requestId:req.requestId,error:error.reason||error.message,code:'INVALID_TOKEN'});
    next(error);
  }
};
module.exports.resolve=resolve;
