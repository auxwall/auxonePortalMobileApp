#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
if (process.env.EAS_BUILD !== "true") {
  console.log("Cloud configuration is checked again on the EAS builder.");
  process.exit(0);
}
function stop(message) {
  console.error(message);
  process.exit(1);
}
if (process.env.EXPO_PUBLIC_DEMO === "1")
  stop(
    "Remove EXPO_PUBLIC_DEMO from cloud builds. Synthetic preview mode must not be published.",
  );
const root = path.resolve(__dirname, "..");
const projectId =
  process.env.EAS_PROJECT_ID ||
  require(path.join(root, "project.settings.json")).projectId;
if (
  !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
    projectId || "",
  )
)
  stop(
    "Run npm run setup:expo with your real Expo project UUID before building.",
  );
const settings = require(path.join(root, "project.settings.json"));
const androidPackage =
  process.env.AUXONE_VARIANT === "preview"
    ? settings.androidPreviewPackage
    : settings.androidPackage;
const google =
  process.env.GOOGLE_SERVICES_JSON ||
  path.join(root, "credentials/google-services.json");
const plist =
  process.env.GOOGLE_SERVICE_INFO_PLIST ||
  path.join(root, "credentials/GoogleService-Info.plist");
const platform = process.env.EAS_BUILD_PLATFORM;
if (platform === "android") {
  if (!fs.existsSync(google))
    stop(
      "Add the GOOGLE_SERVICES_JSON file variable in the selected Expo environment. Use your own Android application client config.",
    );
  let data;
  try {
    data = JSON.parse(fs.readFileSync(google));
  } catch {
    stop("Android client configuration is not valid JSON.");
  }
  if (data.type === "service_account" || data.private_key)
    stop(
      "Use google-services.json, never a Firebase service-account private key in the app.",
    );
  if (
    !data.client?.some(
      (c) =>
        c.client_info?.android_client_info?.package_name === androidPackage,
    )
  )
    stop(
      "Firebase Android client must match androidPackage in project.settings.json.",
    );
  if (!data.project_info?.project_id)
    stop("Android client configuration is missing its Firebase project.");
}
if (platform === "ios") {
  if (!fs.existsSync(plist))
    stop(
      "Add the GOOGLE_SERVICE_INFO_PLIST file variable in the selected Expo environment.",
    );
  const data = fs.readFileSync(plist, "utf8");
  if (
    data.match(
      /<key>\s*BUNDLE_ID\s*<\/key>\s*<string>([^<]+)<\/string>/,
    )?.[1] !== settings.iosBundle
  )
    stop("Firebase iOS client must match iosBundle in project.settings.json.");
  if (!data.includes("<key>GOOGLE_APP_ID</key>"))
    stop("Use the complete GoogleService-Info.plist from Firebase.");
}
console.log(
  "Cloud client configuration checked. EAS manages store signing separately.",
);
