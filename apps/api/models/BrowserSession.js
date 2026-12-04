const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  _id: String,
  signingKey: { type: String, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  tokenVersion: { type: Number, required: true },
  showcaseSession: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});
module.exports = mongoose.model('BrowserSession', schema);
