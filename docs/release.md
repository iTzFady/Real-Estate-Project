# Build, share and deploy

## Preview for people trying the app

The **Android preview APK** GitHub Actions workflow runs on pushes to `main`/`master` that change the mobile app/tooling, and can also be started manually. It runs checks and the high-severity dependency audit, generates the native project, builds a standalone APK and uploads an artifact with installation instructions and SHA-256 checksum.

No Expo account, signing secret or backend is required for the default **read-only demo**. It contains clearly marked sample properties and a local API adapter; requests never fall through to a real server. The profile is an ordinary demo visitor, writes are blocked, nearby live search is unavailable, and the demo bypasses network connectivity overlays. It is useful for reviewing design/navigation, not real inventory. All sample imagery/listings are presentation fixtures, not offers.

To build a **connected preview**, set repository variable `PREVIEW_API_URL` to your deployed API's HTTPS origin, e.g. `https://api.your-domain.com/`. The workflow checks `/health` before building. It disables demo mode and includes the URL in the standalone app. Test accounts use the configured preview database, so keep staging and production data separate.

Optional repository configuration:

| Setting                                 | Purpose                                                                            |
| --------------------------------------- | ---------------------------------------------------------------------------------- |
| Variable `PREVIEW_API_URL`              | Hosted preview API; unset produces the offline demo                                |
| Variable `PUBLISH_PREVIEW_RELEASE=true` | Opt in to attaching the APK/checksum to a public release on the default branch  |
| Secret `PREVIEW_GOOGLE_MAPS_API_KEY`    | Optional embedded Android maps; otherwise a coordinate/OpenStreetMap link is shown |

Restrict any Google Maps key to the preview Android package and its signing certificate. A Maps key in an app is public build configuration, not a hidden server secret. The preview package is `com.faaady.realestateapp.preview`; production uses `com.faaady.realestateapp`. Without a key, maps do not instantiate a native Google map, avoiding missing-key startup failures on detail pages.

By default, download the ZIP from the successful workflow run and install its APK. Artifact downloads typically require GitHub login/repository access. If the repository is public, opt-in release publication gives testers a normal browser download without that login requirement. Private repository releases remain private. Publication is deliberately off until the maintainer sets the variable. Rerunning a workflow updates its existing preview release assets; it never replaces production tags.

Preview builds use Expo's generated **test signing key**. They bundle JavaScript and work without Expo Go/Metro. Never distribute them as production/store builds. GitHub artifacts expire after 30 days; published releases remain until the maintainer removes them. See [tester instructions](tester-guide.md).

## Signed production builds with Expo Services

