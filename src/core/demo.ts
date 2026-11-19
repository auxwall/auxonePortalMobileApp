import { demoWorkspace } from "./workspace-demo";
import {
  Api,
  ApiOptions,
  Row,
  COMPANY,
  MENU,
  num,
  isCustomer,
  can,
} from "./types";
import { ApiError } from "./api";
import { dubaiDay, addDays } from "./domain";
// Explicitly opt-in synthetic fixtures. Never call a production API from this preview.
export function demoApi(): Api {
  let settings: Row = {
    ...demoWorkspace,
    staff_emails: "",
    smtp: {
      enabled: false,
      host: "",
      port: 465,
      encryption: "ssl",
      username: "",
      from_email: "",
      from_name: "",
      password_saved: false,
    },
  };
  const today = dubaiDay(),
    calls: Row[] = [];
  (globalThis as any).__AUXONE_DEMO_CALLS = calls;
  const staff = [
    { id: 2, name: "Alex Example", role: "employee", active: 1 },
    { id: 3, name: "Sam Example", role: "employee", active: 1 },
    { id: 4, name: "Taylor Example", role: "employee", active: 1 },
  ];
  const customer = {
    id: 8,
    name: "Customer Example",
    email: "customer@example.invalid",
    company: "Example Customer L.L.C.",
    role: "customer",
    active: 1,
    areas: ["tickets", "tracker"],
  };
  const projects = [
    {
      id: 1,
      name: "Network installation",
      description:
        "Install the network, test each port and hand over the report.",
      status: "active",
      client_id: 8,
      client_company: customer.company,
      client_name: customer.name,
      started_at: addDays(today, -4),
      due_at: addDays(today, 5),
      site_address: "Example site, Dubai",
      team: staff,
      assignees: staff,
      version: 1,
    },
    {
      id: 2,
      name: "Camera installation",
      description: "Confirm the customer access arrangements.",
      status: "on_hold",
      client_company: customer.company,
      due_at: addDays(today, -2),
      assignees: staff.slice(0, 2),
    },
    {
      id: 3,
      name: "Previous handover",
      status: "completed",
      client_company: customer.company,
      due_at: addDays(today, -3),
      assignees: staff,
    },
  ];
  const tasks = [
    {
      id: 1,
      title: "Arrange installation materials",
      description:
        "Purchase two network switches and confirm delivery before the site visit.",
      task_number: "TS-00001",
      status: "pending",
      priority: "normal",
      due_at: addDays(today, 2),
      project_id: 1,
      project_name: projects[0].name,
      client_company: customer.company,
      assignees: staff.slice(0, 2),
      assignee_ids: [2, 3],
      version: 1,
      updated_at: today + " 08:00:00",
    },
    {
      id: 2,
      title: "Completed site survey",
      description: "Measure the rack and cable routes.",
      status: "completed",
      priority: "normal",
      due_at: addDays(today, -3),
      assignees: [staff[0]],
      version: 1,
    },
  ];
  const tickets = [
    {
      id: 1,
      ticket_number: "DEMO-001",
      subject: "Office network connection",
      description: "The reception connection needs checking.",
      status: "open",
      priority: "urgent",
      department: "IT Support",
      company: customer.company,
      customer_id: 8,
      assignees: staff.slice(0, 2),
      assignee_ids: [2, 3],
      updated_at: today + " 09:15:00",
    },
    {
      id: 2,
      ticket_number: "DEMO-002",
      subject: "Closed printer issue",
      description: "Printer issue resolved.",
      status: "closed",
      priority: "normal",
      customer_id: 8,
      company: customer.company,
      assignees: [],
    },
    {
      id: 3,
      ticket_number: "DEMO-003",
      subject: "Guest access controller issue",
      description: "Please check the access reader.",
      status: "waiting",
      priority: "normal",
      customer_id: null,
      company: "Example Guest",
      assignees: [staff[1]],
      assignee_ids: [3],
    },
  ];
  const tracker = {
    id: 1,
    customer_id: 8,
    title: "Office IT AMC",
    reference: "DEMO-AMC-001",
    tracker_type: "it_amc",
    service_type: "IT AMC",
    department: "IT",
    company: customer.company,
    customer_phone: "+971501234567",
    start_date: today.slice(0, 4) + "-01-01",
    end_date: addDays(today, 140),
    days_remaining: 140,
    status: "active",
    timeline_state: "active",
    next_payment: today,
    next_payment_date: today,
    payment_cycle: 3,
    payment_frequency: "Quarterly",
    installment_amount: "2000.00",
    currency: "AED",
    total_amount: "8000.00",
    paid_amount: "500.00",
    outstanding_amount: "7500.00",
    overdue_amount: "1500.00",
    member_ids: [2, 3],
    members: staff.slice(0, 2),
    notes: "INTERNAL STAFF NOTE",
    version: 1,
    schedule: [
      {
        due_date: today,
        amount: "2000.00",
        paid: "500.00",
        remaining: "1500.00",
        status: "due_today",
      },
    ],
    payment_dates: [
      {
        due_date: today,
        amount: "2000.00",
        paid: "500.00",
        remaining: "1500.00",
        status: "due_today",
      },
    ],
    payment_history: [
      {
        id: 1,
        amount: "500.00",
        paid_at: addDays(today, -1),
        due_date: today,
        reference: "DEMO-PAY-500",
      },
    ],
  };
  const visits = staff.map((p, i) => ({
    ...p,
    user_id: p.id,
    employee: p.name,
    project_id: 1,
    project_name: projects[0].name,
    client_company: customer.company,
    check_in: today + " 05:00:00",
    check_out: i === 1 ? today + " 10:00:00" : null,
    worked_time: "05:00:00",
    worked_hours: 5,
    latitude: 25.2,
    longitude: 55.3,
    location_area: "Example area, Dubai",
  }));
  const notices = [
    {
      id: 51,
      title: "Sam Example checked in",
      body:
        customer.company + " · Network installation · " + today + ", 9:00 am",
      entity: "attendance",
      entity_id: 1,
      created_at: today + " 05:00:00",
      is_read: false,
    },
    {
      id: 50,
      title: "Alex Example assigned a task",
      body:
        customer.company +
        " · Arrange installation materials · Due " +
        addDays(today, 2),
      entity: "task",
      entity_id: 1,
      created_at: today + " 04:30:00",
      is_read: true,
    },
  ];
  const events = [
    {
      key: "task-1",
      source: "task",
      source_id: 1,
      title: tasks[0].title,
      date: tasks[0].due_at,
      kind: "task",
      status: "pending",
      all_day: true,
    },
    {
      key: "event-1",
      source: "calendar",
      source_id: 1,
      title: "Weekly site review",
      date: today,
      kind: "reminder",
      status: "active",
      all_day: true,
    },
  ];
  const page = (rows: Row[], params: Row = {}) => {
    const q = String(params.q ?? "").toLowerCase();
    const filtered = rows.filter(
      (x) => !q || JSON.stringify(x).toLowerCase().includes(q),
    );
    const n = num(params.page) || 1;
    return {
      ok: true,
      rows: filtered.slice((n - 1) * 50, n * 50),
      page: n,
      pages: Math.max(1, Math.ceil(filtered.length / 50)),
      count: filtered.length,
    };
  };
  const a: Api = {
    user: null,
    csrf: "synthetic-csrf",
    base: new URL("https://workspace.example.invalid/portal/"),
    remember: false,
    photoHeaders: {},
    setUnauthorizedHandler: (fn) => {
      a.onUnauthorized = fn;
    },
    endpoint: (f, action, p = {}) => {
      const u = new URL(f, "https://workspace.example.invalid/portal/");
      u.search = new URLSearchParams({ action, ...p } as Record<
        string,
        string
      >).toString();
      return u.toString();
    },
    restore: async () => {},
    me: async () => a.user,
    login: async (email, password, remember) => {
      if (!password) throw new ApiError("Enter the demo password.");
      a.user = email.toLowerCase().startsWith("customer")
        ? { ...customer }
        : email.toLowerCase().startsWith("employee")
          ? {
              ...staff[0],
              email: "employee@example.invalid",
              base_role: "employee",
              areas: MENU.map((x) => x.key).filter(
                (x) => !["users", "trash"].includes(x),
              ),
            }
          : {
              id: 1,
              name: "Alex Example",
              email: "admin@example.invalid",
              role: "admin",
              company_admin: true,
              base_role: "employee",
              areas: MENU.map((x) => x.key),
              department: "IT",
              job_title: "IT Manager",
              company: COMPANY,
            };
      a.remember = remember;
    },
    logout: async () => {
      a.user = null;
    },
    bytes: async () => new TextEncoder().encode("Synthetic report"),
    call: async (file, action, o: ApiOptions = {}) => {
      const p = o.params ?? {},
        b = o.body ?? o.fields ?? {};
      calls.push({ file, action, ...o });
      if (action === "me") return { user: a.user, csrf: a.csrf, ok: true };
      if (!a.user) throw new ApiError("Please sign in.", 401);
      if (
        isCustomer(a.user) &&
        !(
          file === "customer_tracker.php" ||
          (file === "api.php" &&
            ["list", "ticket_details", "ticket_create"].includes(action)) ||
          (file === "support_api.php" &&
            ["reply", "download"].includes(action)) ||
          (file === "api_v21.php" &&
            [
              "notifications",
              "notifications_read",
              "notifications_toggle",
            ].includes(action)) ||
          file === "mobile_api.php"
        )
      )
        throw new ApiError("Access denied.", 403);
      if (file === "workspace_api.php") {
        if (!a.user.company_admin)
          throw new ApiError("Administrator access required.", 403);
        if (action === "settings") return { ok: true, settings, csrf: a.csrf };
        if (action === "save") {
          if (b.version !== settings.version)
            throw new ApiError("Reload the latest settings.", 409);
          settings = {
            ...settings,
            ...b,
            version: settings.version + 1,
            smtp: {
              ...b.smtp,
              password: undefined,
              password_saved:
                !!b.smtp?.password || settings.smtp.password_saved,
            },
          };
          return {
            ok: true,
            workspace: {
              ...demoWorkspace,
              ...settings,
              smtp: undefined,
              staff_emails: undefined,
            },
            settings,
          };
        }
      }
      if (action === "meta")
        return {
          ok: true,
          today,
          counts: {
            tickets: 3,
            open: 2,
            projects: 3,
            active: 1,
            onSite: 2,
            offSite: 1,
            dueTasks: 1,
            progressTasks: 0,
          },
          users: [...staff, customer],
          employees: staff,
          projects,
          departments: [
            "IT Support",
            "ELV Solutions",
            "Software Solutions",
            "Accounting Solutions",
          ],
        };
      if (action === "list" && file === "api.php") {
        const kind = p.kind;
        if (!can(a.user, kind)) throw new ApiError("Access denied.", 403);
        let rows: Row[] =
          kind === "tickets"
            ? tickets
            : kind === "projects"
              ? projects
              : [
                  {
                    id: 1,
                    user_id: 3,
                    author: staff[1].name,
                    project_id: 1,
                    project_name: projects[0].name,
                    note: "The site visit is confirmed.",
                    created_at: today + " 08:00:00",
                  },
                ];
        if (kind === "tickets" && isCustomer(a.user))
          rows = rows.filter((t) => t.customer_id === 8);
        if (["open", "unresolved"].includes(p.status))
          rows = rows.filter(
            (x) => !["closed", "completed"].includes(x.status),
          );
        else if (p.status) rows = rows.filter((x) => x.status === p.status);
        return page(rows, p);
      }
      if (file === "api_v267.php" && action === "list") {
        let rows = tasks;
        if (p.status === "open")
          rows = rows.filter((x) => x.status !== "completed");
        else if (p.status && p.status !== "due")
          rows = rows.filter((x) => x.status === p.status);
        return { ...page(rows, p), counts: { due_next30: 1 } };
      }
      if (action === "project_details")
        return {
          project: projects.find((x) => x.id === num(p.id)),
          team: staff,
          employees: staff,
          quantity_ready: true,
          items: [
            {
              id: 1,
              item_name: "Network switch",
              part_number: "DEMO-SW",
              planned_qty: 2,
              actual_qty: 1,
              installed_qty: 1,
              quantity_version: 1,
              deployed: 0,
              notes: "Rack mounted",
            },
          ],
          updates: [
            {
              id: 1,
              user_id: 3,
              author: staff[1].name,
              note: "The site visit is confirmed.",
              created_at: today + " 08:00:00",
            },
          ],
          tasks: page(tasks.slice(0, 1)),
        };
      if (file === "api_v267.php" && action === "details")
        return {
          task: tasks.find((x) => x.id === num(p.id)),
          employee: staff.find((v) => v.id === num(p.user_id)),
          history: [],
          history_page: 1,
          history_pages: 1,
          history_count: 0,
          can_edit: a.user.role === "admin",
        };
      if (action === "ticket_details") {
        const t = tickets.find((x) => x.id === num(p.id));
        if (!t || (isCustomer(a.user) && t.customer_id !== 8))
          throw new ApiError("Ticket not found.", 404);
        return {
          ticket: t,
          customer_access: {
            mode: t.customer_id ? "linked" : "guest",
            company: t.company,
            email: customer.email,
          },
          assignment_options: { employees: staff },
          messages: [
            {
              id: 1,
              author_id: 3,
              author_name: "Sam Example",
              message: "We will check the connection tomorrow.",
              created_at: today + " 08:00:00",
            },
          ],
          attachments: [],
        };
      }
      if (action === "options")
        return {
          employees: staff,
          staff,
          users: [...staff, customer],
          customers: [customer],
          projects,
        };
      if (file === "customer_tracker.php") {
        if (!isCustomer(a.user)) throw new ApiError("Customer only.", 403);
        const { notes, members, member_ids, ...publicFields } = tracker;
        return action === "details"
          ? { tracker: publicFields }
          : page([publicFields], p);
      }
      if (action === "amcs")
        return {
          ...page(p.status === "expired" ? [] : [tracker], p),
          counts: { due_soon: 0, expired: 0 },
        };
      if (action === "amc")
        return { amc: tracker, payments: tracker.payment_history };
      if (action === "calendar")
        return {
          items: events.filter(
            (e) => (!p.from || e.date >= p.from) && (!p.to || e.date <= p.to),
          ),
          today,
        };
      if (action === "event")
        return {
          event: {
            id: 1,
            title: "Weekly site review",
            owner_id: a.user.id,
            member_ids: [2, 3],
            event_date: today,
            event_time: "09:00",
            kind: "reminder",
            all_day: 1,
            repeat_freq: "weekly",
            repeat_interval: 1,
            status: "active",
            version: 1,
            note: "Review the ongoing installations.",
          },
        };
      if (action === "overview_attendance")
        return {
          ...page(visits, p),
          current_employees: true,
          date: today,
          on_site: 2,
          off_site: 1,
        };
      if (action === "employee_attendance")
        return {
          ...page(
            visits.filter((v) => v.user_id === a.user!.id),
            p,
          ),
          worked_hours: 5,
        };
      if (action === "workforce")
        return page(
          staff.map((s, i) => ({
            ...s,
            day_hours: 5 + i,
            week_hours: 27 + i,
            month_hours: 80 + i,
            check_in: i === 1 ? null : today + " 05:00:00",
          })),
          p,
        );
      if (action === "attendance_days")
        return {
          ...page(
            visits.map((v) => ({
              ...v,
              date: today,
              times: [v],
              status: v.check_out ? "Off site" : "On site",
            })),
            p,
          ),
          employees: staff,
          worked_time: "15:00:00",
          from: p.from,
          to: p.to,
        };
      if (action === "attendance_day")
        return {
          rows: visits.filter((v) => v.user_id === num(p.user_id)),
          visits: visits.filter((v) => v.user_id === num(p.user_id)),
          history: { rows: [], page: 1, pages: 1 },
          date: p.date,
        };
      if (action === "notifications")
        return {
          rows: isCustomer(a.user) ? [] : notices,
          unread: notices.filter((n) => !n.is_read).length,
          cursor: 51,
          last_read_id: 0,
        };
      if (action === "notifications_toggle") {
        const n = notices.find((n) => n.id === num(b.id));
        if (n) n.is_read = !!b.read;
        return { ok: true };
      }
      if (action === "notifications_read") {
        notices.forEach((n) => {
          n.is_read = true;
        });
        return { ok: true };
      }
      if (action === "mention_candidates")
        return {
          rows: [...staff, customer].filter((x) =>
            x.name.toLowerCase().includes(String(p.q ?? "").toLowerCase()),
          ),
        };
      if (action === "ticket_customer_options")
        return { customers: [customer] };
      if (action === "ticket_customer_attach") {
        const t = tickets.find((t) => t.id === num(b.ticket_id));
        if (t) t.customer_id = num(b.customer_id);
        return { ok: true };
      }
      if (action === "users")
        return page(p.role === "customer" ? [customer] : staff, p);
      if (action === "trash")
        return page(
          [
            {
              id: 1,
              entity: "task",
              entity_id: 17,
              label: "Old installation task",
              deleted_at: today + " 06:00:00",
            },
          ],
          p,
        );
      if (action === "links") return { rows: [] };
      if (action === "link_create")
        return { ok: true, id: 1, token: "a".repeat(64) };
      if (action === "manual_options")
        return {
          kinds: ["renewal", "payment"],
          customer: {
            name: customer.name,
            email: customer.email,
            company: customer.company,
          },
          cc: "support@example.invalid",
        };
      if (action === "manual_preview")
        return {
          request_token: "synthetic-request",
          message: {
            to: [customer.email],
            cc: ["support@example.invalid"],
            subject:
              "Northstar · " +
              (b.kind === "payment" ? "Payment reminder" : "Service renewal"),
            text:
              "Company: " +
              customer.company +
              "\n\n" +
              String(b.note ?? "") +
              "\n\nContact Northstar for assistance.\nIT · ELV · Software · Accounting Solutions",
          },
        };
      if (action === "manual_send")
        return {
          status: "sent",
          message:
            "Synthetic email accepted by the local preview. No real message was sent.",
        };
      if (action === "save" && file === "api_v267.php") {
        const t = tasks.find((x) => x.id === num(b.id));
        if (t) {
          t.status = b.status;
          t.version++;
        }
        return { ok: true };
      }
      return { ok: true, id: num(b.id) || 1, status: "saved" };
    },
  };
  return a;
}
