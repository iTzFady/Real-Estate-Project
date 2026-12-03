const mongoose = require("mongoose");
async function initialize() {
  await mongoose.connect(process.env.MONGO_URL, {
    maxPoolSize: 5,
    minPoolSize: 0,
    maxIdleTimeMS: 10000,
    serverSelectionTimeoutMS: 5000,
  });
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid")
    throw new Error("MongoDB replica set or sharded cluster is required for catalog transactions");
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}
module.exports = { initialize };
