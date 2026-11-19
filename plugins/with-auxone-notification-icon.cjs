const { withDangerousMod } = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");
module.exports = (config) =>
  withDangerousMod(config, [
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
