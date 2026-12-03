# Try Real Estate

## Web

Open the application’s web address, choose **Open web app**, then **Explore properties**, or sign in when using an account-based installation. Guest access opens a private temporary workspace with preloaded sample records; it does not require a password. Guest changes stay within that workspace and expire after two hours.

Browse a property, send an inquiry as buyer, switch to its agency owner and follow up the lead. Agency users can create/edit draft listings, upload photos, publish/withdraw/close properties and view private activity. The agency reviewer can approve/suspend agencies inside the same guest workspace. Account-based installations use ordinary permissions and persistent records. See [deployment.md](deployment.md) for hosting and account setup.

## Android

1. Use **Download Android APK** on the landing page or open the repository’s **Releases** page. The latest public Android release includes `real-estate.apk` and `SHA256SUMS`. If public publishing is disabled, use **Actions → Android app APK** and download the latest successful artifact.
2. Unzip the artifact if necessary. Verify its SHA256 checksum against `SHA256SUMS`.
3. Open `real-estate.apk` on an Android phone and allow installation from this trusted download source if asked.
4. Open **Real Estate**. A connected build uses the configured API. A build made without an API URL opens an offline read-only catalog.

The GitHub APK is a standalone test-signed app; it does not need Expo Go or a development server. Actions downloads may require GitHub sign-in; public Release asset downloads do not. A signing-key change may require uninstalling an older build and clearing its local data. `.aab` files are store bundles, not sideloadable APKs.

## iOS simulator

Download **Actions → iOS simulator app → Artifacts** and unzip `real-estate-ios-simulator.zip`. On an Apple Silicon Mac with Xcode, open and boot an iPhone simulator, then drag the extracted `.app` into it or run:

```bash
xcrun simctl install booted /absolute/path/to/RealEstate.app
```

The unsigned ARM64 simulator app does not install on a physical iPhone. For an iPhone, use a TestFlight invitation after Apple signing/submission setup. A downloaded store IPA by itself is not an installation invitation. Android APKs do not install on iOS.

## Report an issue

Include device/browser, app build or web revision, role, steps and the visible error. Do not include saved tokens, passwords, provider keys or customer data. When a guest workspace expires, start a new session to continue.
