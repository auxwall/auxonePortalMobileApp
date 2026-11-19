#!/usr/bin/env node
const { spawnSync } = require("node:child_process");
const channel = process.argv[2];
if (!["preview", "production"].includes(channel) || !process.env.npm_execpath) {
  console.error("Use npm run update:preview or npm run update:production.");
  process.exit(2);
}
const result = spawnSync(
  process.execPath,
  [
    process.env.npm_execpath,
    "exec",
    "--",
    "eas-cli@latest",
    "update",
    "--channel",
    channel,
    "--environment",
    channel,
    ...process.argv.slice(3),
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      AUXONE_VARIANT: channel === "preview" ? "preview" : "store",
    },
  },
);
process.exit(result.status ?? 1);
