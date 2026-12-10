const fs = require("node:fs");
const settings = require("./project.settings.json");
module.exports = ({ config }) => {
  const id = process.env.EAS_PROJECT_ID || settings.projectId;
  const owner = process.env.EXPO_OWNER || settings.owner;
  const google =
    process.env.GOOGLE_SERVICES_JSON || "./credentials/google-services.json";
  const plist =
    process.env.GOOGLE_SERVICE_INFO_PLIST ||
    "./credentials/GoogleService-Info.plist";
  const hasGoogle = fs.existsSync(google);
  const hasPlist = fs.existsSync(plist);
  return {
    ...config,
    name: "Aux One Portal",
    slug: "auxone-portal",
    version: config.version,
    runtimeVersion:
      config.version +
      (process.env.AUXONE_VARIANT === "preview" ? "-preview" : "-store"),
    updates: id
      ? {
          url: `https://u.expo.dev/${id}`,
          checkAutomatically: "ON_LOAD",
          fallbackToCacheTimeout: 0,
        }
      : { enabled: false },
    scheme: "auxoneportal",
    orientation: "default",
    userInterfaceStyle: "light",
    icon: "./assets/icon-1024.png",
    ...(owner ? { owner } : {}),
    ios: {
      ...config.ios,
      bundleIdentifier: settings.iosBundle,
      buildNumber: settings.iosBuildNumber,
      supportsTablet: true,
      ...(hasPlist ? { googleServicesFile: plist } : {}),
      infoPlist: {
        NSLocationWhenInUseUsageDescription:
          "Record your site location only when you tap check in or check out.",
        NSCameraUsageDescription:
          "Scan your company connection code or attach a ticket photo.",
        NSPhotoLibraryUsageDescription:
          "Choose an image to attach to a support ticket.",
        UIBackgroundModes: ["remote-notification"],
        ITSAppUsesNonExemptEncryption: false,
      },
      privacyManifests: {
        NSPrivacyAccessedAPITypes: [
          {
            NSPrivacyAccessedAPIType:
              "NSPrivacyAccessedAPICategoryUserDefaults",
            NSPrivacyAccessedAPITypeReasons: ["CA92.1"],
          },
          {
            NSPrivacyAccessedAPIType:
              "NSPrivacyAccessedAPICategoryFileTimestamp",
            NSPrivacyAccessedAPITypeReasons: ["C617.1"],
          },
          {
            NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryDiskSpace",
            NSPrivacyAccessedAPITypeReasons: ["E174.1"],
          },
        ],
      },
    },
    android: {
      ...config.android,
      package:
        process.env.AUXONE_VARIANT === "preview"
          ? settings.androidPreviewPackage
          : settings.androidPackage,
      versionCode: settings.androidVersionCode,
      ...(hasGoogle ? { googleServicesFile: google } : {}),
      adaptiveIcon: {
        foregroundImage: "./assets/android-icon-foreground.png",
        backgroundColor: "#000000",
      },
      blockedPermissions: [
        "com.google.android.gms.permission.AD_ID",
        "android.permission.ACCESS_ADSERVICES_AD_ID",
        "android.permission.ACCESS_ADSERVICES_ATTRIBUTION",
        "android.permission.RECORD_AUDIO",
        "android.permission.ACCESS_BACKGROUND_LOCATION",
      ],
      permissions: [
        "android.permission.POST_NOTIFICATIONS",
        "android.permission.ACCESS_COARSE_LOCATION",
        "android.permission.ACCESS_FINE_LOCATION",
        "android.permission.CAMERA",
      ],
    },
    web: {
      bundler: "metro",
      output: "single",
      favicon: "./assets/icon-1024.png",
    },
    plugins: [
      "expo-router",
      "expo-font",
      [
        "expo-camera",
        {
          cameraPermission: "Scan your company workspace connection code.",
          recordAudioAndroid: false,
          microphonePermission: false,
          barcodeScannerEnabled: true,
        },
      ],
      ["expo-secure-store", { faceIDPermission: false }],
      [
        "expo-splash-screen",
        {
          image: "./assets/icon-1024.png",
          imageWidth: 112,
          backgroundColor: "#F5F6FA",
        },
      ],
      [
        "expo-location",
        {
          locationWhenInUsePermission:
            "Record your site location only when you tap check in or check out.",
          locationAlwaysPermission: false,
          locationAlwaysAndWhenInUsePermission: false,
          motionUsagePermission: false,
          isAndroidBackgroundLocationEnabled: false,
        },
      ],
      [
        "expo-image-picker",
        {
          photosPermission: "Choose a photo to attach to your support ticket.",
          cameraPermission: "Take a photo for your support ticket.",
          microphonePermission: false,
        },
      ],
      [
        "expo-notifications",
        {
          icon: "./assets/notification-icon.png",
          color: "#B48A05",
          defaultChannel: "auxone_alerts_v2",
          enableBackgroundRemoteNotifications: true,
        },
      ],
      "@react-native-firebase/app",
      "@react-native-firebase/messaging",
      [
        "@react-native-firebase/analytics",
        { ios: { withoutAdIdSupport: true } },
      ],
      [
        "expo-build-properties",
        {
          // RNFirebase 27 uses Firebase Apple SDK 13 through Swift Package
          // Manager. That integration requires dynamic frameworks.
          ios: { useFrameworks: "dynamic", deploymentTarget: "16.4" },
          android: {
            minSdkVersion: 24,
            targetSdkVersion: 36,
            compileSdkVersion: 37,
          },
        },
      ],
      "./plugins/with-auxone-notification-icon.cjs",
    ],
    extra: {
      ...config.extra,
      portalUrl: "",
      ...(id ? { eas: { projectId: id } } : {}),
    },
  };
};
