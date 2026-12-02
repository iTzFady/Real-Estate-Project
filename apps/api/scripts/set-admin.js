const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "../.env"), quiet: true });
const mongoose = require("mongoose");
const User = require("../models/User");
async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const role = process.argv[3];
  if (!email || !["admin", "user"].includes(role))
    throw new Error(
      "Usage: npm run admin --workspace @real-estate/api -- person@example.com admin|user",
    );
  if (!process.env.MONGO_URL) throw new Error("MONGO_URL is required");
  await mongoose.connect(process.env.MONGO_URL);
  const user = await User.findOneAndUpdate(
    { email },
    { $set: { role } },
    { new: true, runValidators: true },
  );
  if (!user) throw new Error("User not found; register first");
  console.log(`Role updated to ${role} for user ${user._id}`);
}
main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
