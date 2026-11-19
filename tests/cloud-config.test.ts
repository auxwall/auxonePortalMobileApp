import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  mkdirSync,
  copyFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
const projectId = "11111111-2222-4333-8444-555555555555";
const source = path.resolve(__dirname, "..");
function fixture(run: (root: string) => void) {
  const root = mkdtempSync(path.join(tmpdir(), "auxone-cloud-config-"));
  try {
    mkdirSync(path.join(root, "scripts"));
    for (const name of ["configure-project.cjs", "check-cloud-config.cjs"])
      copyFileSync(
        path.join(source, "scripts", name),
        path.join(root, "scripts", name),
      );
    writeFileSync(
      path.join(root, "project.settings.json"),
      JSON.stringify({
        owner: "",
        projectId: "",
        ascAppId: "",
        portalUrl: "https://company.example.invalid/portal/",
        androidPackage: "ae.auxone.portal",
        iosBundle: "ae.auxone.portal",
      }),
    );
    writeFileSync(
      path.join(root, "eas.json"),
      JSON.stringify({ submit: { production: { ios: {} } } }),
    );
    run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
function cloud(root: string, env: Partial<NodeJS.ProcessEnv> = {}) {
  return spawnSync(
    process.execPath,
    [path.join(root, "scripts/check-cloud-config.cjs")],
    {
      cwd: root,
      env: {
        ...process.env,
        EAS_BUILD: "true",
        EAS_PROJECT_ID: projectId,
        GOOGLE_SERVICES_JSON: path.join(root, "android.json"),
        GOOGLE_SERVICE_INFO_PLIST: path.join(root, "ios.plist"),
        ...env,
      },
      encoding: "utf8",
    },
  );
}
test("project setup requires an actual UUID and leaves native identifiers unchanged", () =>
  fixture((root) => {
    const bad = spawnSync(
      process.execPath,
      [
        path.join(root, "scripts/configure-project.cjs"),
        "--project-id",
        "missing",
      ],
      { encoding: "utf8" },
    );
    assert.notEqual(bad.status, 0);
    const good = spawnSync(
      process.execPath,
      [
        path.join(root, "scripts/configure-project.cjs"),
        "--project-id",
        projectId,
        "--owner",
        "example-owner",
        "--asc-app-id",
        "1234567890",
      ],
      { encoding: "utf8" },
    );
    assert.equal(good.status, 0, good.stderr);
    assert.deepEqual(
      JSON.parse(
        readFileSync(path.join(root, "project.settings.json"), "utf8"),
      ),
      {
        owner: "example-owner",
        projectId,
        ascAppId: "1234567890",
        portalUrl: "https://company.example.invalid/portal/",
        androidPackage: "ae.auxone.portal",
        iosBundle: "ae.auxone.portal",
      },
    );
    assert.equal(
      JSON.parse(readFileSync(path.join(root, "eas.json"), "utf8")).submit
        .production.ios.ascAppId,
      "1234567890",
    );
  }));
test("cloud build refuses synthetic preview mode", () =>
  fixture((root) => {
    const r = cloud(root, { EXPO_PUBLIC_DEMO: "1" });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /demo|synthetic/i);
  }));
test("cloud build refuses an unlinked Expo project", () =>
  fixture((root) => {
    const r = cloud(root, { EAS_PROJECT_ID: "" });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /project UUID/);
  }));
test("Android cloud build requires a Firebase client file", () =>
  fixture((root) => {
    const r = cloud(root, { EAS_BUILD_PLATFORM: "android" });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /GOOGLE_SERVICES_JSON/);
  }));
test("Firebase Admin private keys are rejected as Android client configuration", () =>
  fixture((root) => {
    writeFileSync(
      path.join(root, "android.json"),
      JSON.stringify({ type: "service_account" }),
    );
    const r = cloud(root, { EAS_BUILD_PLATFORM: "android" });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /service-account/);
  }));
test("debug-only Firebase Android registration cannot be published under the production ID", () =>
  fixture((root) => {
    writeFileSync(
      path.join(root, "android.json"),
      JSON.stringify({
        project_info: { project_id: "synthetic" },
        client: [
          {
            client_info: {
              android_client_info: { package_name: "ae.auxone.portal.debug" },
            },
          },
        ],
      }),
    );
    const r = cloud(root, { EAS_BUILD_PLATFORM: "android" });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /androidPackage/);
  }));
test("matching Android Firebase client configuration passes cloud preflight", () =>
  fixture((root) => {
    writeFileSync(
      path.join(root, "android.json"),
      JSON.stringify({
        project_info: { project_id: "synthetic" },
        client: [
          {
            client_info: {
              android_client_info: { package_name: "ae.auxone.portal" },
            },
          },
        ],
      }),
    );
    const r = cloud(root, { EAS_BUILD_PLATFORM: "android" });
    assert.equal(r.status, 0, r.stderr);
  }));
test("iOS cloud preflight checks the complete client bundle identifier", () =>
  fixture((root) => {
    writeFileSync(
      path.join(root, "ios.plist"),
      "<plist><dict><key>BUNDLE_ID</key><string>ae.auxone.portal.debug</string><key>GOOGLE_APP_ID</key><string>synthetic</string></dict></plist>",
    );
    assert.notEqual(cloud(root, { EAS_BUILD_PLATFORM: "ios" }).status, 0);
    writeFileSync(
      path.join(root, "ios.plist"),
      "<plist><dict><key>BUNDLE_ID</key><string>ae.auxone.portal</string><key>GOOGLE_APP_ID</key><string>synthetic</string></dict></plist>",
    );
    const r = cloud(root, { EAS_BUILD_PLATFORM: "ios" });
    assert.equal(r.status, 0, r.stderr);
  }));
