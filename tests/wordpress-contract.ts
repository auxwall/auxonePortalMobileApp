// Run only from the disposable WordPress fixture. No production accounts or sends.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { PortalApi, ApiError } from "../src/core/api";
import { probeWorkspace } from "../src/core/connection";
import {
  loadDashboard,
  dashboardCards,
  calendarLink,
} from "../src/core/domain";
const base = process.env.AW_NATIVE_BASE;
if (!base || !/^https:\/\/localhost:\d+\/alpha\/\?auxwall=portal\/$/.test(base))
  throw Error("Run only inside the disposable WordPress test fixture.");
const checks: string[] = [];
function check(ok: unknown, label: string) {
  assert.ok(ok, label);
  checks.push(label);
}
async function main() {
  const workspace = await probeWorkspace(base!, fetch);
  check(
    workspace.company_name === "Alpha Services",
    "native probe reads this WordPress company's identity",
  );
  let saved: string | null = null;
  const storage = {
    read: async () => saved,
    write: async (v: string | null) => {
      saved = v;
    },
  };
  const admin = new PortalApi(
    storage,
    base!,
    fetch,
    false,
    workspace.workspace_id,
  );
  await admin.restore();
  check(
    !admin.user && !!admin.csrf,
    "native client obtains anonymous WordPress portal CSRF",
  );
  await admin.login("admin@example.invalid", "PortalPass!2026", true);
  check(
    admin.user?.role === "admin" && saved,
    "native remember sign-in stores this installation's opaque cookies",
  );
  const restored = new PortalApi(
    storage,
    base!,
    fetch,
    false,
    workspace.workspace_id,
  );
  await restored.restore();
  check(
    restored.user?.id === admin.user?.id,
    "remembered native connection restores its WordPress portal session",
  );
  const dashboard = await loadDashboard(restored);
  check(
    dashboardCards(restored.user, dashboard).length === 12,
    "native app loads all 12 cards from WordPress",
  );
  for (const area of [
    "tickets",
    "projects",
    "tasks",
    "attendance",
    "calendar_metrics",
    "tracker_metrics",
  ])
    check(
      dashboard[area] && !dashboard[area + "_error"],
      "native dashboard loads " + area + " through the gateway",
    );
  const tasks = await restored.call("api_v267.php", "list");
  check(
    tasks.rows.some(
      (r: any) =>
        r.description === "Synthetic task description visible in WordPress",
    ),
    "native task list retains descriptions",
  );
  const subscription = await restored.call("api_v270.php", "link_create", {
    body: { label: "Native WordPress calendar" },
  });
  const ics = await fetch(calendarLink(restored.base, subscription.token));
  check(
    ics.ok && (await ics.text()).includes("BEGIN:VCALENDAR"),
    "native calendar connector preserves WordPress route and private token",
  );
  const customer = new PortalApi(
    { read: async () => null, write: async () => {} },
    base!,
    fetch,
    false,
    workspace.workspace_id,
  );
  await customer.restore();
  await customer.login("customer@example.invalid", "CustomerPass!2026", false);
  check(
    customer.user?.role === "customer",
    "native customer can sign in to the plugin",
  );
  const trackers = await customer.call("customer_tracker.php", "list");
  check(
    trackers.rows.length === 1,
    "native customer receives only their linked Tracker",
  );
  const details = await customer.call("customer_tracker.php", "details", {
    params: { id: trackers.rows[0].id },
  });
  check(
    details.tracker.payment_dates.length > 0,
    "native customer receives their linked Tracker payment schedule",
  );
  await assert.rejects(
    customer.call("api.php", "ticket_details", { params: { id: 2 } }),
    (e: unknown) => e instanceof ApiError && e.status === 404,
  );
  check(true, "native customer cannot retrieve another customer's ticket");
  await restored.logout();
  check(
    saved === null,
    "native logout clears remembered WordPress portal credentials",
  );
  await writeFile(
    new URL("../../validation-native-wordpress.json", import.meta.url),
    JSON.stringify({ count: checks.length, checks }, null, 2),
  );
  console.log(JSON.stringify({ count: checks.length, checks }));
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
