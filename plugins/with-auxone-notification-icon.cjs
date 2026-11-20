const {
  withDangerousMod,
  withAndroidManifest,
  AndroidConfig,
} = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

module.exports = (config) => {
  config = withDangerousMod(config, [
    "android",
    async (mod) => {
      const drawable = path.join(
        mod.modRequest.platformProjectRoot,
        "app/src/main/res/drawable",
      );
      fs.mkdirSync(drawable, { recursive: true });
      fs.copyFileSync(
        path.join(__dirname, "ic_stat_auxone.xml"),
        path.join(drawable, "ic_stat_auxone.xml"),
      );
      return mod;
    },
  ]);

  config = withAndroidManifest(config, (mod) => {
    AndroidConfig.Manifest.ensureToolsAvailable(mod.modResults);
    const mainApplication =
      AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      mainApplication,
      "com.google.firebase.messaging.default_notification_channel_id",
      "auxone_alerts_v2",
      "value",
    );
    const idx = AndroidConfig.Manifest.findMetaDataItem(
      mainApplication,
      "com.google.firebase.messaging.default_notification_channel_id",
    );
    if (idx >= 0 && mainApplication["meta-data"]?.[idx]?.$) {
      mainApplication["meta-data"][idx].$["tools:replace"] = "android:value";
    }
    return mod;
  });

  return config;
};
