import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activeMention,
  mentionIds,
  periodRange,
  dubaiDay,
  calendarGrid,
  calendarLink,
  whatsapp,
  validateAttachment,
  alertTarget,
  loadDashboard,
  dashboardCards,
  metricTarget,
  localTime,
} from "../src/core/domain";
import { can, isAdmin, isCustomer, Row } from "../src/core/types";
import { demoApi } from "../src/core/demo";
test("customer scope overrides accidentally granted staff areas", () => {
  const u = {
    role: "customer",
    areas: ["overview", "projects", "users", "tasks", "tickets", "tracker"],
  };
  assert.equal(isCustomer(u), true);
  assert.equal(isAdmin(u), false);
  for (const a of [
    "overview",
    "projects",
    "users",
    "tasks",
    "attendance",
    "updates",
  ])
    assert.equal(can(u, a), false);
  for (const a of ["tickets", "tracker", "settings"])
    assert.equal(can(u, a), true);
});
test("no unsigned-in access and employee privilege is explicit", () => {
  assert.equal(can(null, "settings"), false);
  assert.equal(
    can({ role: "employee", areas: ["tickets"] }, "projects"),
    false,
  );
  assert.equal(isAdmin({ role: "admin", base_role: "employee" }), true);
  assert.equal(isAdmin({ role: "admin", base_role: "customer" }), false);
});
test("Dubai day rolls over independently of the device timezone", () => {
  assert.equal(dubaiDay(new Date("2026-11-11T20:05:00Z")), "2026-11-12");
  assert.match(localTime("2026-11-11 20:05:00"), /12 Nov 2026/);
});
test("Monday-Sunday week crosses month and year boundaries", () => {
  assert.deepEqual(periodRange("2027-01-01", "week"), {
    from: "2026-12-28",
    to: "2027-01-03",
  });
});
test("monthly report includes the last day and leap February", () => {
  assert.deepEqual(periodRange("2028-02-12", "month"), {
    from: "2028-02-01",
    to: "2028-02-29",
  });
});
test("calendar has 42 Monday-first dates including adjacent months", () => {
  const days = calendarGrid("2026-11-01");
  assert.equal(days.length, 42);
  assert.equal(days[0], "2026-10-26");
  assert.equal(days[41], "2026-12-06");
});
test("mentions ignore addresses and allow a multiword name", () => {
  assert.equal(activeMention("email sam@example.com", 21), null);
  assert.deepEqual(activeMention("Hi @Sam Ex", 10), {
    start: 3,
    end: 10,
    query: "Sam Ex",
  });
  assert.equal(
    activeMention("Hi @Sam Example hello", 21, [
      { id: 3, name: "Sam Example" },
    ]),
    null,
  );
});
test("mention IDs require selected complete names and exclude deleted tags", () => {
  assert.deepEqual(
    mentionIds("Ask @Sam Example and @Taylor Example.", [
      { id: 3, name: "Sam Example" },
      { id: 4, name: "Taylor Example" },
      { id: 8, name: "Removed" },
    ]),
    [3, 4],
  );
  assert.deepEqual(
    mentionIds("sam@example.com @Sampler", [{ id: 3, name: "Sam" }]),
    [],
  );
});
test("calendar secrets cannot become another host or query fragment", () => {
  assert.equal(
    new URL(calendarLink(new URL("https://auxone.ae/portal/"), "a".repeat(64)))
      .origin,
    "https://auxone.ae",
  );
  for (const token of ["bad", "a".repeat(64) + "&x=1"])
    assert.throws(() =>
      calendarLink(new URL("https://auxone.ae/portal/"), token),
    );
  assert.throws(() =>
    calendarLink(new URL("http://auxone.ae/portal/"), "a".repeat(64)),
  );
});
test("WhatsApp accepts UAE and international formats without extensions", () => {
  for (const n of [
    "0501234567",
    "+971 50 123 4567",
    "00971501234567",
    "501234567",
  ])
    assert.equal(whatsapp(n), "https://wa.me/971501234567");
  for (const n of ["bad", "0501234567 ext 4", "+0"])
    assert.equal(whatsapp(n), null);
});
test("attachment limits match the existing server", () => {
  assert.doesNotThrow(() =>
    validateAttachment({
      name: "a.pdf",
      mime: "application/pdf",
      size: 2097152,
    }),
  );
  assert.throws(() =>
    validateAttachment({
      name: "a.pdf",
      mime: "application/pdf",
      size: 2097153,
    }),
  );
  assert.throws(() =>
    validateAttachment({
      name: "a.exe",
      mime: "application/octet-stream",
      size: 1,
    }),
  );
});
test("notification targets accept only protected known entities and positive IDs", () => {
  assert.deepEqual(alertTarget({ entity: "ticket", id: "11" }), {
    kind: "tickets",
    id: 11,
  });
  assert.equal(
    alertTarget({ entity: "https://attacker.invalid", id: 1 }),
    null,
  );
  assert.equal(alertTarget({ entity: "ticket", id: 0 }), null);
});
test("dashboard loads twelve matching cards and preserves task aggregate", async () => {
  const api = demoApi();
  await api.login("admin@example.invalid", "DemoPass8", false);
  const data = await loadDashboard(api);
  const cards = dashboardCards(api.user, data);
  assert.equal(cards.length, 12);
  assert.equal(cards.at(-1)?.label, "Expired trackers");
  assert.equal(cards.find((v) => v.key === "due")?.summary, "30 days: 1");
  assert.ok(data.tasks.rows.every((t: Row) => t.status !== "completed"));
  assert.ok(data.projects.rows.every((p: Row) => p.status !== "completed"));
  assert.ok(data.tickets.rows.every((t: Row) => t.status !== "closed"));
});
test("dashboard cards use server due status and expired tracker filter", () => {
  assert.deepEqual(metricTarget("due", "2026-11-11"), {
    area: "tasks",
    filters: { status: "due" },
  });
  assert.deepEqual(metricTarget("expired"), {
    area: "tracker",
    filters: { status: "expired" },
  });
});
test("customer preview follows separate read-only Tracker endpoint", async () => {
  const api = demoApi();
  await api.login("customer@example.invalid", "DemoPass8", false);
  const r = await api.call("customer_tracker.php", "details", {
    params: { id: 1 },
  });
  assert.equal(r.tracker.outstanding_amount, "7500.00");
  assert.equal(r.tracker.payment_history[0].reference, "DEMO-PAY-500");
  assert.equal("notes" in r.tracker, false);
  assert.equal("members" in r.tracker, false);
  await assert.rejects(
    () => api.call("api_v270.php", "amc", { params: { id: 1 } }),
    /Access denied/,
  );
});
