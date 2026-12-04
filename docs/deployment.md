# Free deployment: Vercel, Atlas and Cloudinary

The default hosting path uses **Vercel Hobby** for the web/API, **MongoDB Atlas Free** for the database and **Cloudinary Free** for uploaded photos. It uses provider subdomains and enables no paid resources. Android APK and iOS simulator builds remain on GitHub. The app presents itself as Real Estate.

Free plans have finite limits and no uptime guarantee. This setup avoids a continuously billed API server, but it cannot promise unlimited hosting forever. Atlas can pause after30 days without activity; legitimate application cleanup is scheduled daily, but failed jobs/paused services still require attention. Stay on free plans, leave paid add-ons disabled and check provider emails. Vercel Hobby is intended for personal, noncommercial use; reconsider hosting before operating a commercial agency service.

## What you need

Create free accounts on Vercel, MongoDB Atlas and Cloudinary. Use your personal GitHub repository for Vercel Hobby. You do not need Render, Netlify, a custom domain, an email provider, Expo or Apple accounts for web/APK/simulator access. Signed iPhone distribution has separate account requirements below. Keep all secret values in the provider/GitHub dashboards, not in chat or committed files.

## Current deployment path

Use [native Vercel Git deployment](vercel-git-deploy.md) for the existing connected projects. Its separate monorepo roots and matching-revision web gate replace the optional token-based CLI path below. Do not configure both paths simultaneously. The public installation retains isolated guest access; permanent accounts require the additional operator/email gates in the [launch checklist](launch-checklist.md).

Android permanent signing is configured separately from the old preview key; see [Android production](android-production.md). See [encrypted recovery and health](recovery.md) for backup credentials, retention and monitoring. Owner-private recovery files must be copied off-machine before considering their ownership handoff complete.

## Alternative CLI deployment setup

The remaining numbered instructions describe the explicit CLI/GitHub-token alternative. They are useful for new installations that choose this path instead of native Git. Its root-directory and Git-disabled settings intentionally differ from the native Git guide.

## 1. Create the web project and reserve its URL

Install Node22, clone the repository and run `npm ci`. Sign into Vercel's CLI using your own account:

```bash
npx --workspaces=false vercel@68.5.0 login
cd deploy/vercel-placeholder
npx --workspaces=false vercel@68.5.0 deploy --prod --cwd "$PWD" --local-config "$PWD/vercel.json"
```

In the CLI prompts, choose your personal Hobby scope and create a project named, for example, `real-estate-web`. Accept static hosting with no framework/build command. This publishes the Real Estate landing page and reserves the web address before the API is ready. Its web entry links become usable after the full web export is deployed in step5. A standalone landing upload does not include the Expo app shell. Copy the production HTTPS origin printed by Vercel. Use that exact origin as `APP_WEB_URL` and `CLIENT_URL` later, without a path/trailing slash.

The CLI writes an ignored `.vercel/project.json` in this folder. Read its `projectId` and `orgId`; these are the web project ID and your Vercel scope ID. Keep this file local. In the web project's settings keep **Root Directory** at the project root, framework **Other**, and no install/build commands. GitHub will upload a prepared static directory. Do not connect a second automatic Git deployment pipeline.

## 2. Create the API project

Return to the repository root and link a separate project without deploying it yet:

```bash
cd ../..
npx --workspaces=false vercel@68.5.0 link
```

Choose the same personal scope, create a new project such as `real-estate-api`, and keep the repository root as its root directory. The root `vercel.json` specifies the API-only install, function entry, bundled public property photo and daily maintenance schedule. Framework should be **Other**, Node.js **22.x**, with Fluid Compute enabled. Do not change the root directory to `apps/api`; the function entry and npm lockfile are at the monorepo root.

Read the root `.vercel/project.json` for the API `projectId` and `orgId`. The two project IDs must differ, with the same scope ID. Do not attach native Git auto-deploy to either project: the GitHub workflow deploys after verification.

## 3. Create database and image storage

In **MongoDB Atlas**, select the **Free/M0** cluster (not Flex or Dedicated), create a dedicated database user for `real_estate_app`, and copy its driver URI with that database name. Percent-encode special password characters. No paid backup add-on is needed. This app requires replica-set transactions; Atlas Free supplies a replica set.

Vercel Hobby does not provide a dedicated static outbound IP. Atlas must allow Vercel's outbound connections; the practical free setup generally requires Atlas network entry `0.0.0.0/0`. That permits connection attempts from any IP, so use a unique strong database password, TLS, and a user limited to this one application's database. The database is not made anonymous/public. Static egress/private networking would require a different hosting/network setup. Do not expose the URI to the frontend.

