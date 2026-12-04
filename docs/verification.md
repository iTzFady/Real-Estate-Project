# Verification and remaining release steps

Current public deployment: `51eb4b68d1cb2b56ce77cc2e77caf343de35ade2`. The web release record and API health endpoint both report this revision. Production Chromium verification passed the landing-to-web navigation, guest session, filtered property search, inquiry submission, agency inbox, and sign-out/session cleanup with no browser or HTTP errors. CORS preflights allow the production origin and the explicitly configured preview origin; unrelated origins receive no allow-origin header.

Android release `android-47208711928` is public and marked Latest, with `real-estate.apk` and `SHA256SUMS`. GitHub reports the same APK SHA-256 as the build checksum. The APK uses the documented test signing key. Automatic web/API delivery still requires the deployment environment secret `VERCEL_TOKEN` and repository variable `ENABLE_AUTO_DEPLOY=true`.

The sections below are a chronological verification history. Earlier connectivity and setup blockers have been resolved where superseded by the current results above.

## Connected API and Android delivery

After Atlas network access was corrected, the public API returned200. A real hosted smoke test passed all five guest roles, six listings, an owner role switch, an actual Cloudinary photo upload and session/file cleanup. Android public publishing now creates a normal release marked Latest, with APK and checksum assets; reruns also promote an existing prerelease. The landing uses the stable GitHub APK download URL and keeps its web link at `/welcome`. Local checks pass165 tests and three browser scenarios, including platform-link assertions.


## Connected deployment diagnosis

Production startup initially failed because `CLIENT_URL` was malformed. It was replaced with the known public web origin without exposing other production secrets. Startup diagnostics now identify controlled stages and identifier-only codes, and malformed origin errors name the field without echoing its value. The deployed API advances to database connection, where Atlas reports `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR`. Atlas network/cluster settings require owner verification; no TLS checks or deployment readiness gates were weakened. Node is pinned to22.x to match CI.

The landing explicitly links to the web application at `/welcome` and distinguishes Android APK builds from iOS Simulator builds. Local checks pass165 tests and all three browser scenarios. Connected production smoke verification remains pending database connectivity.


## Product landing page

