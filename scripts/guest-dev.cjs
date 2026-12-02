const path = require("node:path");
const { spawn } = require("node:child_process");
function guestEnvironment(env = process.env) {
  return {
    ...env,
    NODE_ENV: "development",
    SHOWCASE_ENABLED: "true",
    SHOWCASE_ONLY: "true",
    MARKETPLACE_COUNTRIES: "EG,DE",
    EXPO_PUBLIC_SHOWCASE_MODE: "true",
    EXPO_PUBLIC_DEMO_MODE: "false",
    EXPO_PUBLIC_API_URL: env.EXPO_PUBLIC_API_URL || `http://localhost:${env.PORT || 3000}/`,
  };
}
if (require.main === module) {
  const manifestPath = require.resolve("concurrently/package.json");
  const cli = path.join(path.dirname(manifestPath), require(manifestPath).bin.concurrently);
  const child = spawn(
    process.execPath,
    [cli, "-k", "-n", "api,web", "npm run dev:api", "npm run web"],
    {
      cwd: path.resolve(__dirname, ".."),
      env: guestEnvironment(),
      stdio: "inherit",
    },
  );
  child.on("error", () => {
    console.error("Unable to start local guest access. Run npm ci first.");
    process.exitCode = 1;
  });
  child.on("exit", (code) => {
    process.exitCode = code ?? 1;
  });
}
module.exports = { guestEnvironment };
