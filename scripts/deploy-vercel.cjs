const { execFileSync } = require("node:child_process");
const { appendFile } = require("node:fs/promises");
const { validatePublicApiUrl } = require("./release-config.cjs");
const { revision, smokeShowcase } = require("./deploy-application.cjs");
function settings(env = process.env) {
  if (!/^[a-f0-9]{40}$/.test(env.DEPLOY_SHA || ""))
    throw new Error("DEPLOY_SHA must be the full verified revision");
  for (const name of ["VERCEL_ORG_ID", "VERCEL_API_PROJECT_ID", "VERCEL_WEB_PROJECT_ID"])
    if (!/^[a-zA-Z0-9_]+$/.test(env[name] || "")) throw new Error(`Configure ${name}`);
  if (env.VERCEL_API_PROJECT_ID === env.VERCEL_WEB_PROJECT_ID)
    throw new Error("API and web must use separate Vercel projects");
  if (!env.VERCEL_TOKEN) throw new Error("Configure VERCEL_TOKEN in the deployment environment");
  return {
    sha: env.DEPLOY_SHA,
    apiOrigin: validatePublicApiUrl(env.APP_API_URL || env.EXPO_PUBLIC_API_URL),
    webOrigin: validatePublicApiUrl(env.APP_WEB_URL),
  };
}
async function deploy(target, env = process.env, overrides = {}) {
  if (!["backend", "web"].includes(target)) throw new Error("Use deploy-vercel.cjs backend|web");
  const config = settings(env);
  const run = {
    fetch: global.fetch,
    sleep: require("node:timers/promises").setTimeout,
    healthAttempts: 12,
    execute: execFileSync,
    revision,
    smoke: smokeShowcase,
    ...overrides,
  };
  // Refuse a web release against a different API revision, including manual invocations.
  if (target === "web") await run.revision(`${config.apiOrigin}/health`, config.sha, run);
  const directory =
    target === "web" ? require("node:path").resolve("apps/mobile/dist") : process.cwd();
  const args = [
    "--workspaces=false",
    "--yes",
    "vercel@68.5.0",
    "deploy",
    "--cwd",
    directory,
    "--local-config",
    require("node:path").join(directory, "vercel.json"),
    "--prod",
    "--yes",
    "--token",
    env.VERCEL_TOKEN,
  ];
  if (target === "backend")
    args.push("--env", `APP_REVISION=${config.sha}`, "--build-env", `APP_REVISION=${config.sha}`);
  try {
    run.execute("npx", args, {
      cwd: directory,
      env: {
        ...env,
        VERCEL_PROJECT_ID:
          target === "backend" ? env.VERCEL_API_PROJECT_ID : env.VERCEL_WEB_PROJECT_ID,
      },
      stdio: ["ignore", "inherit", "inherit"],
    });
  } catch {
    throw new Error("Vercel deployment failed; inspect the build log in your Vercel project");
  }
  await run.revision(
    `${target === "backend" ? config.apiOrigin : config.webOrigin}/${target === "backend" ? "health" : "release.json"}`,
    config.sha,
    run,
  );
  if (target === "backend") await run.smoke(config, run);
  if (env.GITHUB_STEP_SUMMARY)
    await appendFile(env.GITHUB_STEP_SUMMARY, `\n${target} verified at revision ${config.sha}.\n`);
}
if (require.main === module)
  deploy(process.argv[2]).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = { settings, deploy };
