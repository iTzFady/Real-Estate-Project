# Real Estate for Android

The production APK and Play bundle use the application's permanent signing identity. Download `real-estate.apk` for direct installation. `real-estate.aab` is intended for a future Google Play submission; publishing this GitHub release does not submit an app to a store. `SHA256SUMS` verifies download integrity; `build.json` records source revision, application ID, version, mode and the public certificate fingerprint.

## Release identity

Production uses `com.faaady.realestateapp`. Earlier test-signed builds use the separate `com.faaady.realestateapp.preview` application ID. Production installs alongside that preview; it cannot update a package signed with the public test key. No preview data is automatically deleted or copied into production.

Native prebuild adds a release-only signing configuration that reads credentials from environment variables. It does not write passwords into the generated Gradle file. Publication requires APK and bundle signatures matching the pinned production certificate, the correct application ID/version and successful emulator startup with Android animations disabled.

## Owner setup

Run `node scripts/setup-android-signing.cjs` on the owner machine with Java/keytool and authenticated GitHub CLI. Configure a `production` GitHub environment restricted to the default branch first. The setup generates an RSA4096 PKCS12 identity, records it privately under `~/.local/share/real-estate/android-signing`, verifies an encrypted recovery round-trip, and sets these environment secrets:

- `ANDROID_RELEASE_KEYSTORE_B64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_PASSWORD`

The public variable `ANDROID_RELEASE_CERT_SHA256` pins the expected identity. Setup refuses to overwrite an existing different or unidentifiable remote identity. Re-running with the matching key repairs incomplete setup without rotating the identity.

Keep `release-signing.backup.enc` in private off-machine backup storage and its `recovery-key` separately in a password manager. Both are required for recovery. Do not commit or upload the credentials directory, raw keystore, passwords or recovery key to a public artifact. Losing the signing key prevents updates to the installed application; a public APK contains no recoverable private key.

## Delivery

Run **Android production release** from the default branch, initially in `hosted` mode for the configured public guest service. `accounts` mode requires a separately configured permanent-account API (`PRODUCTION_API_URL`), verified email delivery and operator launch policies. The workflow requires production signing secrets and produces APK/AAB artifacts without EAS or a paid build service.

After a verified production release, set repository variables `ENABLE_ANDROID_PRODUCTION=true` and `PUBLISH_ANDROID_PRODUCTION=true` to build/publish after successful default-branch verification. Set `ANDROID_RELEASE_MODE=hosted` or `accounts` deliberately. Disable `PUBLISH_PREVIEW_RELEASE` so test-signed QA builds do not replace the public production download. Preview and iOS simulator artifacts remain useful for development.

The permanent production version code follows this workflow's run number. Use one authoritative production release channel; coordinate version codes explicitly before switching to another build system. Keep the original signing identity for future updates.