In **Cloudinary**, choose the Free Image/Video API plan. From the product environment's API keys page copy its cloud name, API key and API secret. The backend performs authenticated uploads; no unsigned upload preset is needed. Uploaded files are tracked by server-generated IDs, with per-visitor limits and cleanup on session reset/expiry. Existing local disk uploads are not automatically migrated; use a new dedicated hosted database for this deployment.

## 4. Set API production environment variables

In the **API project's Vercel Settings → Environment Variables**, add these to **Production**, marking credentials as sensitive:

| Variable                | Value                                                                  |
| ----------------------- | ---------------------------------------------------------------------- |
| `MONGO_URL`             | Atlas URI using the dedicated application database                     |
| `JWT_SECRET`            | A random secret of at least32 characters, preserved across deployments |
| `CLIENT_URL`            | Exact reserved web HTTPS origin from step1                             |
| `SHOWCASE_ENABLED`      | `true`                                                                 |
| `SHOWCASE_ONLY`         | `true`                                                                 |
| `MARKETPLACE_COUNTRIES` | `EG,DE`                                                                |
| `UPLOAD_STORAGE`        | `cloudinary`                                                           |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary product environment cloud name                              |
| `CLOUDINARY_API_KEY`    | Cloudinary API key                                                     |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret                                                  |
| `CRON_SECRET`           | A separate random secret of at least32 characters                      |

Generate each random secret locally with `node -e 'console.log(require("node:crypto").randomBytes(48).toString("hex"))'`. Do not reuse example values. Vercel supplies `NODE_ENV=production` and `VERCEL=1`; no `PORT`, `UPLOAD_DIR`, blanket `TRUST_PROXY`, or Resend configuration is needed. Vercel overwrites the forwarded client-IP header, which the platform-specific API configuration uses for rate limiting. Keep direct custom proxies out of this initial setup.

Guest-only mode is required for this Vercel path: ordinary account mail delivery still uses the long-running worker and has not been migrated to serverless. Local/Docker account-based operation remains available.

Deploy the API once from the repository root to obtain its production URL:

```bash
npx --workspaces=false vercel@68.5.0 deploy --prod --cwd "$PWD" --local-config "$PWD/vercel.json"
```

Open `https://YOUR-API.vercel.app/health`; expect `status: "ok"`. Copy its exact HTTPS origin as `APP_API_URL`. The API project must be publicly accessible: disable Vercel Authentication/deployment protection for its production domain if enabled, so browsers/native apps and the workflow probes can reach it. This does not remove the app's own authentication/tenant boundaries. The web production domain must also be publicly accessible.

## 5. Configure GitHub deployment

Create GitHub environment **deployment**, then add its **secret**:

| Secret         | Value                                                                                              |
| -------------- | -------------------------------------------------------------------------------------------------- |
| `VERCEL_TOKEN` | A Vercel token from Account Settings → Tokens, scoped to the account/team containing both projects |

Add these repository **Actions variables**:

| Variable                  | Value                                            |
| ------------------------- | ------------------------------------------------ |
| `VERCEL_ORG_ID`           | `orgId` from your local Vercel project files     |
| `VERCEL_API_PROJECT_ID`   | Root project file's API `projectId`              |
| `VERCEL_WEB_PROJECT_ID`   | Placeholder project file's web `projectId`       |
| `APP_API_URL`             | Exact public API production HTTPS origin         |
| `APP_WEB_URL`             | Exact public web production HTTPS origin         |
| `PREVIEW_API_URL`         | Same API origin, used by native GitHub builds    |
| `ENABLE_AUTO_DEPLOY`      | `true` after everything above is configured      |
| `PUBLISH_PREVIEW_RELEASE` | Optional `true` for public APK release downloads |

No Render/Netlify tokens or service IDs are used by the default workflow. Existing optional provider helpers/Blueprint remain available for older setups, but must not be enabled alongside this pipeline.

Run **Actions → Deploy web and API → Run workflow** on `master`/your default branch. It checks out an exact revision, runs tests/lint/audit, exports the connected web app and deploys the API. It requires matching `/health` revision, five guest roles, six listings and a real Cloudinary photo write followed by session cleanup. Only then does it package the landing at `/`, connect its entry links to `/welcome`, retain the Expo shell for app routes, deploy the static web project and verify `/release.json` matches the same commit. A provider failure stops publication; provider credentials are not printed.

