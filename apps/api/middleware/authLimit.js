const { createHmac } = require("node:crypto");
const RateLimit = require("../models/RateLimit");
const { config } = require("../lib/config");
const windowMs = 15 * 60 * 1000;
module.exports = async (req, res, next) => {
  try {
    const now = Date.now();
    const window = Math.floor(now / windowMs);
    const expiresAt = new Date((window + 1) * windowMs);
    const id = createHmac("sha256", process.env.JWT_SECRET)
      .update(`${req.ip}:${window}`)
      .digest("hex");
    const update = { $inc: { count: 1 }, $setOnInsert: { expiresAt } };
    let counter;
    try {
      counter = await RateLimit.findByIdAndUpdate(id, update, { upsert: true, new: true });
    } catch (error) {
      if (error.code !== 11000) throw error;
      counter = await RateLimit.findByIdAndUpdate(id, { $inc: { count: 1 } }, { new: true });
    }
    if (counter.count > config().authMax) {
      res.setHeader("Retry-After", Math.ceil((expiresAt.getTime() - now) / 1000));
      return res.status(429).json({
        message: "Too many sign-in attempts. Please try again later.",
        code: "RATE_LIMITED",
      });
    }
    next();
  } catch (error) {
    next(error);
  } // Fail closed when the shared store is unavailable.
};
