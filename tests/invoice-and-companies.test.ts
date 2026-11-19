import test from "node:test";
import assert from "node:assert/strict";
import {
  decodeInvoice,
  reviewedItems,
  fillInvoiceFields,
} from "../src/invoice/draft";
import { readerSession, type Command } from "../src/invoice/reader-session";
import { connectionAddress, probeWorkspace } from "../src/core/connection";
import { demoWorkspace } from "../src/core/workspace-demo";
import { loadDashboard } from "../src/core/domain";
import type { Api } from "../src/core/types";

const draft = {
  name: "Site upgrade",
  project_code: "INV-TEST",
  project_company: "Example Co",
  items: [{ item_name: "Cable", planned_qty: "8" }],
};
test("invoice chunks round trip arbitrary lengths and the draft is finished exactly once", () => {
  for (const size of [1, 2, 3, 49151, 49152, 49153, 98311]) {
    const bytes = Buffer.alloc(size);
    for (let i = 0; i < size; i++) bytes[i] = (i + 7) % 251;
    const commands: Command[] = [],
      result: unknown[] = [];
    const onMessage = readerSession(
      { size, base64: bytes.toString("base64") },
      (c) => commands.push(c),
      (d) => result.push(d),
      (m) => assert.fail(m),
    );
    const reply = (m: unknown) => onMessage(JSON.stringify(m));
    reply({ kind: "draft", draft });
    reply({ kind: "ready" });
    assert.deepEqual(commands.shift(), { kind: "begin", size });
    const pieces: Buffer[] = [];
    let offset = 0;
    while (offset < size) {
      reply({ kind: "next", offset });
      const cmd = commands.shift();
      assert.ok(cmd?.kind === "chunk");
      assert.equal(cmd.offset, offset);
      const piece = Buffer.from(cmd.data, "base64");
      pieces.push(piece);
      offset += piece.length;
    }
    assert.deepEqual(Buffer.concat(pieces), bytes);
    reply({ kind: "next", offset });
    assert.deepEqual(commands.shift(), { kind: "finish" });
    reply({ kind: "draft", draft });
    reply({ kind: "draft", draft });
    assert.deepEqual(result, [draft]);
  }
});
test("invoice data for a project retains only editable fields and reviewed whole quantities", () => {
  const extracted = decodeInvoice({
    ...draft,
    file_bytes: "unused",
    invoice_total: "123",
    items: [{ ...draft.items[0], rate: "9" }],
  });
  assert.deepEqual(extracted, draft);
  assert.deepEqual(
    fillInvoiceFields(
      {
        name: "My title",
        project_code: "OLD",
        project_company: "",
        site_address: "Manual address",
      },
      { project_code: "OLD" },
      draft,
    ),
    {
      name: "My title",
      project_code: "INV-TEST",
      project_company: "Example Co",
      site_address: "Manual address",
    },
  );
  assert.deepEqual(
    reviewedItems([{ item_name: " Cable ", planned_qty: "8 " }]),
    draft.items,
  );
  for (const qty of ["", "0", "1.4", "-1", "100000001"])
    assert.throws(() =>
      reviewedItems([{ item_name: "Cable", planned_qty: qty }]),
    );
  assert.throws(() => reviewedItems(Array(251).fill(draft.items[0])));
  assert.throws(() => decodeInvoice({ ...draft, items: [{}] }));
});
test("generated WordPress company code binds to its installation and supports subdirectories", async () => {
  const id = "e".repeat(64),
    code = "A1W-example.invalid/branch-" + id.slice(0, 12);
  const base = "https://example.invalid/branch/?auxwall=portal/";
  const fetchWithId = (identity: string) => async (url: string) => {
    assert.equal(url, base + "workspace_api.php?action=public");
    return Response.json({
      ok: true,
      workspace: {
        ...demoWorkspace,
        workspace_id: identity,
        portal_url: base,
        logo_url: "https://example.invalid/logo.png",
        connect_url: "https://example.invalid/connect/",
      },
    });
  };
  assert.equal((await probeWorkspace(code, fetchWithId(id))).workspace_id, id);
  await assert.rejects(
    probeWorkspace(code, fetchWithId("b".repeat(64))),
    /different company/,
  );
});
test("original company resolves its standalone entry and requires an actual portal response", async () => {
  const url = connectionAddress("A1-AUXONE").url,
    calls: string[] = [];
  const ws = await probeWorkspace("A1-AUXONE", async (target, opts) => {
    calls.push(target);
    assert.equal(opts.credentials, "omit");
    return target.endsWith("api.php?action=me")
      ? Response.json({ ok: true, user: null, csrf: "a".repeat(64) })
      : new Response(null, { status: 404 });
  });
  assert.equal(ws.portal_url, url);
  assert.equal(ws.original_brand, true);
  assert.equal(ws.workspace_id, "");
  assert.equal(calls.length, 2);
  await assert.rejects(
    probeWorkspace(
      "https://other.invalid/portal/",
      async () => new Response("Website", { status: 200 }),
    ),
  );
});
test("new portals use a single user-bound dashboard snapshot, with independent counts and pages", async () => {
  const api = {
    supportsDashboardSnapshot: true,
    user: { id: 4 },
    call: async (file: string, action: string, options: any) => {
      assert.deepEqual([file, action], ["api.php", "dashboard"]);
      assert.equal(options.params.tasks_page, 3);
      return {
        snapshot_version: 1,
        user: { id: 4 },
        meta: { projects: [] },
        dashboard_metrics: {
          next7: 1,
          billsTracker: 2,
          dueSoon: 3,
          expired: 4,
          tasks30: 5,
        },
        tickets: { items: [] },
      };
    },
  } as unknown as Api;
  const snapshot = await loadDashboard(api, { tasks: 3 });
  assert.deepEqual(snapshot.metrics, {
    next7: 1,
    bills: 2,
    soon: 3,
    expired: 4,
    tasks30: 5,
  });
  api.user = { id: 5 };
  await assert.rejects(loadDashboard(api, { tasks: 3 }), /session changed/);
  api.call = async () => {
    throw Object.assign(Error("Forbidden"), { status: 403 });
  };
  await assert.rejects(loadDashboard(api), /Forbidden/);
  assert.equal(api.supportsDashboardSnapshot, true);
});
