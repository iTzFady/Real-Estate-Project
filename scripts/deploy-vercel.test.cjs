const { test } = require("node:test");
const assert = require("node:assert/strict");
const { settings, deploy } = require("./deploy-vercel.cjs");
const env = {
  DEPLOY_SHA: "a".repeat(40),
  VERCEL_ORG_ID: "team_test",
  VERCEL_API_PROJECT_ID: "prj_api",
  VERCEL_WEB_PROJECT_ID: "prj_web",
  VERCEL_TOKEN: "secret-token",
  APP_API_URL: "https://api.example.com",
  APP_WEB_URL: "https://app.example.com",
};
test("Vercel delivery requires separate projects and verified origins/revision", () => {
  assert.equal(settings(env).sha, env.DEPLOY_SHA);
  for (const patch of [
    { VERCEL_TOKEN: "" },
    { VERCEL_WEB_PROJECT_ID: "prj_api" },
    { DEPLOY_SHA: "master" },
    { APP_API_URL: "http://localhost:3000" },
  ])
    assert.throws(() => settings({ ...env, ...patch }));
});
test("backend deployment uses its project, stamps the revision, and checks health and a real guest photo write", async () => {
  const calls = [];
  await deploy("backend", env, {
    execute: (file, args, options) => {
      calls.push("deploy");
      assert.equal(file, "npx");
      assert.ok(args.includes("--workspaces=false"));
      assert.equal(
        args[args.indexOf("--local-config") + 1],
        require("node:path").join(options.cwd, "vercel.json"),
      );
      assert.equal(options.env.VERCEL_PROJECT_ID, "prj_api");
      assert.ok(args.includes(`APP_REVISION=${env.DEPLOY_SHA}`));
    },
    revision: async (url, sha) => {
      calls.push("health");
      assert.equal(url, `${env.APP_API_URL}/health`);
      assert.equal(sha, env.DEPLOY_SHA);
    },
    smoke: async () => {
      calls.push("photo");
    },
  });
  assert.deepEqual(calls, ["deploy", "health", "photo"]);
});
test("web publication is blocked by an unavailable or mismatched API", async () => {
  let published = false;
  await assert.rejects(
    deploy("web", env, {
      revision: async () => {
        throw new Error("wrong revision");
      },
      execute: () => {
        published = true;
      },
    }),
  );
  assert.equal(published, false);
});
test("web publishes the prepared static directory and verifies release metadata", async () => {
  const calls = [];
  await deploy("web", env, {
    revision: async (url) => {
      calls.push(url);
    },
    execute: (file, args, options) => {
      assert.equal(options.env.VERCEL_PROJECT_ID, "prj_web");
      assert.ok(options.cwd.endsWith("apps/mobile/dist"));
      assert.equal(
        args[args.indexOf("--local-config") + 1],
        require("node:path").join(options.cwd, "vercel.json"),
      );
      calls.push("deploy");
    },
  });
  assert.deepEqual(calls, [
    `${env.APP_API_URL}/health`,
    "deploy",
    `${env.APP_WEB_URL}/release.json`,
  ]);
});
test("CLI failure does not reflect its credential-bearing command", async () => {
  await assert.rejects(
    deploy("backend", env, {
      execute: () => {
        throw new Error("secret-token");
      },
    }),
    (error) => !error.message.includes("secret-token"),
  );
});
