import { Api, Row, list, num, str, can, isAdmin } from "./types";
import { portalEndpoint } from "./portal-url";
let businessTimezone = "Asia/Dubai",
  businessCurrency = "AED";
export function setBusinessPreferences(timezone: string, currency: string) {
  new Intl.DateTimeFormat("en", { timeZone: timezone });
  businessTimezone = timezone;
  businessCurrency = currency;
}
export const dubaiDay = (at = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: businessTimezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
export function addDays(day: string, n: number) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function localTime(raw: unknown) {
  if (!raw) return "—";
  const s = String(raw);
  const d = new Date(
    /Z$|[+-]\d\d:\d\d$/.test(s) ? s : s.replace(" ", "T") + "Z",
  );
  if (Number.isNaN(d.getTime())) return s;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: businessTimezone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}
export function periodRange(day: string, period: string) {
  let from = day,
    to = day;
  const d = new Date(day + "T00:00:00Z");
  if (period === "week") {
    from = addDays(day, -((d.getUTCDay() + 6) % 7));
    to = addDays(from, 6);
  }
  if (period === "month") {
    from = day.slice(0, 7) + "-01";
    to = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0))
      .toISOString()
      .slice(0, 10);
  }
  return { from, to };
}
export function calendarGrid(month: string) {
  const first = month.slice(0, 7) + "-01";
  const start = periodRange(first, "week").from;
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}
export const money = (value: unknown, currency = businessCurrency) =>
  `${currency} ${num(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function whatsapp(phone: unknown) {
  const raw = str(phone, "").trim();
  if (!/^\+?[0-9][0-9\s().-]*$/.test(raw)) return null;
  let n = raw.replace(/\D/g, "");
  const international = raw.startsWith("+") || raw.startsWith("00");
  if (n.startsWith("00")) n = n.slice(2);
  if (!international && /^0[2-9][0-9]{7,8}$/.test(n)) n = "971" + n.slice(1);
  else if (!international && /^5\d{8}$/.test(n)) n = "971" + n;
  return /^[1-9]\d{7,14}$/.test(n) ? `https://wa.me/${n}` : null;
}
export function activeMention(
  text: string,
  cursor: number,
  selected: Row[] = [],
) {
  if (cursor < 0 || cursor > text.length) return null;
  const left = text.slice(0, cursor),
    start = left.lastIndexOf("@");
  if (start < 0 || (start > 0 && !/[\s(]/.test(left[start - 1]))) return null;
  const query = left.slice(start + 1);
  if (query.length > 60 || /[\r\n@,;:!?<>]/.test(query)) return null;
  if (
    selected.some((p) =>
      query.toLowerCase().startsWith(String(p.name).toLowerCase() + " "),
    )
  )
    return null;
  return { start, end: cursor, query: query.trim() };
}
export function mentionIds(text: string, selected: Row[]) {
  return selected
    .filter((p) => {
      const name = String(p.name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(
        `(^|[^\\p{L}\\p{N}_.])@${name}(?![\\p{L}\\p{N}_])`,
        "iu",
      ).test(text);
    })
    .map((p) => num(p.id))
    .filter(Boolean)
    .sort((a, b) => a - b);
}
export function calendarLink(base: URL, token: string) {
  if (
    base.protocol !== "https:" ||
    base.username ||
    !/^[a-f0-9]{64}$/.test(token)
  )
    throw new Error("The portal returned an invalid calendar link.");
  const u = portalEndpoint("calendar_feed.php", base);
  u.searchParams.set("token", token);
  return u.toString();
}
export function alertTarget(data: Row) {
  const entity = str(data.entity, ""),
    id = num(data.id ?? data.entity_id);
  return entityAreaLocal(entity) && id > 0
    ? { kind: entityAreaLocal(entity)!, id }
    : null;
}
const entityAreaLocal = (e: string) =>
  (
    ({
      ticket: "tickets",
      project: "projects",
      task: "tasks",
      amc: "tracker",
      calendar: "calendar",
      attendance: "attendance",
    }) as Row
  )[e] as string | undefined;
export function validateAttachment(a: {
  name: string;
  mime: string;
  size: number;
}) {
  if (!["image/jpeg", "image/png", "application/pdf"].includes(a.mime))
    throw new Error("Choose a JPG, PNG or PDF file.");
  if (a.size < 0 || a.size > 2 * 1024 * 1024)
    throw new Error("Choose a file up to 2 MB.");
}
export function metricTarget(
  key: string,
  today = dubaiDay(),
): { area: string; filters: Row } {
  const all: Record<string, { area: string; filters: Row }> = {
    total: { area: "tickets", filters: {} },
    unresolved: { area: "tickets", filters: { status: "unresolved" } },
    projects: { area: "projects", filters: {} },
    active: { area: "projects", filters: { status: "active" } },
    onsite: { area: "attendance", filters: { mode: "live", state: "on" } },
    offsite: { area: "attendance", filters: { mode: "live", state: "off" } },
    due: { area: "tasks", filters: { status: "due" } },
    progress: { area: "tasks", filters: { status: "in_progress" } },
    next7: {
      area: "calendar",
      filters: { from: today, to: addDays(today, 7) },
    },
    bills: { area: "calendar", filters: { kind: "billing" } },
    soon: { area: "tracker", filters: { status: "due_soon" } },
    expired: { area: "tracker", filters: { status: "expired" } },
  };
  return all[key] ?? { area: "overview", filters: {} };
}
export async function loadDashboard(api: Api, pages: Row = {}) {
  if (api.supportsDashboardSnapshot) {
    try {
      const snapshot = await api.call("api.php", "dashboard", {
        params: {
          view: "mobile",
          tickets: JSON.stringify({ page: pages.tickets ?? 1 }),
          projects: JSON.stringify({ page: pages.projects ?? 1 }),
          tasks_page: pages.tasks ?? 1,
          attendance_page: pages.attendance ?? 1,
        },
      });
      if (
        snapshot.snapshot_version !== 1 ||
        !snapshot.meta ||
        !snapshot.dashboard_metrics
      )
        throw Error("The portal dashboard update is incomplete.");
      if (!api.user || Number(snapshot.user?.id) !== Number(api.user.id))
        throw Error("Your session changed. Sign in again.");
      const result: Row = {
        ...snapshot.meta,
        project_options: snapshot.meta.projects,
        dashboard_metrics: snapshot.dashboard_metrics,
      };
      const m = snapshot.dashboard_metrics;
      result.metrics = {
        next7: m.next7,
        bills: m.billsTracker,
        soon: m.dueSoon,
        expired: m.expired,
        tasks30: m.tasks30,
      };
      for (const key of [
        "tickets",
        "projects",
        "tasks",
        "attendance",
        "employee_today",
        "tickets_error",
        "projects_error",
        "tasks_error",
        "attendance_error",
        "calendar_metrics_error",
        "tracker_metrics_error",
      ]) {
        if (key in snapshot) result[key] = snapshot[key];
      }
      return result;
    } catch (error) {
      if ((error as { status?: number }).status !== 404) throw error;
      api.supportsDashboardSnapshot = false;
    }
  }
  const r = await api.call("api.php", "meta");
  const today = str(r.today, dubaiDay());
  r.project_options = r.projects;
  const jobs: Promise<void>[] = [];
  const feed = (key: string, file: string, action: string, params: Row) =>
    jobs.push(
      api
        .call(file, action, { params })
        .then((v) => {
          r[key] = v;
        })
        .catch((e) => {
          r[key + "_error"] = String(e.message ?? e);
        }),
    );
  for (const kind of ["tickets", "projects"])
    if (can(api.user, kind))
      feed(kind, "api.php", "list", {
        kind,
        status: kind === "tickets" ? "unresolved" : "open",
        limit: 10,
        page: pages[kind] ?? 1,
      });
  if (can(api.user, "tasks"))
    feed("tasks", "api_v267.php", "list", {
      status: "open",
      page: pages.tasks ?? 1,
    });
  if (can(api.user, "attendance"))
    feed("attendance", "api.php", "overview_attendance", {
      page: pages.attendance ?? 1,
    });
  const start = calendarGrid(today)[0];
  const gridEnd = calendarGrid(today)[41];
  const end = [gridEnd, addDays(today, 30)].sort().at(-1)!;
  if (can(api.user, "calendar"))
    feed("calendar_metrics", "api_v270.php", "calendar", {
      from: start,
      to: end,
      include_completed: "0",
    });
  if (can(api.user, "tracker"))
    feed("tracker_metrics", "api_v270.php", "amcs", { page: 1 });
  await Promise.all(jobs);
  const m: Row = {
    next7: null,
    bills: null,
    soon: null,
    expired: null,
    tasks30: null,
  };
  if (r.calendar_metrics) {
    const items = list(r.calendar_metrics.items);
    m.next7 = items.filter(
      (e) => e.date >= today && e.date <= addDays(today, 7),
    ).length;
    m.bills = items.filter(
      (e) => e.date <= gridEnd && ["bill", "amc", "payment"].includes(e.kind),
    ).length;
  }
  if (r.tracker_metrics) {
    m.soon = num(r.tracker_metrics.counts?.due_soon);
    m.expired = num(r.tracker_metrics.counts?.expired);
  }
  if (r.tasks) m.tasks30 = num(r.tasks.counts?.due_next30);
  r.metrics = m;
  return r;
}
export function dashboardCards(u: Row | null, r: Row) {
  const c = r.counts ?? {},
    m = r.metrics ?? {};
  const items: {
    key: string;
    label: string;
    value: any;
    icon: string;
    colour?: string;
    summary?: string;
  }[] = [];
  if (can(u, "tickets"))
    items.push(
      {
        key: "total",
        label: "Total tickets",
        value: c.tickets,
        icon: "ticket-outline",
      },
      {
        key: "unresolved",
        label: "Unresolved tickets",
        value: c.open,
        icon: "time-outline",
      },
    );
  if (can(u, "projects"))
    items.push(
      {
        key: "projects",
        label: "All projects",
        value: c.projects,
        icon: "business-outline",
      },
      {
        key: "active",
        label: "Active projects",
        value: c.active,
        icon: "arrow-up-right-box-outline",
      },
    );
  if (isAdmin(u) && can(u, "attendance"))
    items.push(
      {
        key: "onsite",
        label: "On-site employees",
        value: c.onSite ?? c.on_site,
        icon: "ellipse",
        colour: "#218363",
      },
      {
        key: "offsite",
        label: "Off-site employees",
        value: c.offSite ?? c.off_site,
        icon: "ellipse-outline",
        colour: "#758395",
      },
    );
  if (can(u, "tasks"))
    items.push(
      {
        key: "due",
        label: "Due tasks",
        value: c.dueTasks ?? c.due_tasks,
        icon: "time-outline",
        colour: "#B5750B",
        summary: `30 days: ${m.tasks30 ?? "—"}`,
      },
      {
        key: "progress",
        label: "In-progress tasks",
        value: c.progressTasks ?? c.progress_tasks,
        icon: "trending-up",
        colour: "#2B85AC",
      },
    );
  if (can(u, "calendar"))
    items.push(
      {
        key: "next7",
        label: "Next 7 days",
        value: m.next7,
        icon: "calendar-outline",
        colour: "#AC880C",
      },
      {
        key: "bills",
        label: "Bills & tracker",
        value: m.bills,
        icon: "pie-chart-outline",
        colour: "#288596",
      },
    );
  if (can(u, "tracker"))
    items.push(
      {
        key: "soon",
        label: "Expiring in 30 days",
        value: m.soon,
        icon: "time-outline",
        colour: "#AC880C",
      },
      {
        key: "expired",
        label: "Expired trackers",
        value: m.expired,
        icon: "alert-outline",
        colour: "#B64459",
      },
    );
  return items;
}
