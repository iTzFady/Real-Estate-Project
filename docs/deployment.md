# Deploy Real Estate

Real Estate provides property discovery, agency-managed listings and private lead workflows across web, Android and iOS. The hosted configuration enables guest access: each visitor receives a private two-hour workspace with preloaded sample records and can switch between buyer, agency and reviewer roles. Guest changes are isolated from other visitors and account-based data.

This guide covers the supplied hosting/build automation and the account credentials you configure once. Actual cloud deployments require your provider accounts; passing a local build does not create a hosted service. Account-based installations can also enable ordinary registration, email verification and recovery as described below.

## What you need

| Account/resource                                         | Required for                                     | Notes                                                                                                                                                               |
| -------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub repository and Actions                            | CI, Android APK and iOS simulator builds         | Public repository makes source and optional Release APK downloads easy to inspect. Actions artifacts may still require GitHub sign-in.                              |
| MongoDB Atlas replica-set cluster                        | Hosted API data                                  | A suitably sized Atlas tier can be used; choose a dedicated application database/user. Use a separate database for guest workspaces.                                |
| Render account with paid web service and persistent disk | Always-on API and retained photo uploads         | The Blueprint requests the current `0.5c-512mb` compute plan plus 2 GB disk. Persistent disks require a paid service; confirm the current price before creating it. |
| Netlify account/project                                  | Public application URL                           | Use a static site; billing/usage depends on your account's current plan. No custom domain is required.                                                              |
| Expo account/project                                     | Optional signed AAB/IPA builds                   | Not needed for GitHub's native APK or unsigned simulator build. EAS has its own build quotas/queues.                                                                |
| Paid Apple Developer membership                          | Optional physical-iPhone/TestFlight distribution | Not needed for the unsigned simulator artifact. TestFlight processing/review is controlled by Apple.                                                                |

Guest-only access does not send account email or require signup. To use persistent user accounts, configure the account mail provider and account-based settings in the [marketplace guide](marketplace.md); do not use a guest-only database for customer records.

## Run the application locally

Use the root README to install Node22/npm, copy the environment examples, set a random JWT_SECRET and start the local replica-set database. Then run `npm run dev:guest`; it launches API + browser app with guest access enabled, using temporary workspaces. For a physical phone, provide a reachable LAN API origin as `EXPO_PUBLIC_API_URL` when launching.

`npm run check` runs the isolated HTTP/database and tooling suites. For the committed browser walkthrough, run `npx playwright install chromium`, then `npm run test:e2e`. It exports the app and uses its own temporary MongoDB/upload directory; it does not use your configured production database or mail provider. `PLAYWRIGHT_CHROMIUM_EXECUTABLE` optionally selects an already-installed Chromium executable for local runs.

## One-time setup

1. Push this monorepo to your GitHub repository and keep its default branch `main` or `master`. The **Verify application** workflow must pass before the automatic deployment workflow runs. All source, workflows and root lockfile must be committed; build folders/secrets stay ignored.

2. In MongoDB Atlas, create a replica-set cluster and a database user restricted to a new `real_estate_app` database. Copy the driver connection string, percent-encoding special password characters. Keep it as a hosting secret, never an `EXPO_PUBLIC_` value. Allow the Render service's outbound IP ranges in Atlas's network access list after the service is created; Render shows these in its connection information. Use the same region where practical. Do not default to broad public database access.

3. Create a Netlify project by **deploying manually**. You can drag `deploy/netlify-placeholder/` into Netlify's manual deploy area to reserve a project and HTTPS URL before the real API is ready. Copy the project's UUID/Project ID and its exact HTTPS origin, such as `https://your-app.netlify.app`. Do not enable a second Netlify Git auto-deploy pipeline: GitHub will upload the already-verified ZIP.

4. In Render, create a **Blueprint** from this repository's `render.yaml`. Review the paid service/disk cost before confirming. Supply the requested environment values:

   | Render environment variable          | Value                                                                 |
   | ------------------------------------ | --------------------------------------------------------------------- |
   | `MONGO_URL`                          | Atlas URI with the dedicated application database                     |
   | `CLIENT_URL`                         | Exact Netlify HTTPS origin from step3, without trailing slash or path |
   | `JWT_SECRET`                         | Generated automatically by the Blueprint; preserve it across deploys  |
   | `NODE_ENV`                           | `production` (already declared)                                       |
   | `SHOWCASE_ENABLED` / `SHOWCASE_ONLY` | Both `true` (already declared)                                        |
   | `MARKETPLACE_COUNTRIES`              | `EG,DE` (fictional sample markets, already declared)                  |
   | `UPLOAD_DIR`                         | `/srv/uploads` (persistent mount, already declared)                   |

   Keep Render's native Git auto-deploy **off**. The GitHub workflow deploys an exact verified commit. Copy the service ID (`srv-...`) and public API origin (`https://your-api.onrender.com`). Confirm Atlas permits the service's outbound addresses. Do not rotate the generated secret on every deployment: that would revoke visitor sessions and invalidate encrypted pending mail in ordinary app mode.

