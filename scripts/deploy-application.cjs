const { readFile, appendFile } = require("node:fs/promises");
const { setTimeout: sleep } = require("node:timers/promises");
const { validatePublicApiUrl } = require("./release-config.cjs");

function signedBuildApiUrl(profile, env = process.env) {
  if (!["hosted", "production"].includes(profile)) throw new Error("Unknown signed build profile");
  const name = profile === "hosted" ? "APP_API_URL" : "PRODUCTION_API_URL";
  if (!env[name]) throw new Error(`Configure ${name} for the selected signed build profile`);
  return validatePublicApiUrl(env[name]);
}
function settings(env = process.env) {
  if (!/^[a-f0-9]{40}$/.test(env.DEPLOY_SHA || ""))
    throw new Error("DEPLOY_SHA must be a full verified commit SHA");
  if (!/^srv-[a-z0-9]+$/.test(env.RENDER_SERVICE_ID || ""))
    throw new Error("RENDER_SERVICE_ID is required");
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(env.NETLIFY_SITE_ID || ""))
    throw new Error("NETLIFY_SITE_ID must be the project UUID");
  for (const name of ["RENDER_API_KEY", "NETLIFY_AUTH_TOKEN"])
    if (!env[name]) throw new Error(`Configure ${name} in the deployment GitHub environment`);
  return {
    sha: env.DEPLOY_SHA,
    renderService: env.RENDER_SERVICE_ID,
    renderKey: env.RENDER_API_KEY,
    netlifySite: env.NETLIFY_SITE_ID,
    netlifyToken: env.NETLIFY_AUTH_TOKEN,
    apiOrigin: validatePublicApiUrl(env.EXPO_PUBLIC_API_URL),
    webOrigin: validatePublicApiUrl(env.APP_WEB_URL),
  };
}
function runtime(overrides) {
  return { fetch: global.fetch, sleep, attempts: 120, healthAttempts: 12, ...overrides };
}
async function json(url, options, run) {
  let response;
  try {
    response = await run.fetch(url, {
      ...options,
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new Error(`Deployment request failed for ${new URL(url).hostname}`);
  }
  // Provider error bodies can contain submitted credentials; never reflect them into Actions logs.
  if (!response.ok) throw new Error(`${new URL(url).hostname} returned HTTP ${response.status}`);
  try {
    return await response.json();
  } catch {
    throw new Error(`${new URL(url).hostname} returned invalid JSON`);
  }
}
function id(value) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9-]{1,128}$/.test(value))
    throw new Error("Provider returned an invalid deploy ID");
  return value;
}
async function revision(url, sha, run) {
  for (let attempt = 0; attempt < run.healthAttempts; attempt++) {
    try {
      const body = await json(url, { headers: { "Cache-Control": "no-cache" } }, run);
      if (body.revision === sha && (body.status === undefined || body.status === "ok")) return;
    } catch {
      /* An old instance or a restarting service can be temporarily unavailable. */
    }
    if (attempt + 1 < run.healthAttempts) await run.sleep(5000);
  }
  throw new Error(`Deployed revision did not become ready at ${new URL(url).hostname}`);
}
async function smokeShowcase(config, overrides = {}) {
  const run = runtime(overrides);
  const session = await json(
    `${config.apiOrigin}/api/showcase/sessions`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    },
    run,
  );
  if (
    typeof session.token !== "string" ||
    session.token.length > 4096 ||
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(session.token)
  )
    throw new Error("Guest access check returned an invalid scoped token");
  const headers = { Authorization: `Bearer ${session.token}` };
  try {
    if (
      !Array.isArray(session.roles) ||
      session.roles.length !== 5 ||
      !session.roles.every(
        (role) => typeof role.label === "string" && /^[a-f0-9]{24}$/i.test(role.id),
      ) ||
      !Number.isFinite(Date.parse(session.expiresAt)) ||
      Date.parse(session.expiresAt) <= Date.now()
    )
      throw new Error("Guest access check returned invalid roles or expiry");
    const listings = await json(`${config.apiOrigin}/api/marketplace/listings`, { headers }, run);
    if (
      !Array.isArray(listings.data) ||
      listings.data.length < 6 ||
      !listings.data.every(
        (row) => typeof row.title === "string" && /^[a-f0-9]{24}$/i.test(row._id),
      )
    )
      throw new Error("Guest access check did not expose the expected sample listings");
    const owner = session.roles.find((role) => /Egypt.*owner/i.test(role.label));
    if (!owner) throw new Error("Guest access check did not expose an Egypt owner role");
    const switched = await json(
      `${config.apiOrigin}/api/showcase/role`,
      {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ userId: owner.id }),
      },
      run,
    );
    if (
      typeof switched.token !== "string" ||
      switched.token.length > 4096 ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(switched.token)
    )
      throw new Error("Guest role switch returned an invalid scoped token");
    const ownerHeaders = { Authorization: `Bearer ${switched.token}` };
    const memberships = await json(
      `${config.apiOrigin}/api/marketplace/agencies`,
      { headers: ownerHeaders },
      run,
    );
    const agency =
      Array.isArray(memberships.data) &&
      memberships.data.find((item) => item.role === "owner" && item.agency?.country === "EG")
        ?.agency;
    if (!agency || !/^[a-f0-9]{24}$/i.test(agency._id))
      throw new Error("Guest owner agency is unavailable");
    const inventory = await json(
      `${config.apiOrigin}/api/marketplace/agencies/${agency._id}/listings`,
      { headers: ownerHeaders },
      run,
    );
    const listing =
      Array.isArray(inventory.data) &&
      inventory.data.find(
        (item) =>
          item.status === "published" &&
          /^[a-f0-9]{24}$/i.test(item._id) &&
          Number.isSafeInteger(item.version) &&
          item.version >= 0,
      );
    if (!listing) throw new Error("Guest owner inventory is unavailable");
    const image = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGP4DwQACfsD/fteaysAAAAASUVORK5CYII=",
      "base64",
    );
    const form = new FormData();
    form.set("version", String(listing.version));
    form.set("image", new Blob([image], { type: "image/png" }), "deployment-probe.png");
    const updated = await json(
      `${config.apiOrigin}/api/marketplace/agencies/${agency._id}/listings/${listing._id}/images`,
      { method: "POST", headers: ownerHeaders, body: form },
      run,
    );
    if (
      updated._id !== listing._id ||
      updated.version !== listing.version + 1 ||
      !Array.isArray(updated.images) ||
      !updated.images.some(
        (path) => typeof path === "string" &&
          (path.startsWith("uploads/showcase/") || /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(path)),
      )
    )
      throw new Error("Guest photo write did not complete");
  } finally {
    let response;
    try {
      response = await run.fetch(`${config.apiOrigin}/api/showcase/session`, {
        method: "DELETE",
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new Error("Guest access check session cleanup failed");
    }
    if (response.status !== 204) throw new Error("Guest access check session cleanup failed");
  }
}
async function deployBackend(config, overrides = {}) {
  const run = runtime(overrides);
  const base = `https://api.render.com/v1/services/${config.renderService}/deploys`;
  const headers = {
    Authorization: `Bearer ${config.renderKey}`,
    "Content-Type": "application/json",
  };
  const created = await json(
    base,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ commitId: config.sha, clearCache: "do_not_clear" }),
    },
    run,
  );
  const deployId = id(created.id);
  for (let attempt = 0; attempt < run.attempts; attempt++) {
    const deploy = await json(`${base}/${deployId}`, { headers }, run);
    if (
      ["build_failed", "update_failed", "pre_deploy_failed", "canceled", "deactivated"].includes(
        deploy.status,
      )
    )
      throw new Error(`Render deploy ended: ${deploy.status}`);
    if (deploy.status === "live") {
      await revision(`${config.apiOrigin}/health`, config.sha, run);
      await smokeShowcase(config, run);
      return { id: deployId, url: config.apiOrigin };
    }
    if (attempt + 1 < run.attempts) await run.sleep(10000);
  }
  throw new Error("Render deploy timed out; inspect the service deploy log before retrying");
}
async function deployWeb(config, zip, overrides = {}) {
  const run = runtime(overrides);
  if (!Buffer.isBuffer(zip) || !zip.length || zip.length > 100 * 1024 * 1024)
    throw new Error("Web archive must be a nonempty ZIP of at most100MiB");
  const root = "https://api.netlify.com/api/v1";
  const headers = {
    Authorization: `Bearer ${config.netlifyToken}`,
    "Content-Type": "application/zip",
  };
  const created = await json(
    `${root}/sites/${config.netlifySite}/deploys?title=${encodeURIComponent(`Verified application ${config.sha}`)}`,
    { method: "POST", headers, body: zip },
    run,
  );
  const deployId = id(created.id);
  for (let attempt = 0; attempt < run.attempts; attempt++) {
    const deploy = await json(
      `${root}/deploys/${deployId}`,
      { headers: { Authorization: headers.Authorization } },
      run,
    );
    if (["error", "rejected"].includes(deploy.state))
      throw new Error(`Netlify deploy ended: ${deploy.state}`);
    if (deploy.state === "ready") {
      // Explicit promotion also works when automatic publishing is locked on the site.
      await json(
        `${root}/sites/${config.netlifySite}/deploys/${deployId}/restore`,
        { method: "POST", headers: { Authorization: headers.Authorization } },
        run,
      );
      await revision(`${config.webOrigin}/release.json`, config.sha, run);
      return { id: deployId, url: config.webOrigin };
    }
    if (attempt + 1 < run.attempts) await run.sleep(5000);
  }
  throw new Error("Netlify deploy timed out; inspect its deploy log before retrying");
}
async function main() {
  const config = settings();
  const target = process.argv[2];
  let result;
  if (target === "backend") result = await deployBackend(config);
  else if (target === "web")
    result = await deployWeb(
      config,
      await readFile(process.env.WEB_ARCHIVE || "application-web.zip"),
    );
  else throw new Error("Use deploy-application.cjs backend|web");
  console.log(`${target} deployed at verified revision ${config.sha}`);
  if (process.env.GITHUB_STEP_SUMMARY)
    await appendFile(
      process.env.GITHUB_STEP_SUMMARY,
      `### ${target} deployed\n\n[Open ${target}](${result.url}) · revision \`${config.sha}\`\n`,
    );
}
if (require.main === module)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = { settings, deployBackend, deployWeb, smokeShowcase, signedBuildApiUrl, revision };
