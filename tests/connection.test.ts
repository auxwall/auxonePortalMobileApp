import test from "node:test";
import assert from "node:assert/strict";
import { connectionAddress, probeWorkspace } from "../src/core/connection";
import { demoWorkspace } from "../src/core/workspace-demo";
import { PortalApi } from "../src/core/api";
import { calendarLink } from "../src/core/domain";
const id = "c".repeat(64),
  url = "https://company.example.invalid/workspace/";
const config = {
  ...demoWorkspace,
  workspace_id: id,
  portal_url: url,
  logo_url: url + "company-logo.php",
  connect_url: url + "connect.php?workspace_id=" + id,
};
const response = (w: any = config) =>
  new Response(JSON.stringify({ ok: true, workspace: w }), {
    headers: { "Content-Type": "application/json" },
  });
test("connection accepts a direct HTTPS folder or bound QR link", () => {
  assert.equal(connectionAddress(url.slice(0, -1)).url, url);
  assert.deepEqual(connectionAddress(config.connect_url), {
    url,
    expected: id,
  });
});
test("connection refuses credentials, fragments, unsafe protocols and unrelated query strings", () => {
  for (const v of [
    "http://example.invalid/",
    "https://u:p@example.invalid/",
    "https://example.invalid/#x",
    "file:///x",
    "https://example.invalid/?token=secret",
    "https://example.invalid/connect.php?workspace_id=bad",
  ])
    assert.throws(() => connectionAddress(v));
});
test("company probing sends no credentials and forbids redirects", async () => {
  await probeWorkspace(url, async (target, init) => {
    assert.equal(target, url + "workspace_api.php?action=public");
    assert.equal(init.credentials, "omit");
    assert.equal(init.redirect, "error");
    assert.equal((init.headers as any).Cookie, undefined);
    return response();
  });
});
test("company probing rejects a mismatched QR identity or backend address", async () => {
  await assert.rejects(
    probeWorkspace(
      url + "connect.php?workspace_id=" + "f".repeat(64),
      async () => response(),
    ),
    /different company/,
  );
  await assert.rejects(
    probeWorkspace(url, async () =>
      response({ ...config, portal_url: "https://other.invalid/" }),
    ),
    /compatible/,
  );
});
test("native cookie jar rejects the wrong workspace before accepting cookies", async () => {
  let saved: string | null = null;
  const api = new PortalApi(
    {
      read: async () => null,
      write: async (v) => {
        saved = v;
      },
    },
    url,
    async () =>
      new Response('{"ok":true}', {
        headers: {
          "X-Auxwall-Workspace-ID": "b".repeat(64),
          "set-cookie": "session=wrong; Secure; Path=/workspace/",
        },
      }),
    false,
    id,
  );
  await assert.rejects(api.call("api.php", "me"), /identity changed/);
  assert.equal(saved, null);
  assert.deepEqual(api.photoHeaders, {});
});
test("native requests carry the selected immutable installation identity", async () => {
  const api = new PortalApi(
    { read: async () => null, write: async () => {} },
    url,
    async (_u, init) => {
      assert.equal((init.headers as any)["X-Auxwall-Workspace"], id);
      return new Response('{"ok":true,"user":null}', {
        headers: { "X-Auxwall-Workspace-ID": id },
      });
    },
    false,
    id,
  );
  await api.me();
});
test("there is no automatic default connection to the supplier portal", () =>
  assert.throws(
    () => new PortalApi({ read: async () => null, write: async () => {} }, ""),
    /Choose a company/,
  ));
test("WordPress gateway and its company-bound QR code normalize to the same base", () => {
  const base = "https://company.example.invalid/?auxwall=portal/";
  assert.deepEqual(connectionAddress(base), { url: base, expected: "" });
  assert.deepEqual(connectionAddress(base + "connect.php?workspace_id=" + id), {
    url: base,
    expected: id,
  });
  assert.deepEqual(
    connectionAddress(
      "https://company.example.invalid/?auxwall=portal%2Fconnect.php&workspace_id=" +
        id,
    ),
    { url: base, expected: id },
  );
  for (const bad of [
    base + "api.php",
    base + "../wp-config.php",
    base + "&token=x",
    base + "connect.php?workspace_id=" + id + "&secret=x",
  ])
    assert.throws(() => connectionAddress(bad));
});
test("native WordPress endpoints and calendar subscription preserve the gateway", () => {
  const base = "https://company.example.invalid/?auxwall=portal/";
  const api = new PortalApi(
    { read: async () => null, write: async () => {} },
    base,
  );
  const endpoint = new URL(
    api.endpoint("api.php", "list", { kind: "tickets" }),
  );
  assert.equal(endpoint.pathname, "/");
  assert.equal(endpoint.searchParams.get("auxwall"), "portal/api.php");
  assert.equal(endpoint.searchParams.get("action"), "list");
  assert.equal(endpoint.searchParams.get("kind"), "tickets");
  const calendar = new URL(calendarLink(api.base, "a".repeat(64)));
  assert.equal(
    calendar.searchParams.get("auxwall"),
    "portal/calendar_feed.php",
  );
  assert.equal(calendar.searchParams.get("token"), "a".repeat(64));
  assert.throws(
    () =>
      new PortalApi(
        { read: async () => null, write: async () => {} },
        base + "&unsafe=1",
      ),
  );
});
test("native probe validates public WordPress installation identity without credentials", async () => {
  const base = "https://company.example.invalid/?auxwall=portal/";
  const workspace = {
    ...config,
    portal_url: base,
    logo_url: base + "company-logo.php",
    connect_url: base + "connect.php?workspace_id=" + id,
  };
  const found = await probeWorkspace(
    workspace.connect_url,
    async (target, init) => {
      assert.equal(target, base + "workspace_api.php?action=public");
      assert.equal(init.credentials, "omit");
      return response(workspace);
    },
  );
  assert.equal(found.workspace_id, id);
});
