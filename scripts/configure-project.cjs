#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const get = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : "");
const id = get("--project-id");
const owner = get("--owner");
const asc = get("--asc-app-id");
if (
  !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
    id || "",
  )
) {
  console.error(
    "Pass --project-id followed by the real project UUID from your Expo dashboard.",
  );
  process.exit(1);
}
if (owner && !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(owner)) {
  console.error("Use your actual Expo username or organization name.");
  process.exit(1);
}
if (asc && !/^\d+$/.test(asc)) {
  console.error(
    "--asc-app-id is the numeric Apple ID from App Store Connect, not the bundle identifier.",
  );
  process.exit(1);
}
const file = path.join(root, "project.settings.json");
const old = JSON.parse(fs.readFileSync(file));
fs.writeFileSync(
  file,
  JSON.stringify(
    {
      ...old,
      projectId: id,
      ...(owner ? { owner } : {}),
      ...(asc ? { ascAppId: asc } : {}),
    },
    null,
    2,
  ) + "\n",
);
if (asc) {
  const f = path.join(root, "eas.json");
  const eas = JSON.parse(fs.readFileSync(f));
  eas.submit.production.ios.ascAppId = asc;
  fs.writeFileSync(f, JSON.stringify(eas, null, 2) + "\n");
}
console.log(
  "Expo project linked locally. The build profiles are ready for your Firebase client files.",
);
