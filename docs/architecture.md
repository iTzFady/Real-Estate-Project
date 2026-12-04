# Architecture

> Marketplace update: this guide primarily describes the preserved project catalog. See [marketplace.md](marketplace.md) for agency isolation, sale/rental listings, lead management, country gates and email recovery; [launch-checklist.md](launch-checklist.md) lists remaining production gates.


## Workspace boundaries

One root `package.json` declares `apps/*` as npm workspaces. The root lockfile owns dependency resolution for the entire repository. `@real-estate/mobile` and `@real-estate/api` remain separate runtimes and can be deployed independently. Sharing a repository does not put server secrets in the mobile bundle.

The production-readiness pass upgrades the app to Expo SDK 58, React Native 0.88 and React 19.3, aligns native dependencies and removes direct React Navigation imports. Expo supports workspace monorepos using npm; its Metro setup handles the workspace without a custom watch-folder configuration. `autolinkingModuleResolution` is enabled so JS module resolution follows native autolinking. See [Expo's monorepo guide](https://docs.expo.dev/guides/monorepos/).

There is no speculative shared package: the API owns authoritative validation, and the API reference records the client/server contract. Introduce shared contracts when there are concrete consumers; never import Mongoose models or server modules into the mobile app.

```mermaid
flowchart LR
  Phone[Expo mobile / web] -->|HTTP Bearer JWT| API[Express API]
  API --> Auth[Authentication and admin checks]
  Auth --> Routes[Controllers and input validation]
  Routes --> Service[Catalog transaction service]
  Service --> Mongo[(MongoDB replica set)]
  Routes --> Files[Local uploads volume]
  Phone -->|Public image requests| Files
```

## API layers

- `server.js`: reads the API-local environment file, validates required configuration, connects MongoDB, checks transaction capability, initializes model indexes and listens. Handles SIGTERM/SIGINT with a bounded graceful shutdown.
- `app.js`: creates/export Express without opening a listener; configures CORS, body limits, static assets, routes, readiness and generic error responses. Importable by tests.
- `middleware/auth.js`: validates a Bearer HS256 token, looks up the account and excludes its password. `admin.js` checks its current role.
- `routes/`: stable HTTP routes, authentication/authorization before upload handling.
- `controllers/`: response mapping, population, pagination and geospatial query; common CRUD wiring is shared without a generic model framework.
- `services/catalog.js`: authoritative write rules, reference inheritance, dependency protection and transactions.
- `lib/validation.js`: primitive boundary validation; `lib/uploads.js`: bounded upload intake, type signatures, UUID names and failure cleanup.
- `models/`: Mongoose documents, references, indexes and read virtuals.

## Data model

```mermaid
erDiagram
  DEVELOPER ||--o{ PROJECT : develops
  ZONE ||--o{ PROJECT : contains
  PROJECT ||--o{ UNIT : contains
  DEVELOPER ||--o{ UNIT : inherited_reference
  ZONE ||--o{ UNIT : inherited_reference
```

| Collection   | Core fields                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------------- |
| `users`      | name, unique normalized email, bcrypt password hash, role user/admin                                 |
| `developers` | name, description, logo, timestamps                                                                  |
| `zones`      | name, description, image, optional city/region, timestamps                                           |
| `projects`   | name, description, image, developer ID, zone ID, timestamps                                          |
| `units`      | title, description, image, project/developer/zone IDs, price, currency, GeoJSON location, timestamps |

Foreign keys are references, not database-enforced SQL constraints. Project indexes cover developer/zone; unit indexes cover project/developer/zone and a 2dsphere location index. Virtual counts and project units are populated for read responses; they are not saved arrays requiring manual synchronization.

Geospatial coordinates are longitude first. MongoDB's [2dsphere documentation](https://www.mongodb.com/docs/manual/core/indexes/index-types/geospatial/2dsphere/) defines the ranges and index behavior. Nearby search uses `$geoNear`, stable sorting and a facet for paginated data/full total.

## Why transactions also write parents

A transaction that merely checks “no units exist” and then deletes a project can race with a second transaction inserting a unit: the two requests can write different documents and both commit. Snapshot reads alone do not provide the foreign-key invariant.

The catalog service increments parent `__v` fields as part of every child mutation. Project deletion/reassignment writes the same project record in the transaction; deletion locks it before checking dependents, while reassignment performs its project write after checking. Unit creation locks its project and inherited developer/zone; project creation locks its developer and zone. These common writes force a conflict. MongoDB's transaction retry then rechecks the rules against a current snapshot.

Unit moves touch the old parent when present as well as the selected new parents. Old missing parents may be absent during legacy repair; the selected new parents are always required. Deletes similarly tolerate missing old ancestors while protecting any existing ancestors. This enables cleanup of data left broken by the previous API.

Operations within a transaction run sequentially. Mongoose documents [transaction handling and the prohibition on parallel session operations](https://mongoosejs.com/docs/transactions.html). Do not add `Promise.all` inside these transaction callbacks. A retry callback must not perform file/network side effects: upload writing happens once before the transaction, and failure cleanup happens afterward.

This pattern trades parent-write contention for consistency. It is appropriate for the current small shared catalog. A high-volume inventory service should profile contention and consider a different storage model. Direct database writes that bypass the service also bypass its invariants.

## Mobile data and sessions

`TokenContext` uses a tested session store to serialize persistence and prevent old 401/logout responses from clearing a newer token. It loads persistent credentials (SecureStore on native, AsyncStorage on web), keeps stable save/clear functions, and gates startup until loading completes. Protected Expo Router screens follow token presence; server authorization remains authoritative. The authenticated user provider loads the profile independently of which screen was opened, covering reloads and deep links.

`useApi` memoizes its Axios instance by token, avoiding effect loops from a new client on every render. It adds Bearer auth only when a token exists and clears expired authentication on protected 401 responses. Failed login does not clear an existing session. Request timeout defaults to 15 seconds; upload calls use 30 seconds.

`useResource` supplies cancellable detail/lookup fetching and visible retry states. `useCatalog` uses compact card queries, debounced search and 20-record pages, refreshing on focus and rejecting stale reads. Nearby search consumes `response.data.data`, handles location denial/failure without destructuring missing data and ends loading on all outcomes. Coordinate zero is valid in maps. Unit creation inherits developer/zone from the selected project; server checks remain the authority.

Native detail views use `react-native-maps`; Android falls back to coordinate/map links when no Maps key is configured, and the web variant always displays coordinates and an OpenStreetMap link. List cards never mount map views. This avoids importing native map implementation into a browser build and removes the unused legacy web maps package. Device maps and location permission behavior still require device testing.

## Release hardening and preview

Helmet supplies security headers; browser origins are explicitly allowlisted; structured logs include generated request IDs, status and latency without bodies/credentials. Login/registration counters and revoked-token hashes live in MongoDB TTL collections shared across instances. JWTs expire in 24 hours and logout revokes one bearer token. Production startup validates HTTPS browser origins, strong secrets, persistent upload paths and narrow proxy trust. The API runs behind Caddy in the provided nonroot container template.

The APK preview defaults to a clearly labeled, read-only offline sample catalog if no preview API is configured. Its local Axios adapter handles only known read routes, blocks writes and never delegates to network transport. Demo hydration uses a demo visitor, not a stored live token. Production app configuration rejects demo mode. See [release setup](release.md) and [performance evidence](performance.md).

## Assets and deployment

Uploads have API-directory-based absolute storage, independent of shell working directory; database/public paths stay relative. `UPLOAD_DIR` can override physical storage but must remain persistent and owned by the service. Uploaded images are public. File replacement does not delete old successful files, preserving rollback/references; retention cleanup is an operator task.

The API and database can run separately from the Expo distribution. API deployment needs an install from the workspace root, the `apps/api` source, environment secrets, a replica-set database and a persistent upload volume. Native app binaries contain the public API URL and must point at an HTTPS service for production.

## Recovery screens

`app/+not-found.jsx` renders a branded missing-route screen on web and native, with a return action that respects the existing session. The root layout exports a provider-independent error boundary so screen render failures and rejected lazy route imports have a safe recovery UI. It never displays exception messages or stack traces. Web recovery performs a fresh navigation to the configured entry route to clear failed module imports (`/welcome` for guest access, `/` for account-based or offline builds); native recovery retries the route. Data requests retain their existing loading, empty, retry and offline states.

The static web deployment uses an SPA rewrite: an unknown URL displays the custom missing-page UI after JavaScript loads, while the HTML response is HTTP 200. This is not a server-rendered HTTP 404. Unknown API endpoints independently return HTTP 404 JSON.

## Browser credential boundary

Web clients request an HttpOnly opaque cookie using `X-Client-Platform: web`; native clients keep the existing bearer response and SecureStore behavior. The server stores only the cookie hash, current user identity, token version, signing-key binding and hard expiry. Cookie issuance and mutations require an exact trusted Origin. Production uses a Secure, SameSite=Lax, host-only `__Host-` cookie. Login rotates the identity; guest role switching retains its root-scoped identity; logout, guest cleanup, expiry, password reset and signing-key rotation invalidate access.

Browser JavaScript keeps only an in-memory UI revision. It removes the legacy stored token and probes `/api/users/session`, which returns a normal anonymous response rather than a 401 for initial discovery. Storage outages remain server errors and show a retry screen. The `/app` browser entry selects the current configured/authenticated route. Production web hosting proxies `/api/*` to the configured API under the web origin and disables caching there; this avoids cross-site cookie restrictions between provider subdomains. Export with `EXPO_PUBLIC_WEB_API_PROXY=true` when using that proxy. API and web must be rolled out together, API first, while native bearer compatibility allows existing APKs to continue working.
