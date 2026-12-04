// Token identity and persistent writes are serialized to protect newer sessions
// from responses that were started with an older bearer token.
function createSessionStore(storage, demo = false) {
  let state = { token: null, loading: true, error: null },
    latest = null,
    committed = null,
    queue = Promise.resolve(),
    initialization = null,
    revision = 0;
  const listeners = new Set();
  const publish = (value) => {
    state = { error: null, ...value };
    for (const listener of listeners) listener();
  };
  const write = (operation) => {
    const next = queue.then(operation);
    queue = next.catch(() => {});
    return next;
  };
  return {
    snapshot: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    initialize: () => {
      if (initialization) return initialization;
      const initialRevision = revision;
      initialization = Promise.resolve()
        .then(() => (demo ? "preview-demo" : storage.getToken()))
        .then((token) => {
          if (revision === initialRevision) {
            latest = token || null;
            committed = latest;
            publish({ token: latest, loading: false });
          }
        })
        .catch((error) => {
          initialization = null;
          if (revision === initialRevision) publish({ token: null, loading: false, error: true });
          throw error;
        });
      return initialization;
    },
    save: async (token) => {
      latest = token;
      revision++;
      try {
        await write(async () => {
          await storage.setToken(token);
          committed = token;
        });
        if (latest === token) publish({ token, loading: false });
      } catch (error) {
        if (latest === token) {
          latest = committed;
          publish({ token: committed, loading: false });
        }
        throw error;
      }
    },
    clear: async (expected) => {
      if (expected !== undefined && latest !== expected) return false;
      latest = null;
      revision++;
      publish({ token: null, loading: false });
      await write(async () => {
        await storage.removeToken();
        committed = null;
      });
      return true;
    },
  };
}
module.exports = { createSessionStore };
