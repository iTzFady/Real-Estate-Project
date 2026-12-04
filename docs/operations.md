# Setup and operations

> Marketplace update: this guide primarily describes the preserved project catalog. See [marketplace.md](marketplace.md) for agency isolation, sale/rental listings, lead management, country gates and email recovery; [launch-checklist.md](launch-checklist.md) lists remaining production gates.


## Local development

Use Node.js 22 LTS (`.nvmrc`) and npm. Run `npm ci` at the repository root. Workspaces share a root lockfile; adding an API dependency uses `npm install <package> --workspace @real-estate/api`, and a mobile dependency uses its workspace name. Never run an independent lockfile-generating install inside an app.

Copy the two environment examples as shown in the root README. Start the development database with `docker compose up -d --wait`. Compose binds MongoDB only to localhost and initializes a single-member `rs0` replica set; it is intentionally unauthenticated development infrastructure, not a production database template. Its named volume persists data across restarts. `docker compose down` stops it while retaining data; do not use `down -v` unless you intend to erase the local database.

Run `npm run dev` for API watch mode and Expo. Closing the orchestrator stops both child processes; `concurrently -k` also stops the peer process if one exits. A database startup/configuration failure is reported before the API listener opens.

## Configuration

The API always loads `apps/api/.env`, regardless of the shell's working directory. Existing process variables take precedence. Expo reads its own app-local environment files.

| Variable              | Scope                      | Required/default                                                                              |
| --------------------- | -------------------------- | --------------------------------------------------------------------------------------------- |
| `MONGO_URL`           | API secret                 | Required MongoDB replica-set/sharded connection URI                                           |
| `JWT_SECRET`          | API secret                 | Required, at least 32 characters; generate cryptographically random text                      |
| `PORT`                | API                        | Default 3000                                                                                  |
| `CLIENT_URL`          | API                        | Comma-separated exact browser origins; HTTPS required in production                           |
| `UPLOAD_DIR`          | API                        | Development default `apps/api/uploads`; absolute persistent path required in production       |
| `AUTH_RATE_LIMIT_MAX` | API                        | Combined login/register requests per IP per 15 minutes; default 20 production/100 development |
| `TRUST_PROXY`         | API                        | Optional exact trusted proxy IPs/subnets; blanket proxy trust is rejected                     |
| `EXPO_PUBLIC_API_URL` | Public client build config | API origin, e.g. `http://localhost:3000/`; no `/api` suffix                                   |

`BASE_URL` from the old README is unused. Never put the database URI/JWT secret in Expo variables. Changing `EXPO_PUBLIC_API_URL` requires restarting development bundling or rebuilding the exported app. All production API URLs should use HTTPS.

If a phone cannot connect, check the computer's LAN IP, firewall, device network and that the API is reachable. `localhost` on a physical phone refers to that phone. Native requests are not governed by browser CORS; web requests are.

## Admin provisioning and revocation

Register a normal account first. A trusted operator with database credentials can explicitly run:

```bash
npm run admin --workspace @real-estate/api -- person@example.com admin
npm run admin --workspace @real-estate/api -- person@example.com user
```

These commands update the configured database. They are not executed automatically by installation or startup. There is no default admin/password, no privileged registration input and no public role-management endpoint. A JWT's claimed role is not trusted; the database role is checked per request. Reloading an authenticated screen loads the current profile globally so admin controls do not depend on first visiting Home.

## Verification and CI

```bash
npm ci
npm run check
npm run build:mobile
npm run build:web
npm audit
```

Tests require a downloaded MongoDB executable and an environment able to run it. The suite creates a temporary replica set, temporary uploads and isolated fixture users/catalogs; it ignores your application database. A first run needs internet access to download MongoDB. On unsupported Linux distributions the test library may select an Ubuntu binary; missing shared libraries must be installed in the test environment.

