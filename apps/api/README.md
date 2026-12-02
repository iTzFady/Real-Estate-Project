# API workspace

Express 5 / Mongoose API. See the [root quick start](../../README.md), [API reference](../../docs/api.md), and [operations guide](../../docs/operations.md).

Install at the root with `npm ci`, copy `.env.example` to `.env`, then run `npm run dev:api` from the root. A MongoDB replica set or sharded cluster is required; standalone MongoDB cannot perform catalog writes. `app.js` exports the application for tests; `server.js` validates configuration, connects and listens.

`npm test` runs the real HTTP/database regression suite in an isolated MongoDB replica set. `npm run audit:data` is read-only against the configured database. `npm run admin -- person@example.com admin` intentionally changes the configured account's role; use `user` to revoke it.