Future successful **push** runs of **Verify application** on the default branch trigger this workflow automatically. It rejects fork/PR deployment events and ignores superseded revisions. The two projects remain separate so a failed API smoke test cannot publish the next web build. First manual bootstrap deployments reserve URLs; later deployments use CI exclusively.

## 6. Try the app and build connected native apps

Open the web production URL in a private window. Choose **Explore properties**, send an inquiry, switch to the Egypt owner and manage the lead. Check a second private window has independent data. Try a photo upload, role switch and workspace reset.

Run **Android app APK** and **iOS simulator app** manually once after setting `PREVIEW_API_URL`. Future mobile changes trigger them automatically. Backend updates affect installed connected apps without requiring a new download unless the API contract/app code changes. Without the URL, native builds use the offline catalog fallback.

## Maintenance and recovery

The backend reuses a small MongoDB connection pool per instance and awaits initialization before serving requests. It starts no process listener or background timer. Vercel calls `/internal/maintenance` once daily with `Authorization: Bearer CRON_SECRET`; it cleans up to three expired workspaces per invocation, and new guest sessions also attempt bounded cleanup. There are at most50 workspaces,20 remote upload attempts per workspace,1MiB per guest photo and300 mutations per workspace. Pending uploads retain a durable reservation so interrupted requests and failed provider deletions can be retried instead of forgetting files. Expired users cannot access data while cleanup is pending. Failed/pending cleanup stays isolated: it retains its reservation, does not block a new visitor when slots remain, and does not stop cleanup of other expired sessions. Maintenance returns503 while any selected cleanup needs retry, with a structured log.

Check Vercel function/cron logs if session capacity or image cleanup errors appear. Do not rotate `CRON_SECRET` without redeploying; scheduled calls use the configured value. Do not use a third-party keep-alive service as a substitute for working application maintenance. Atlas may require manual resume if it was paused after prolonged inactivity or maintenance failures. Cloudinary stores photos across API redeploys.

For rollback, use Vercel deployment history to promote the previous API and matching web deployment. Database/files are retained. Verify `/health`, `/release.json` and the buyer/owner flow afterward. Preserve signing secrets and credentials. No destructive database reset is part of deployment or rollback.

Vercel Functions have a4.5MB request limit on this free path. Guest photos already have a1MiB limit, and the serverless multipart parser caps files at3MiB. The broader5MiB local limit is not used on Vercel. Native camera/map behavior still needs real-device checks; an iOS simulator artifact does not install on a physical iPhone.

## Android download

The native GitHub build produces a test-signed standalone APK under **Actions → Android app APK → Artifacts**. With `PUBLISH_PREVIEW_RELEASE=true` and a public repository, the publish job attaches the APK and SHA256 checksum to a versioned release marked **Latest** under **Releases**; users can open those public release asset links without an Actions login. The landing links directly to `releases/latest/download/real-estate.apk`. Share the Releases page or this stable asset URL. A new release does not update an already-installed app automatically.

No Expo account/Play account is required for the test-signed APK. The signed `.aab` from the optional EAS workflow is for Google Play testing/distribution and is not a sideloadable APK.

## iOS simulator download

**iOS simulator app** runs native `expo prebuild`, CocoaPods and Xcode on GitHub's `macos-26` runner, selecting the newest stable installed Xcode (SDK58 minimum26.4). It packages an unsigned Release ARM64 `.app` in `real-estate-ios-simulator.zip`. No Apple signing credentials are needed. On an Apple Silicon Mac with Xcode:

```bash
open -a Simulator
# Boot an iPhone simulator in the Simulator app, unzip the download, then:
xcrun simctl install booted /absolute/path/to/RealEstate.app
```

You can also drag the extracted `.app` into the booted simulator. This ARM64 simulator artifact does not install on an iPhone or Intel-only simulator. GitHub runner/Xcode availability changes over time; the cloud workflow log is the source of truth for the native build. If an SDK requires a newer Xcode than the runner supplies, use the included `simulator` EAS profile on Expo's SDK58 image as the documented alternative.

## Optional signed Android and iPhone builds

This is separate from the account-free web/APK/simulator path. For an actual iPhone, set up Apple signing and TestFlight; an unsigned `.app` or arbitrary IPA download does not replace signing.

