const { test } = require("node:test");
const assert = require("node:assert/strict");
const { demoAdapter } = require("../apps/mobile/preview/demo.cjs");
test("demo is read-only and never grants an administrator role", async () => {
  const profile = await demoAdapter({ url: "/api/users/profile" });
  assert.equal(profile.data.role, "user");
  await assert.rejects(
    demoAdapter({ url: "/api/unit/create", method: "post" }),
    (e) => e.response.status === 403,
  );
  await assert.rejects(
    demoAdapter({ url: "https://real-api.example/other" }),
    (e) => e.response.status === 404,
  );
});
test("sample catalog supports paginated search and relationships without mutating fixtures", async () => {
  const all = await demoAdapter({ url: "/api/unit/list", params: { limit: 2 } });
  assert.equal(all.data.length, 2);
  const search = await demoAdapter({ url: "/api/unit/list", params: { q: "garden" } });
  assert.equal(search.data.length, 1);
  const projectId = all.data[0].project._id;
  const children = await demoAdapter({ url: "/api/unit/list", params: { projectId } });
  assert.equal(children.data.length, 2);
  all.data[0].title = "mutated";
  assert.notEqual((await demoAdapter({ url: "/api/unit/list" })).data[0].title, "mutated");
});