Export scripts clear Metro cache so a different build-time public API URL cannot accidentally reuse a stale transform. Mobile export verifies JavaScript and assets, not native signing, store submission or device behavior. The API syntax check is not a full ESLint/type check. The verification workflow runs installation, lint, database/tooling tests, mobile/web export and a blocking high-severity audit. Separate workflows build downloadable demo/live APK previews and signed production bundles; see [release setup](release.md).

## Hosting

Deploy from the monorepo root so workspace dependencies are resolved. The API runtime command is `npm start --workspace @real-estate/api`. It needs a reachable MongoDB replica set/sharded cluster, required secrets, and a persistent upload directory. A container/scaled deployment must use shared durable asset storage or sticky/single-instance file hosting; ephemeral instance-local uploads will disappear or differ between replicas.

Place the API behind an HTTPS reverse proxy. Protect database access with authentication/TLS/network controls. Restrict secrets to the server runtime. Set `CLIENT_URL` to the intended web origin; CORS is not authentication. Uploaded images are public and must not contain private legal/identity records.

The native app and browser export ship separately from the API. Expo writes each export to `apps/mobile/dist`; a later export replaces the previous one, so archive the selected output before running the other export command. A static web host needs SPA fallback to `index.html` for dynamic detail routes such as `/units/<id>`. The browser map view opens an external OpenStreetMap coordinate link; native uses its platform map SDK. Configure map-provider keys/permissions as required by native build targets before distribution.

## Backups, retention and recovery

Back up MongoDB and the upload volume together, and test restoration. Replacement and deletion retain old successful image files. This avoids removing files that might still be referenced by caches or rollback data, but consumes disk. Periodically inventory assets against current database references and backups; manually review deletion candidates before removing them. There is no automatic asset garbage collector.

Audit old data before rollout using the read-only script in [migration](migration.md). Repair existing inconsistencies with operator review. Do not bulk relabel prices/currencies or reassign ownership based on inferred geography.

## Troubleshooting

| Symptom                                          | Check                                                                                                           |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | --- | ------------------------------------------------------------------------- |
| `JWT_SECRET must contain at least 32 characters` | Generate/set API-local secret; restart                                                                          |
| Transaction replica-set error                    | Use Compose/Atlas replica set; standalone MongoDB cannot support catalog writes                                 |
| Startup index failure                            | Inspect invalid legacy coordinates or duplicate emails; audit data first                                        |
| Repeated 401                                     | Token expired/account deleted, wrong secret or malformed Bearer header; sign in again                           |
| 403 on create/delete                             | Current user is not admin; use trusted provisioning command if appropriate                                      |
| 409 on deletion                                  | Remove/reassign dependent units, then projects, then parent; do not force delete                                |
| 400 on create/update                             | Read `message                                                                                                   |     | error`; check parent IDs, price, coordinates, currency and unknown fields |
| Nearby results empty                             | Correct location permission, radius, stored coordinates and 2dsphere index                                      |
| Broken images                                    | Match API origin, persistent upload volume and relative public path; retain old upload folders during migration |
| Lint cannot resolve imports after move           | Install from root, restart Expo with `npm run dev:mobile -- --clear` if needed; preserve `@/*` app alias        |
| Browser detail route 404                         | Configure host fallback to app `index.html`                                                                     |

## Further release requirements

Login throttling, logout revocation, request IDs/logs, strict production configuration, password reset/email verification, agency isolation and domain audit records are implemented. Browser sessions use HttpOnly cookies through the web host's `/api` reverse proxy, with exact Origin validation on cookie-authenticated writes. Build the hosted web app with `EXPO_PUBLIC_WEB_API_PROXY=true`; native clients retain SecureStore bearer credentials. See [architecture](architecture.md) for the credential boundary and [marketplace](marketplace.md) for business rules.

The public deployment currently admits isolated temporary guest workspaces. Permanent-account code is tested, but enabling it requires a verified email sender and a supported mail worker deployment. The Vercel configuration deliberately requires guest-only mode until serverless mail delivery/retry is supported. Target-market policies, account lifecycle/retention, recovery ownership and operational support still require operator decisions. See the [launch checklist](launch-checklist.md) for these release gates.