1. Create an Expo account/project. From `apps/mobile`, run `npx eas-cli@27.11.0 login` and `npx eas-cli@27.11.0 init`. Store the resulting project UUID as repository/environment variable `EAS_PROJECT_ID` (the app config reads it); keep the project associated with your Expo account. Do not overwrite the existing build profiles when setting up the project.
2. Create a GitHub environment named `production`, and add `EXPO_TOKEN` as a secret. Create the token in your Expo account. Add `EAS_PROJECT_ID` and `APP_API_URL` as variables, or reuse the repository-level values. `PRODUCTION_API_URL` is only needed when selecting the separate real `production` profile.
3. On Expo, set environment `preview` public variable `EXPO_PUBLIC_API_URL` to `APP_API_URL`. Remote EAS build variables are a separate store from GitHub Variables. The `hosted` profile uses Expo’s `preview` environment and sets `EXPO_PUBLIC_SHOWCASE_MODE=true`; the ordinary `production` profile uses the separate Expo `production` environment and requires GitHub `PRODUCTION_API_URL`, with no fallback to the hosted guest backend. For a later real deployment, set that Expo environment’s `EXPO_PUBLIC_API_URL` to the real API origin too. `APP_VARIANT=production` selects the production app IDs.
4. Before the first interactive build in your local shell, set `EAS_PROJECT_ID` to the Expo project UUID and `EXPO_PUBLIC_API_URL` to the hosted API origin. Dynamic `app.config.js` reads the UUID from this variable; if `eas init` says it cannot edit dynamic config, take the UUID it prints and set the variable rather than replacing the config file. For Android, run one initial interactive `npx eas-cli@27.11.0 build --platform android --profile hosted` and let EAS create/store a keystore, or upload your own via EAS credentials. Keep a backup. For iOS, enroll in Apple Developer, use your own unique bundle identifier in app config, create the App Store Connect app and run the initial interactive iOS build/credential setup. Complete the prompts for distribution certificates/provisioning on your own account. CI cannot answer the first signing prompts non-interactively.
5. Run **Signed Android and iOS builds** manually and choose `all`, `android` or `ios`, profile `hosted`. It waits for EAS and attaches signed `.aab`/`.ipa` plus SHA256/build records as GitHub artifacts. It does not publish to a store or upload to TestFlight.
6. If you want signed builds on every mobile default-branch update, set repository variable `ENABLE_SIGNED_BUILDS=true` **after both platforms' credentials are configured**. Leave it unset otherwise to avoid unnecessary EAS queue usage/failing unsigned setup. EAS quotas and GitHub/macOS minutes depend on your plans.
7. To distribute to physical iPhones, use `npx eas-cli@27.11.0 submit --platform ios` interactively, select the completed IPA/build and finish App Store Connect setup. Configure an App Store Connect submission API key and `ascAppId` in an EAS submission profile if you later choose non-interactive submission. Invite internal testers or create an external TestFlight link after Apple's required processing/review. No automatic store publishing is enabled by this repository.

If using EAS cloud simulator builds instead of GitHub native simulator builds, configure `preview` environment `EXPO_PUBLIC_API_URL` too, then run `npx eas-cli@27.11.0 build --platform ios --profile simulator` and install with `npx eas-cli@27.11.0 build:run --platform ios --latest` on a Mac.

## Verification and limits

Local verification covers cold serverless startup against a real temporary MongoDB replica set, shared/retryable initialization, guest browsing/reset, maintenance authorization, mocked Cloudinary upload/deletion/failure recovery, deployment ordering and the full browser walkthrough. These do not claim a hosted Vercel or real Cloudinary request has run without your account setup. The first workflow performs the hosted smoke test.

Primary references: [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Express/functions](https://vercel.com/docs/frameworks/backend/express), [function limits](https://vercel.com/docs/functions/limitations), [request headers](https://vercel.com/docs/headers/request-headers), [cron jobs](https://vercel.com/docs/cron-jobs), [CLI deployments](https://vercel.com/docs/cli/deploy), [Cloudinary free plan](https://cloudinary.com/documentation/billing_and_plans), [server-side upload API](https://cloudinary.com/documentation/image_upload_api_reference), and [Atlas inactivity](https://www.mongodb.com/docs/atlas/pause-terminate-cluster/).

Direct Vercel Git deployments are disabled in the committed configurations. Both projects share the repository root, whose default config belongs to the API; letting Git deploy that root as the web project would replace the website with an API build. GitHub Actions and explicit-config CLI deployment remain available. Enable the configured GitHub workflow after its token and database setup are complete.