5. In GitHub **Settings → Environments**, create `deployment`. Add these **environment secrets**:

   | Secret               | Where to get it                                           |
   | -------------------- | --------------------------------------------------------- |
   | `RENDER_API_KEY`     | Render account API key with access to this service        |
   | `NETLIFY_AUTH_TOKEN` | Netlify personal access token with access to this project |

   Then add these **repository variables** under **Settings → Secrets and variables → Actions → Variables**:

   | Variable                  | Value                                                                        |
   | ------------------------- | ---------------------------------------------------------------------------- |
   | `APP_API_URL`             | Exact public HTTPS API origin                                                |
   | `APP_WEB_URL`             | Exact Netlify/custom-domain HTTPS web origin                                 |
   | `RENDER_SERVICE_ID`       | The Render `srv-...` ID                                                      |
   | `NETLIFY_SITE_ID`         | Netlify project UUID                                                         |
   | `PREVIEW_API_URL`         | Same API origin, so downloaded native previews use the connected application |
   | `ENABLE_AUTO_DEPLOY`      | `true` after the values/secrets above are ready                              |
   | `PUBLISH_PREVIEW_RELEASE` | Optional `true` to publish Android APKs as public GitHub prereleases         |

   Keep tokens in GitHub Secrets and hosting secrets. The values starting with `EXPO_PUBLIC_` are compiled into the app and are public. They must never contain provider tokens, database credentials or JWT signing secrets. You do not need to send secret values to a chat.

6. Run **Actions → Deploy web and API → Run workflow** on the default branch for the first release. This is necessary if CI passed before you enabled deployment. The job:
   - Rejects PR/fork workflow events and ignores superseded default-branch commits.
   - Checks lint/tests/dependencies and exports the web app with the deployed API URL and `EXPO_PUBLIC_SHOWCASE_MODE=true`.
   - Requests a Render deploy of that exact commit and waits for `/health` to report its matching `revision`. It then creates a temporary session, validates all five roles and six sample listings, switches to its scoped owner, performs a tiny PNG upload to prove the hosted upload directory is writable, and deletes the probe session.
   - Uploads the prepared SPA ZIP to Netlify, promotes it and checks `/release.json` reports the same revision.

   The first Render startup may need its initial deploy and database indexes. Read the service logs if health stays unavailable. A missing secret or provider failure makes the job fail clearly; it does not print provider error bodies or pretend to deploy.

7. Open the web URL in a private browser window. Choose **Explore properties**, send an inquiry as buyer, switch to the Egypt owner and manage that lead. Switch back to buyer and confirm the status. Try a listing edit/photo and reset the session. A second private window should receive separate data. Use this URL as the application’s web address.

8. Run **Android app APK** and **iOS simulator app** manually once to create native downloads with the connected API. Later mobile changes on `main`/`master` trigger them automatically. Both workflows have passed on GitHub; check the new run’s logs/artifacts after configuring the connected API. If `PREVIEW_API_URL` is absent, native builds include an offline read-only catalog instead of the connected marketplace.

## What happens on later updates

A default-branch push runs **Verify application**, including the committed Chromium application walkthrough (session start, buyer inquiry, owner follow-up, visitor isolation, scoped review, role switching, reset and end). Successful push CI triggers **Deploy web and API**, provided the enable variable is true. The deployment is serialized, tied to the verified SHA and stops before publishing a new web app if the new API is not ready. Netlify gets SPA route fallbacks and caching/security headers from the files packaged into the ZIP. App HTML and release metadata are not treated as immutable assets; hashed JavaScript assets are cached.

Android/iOS simulator workflows run for mobile/tooling changes. Backend-only changes update the existing hosted API used by already-installed connected previews; they do not require downloading a new app unless the API contract or app code changes. The deployments preserve database data/uploads; expired showcase sessions are cleaned by the API, not by recreating the entire database.