The root check passes163 tests (134 API +29 tooling), and all three committed browser tests pass. The new public landing remains at `/` after deployment; `/welcome` and other application routes use a preserved Expo shell. Packaging tests verify repeated preparation and a fresh Expo export both keep the correct shell. Browser checks cover the landing entry into the actual guest flow, remote photos,320/390/768/1024/1440 layouts, mobile dialog navigation/Escape focus return, FAQ disclosure and reduced motion. Standalone Chromium checks also confirmed local image/font loads and a clean console/network. The standalone landing was then published to [Vercel](https://real-estate-teal-eight.vercel.app) and verified in Chromium at390/1440 with successful HTML/CSS/font requests and working FAQ disclosure. The first publish attempt inherited the ancestor API configuration; explicit `--local-config` fixed it and is now required by the delivery helper and manual commands. Connected API/Cloudinary deployment remains an owner setup step.


## Free hosting migration

The default delivery path now targets Vercel Hobby (separate API/web projects), Atlas Free and Cloudinary Free. See [setup](deployment.md). New tests cover real cold serverless startup, shared/retryable initialization, maintenance authorization, remote upload/deletion/reservation recovery and Vercel publication ordering. The updated local root check passes162 tests (134 API +28 tooling), and both committed Chromium tests pass separately (complete guest workflow and actual remote-photo rendering with a mocked image host). API-only dependency installation, cold function startup and Vercel configuration property checks passed. Provider requests are mocked locally; actual Vercel/Cloudinary deployment still requires owner account setup. Earlier Render/Netlify evidence below is historical and does not describe the default workflow.


## Native portability regression

The first actual iOS GitHub run exposed a macOS module-resolution collision between the `ListingFields.jsx` component and the `listingFields.js` helper. Linux lint/bundling had passed, but macOS selected the helper when resolving the component name without an extension. The helper is now `listingFormData.js`; a new repository scan first reproduced the collision, then passed after the rename. The full local check now passes145 tests (124 API +21 tooling), with the browser workflow separately verified. The corrected [iOS simulator workflow passed](https://github.com/iTzFady/Real-Estate-Project/actions/runs/46987510079), producing its native ARM64 app artifact; no lint suppression or test skip is used.


## GitHub verification

[Verify application passed on GitHub](https://github.com/iTzFady/Real-Estate-Project/actions/runs/46984252018) for the implementation revision, including Node22 install, lint,144 tests, Android/iOS JavaScript exports, the committed Chromium guest workflow and dependency audit. The application is presented as Real Estate: `/welcome`, property-focused copy, compact account/workspace controls and normal app/build names. Browser assertions verify no portfolio/demo branding appears in product screens. Native store signing and actual hosted deployment still require the documented provider setup.


## Application completion verification

The final root check passes145 tests (124 API/account/catalog/showcase +21 tooling), zero skipped, and the committed browser walkthrough passes separately. The connected fictional showcase adds22 HTTP/database regression cases for five identities, temporary expiry/revocation, real/demo and cross-visitor isolation, non-admin reviewer permissions, normalized account-mail blocking, sample-country boundaries, listing/upload/mutation budgets, session capacity/rate limits, concurrent starts and scoped record/file cleanup. Eight deployment helper tests cover exact revisions, provider failures, separate signed-build API origins, Netlify promotion and a temporary-session/photo-write smoke gate. Two local launcher tests cover connected flags and explicit LAN/secret configuration. An additional account test proves showcase-only cannot send already-queued ordinary account mail. The rate-limit test freezes its clock and explicitly checks next-hour renewal, avoiding a false failure observed at the actual hour rollover.

One initial default-branch browser run exposed a synchronization race in the test: it accepted the previous workspace URL before the asynchronous role switch finished. The helper now waits for the exact destination and visible selected role before continuing; no timeout increase or retries mask the problem.

The committed [Chromium application test](../e2e/application.spec.cjs) passed against the actual API and a temporary MongoDB replica set. It checks the start action at320/768/1440, five roles, inquiry/lead note, second-visitor isolation, scoped agency approval, owner/agent differences, reset and end, with no unexpected API failures or browser console warnings/errors. It now runs in CI; earlier temporary-script-only browser limitations below describe previous passes. Screenshots in docs/images are actual renders of fictional fixtures.

The deployable Docker image passed a separate Node22/nonroot smoke: custom PORT health/revision, five-role session, versioned multipart photo write, service restart with the same valid session, then fixture/file cleanup. No existing user containers or real database were changed. Web and Android/iOS JS exports and the refreshed test-signed Android preview are local evidence; The [GitHub Android APK build](https://github.com/iTzFady/Real-Estate-Project/actions/runs/46986654332) and iOS simulator build also passed. EAS signing and Render/Netlify hosting remain account setup checks.

[Deployment setup](deployment.md) gives the exact one-time accounts/variables/secrets. No email provider or real-brokerage legal setup is needed for the fictional showcase; ordinary real mode keeps its separate requirements.


## Earlier marketplace verification — 2026-12-02

The multi-agency release adds38 isolated MongoDB/HTTP regression tests and5 account tests. Root `npm run check` passes111 tests total (101 API +10 tooling), zero skipped, with zero mobile lint warnings. Tenant/security tests cover approval/suspension, current membership, cross-agency denial, concurrent revocation/publication, stale edits, inquiry deduplication/privacy, malicious fields, currency/rent/calendar validation, photo limits/removal/failed-upload cleanup, transactional audit rollback, complete activity preservation and enabled-country visibility/inquiry gates.

Reproduced and fixed during this pass: February31 normalized intoMarch; disabled-country listings still accepting inquiries by old ID;200-event lead history locking future edits; hoisted Expo CLI unable to resolve its workspace router; account email fragments failing to update an already-open account screen. Red tests/runtime failures were observed before fixes; assertions were retained. Optimistic conflicts/lifecycle errors use409 consistently.

Actual isolated API/database browser tests passed buyer and staff flows: listing filters/pagination, inquiry/own inbox, pending agency registration, platform approval, staff add/remove, rental draft/upload/publish/close, photo removal and lazy full-history20+1 pagination. At320/768/1440 there was no settled layout overflow and no browser warnings/errors. Account browser tests passed forgotten-password → queued fake-provider email → fragment reset form → new-password login, plus email verification. Tokens are never logged by those harnesses. Browser scripts/logs are temporary local evidence, not CI browser gates.

Account unit/integration tests verify single use, purpose binding, explicit expiry and global reset revocation. Independent fake-provider checks also confirmed outbox encryption, hash-only redemption storage and simultaneous distinct reset-token invalidation. No actual customer email was sent.

Web export, Android/iOS JS export and local standalone ARM64 APK build succeeded. APK signature verified with apksigner. Local native build used cached Gradle9.5/JDK17 (the generated CI workflow uses its own pinned toolchain); the corrected SDK environment points both SDK variables to the same installed SDK. A local initial SDK-path conflict was corrected without changing application code. Dependency audit reports zero known vulnerabilities at verification time.

The refreshed APK is an offline legacy-catalog demo; connect a staging API to exercise agency workflows. No physical-device/emulator session, production deployment, signed store build, real email deliverability, backup restore, country-law approval or production load test is claimed. Privacy/export/erasure/retention and launch-country/operator configuration remain explicit gates in [launch-checklist.md](launch-checklist.md).


## Current result

The monorepo and follow-up release/UI/performance work are covered by **58 API/database tests and 9 tooling/demo/session tests (67 total)**, with no skipped scenarios. Lint permits zero warnings. The API tests use an isolated real MongoDB replica set; they never modify the configured production database.

The release pass upgrades Expo to SDK 58 and aligns React/React Native/native modules. The root dependency audit reports **zero known advisories** after removing the old native dependency graph and aligning the fingerprint minimatch dependency. This replaces the earlier SDK 54 audit findings. Audit checks are now blocking in CI at high severity. A fresh December 2 audit also caught the newly published Windows `cross-spawn` advisory; the lockfile now uses the patched 7.1.2 release. See the [upstream advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m).

Verified checks:

- Root lint and all automated tests.
- Production startup/HTTPS origin/proxy/secret validation and release URL validation.
- Shared login throttling, per-token revocation, unique sign-ins and safe malformed-body errors.
- Token identity/persistence races, including newer-session protection and failed concurrent saves.
- Summary/compact API representations, child-independent payload budgets, filtering and pagination while retaining legacy representations.
- Read-only demo isolation: no real HTTP fallback, no administrator role, no writes, and no stored live token hydration.
- API container image build and production Compose configuration parsing.
- Native Android project generation, preview ID/configuration and bundled native map fallback.
- Web SPA export and browser checks at 320/768/1440 px, search, property/project details, related units, logout/reentry, reduced motion and no unexpected browser errors/warnings.

Browser demo checks made **zero API network requests**. The demo does not depend on backend connectivity. Native APK and container verification results are recorded below.

## Live browser verification

The final connected-browser check used the real API and an isolated MongoDB replica set: registration returned 201; sign-in/profile/catalog reads returned 200; server-side search found a property beyond page one; compact property detail worked at 320 px; the paginated project selector filled inherited developer/zone labels; server logout returned 204. No unexpected console errors/warnings were recorded.

This check reproduced and corrected a URL fallback using bitwise `|` instead of logical `||`, which had directed requests to the web host. The client lint configuration now rejects bitwise operators; the guard was observed failing on the bug before the correction. Generated native/bundle output stays globally excluded from source linting.

## Measured performance

The project-card response shrank **383,141 → 3,781 bytes (99.01%)** on the fixed 300-unit fixture. Recorded localhost median was 36.915 → 7.459 ms. Developer-card payload fell 98.34%. See [performance evidence](performance.md) and the committed raw samples. No production p95 or device FPS claim is made.

## Bugs reproduced before fixes

The first regression run had 24 failures in 28 scenarios, including concurrent unit creation/project deletion leaving an orphan. Later red tests reproduced legacy orphan repair failures, image-only updates, uppercase reference conflicts, and unbounded child responses. New release tests reproduced missing throttling, missing revocation, broad CORS headers and reflected malformed JSON. These paths now pass.

Browser verification also found a toast overflowing narrow screens, and review found an offline overlay blocking the demo plus stale authentication responses clearing newer sessions. Both behavior and regression coverage were corrected. Independent follow-up review found no remaining release blocker in the changed session/read/workflow configuration; its concurrent-save rollback observation is also covered.

## Limits and operator work

- This is still a project-based sale catalog, not a booking, rental, payment, contract or ownership-verification system. No country-specific transaction rules are asserted.
- Existing data requires the read-only audit and operator-confirmed repairs; historical currency/email/reference correctness cannot be inferred from code.
- A production backend, DNS/TLS deployment, real credentials, backups, monitoring, native-device testing and store-policy/privacy requirements have not been provisioned by repository edits.
- Preview builds use test signing and a separate app ID. Production builds need the actual Expo project and production keystore; no store submission/publication is performed automatically.
- Password recovery/email verification, account lifecycle/retention tooling, a domain write audit trail and tenant isolation are not implemented. Web token storage remains JavaScript-accessible; a cookie/CSRF redesign needs an explicit web deployment contract.
- Native map/image/location permission behavior still needs real-device testing. Nearby shows the first 20 results for its radius. Admin reference selectors now use the same paginated server search as the catalog.
- Name/title substring searches can scan large collections. Compact payloads and query bounds improve the current workload, but production-volume load tests and field measurements are still needed.
- Upload validation checks MIME/leading signatures and size, not full image decoding or malware scanning. Public assets remain retained after record removal/replacement; storage cleanup and backup/restore testing are operational tasks.
- Database and file storage do not share one atomic commit. Process termination can leave unreferenced uploaded files, which should be included in retention review.

These are practical release limits. “Production ready” requires the configured service and device/operational checks to pass in your environment, not just local source verification. See [release instructions](release.md).

## Earlier local build checks

The nonroot API container was started against an isolated replica set and verified: readiness returned 200, protected catalog access without credentials returned 401, and the container user was `node`. The container was stopped and its disposable database removed afterward.

The clean root lockfile install and Expo Doctor **20/20** checks passed. Android and iOS JavaScript/asset exports passed on SDK 58. The preview APK also compiled successfully using the available cached Gradle 9.5 toolchain; the GitHub workflow uses the SDK-generated Gradle wrapper 9.4.1.

The refreshed local artifact is `artifacts/real-estate-arm64.apk`, with checksum in `artifacts/real-estate-arm64.apk.sha256`. APK signature verification passed. Manifest inspection confirms the separate preview package `com.faaady.realestateapp.preview`, display name Real Estate, minimum Android API 24, and ARM64 native libraries. It uses a test signing certificate and bundles JavaScript; it is a standalone read-only demo, not a production-signed store release. The final incremental native rebuild also passed after the dependency patch, client logging cleanup and API URL fallback correction. Physical-device runtime verification remains to be performed. The successful GitHub native runs are linked above.

## Production hardening verification — 2026-12-04 UTC

- Source `fe01e1f5a298ff7153423d8722f1bbe971d5b5a3` deployed to both public Vercel projects; `/health` and `/release.json` matched. Hosted Chromium verified landing Android/iOS links, `/app`, Secure/HttpOnly/SameSite-Lax cookie metadata, no localStorage bearer credential, reload, owner/buyer switching, sign-out revocation and branded missing-route recovery. Expected request cancellations during navigation were excluded from transport-failure assertions.
- The application CI passed 149 API tests, tooling/lint, Android/iOS JavaScript exports, seven browser workflows and the high-severity dependency audit. Independent review identified and resolved cookie reauthentication/transport and database recovery fidelity/concurrency defects.
- The original permanent Android run [47429089701](https://github.com/iTzFady/Real-Estate-Project/actions/runs/47429089701) successfully verified the signed APK/AAB, canonical package, version9, certificate pin and four architectures, then passed API35 startup. Its initial publisher failed because the runner CLI disallows combined `--slurp` and `--jq`. Release-history parsing now uses compatible pagination with JavaScript validation; focused tests and an actual authenticated CLI history read passed. The protected publication-recovery workflow rechecks original artifacts before release; a failed initial publisher is not represented as a successful full pipeline.
- The current iOS simulator source `fe01e1f` compiled successfully in [run47429061040](https://github.com/iTzFady/Real-Estate-Project/actions/runs/47429061040). This is an unsigned simulator artifact, not physical-iPhone or App Store distribution evidence.
- The hosted health workflow passed in [run47430890295](https://github.com/iTzFady/Real-Estate-Project/actions/runs/47430890295). Backups remain disabled pending a dedicated read-only Atlas credential. Real-replica-set restore tests cover consistent concurrent writes, BSON types, geospatial/unique/TTL schema compatibility, exclusive retained restore locks, wrong-key/tamper rejection and empty isolated target restrictions. Fixture recovery does not claim provider/media disaster recovery is configured.
- The first native Git web rollout revealed Vercel Hobby's single build slot: a waiting web build blocked its queued API. Cancelling web allowed API publication, followed by a successful web retry. The serial deployment fix performs a short readiness preflight, then waits on GitHub before invoking the protected web hook. SHA-scoped concurrency prevents a delayed stale CI completion from cancelling the current deployment.

### Published artifact and delivery closure

[Protected publication recovery47435983031](https://github.com/iTzFady/Real-Estate-Project/actions/runs/47435983031) passed and published [Android Release9](https://github.com/iTzFady/Real-Estate-Project/releases/tag/android-production-v9-47429089701). The canonical APK is105,839,141 bytes, SHA256 `97487c35ed3c970bda80e27a087c7f27b0ed3ae2383ebfdcfb6d9d0cfda6940d`; the AAB is72,579,266 bytes, SHA256 `35d6bf0a84b115fa80bda588d35d6edbbc2dea83d4b41ab172f2d2f3e86f5480`. GitHub asset digests match published SHA256SUMS, build.json retains original sourcefe01e1f/package/version9/certificate pin, and an anonymous stable APK download returned HTTP200.

[API-first publication47436008567](https://github.com/iTzFady/Real-Estate-Project/actions/runs/47436008567) passed on the actual single-slot Vercel account; public API/web manifests both served c176a48. A local cold-browser check later saw Chromium `ERR_NETWORK_CHANGED` while fetching the initial entry/common scripts, before React could render a recovery screen. The new static app-shell recovery is verified by blocking those initial scripts, observing the branded retry screen, restoring the network and successfully retrying. This regression fails without the shell recovery and passes with it; normal app mounting removes the fallback and its timer/observer/listener.
