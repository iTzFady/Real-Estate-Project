# Automatic Vercel deployment from the monorepo

The existing Vercel GitHub integration deploys the protected `master` branch. This path does not require a GitHub `VERCEL_TOKEN` secret. The optional CLI deployment workflow remains disabled unless explicitly configured; do not enable both publication paths for the same projects.

| Project | Root directory | Source configuration | Output |
| --- | --- | --- | --- |
| API (`real-estate-api`) | repository root | `/vercel.json` | `public` plus serverless function |
| Web (`real-estate`) | `apps/mobile` | `apps/mobile/vercel.json` | `dist` |

Both projects use Node 22, share the root npm lockfile and allow files outside the selected root. Keep the API's secrets only in the API project. Web public build variables are `EXPO_PUBLIC_API_URL=https://real-estate-api-xi.vercel.app`, `EXPO_PUBLIC_SHOWCASE_MODE=true`, `EXPO_PUBLIC_DEMO_MODE=false` and `EXPO_PUBLIC_WEB_API_PROXY=true`. If using a different API domain, update both the public build variable and the web configuration's `/api/:path*` rewrite; cookies need a same-origin API path.

Only `master` deployments are enabled in source configuration. GitHub branch protection requires the application's `checks` status from GitHub Actions before merge, including API tests, native/web JavaScript exports, browser workflows and the dependency audit. Force pushes and branch deletion are disabled. Native PR changes also run the separately scoped Android runtime workflow; require its successful result when reviewing a mobile change.

Vercel starts API and web builds independently. `scripts/vercel-web-build.cjs` exports the web app with the cookie proxy, prepares the landing page and release manifest, then waits up to ten minutes for the API to serve that exact Git revision. It runs a scoped five-role guest/photo lifecycle smoke before the web build may publish. An old or unavailable API fails the web build, leaving the prior web deployment active. An API update can briefly precede the frontend update, so changes must remain backward compatible during rollout.

The API health revision comes from Vercel's exposed Git system variables. Do not set a permanent stale `APP_REVISION` project variable. A manual CLI override is per deployment only. Verify `/health` and `/release.json` agree after publication, then test the landing `/app` link, cookie-backed guest access, role switching and sign-out through the web domain.

For rollback, select a known compatible API/web pair in Vercel and verify both manifests and the business flow. Rolling back only one side can violate the session/API contract. This setup does not migrate or roll back database schemas; use compatible migrations and tested backups.

References: [Vercel Git deployment configuration](https://vercel.com/docs/project-configuration/git-configuration), [Vercel monorepo roots](https://vercel.com/docs/monorepos). Project configuration and branch protection must be verified on the owner's account; source files alone do not provision them.