`apps/mobile/eas.json` defines a preview APK profile and a production Android App Bundle profile. Configuration lives in the app directory, following [Expo's monorepo instructions](https://docs.expo.dev/build-reference/build-with-monorepos/). The separate **Signed production Android build** workflow is manual and uses the GitHub `production` environment. Protect that environment with required reviewers if appropriate.

One-time setup by the account owner:

1. Create/select an Expo account and project. In `apps/mobile`, run `npx eas-cli@27.11.0 login`, then `npx eas-cli@27.11.0 init`. Keep the generated project ID; it is public. Commit any intended project linkage/config changes.
2. Set the EAS **production** environment variables `EXPO_PUBLIC_API_URL` (public HTTPS API origin) and `EAS_PROJECT_ID`. Set `GOOGLE_MAPS_API_KEY` there only if embedded Android maps are wanted. Do not enable `EXPO_PUBLIC_DEMO_MODE` in production; app configuration rejects it.
3. Build once interactively from the app directory with `npx eas-cli@27.11.0 build --platform android --profile production`. Configure and back up the production Android keystore when prompted. Existing published apps must retain their correct signing identity. CI cannot answer first-build credential prompts.
4. Create an Expo access token and save it as GitHub environment secret `EXPO_TOKEN` in `production`. Never paste it into source code or chat.
5. Add GitHub environment variables `PRODUCTION_API_URL` and `EAS_PROJECT_ID`. These configure the CI-side evaluation/readiness check. **They do not replace remote EAS environment configuration** from step 2; the remote builder also needs those public values.
6. Run the production workflow. It performs checks/audit, waits for the signed build, and records the build URL/result. The AAB is for Google Play internal testing/store submission, not direct installation. This workflow does not automatically submit or publish to a store.

See Expo's [CI prerequisites](https://docs.expo.dev/build/building-on-ci/) and [internal distribution guide](https://docs.expo.dev/build/internal-distribution/). Expo account quotas/billing apply to cloud builds. iOS distribution additionally needs an Apple Developer account, signing, device/TestFlight setup and a chosen distribution channel; Android APKs cannot run on iOS.

## Self-hosted production API

The repository includes an API container and an HTTPS reverse-proxy deployment template. It uses an external MongoDB replica set; it does not expose an unauthenticated production database.

```bash
cp .env.production.example .env.production
# Edit real DNS/database/origin values and generate a secret:
node -e 'console.log(require("node:crypto").randomBytes(48).toString("hex"))'
# Point API_DOMAIN DNS at this server; allow inbound TCP 80/443.
docker compose --env-file .env.production -f compose.production.yaml up -d --build --wait
```

Do not run this until `.env.production` contains actual values. `CLIENT_URL` accepts comma-separated exact HTTPS browser origins, with no trailing slash/path. Native clients do not send a browser Origin header. `JWT_SECRET` must be random, at least 32 characters, and cannot be the example placeholder. `UPLOAD_DIR` is set to the persistent container volume; process-local files are not used for shared storage across hosts.

The API runs as a nonroot user with a read-only root filesystem, bounded memory/process count and rotated Docker logs. Caddy handles TLS and compression. Only Caddy publishes host ports; the API trusts forwarded client IPs only from its fixed private proxy address. If the template subnet overlaps your infrastructure, change both subnet/address and `TRUST_PROXY` together. Do not change proxy trust to `true` or expose the API directly while trusting arbitrary forwarded headers.

MongoDB credentials need read/write/index creation privileges on the application database. TTL indexes expire auth counters and revoked-token records. The shared rate limit covers combined login/registration attempts per client IP in fixed 15-minute windows (20 in production by default); adjacent windows can permit a boundary burst, and users behind one NAT share the allowance. Database outages fail auth throttling closed. JWTs last 24 hours and each sign-in has a unique token ID. Logout revokes that token across API instances. Other active tokens remain valid.

Back up the database and uploads together, configure database TLS/network access, monitor disk and API logs, test recovery, and run `audit:data` against a reviewed staging copy of existing data. This work does not provision your DNS, hosting account, TLS deployment, backups or live database.

## Rollout and rollback

First run the connected preview against staging and test sign-in, browsing/search, pagination, location denial, image upload, role checks, deletion conflicts and sign-out on real devices. Check API readiness and structured request/error logs. A static web preview uses SPA routing, so the host must route unknown paths to `index.html`.

Deploy the API artifact and public client URL deliberately; retain the previous container/client artifacts and matching data backups. Watch error rate, request latency, database errors and disk growth during rollout. Roll back the application image if a release introduces failures; do not restore an old API that permits dangling references without considering the integrity implications. Stop rollout if a data invariant fails. Backward-compatible legacy API representations remain available while new clients use summary/compact reads.

Production release still requires your actual service configuration, signing identity, device verification and target-market/privacy/store-policy review. Passing local checks is not an assertion that these external release steps have happened.

## Android startup regression guard

Expo SDK 58 enables R8 full optimization. The WorkManager 2.9.1 dependency introduced by react-native-maps 1.29.11 uses Room classes and input mergers created through reflection. Without explicit constructor keep rules, release APKs can crash in AndroidX Startup before React starts (`Failed to create an instance of class androidx.work.impl.WorkDatabase.canonicalName`). The app uses `expo-build-properties` to preserve only the required Room database and input merger constructors while keeping release minification enabled. See the [upstream report](https://github.com/react-native-maps/react-native-maps/issues/6044) and [Android R8 full-mode guidance](https://developer.android.com/topic/performance/app-optimization/full-mode).

The Android APK workflow installs and cold-starts the actual minified APK on an API 35 emulator before uploading or publishing it. `node scripts/smoke-android.cjs artifacts/real-estate.apk` requires a live process, the rendered entry UI, and process survival after rendering. It accepts the configured offline catalog or connected welcome screen. The default device is `emulator-5554`; `ANDROID_SERIAL` and `ADB_PATH` can target a specific test device. The check installs over the existing preview app and force-stops that app before launch; it does not clear application data.

The native startup gate also covers Android's disabled-animation setting. An entering animation on the complete welcome hero left essential content invisible on an API35 emulator with animations disabled. Essential welcome and catalog content now use ordinary Views; button, navigation and image motion remain. Pull requests build and boot the candidate source with R8 enabled on the emulator architecture, so native regressions are caught before merging; universal release APKs are also checked with animations disabled. Failed CI emulator runs retain screen XML, a screenshot, scoped process logs and exit information for diagnosis.
