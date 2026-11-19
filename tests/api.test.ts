import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PortalApi,
  SessionStorage,
  parseCookie,
  splitCookies,
  FetchLike,
} from "../src/core/api";
const store = () => {
  let value: string | null = null;
  return {
    read: async () => value,
    write: async (v: string | null) => {
      value = v;
    },
    saved: () => value,
  } satisfies SessionStorage & { saved: () => string | null };
};
test("API origin must be HTTPS without credentials query or fragments", () => {
  for (const u of [
    "http://auxone.ae/portal/",
    "https://a:b@auxone.ae/portal/",
    "https://auxone.ae/portal/?x=1",
    "https://auxone.ae/portal/#x",
    "https://auxone.ae/portal",
  ])
    assert.throws(() => new PortalApi(store(), u));
  assert.doesNotThrow(
    () => new PortalApi(store(), "http://127.0.0.1:1234/portal/", fetch, true),
  );
  assert.throws(
    () => new PortalApi(store(), "http://remote.invalid/portal/", fetch, true),
  );
});
test("endpoint construction forbids traversal and URL injection", () => {
  const api = new PortalApi(store(), "https://auxone.ae/portal/");
  for (const f of [
    "../admin.php",
    "https://other.invalid/api.php",
    "api.php?x=y",
    "sub/api.php",
  ])
    assert.throws(() => api.endpoint(f, "me"));
  const u = new URL(
    api.endpoint("api.php", "list", { q: "A&B company", kind: "tickets" }),
  );
  assert.equal(u.searchParams.get("q"), "A&B company");
  assert.equal(u.pathname, "/portal/api.php");
});
test("cookie parsing preserves Expires comma and rejects foreign or injected cookies", () => {
  assert.equal(
    splitCookies(
      "a=1; Expires=Wed, 11 Nov 2030 00:00:00 GMT, b=2; Path=/portal/",
    ).length,
    2,
  );
  assert.equal(
    parseCookie(
      "a=1; Domain=other.invalid",
      new URL("https://auxone.ae/portal/"),
    ),
    null,
  );
  assert.equal(
    parseCookie("a=1\r\nX=bad", new URL("https://auxone.ae/portal/")),
    null,
  );
});
test("login carries CSRF and rotated cookies without storing a password", async () => {
  const storage = store();
  const seen: { url: string; init: RequestInit }[] = [];
  let signed = false;
  const transport: FetchLike = async (url, init) => {
    seen.push({ url, init });
    const action = new URL(url).searchParams.get("action");
    if (action === "login") {
      signed = true;
      return new Response('{"ok":true}', {
        headers: {
          "set-cookie": "session=new; Path=/portal/; Secure; HttpOnly",
        },
      });
    }
    return new Response(
      JSON.stringify({
        ok: true,
        csrf: "csrf-value",
        user: signed ? { id: 1, role: "admin", areas: [] } : null,
      }),
      {
        headers: {
          "set-cookie": signed
            ? "remember=opaque; Path=/portal/; Secure; Max-Age=3600"
            : "session=old; Path=/portal/; Secure",
        },
      },
    );
  };
  const api = new PortalApi(storage, "https://auxone.ae/portal/", transport);
  await api.login(" admin@example.invalid ", "SecretPass8", true);
  const call = seen.find(
    (v) => new URL(v.url).searchParams.get("action") === "login",
  )!;
  assert.equal((call.init.headers as any)["X-Auxone-Csrf"], "csrf-value");
  assert.equal((call.init.headers as any).Cookie, "session=old");
  assert.equal(
    JSON.parse(String(call.init.body)).email,
    "admin@example.invalid",
  );
  assert.ok(storage.saved()?.includes("session"));
  assert.equal(storage.saved()?.includes("SecretPass8"), false);
  assert.equal(api.photoHeaders.Cookie.includes("session=new"), true);
});
test("non-remembered session remains only in memory", async () => {
  const s = store();
  const api = new PortalApi(
    s,
    "https://auxone.ae/portal/",
    async () =>
      new Response('{"ok":true}', {
        headers: { "set-cookie": "session=x; Secure; Path=/portal/" },
      }),
  );
  await api.call("api.php", "meta");
  assert.equal(s.saved(), null);
  assert.equal(api.photoHeaders.Cookie, "session=x");
});
test("401 clears credentials and notifies app; 403 retains sign-in", async () => {
  const s = store();
  let status = 403,
    called = 0;
  const api = new PortalApi(
    s,
    "https://auxone.ae/portal/",
    async () => new Response('{"ok":false,"error":"No access"}', { status }),
  );
  api.user = { id: 2 };
  api.remember = true;
  api.setUnauthorizedHandler(() => called++);
  await assert.rejects(() => api.call("api.php", "meta"), /No access/);
  assert.equal(api.user?.id, 2);
  status = 401;
  await assert.rejects(() => api.call("api.php", "meta"), /No access/);
  assert.equal(api.user, null);
  assert.equal(api.csrf, "");
  assert.equal(s.saved(), null);
  assert.equal(called, 1);
});
test("redirected responses cannot carry session information to another host", async () => {
  let options: RequestInit | undefined;
  const api = new PortalApi(
    store(),
    "https://auxone.ae/portal/",
    async (_u, init) => {
      options = init;
      return new Response("", {
        status: 302,
        headers: { Location: "https://other.invalid/" },
      });
    },
  );
  await assert.rejects(() => api.call("api.php", "me"), /redirect/);
  assert.equal(options?.redirect, "error");
  assert.equal(options?.credentials, "omit");
});
test("malformed server pages produce a useful error", async () => {
  const api = new PortalApi(
    store(),
    "https://auxone.ae/portal/",
    async () => new Response("<html>login page</html>"),
  );
  await assert.rejects(() => api.call("api.php", "me"), /unreadable/);
});
test("oversized downloads are rejected before parsing", async () => {
  const api = new PortalApi(
    store(),
    "https://auxone.ae/portal/",
    async () =>
      new Response("x", {
        headers: { "content-length": String(26 * 1024 * 1024) },
      }),
  );
  await assert.rejects(
    () => api.bytes("api_v21.php", "attendance_pdf"),
    /too large/,
  );
});
test("restore discards expired remembered cookies", async () => {
  const s = store();
  await s.write(
    JSON.stringify({
      remember: true,
      cookies: [
        {
          name: "expired",
          value: "x",
          path: "/",
          secure: true,
          expires: Date.now() - 10,
        },
        {
          name: "valid",
          value: "y",
          path: "/",
          secure: true,
          expires: Date.now() + 999999,
        },
      ],
    }),
  );
  let cookies = "";
  const api = new PortalApi(
    s,
    "https://auxone.ae/portal/",
    async (_u, init) => {
      cookies = (init.headers as any).Cookie;
      return new Response('{"ok":true,"csrf":"new","user":{"id":2}}');
    },
  );
  await api.restore();
  assert.equal(cookies, "valid=y");
  assert.equal(api.user?.id, 2);
});
test("a response from the previous session is rejected after logout", async () => {
  let release: (r: Response) => void = () => {};
  const api = new PortalApi(
    store(),
    "https://auxone.ae/portal/",
    async (url) =>
      new URL(url).searchParams.get("action") === "list"
        ? new Promise((r) => {
            release = r;
          })
        : new Response('{"ok":true}'),
  );
  api.user = { id: 2 };
  const old = api.call("api.php", "list");
  await api.logout();
  release(new Response('{"ok":true,"rows":[{"private":"old account"}]}'));
  await assert.rejects(() => old, /session changed/);
});
test("JSON writes carry the portal CSRF header and no automatic retry", async () => {
  let count = 0;
  const api = new PortalApi(
    store(),
    "https://auxone.ae/portal/",
    async (_u, init) => {
      count++;
      assert.equal(init.method, "POST");
      assert.equal((init.headers as any)["X-Auxone-Csrf"], "secret-csrf");
      throw new Error("offline");
    },
  );
  api.csrf = "secret-csrf";
  await assert.rejects(
    () =>
      api.call("api.php", "project_update", {
        body: { project_id: 1, note: "Draft" },
      }),
    /Cannot reach/,
  );
  assert.equal(count, 1);
});
