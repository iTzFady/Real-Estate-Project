const { validatePublicApiUrl } = require("../../scripts/release-config.cjs");
module.exports = ({ config }) => {
  const variant = process.env.APP_VARIANT || "development";
  const release = variant === "preview" || variant === "production";
  const demo = process.env.EXPO_PUBLIC_DEMO_MODE === "true";
  if (demo && variant !== "preview" && variant !== "development")
    throw new Error("Demo mode cannot be enabled in a production build");
  if (release && !demo) validatePublicApiUrl(process.env.EXPO_PUBLIC_API_URL);
  const projectId = process.env.EAS_PROJECT_ID || config.extra?.eas?.projectId;
  const mapsKey = process.env.GOOGLE_MAPS_API_KEY;
  const versionCode = Number(process.env.ANDROID_VERSION_CODE || 1);
  if (!Number.isInteger(versionCode) || versionCode < 1 || versionCode > 2100000000)
    throw new Error("Invalid ANDROID_VERSION_CODE");
  return {
    ...config,
    name: "Real Estate",
    android: {
      ...config.android,
      package: `com.faaady.realestateapp${variant === "preview" ? ".preview" : ""}`,
      versionCode,
    },
    ios: {
      ...config.ios,
      bundleIdentifier: `com.faaady.realestateapp${variant === "preview" ? ".preview" : ""}`,
    },
    plugins: [
      ...config.plugins,
      [
        "expo-build-properties",
        {
          android: {
            // WorkManager 2.9.1 (via maps) reflects on these constructors.
            // AGP 9's R8 full mode removes them without explicit member rules.
            extraProguardRules:
              "-keep class * extends androidx.room.RoomDatabase { <init>(); }\n" +
              "-keep class * extends androidx.work.InputMerger { <init>(); }",
          },
        },
      ],
      ...(process.env.ANDROID_SIGNING_ENABLED === "true" ? ["./plugins/withReleaseSigning.cjs"] : []),
      "expo-secure-store",
      [
        "expo-location",
        { locationWhenInUsePermission: "Find property listings near your current location." },
      ],
      [
        "expo-image-picker",
        {
          photosPermission: "Choose a photo for your property listing.",
          cameraPermission: false,
          microphonePermission: false,
        },
      ],
      ...(mapsKey ? [["react-native-maps", { androidGoogleMapsApiKey: mapsKey }]] : []),
    ],
    extra: {
      ...config.extra,
      androidMapsEnabled: !!mapsKey,
      ...(projectId ? { eas: { projectId } } : {}),
    },
  };
};