For rollback, use Render's deploy history to redeploy the previous known-good commit and Netlify's deploy history to restore the corresponding previous web deploy. Data is preserved. Prefer additive schema changes; rollback is not an instruction to delete the application database. After a rollback, inspect `/health` and `/release.json` and repeat the buyer/owner smoke test.

## Android download

The native GitHub build produces a test-signed standalone APK under **Actions → Android app APK → Artifacts**. With `PUBLISH_PREVIEW_RELEASE=true` and a public repository, the publish job attaches the APK and SHA256 checksum to a versioned prerelease under **Releases**; users can open those public release asset links without an Actions login. Share the Releases page or an exact release asset URL. A new prerelease does not update an already-installed app automatically.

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

## Troubleshooting

| Symptom                                    | Check                                                                                                                                                                                                                                                  |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Deployment job skipped                     | Repository `ENABLE_AUTO_DEPLOY=true`, successful **push** CI on the default branch, workflow file already on that branch                                                                                                                               |
| Render startup/health503                   | Atlas URI/database permissions/IP allowlist, replica set, Blueprint variables and server logs                                                                                                                                                          |
| Photo upload fails after hosting           | `/srv/uploads` disk is mounted and writable by the image's `node` user; inspect the concrete filesystem error before altering permissions                                                                                                              |
| Browser API calls fail                     | `CLIENT_URL` exactly equals the deployed web origin; compiled API URL must be the API origin, not the web site or `/api` path                                                                                                                          |
| Session quota reached behind hosting proxy | The safe default ignores unverified forwarded IP headers, so visitors may share an ingress rate bucket. Configure TRUST_PROXY only for verified ingress addresses/ranges; never set blanket true. Each session still has global/storage/mutation caps. |
| Guest access fails                         | Both backend guest-access flags true and frontend SHOWCASE_MODE true; service may be unavailable or session quota reached                                                                                                                              |
| Native preview opens old read-only catalog | Set `PREVIEW_API_URL`, rerun/reinstall preview; offline fallback is intentional                                                                                                                                                                        |
| SPA detail/account links404                | Deploy packaged `_redirects` and `_headers`; use the provided workflow rather than uploading only `index.html`                                                                                                                                         |
| Signed build asks for credentials          | Finish first interactive EAS setup and ensure Expo remote environment variables exist                                                                                                                                                                  |
| IPA won't install directly                 | Use TestFlight or properly provisioned internal distribution; simulator and store builds are different artifacts                                                                                                                                       |
| Old web/API revision                       | Check health/release JSON against commit SHA, disable duplicate provider auto-deploys and inspect pending deploys                                                                                                                                      |

## Local evidence

The final local check passes145 tests, the committed Chromium application walkthrough passes, and all five workflow definitions pass actionlint. The standalone test-signed ARM64 APK was rebuilt and its signature/checksum verified. Android and iOS JavaScript exports passed. The GitHub Android APK and macOS/Xcode iOS simulator workflows have also completed successfully. Render/Netlify hosting and signed EAS builds still require your account setup.

## Verification limits and references

The API image was also smoke-tested locally as nonroot with a custom port, actual session/photo write, restart and cleanup. Startup verifies upload-directory write access before becoming healthy. Deployment helper tests mock provider HTTP responses and prove exact-SHA/backend readiness, failure propagation, ZIP upload/promotion, stale-release rejection, cross-profile API separation, scoped session/role probes and hosted-photo-write failure blocking. YAML/TOML/JSON are locally parsed. Native Android and JS exports can be locally built; a Linux checkout cannot execute Xcode. GitHub native builds were verified without signing credentials. Render/Netlify deployments and signed EAS builds require the credentials/resources above and must be verified after setup.

Primary references: [Render Blueprint fields](https://render.com/docs/blueprint-spec), [Render deploy API](https://api-docs.render.com/reference/create-deploy), [Render persistent disks](https://render.com/docs/disks), [Netlify ZIP deploy API](https://docs.netlify.com/api-and-cli-guides/api-guides/get-started-with-api/), [Expo simulator builds](https://docs.expo.dev/build-reference/simulators/), [Expo build images](https://docs.expo.dev/build-reference/infrastructure/), [SDK58 minimum platform versions](https://docs.expo.dev/versions/v58.0.0/), [Expo iOS submission](https://docs.expo.dev/submit/ios/), and [GitHub macOS images](https://github.com/actions/runner-images).
