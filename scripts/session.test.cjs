const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createSessionStore } = require("../apps/mobile/utility/session.cjs");
test("late authentication failures cannot clear a more recent session", async () => {
  let stored = null;
  const store = createSessionStore({
    getToken: async () => stored,
    setToken: async (v) => {
      stored = v;
    },
    removeToken: async () => {
      stored = null;
    },
  });
  await store.initialize();
  await store.save("old-token");
  await store.save("new-token");
  assert.equal(await store.clear("old-token"), false);
  assert.equal(store.snapshot().token, "new-token");
  assert.equal(stored, "new-token");
});
test("overlapping sign-out and sign-in serialize persistence and preserve the newer token", async () => {
  let stored = "first";
  const store = createSessionStore({
    getToken: async () => stored,
    setToken: async (v) => {
      stored = v;
    },
    removeToken: async () => {
      await Promise.resolve();
      stored = null;
    },
  });
  await store.initialize();
  await Promise.all([store.clear("first"), store.save("second")]);
  assert.equal(store.snapshot().token, "second");
  assert.equal(stored, "second");
});
test("demo hydration never reads a stored live token", async () => {
  const store = createSessionStore(
    {
      getToken: () => {
        throw Error("must not read");
      },
    },
    true,
  );
  await store.initialize();
  assert.equal(store.snapshot().token, "preview-demo");
});
test("a failed newer save restores both UI and persistence to the last committed token", async () => {
  let stored = "A";
  const store = createSessionStore({
    getToken: async () => stored,
    setToken: async (v) => {
      if (v === "C") throw Error("storage failed");
      stored = v;
    },
    removeToken: async () => {
      stored = null;
    },
  });
  await store.initialize();
  const b = store.save("B");
  const c = store.save("C");
  await b;
  await assert.rejects(c, /storage failed/);
  assert.equal(stored, "B");
  assert.equal(store.snapshot().token, "B");
});
test("a failed session bootstrap can be retried without reporting a false sign-in state", async () => {
  let attempts=0;
  const store=createSessionStore({getToken:async()=>{if(++attempts===1)throw Error("offline");return "valid-session"}});
  await assert.rejects(store.initialize(),/offline/);
  assert.equal(store.snapshot().error,true);
  assert.equal(store.snapshot().loading,false);
  await store.initialize();
  assert.equal(store.snapshot().token,"valid-session");
  assert.equal(store.snapshot().error,null);
});
