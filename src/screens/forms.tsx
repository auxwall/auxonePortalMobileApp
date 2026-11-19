import { View } from "react-native";
import { InvoicePicker } from "../invoice/InvoicePicker";
import {
  fillInvoiceFields,
  reviewedItems,
  type InvoiceDraft,
  type InvoiceItem,
  type InvoiceFields,
} from "../invoice/draft";
import { useWorkspace } from "../core/workspace";
import React, { useEffect, useState, useRef } from "react";
import { router } from "expo-router";
import { usePortal, confirmAction } from "../core/state";
import {
  Row,
  list,
  num,
  str,
  MENU,
  isAdmin,
  isCustomer,
  can,
} from "../core/types";
import { addDays, dubaiDay, mentionIds } from "../core/domain";
import {
  Button,
  Card,
  Checkbox,
  choices,
  DateField,
  ErrorBox,
  Field,
  Heading,
  Loading,
  MentionField,
  PeoplePicker,
  Screen,
  Select,
  Txt,
} from "../components/ui";
type Def = {
  key: string;
  label: string;
  required?: boolean;
  lines?: boolean;
  number?: boolean;
  password?: boolean;
  max?: number;
  options?: { value: any; label: string }[];
};
export function FeatureFormScreen({ token }: { token: string }) {
  const ctx = usePortal();
  const { workspace } = useWorkspace();
  const seed = ctx.forms.get(token);
  const kind = seed?.kind ?? "",
    old = seed?.record ?? {};
  const editing = num(old.id) > 0;
  const [values, setValues] = useState<Row>(() => {
    const today = dubaiDay();
    return {
      status:
        (
          {
            projects: "active",
            tasks: "pending",
            tracker: "active",
            calendar: "active",
          } as Row
        )[kind] ?? "open",
      role: "employee",
      client_id: 0,
      kind: "reminder",
      priority: "normal",
      department: kind === "tickets" ? "IT Support" : "IT",
      tracker_type: "it_amc",
      project_id: seed?.project ?? 0,
      payment_cycle: 12,
      start_date: today,
      started_at: today,
      end_date: addDays(today, 364),
      first_payment: today,
      installment_amount: "0.00",
      planned_qty: "1",
      event_date: today,
      event_time: "09:00",
      repeat_freq: "none",
      repeat_interval: 1,
      reminder_minutes: 1440,
      ...old,
      project_company: old.project_company ?? old.client_company ?? "",
      password: "",
      active:
        old.active === undefined
          ? true
          : old.active === true || num(old.active) === 1,
      all_day:
        old.all_day === undefined
          ? true
          : old.all_day === true || num(old.all_day) === 1,
      admin_privilege:
        old.admin_privilege === true || num(old.admin_privilege) === 1,
    };
  });
  const [invoiceItems, setInvoiceItems] = useState<
    (InvoiceItem & { key: number })[]
  >([]);
  const [readingInvoice, setReadingInvoice] = useState(false);
  const [invoiceStatus, setInvoiceStatus] = useState("");
  const nextKey = useRef(0),
    previousInvoice = useRef<Partial<InvoiceFields>>({});
  const importDraft = (draft: InvoiceDraft) => {
    const previous = previousInvoice.current;
    setValues((v) => fillInvoiceFields(v, previous, draft));
    previousInvoice.current = draft;
    setInvoiceItems(
      draft.items.map((item) => ({ ...item, key: ++nextKey.current })),
    );
    setInvoiceStatus(
      "Found " +
        draft.items.length +
        " item" +
        (draft.items.length === 1 ? "" : "s") +
        ". Review the fields and quantities.",
    );
  };
  const updateItem = (key: number, field: keyof InvoiceItem, value: string) =>
    setInvoiceItems((rows) =>
      rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
  const [options, setOptions] = useState<Row>(seed?.extra ?? {}),
    [members, setMembers] = useState<number[]>(
      (
        old.assignee_ids ??
        old.member_ids ??
        list(old.team).map((v) => v.id) ??
        []
      ).map(num),
    ),
    [areas, setAreas] = useState<string[]>(
      old.areas ?? [
        "overview",
        "tickets",
        "projects",
        "tasks",
        "calendar",
        "tracker",
        "attendance",
        "updates",
      ],
    ),
    [mentions, setMentions] = useState<Row[]>([]),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const set = (key: string, value: any) =>
    setValues((v) => ({ ...v, [key]: value }));
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        let r: Row = {};
        if (kind === "tasks") r = await ctx.api.call("api_v267.php", "options");
        else if (["tracker", "calendar"].includes(kind))
          r = await ctx.api.call("api_v270.php", "options");
        else if (["projects", "updates", "tickets"].includes(kind))
          r = await ctx.api.call("api.php", "meta");
        if (alive) setOptions((prev) => ({ ...prev, ...r }));
      } catch (e) {
        if (alive) setError((e as Error).message);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [ctx.api, kind]);
  if (!seed)
    return (
      <Screen title="Form">
        <ErrorBox error="This form is no longer available. Open the record again." />
      </Screen>
    );
  const parent =
    kind === "item" || kind === "assignment" || kind === "update-edit"
      ? "projects"
      : kind === "payment"
        ? "tracker"
        : kind === "attendance-edit"
          ? "attendance"
          : kind === "password"
            ? "settings"
            : kind;
  if (
    !can(ctx.user, parent) ||
    ([
      "projects",
      "tasks",
      "tracker",
      "users",
      "assignment",
      "item",
      "payment",
      "attendance-edit",
      "update-edit",
    ].includes(kind) &&
      !isAdmin(ctx.user))
  )
    return (
      <Screen title="Access">
        <ErrorBox error="Administrator access is required for this form." />
      </Screen>
    );
  const staff = list(
    options.employees ?? options.staff ?? options.users,
  ).filter((u) => u.role !== "customer");
  const people = staff.length ? staff : list(old.employees);
  const customers = list(options.customers ?? options.users).filter(
    (c) => options.customers || c.role === "customer",
  );
  const defs: Def[] = [];
  const text = (key: string, label: string, extra: Partial<Def> = {}) =>
    defs.push({ key, label, ...extra });
  const select = (
    key: string,
    label: string,
    options: { value: any; label: string }[],
  ) => defs.push({ key, label, options });
  const date = (key: string, label: string, required = true) =>
    text(key, label + " · YYYY-MM-DD", { required, max: 10 });
  const projectOptions = [
    { value: 0, label: "Without project" },
    ...list(options.projects).map((p) => ({ value: p.id, label: str(p.name) })),
  ];
  if (kind === "projects") {
    text("name", "Project name", { required: true, max: 200 });
    text("project_company", "Company name", { max: 160 });
    text("project_code", "Project code");
    select("client_id", "Linked customer (optional)", [
      { value: 0, label: "No linked customer" },
      ...customers.map((c) => ({ value: c.id, label: str(c.company, c.name) })),
    ]);
    text("site_address", "Site address");
    text("google_maps_link", "Google Maps link");
    select(
      "status",
      "Status",
      choices(["planning", "active", "on_hold", "completed"]),
    );
    date("started_at", "Start date");
    date("due_at", "Due date", false);
    text("description", "Description", { lines: true, max: 10000 });
  }
  if (kind === "tasks") {
    text("title", "Task title", { required: true, max: 200 });
    text("company_name", "Company name", { max: 160 });
    select("project_id", "Project (optional)", projectOptions);
    text("description", "Description", { lines: true, max: 10000 });
    select(
      "status",
      "Status",
      choices(["pending", "in_progress", "completed"]),
    );
    select(
      "priority",
      "Priority",
      choices(["low", "normal", "high", "urgent"]),
    );
    date("due_at", "Due date", false);
  }
  if (kind === "tickets") {
    text("subject", "Subject", { required: true, max: 200 });
    if (!isCustomer(ctx.user)) text("company", "Company name", { max: 160 });
    select(
      "department",
      "Department",
      choices([
        "IT Support",
        "ELV Solutions",
        "Software Solutions",
        "Accounting Solutions",
      ]),
    );
    select(
      "priority",
      "Priority",
      choices(["low", "normal", "high", "urgent"]),
    );
    text("description", "Describe the issue", {
      required: true,
      lines: true,
      max: 10000,
    });
  }
  if (kind === "item") {
    text("item_name", "Item name", { required: true });
    text("part_number", "Part number");
    text("planned_qty", "Planned quantity", { number: true, required: true });
    text("notes", "Notes", { lines: true });
  }
  if (kind === "tracker") {
    text("title", "Tracker name", { required: true, max: 200 });
    text("reference", "Contract reference");
    select("tracker_type", "Type", [
      { value: "it_amc", label: "IT AMC" },
      { value: "subscription", label: "Subscription" },
    ]);
    select(
      "customer_id",
      "Customer",
      customers.map((c) => ({ value: c.id, label: str(c.company, c.name) })),
    );
    date("start_date", "Start date");
    date("end_date", "End date");
    date("first_payment", "First payment");
    select("payment_cycle", "Payment interval", [
      { value: 1, label: "Monthly" },
      { value: 3, label: "Quarterly" },
      { value: 6, label: "Half-yearly" },
      { value: 12, label: "Yearly" },
    ]);
    text(
      "installment_amount",
      "Installment amount · " + (old.currency ?? workspace?.currency),
      {
        required: true,
        number: true,
      },
    );
    select(
      "department",
      "Department",
      choices(["Admin", "IT", "Software", "Accounting"]),
    );
    select("status", "Status", choices(["active", "closed"]));
    text("notes", "Internal notes", { lines: true });
  }
  if (kind === "calendar") {
    text("title", "Reminder title", { required: true, max: 200 });
    select("kind", "Type", choices(["reminder", "bill", "amc"]));
    date("event_date", "Date");
    text("event_time", "Time · HH:MM", { required: true, max: 5 });
    select(
      "repeat_freq",
      "Repeats",
      choices(["none", "daily", "weekly", "monthly", "yearly"]),
    );
    text("repeat_interval", "Repeat every", { number: true });
    date("repeat_until", "Repeat until", false);
    select("reminder_minutes", "Notify before", [
      { value: 0, label: "At the time" },
      { value: 15, label: "15 minutes" },
      { value: 60, label: "1 hour" },
      { value: 1440, label: "1 day" },
      { value: 10080, label: "1 week" },
      { value: 43200, label: "30 days" },
    ]);
    select("status", "Status", choices(["active", "completed"]));
    text("note", "Details", { lines: true, max: 5000 });
  }
  if (kind === "updates")
    select(
      "project_id",
      "Project",
      list(options.projects).map((p) => ({ value: p.id, label: str(p.name) })),
    );
  if (kind === "users") {
    select("role", "Account type", [
      { value: "employee", label: "Employee" },
      { value: "customer", label: "Customer" },
      ...(old.role === "admin"
        ? [{ value: "admin", label: "Administrator" }]
        : []),
    ]);
    text(
      "name",
      values.role === "customer" ? "Contact name" : "Employee name",
      { required: true },
    );
    text("company", "Company name", {
      required: values.role === "customer",
      max: 160,
    });
    text("email", "Email / user ID", { required: true, max: 190 });
    text(
      "password",
      editing
        ? "New password (leave blank to keep)"
        : "Password · at least 8 characters",
      { required: !editing, password: true },
    );
    text("phone", "Phone");
    if (values.role !== "customer") {
      text("job_title", "Job title");
      text("employee_code", "Employee code");
      select(
        "department",
        "Department",
        choices(["Admin", "IT", "Software", "Accounting"]),
      );
    }
  }
  if (kind === "payment") {
    date("paid_at", "Payment date");
    text("amount", "Amount · " + (old.currency ?? workspace?.currency), {
      required: true,
      number: true,
    });
    text("reference", "Payment reference");
    text("notes", "Internal payment notes", { lines: true });
  }
  if (kind === "attendance-edit") {
    text("check_in", "Check in · company time YYYY-MM-DDTHH:MM", {
      required: true,
    });
    text("check_out", "Check out · company time YYYY-MM-DDTHH:MM");
    text("reason", "Reason for correction", {
      required: true,
      lines: true,
      max: 1000,
    });
  }
  if (kind === "password") {
    text("current_password", "Current password", {
      required: true,
      password: true,
    });
    text("new_password", "New password · at least 8 characters", {
      required: true,
      password: true,
    });
  }
  const bodyFor = () => {
    const x = { ...values };
    const only = (keys: string[]) =>
      Object.fromEntries(keys.map((k) => [k, x[k] ?? ""]));
    switch (kind) {
      case "projects":
        return {
          file: "api.php",
          action: editing
            ? "project_edit"
            : invoiceItems.length
              ? "project_create_with_items"
              : "project_create",
          body: {
            ...only([
              "name",
              "project_code",
              "project_company",
              "site_address",
              "description",
              "status",
              "started_at",
              "due_at",
              "google_maps_link",
            ]),
            client_id: num(x.client_id),
            ...(!editing && invoiceItems.length
              ? { items: reviewedItems(invoiceItems) }
              : {}),
            ...(editing
              ? { id: num(old.id), expected_status: old.status }
              : {}),
          },
        };
      case "assignment":
        return {
          file: "api.php",
          action: "project_assign",
          body: {
            project_id: num(old.id),
            member_ids: members,
            expected_member_ids: list(old.team)
              .map((p) => num(p.id))
              .sort((a, b) => a - b),
          },
        };
      case "item":
        return {
          file: editing ? "api_v22.php" : "api.php",
          action: editing ? "item_edit" : "project_item",
          body: {
            ...only(["item_name", "part_number", "planned_qty", "notes"]),
            ...(editing
              ? { id: num(old.id), quantity_version: num(old.quantity_version) }
              : { project_id: seed.project }),
          },
        };
      case "tasks":
        return {
          file: "api_v267.php",
          action: editing ? "save" : "create",
          body: {
            ...only([
              "title",
              "description",
              "company_name",
              "priority",
              "status",
              "due_at",
            ]),
            project_id: num(x.project_id),
            assignee_ids: members,
            ...(editing ? { id: num(old.id), version: num(old.version) } : {}),
          },
        };
      case "tickets":
        return {
          file: "api.php",
          action: "ticket_create",
          body: {
            ...only([
              "subject",
              "description",
              "department",
              "priority",
              "company",
            ]),
            assignee_ids: isAdmin(ctx.user) ? members : [],
            project_id: 0,
          },
        };
      case "tracker":
        return {
          file: "api_v270.php",
          action: "amc_save",
          body: {
            ...only([
              "title",
              "reference",
              "tracker_type",
              "start_date",
              "end_date",
              "first_payment",
              "payment_cycle",
              "installment_amount",
              "department",
              "status",
              "notes",
            ]),
            id: num(old.id),
            version: num(old.version),
            customer_id: num(x.customer_id),
            member_ids: members,
          },
        };
      case "calendar":
        return {
          file: "api_v270.php",
          action: "event_save",
          body: {
            ...only([
              "title",
              "kind",
              "event_date",
              "event_time",
              "repeat_freq",
              "repeat_interval",
              "repeat_until",
              "reminder_minutes",
              "note",
              "status",
            ]),
            all_day: x.all_day === true || x.all_day === 1,
            id: num(old.id),
            version: num(old.version),
            duration_minutes: 60,
            member_ids: isAdmin(ctx.user) ? members : [num(ctx.user?.id)],
          },
        };
      case "updates":
        return {
          file: "api.php",
          action: "project_update",
          body: {
            project_id: num(x.project_id),
            note: x.note ?? "",
            mention_ids: mentionIds(x.note ?? "", mentions),
          },
        };
      case "update-edit":
        return {
          file: "api_v22.php",
          action: "update_edit",
          body: {
            id: num(old.id),
            note: x.note ?? "",
            mention_ids: mentionIds(x.note ?? "", mentions),
          },
        };
      case "users":
        return {
          file: "api_v21.php",
          action: "user_save",
          body: {
            ...only([
              "name",
              "email",
              "password",
              "role",
              "company",
              "phone",
              "job_title",
              "employee_code",
              "department",
            ]),
            id: num(old.id),
            active: !!x.active,
            admin_privilege:
              x.role === "customer" ? false : !!x.admin_privilege,
            areas: x.role === "customer" ? ["tickets", "tracker"] : areas,
          },
        };
      case "payment":
        return {
          file: "api_v270.php",
          action: "payment",
          body: {
            ...only(["amount", "paid_at", "reference", "notes"]),
            amc_id: num(old.amc_id),
            due_date: old.due_date,
          },
        };
      case "attendance-edit":
        return {
          file: "api_v21.php",
          action: "attendance_time_edit",
          body: {
            id: num(old.id),
            version: old.version,
            check_in: x.check_in,
            check_out: x.still_open ? null : x.check_out,
            reason: x.reason,
          },
        };
      case "password":
        return {
          file: "api.php",
          action: "change_password",
          body: only(["current_password", "new_password"]),
        };
      default:
        throw new Error("Unsupported form.");
    }
  };
  const save = async () => {
    if (busy || readingInvoice) return;
    setError("");
    for (const d of defs) {
      const v = str(values[d.key], "");
      if (d.required && !v.trim()) {
        setError("Enter " + d.label + ".");
        return;
      }
      if (d.password && v && v.length < 8) {
        setError("Use at least 8 characters for the password.");
        return;
      }
      if (
        d.label.includes("YYYY-MM-DD") &&
        !["check_in", "check_out"].includes(d.key) &&
        v &&
        !/^\d{4}-\d{2}-\d{2}$/.test(v)
      ) {
        setError("Enter a date as YYYY-MM-DD.");
        return;
      }
    }
    if (kind === "tasks" && !members.length) {
      setError("Choose at least one employee.");
      return;
    }
    if (kind === "item" && !/^[1-9]\d*$/.test(String(values.planned_qty))) {
      setError("Planned quantity must be a positive whole number.");
      return;
    }
    if (
      ["updates", "update-edit"].includes(kind) &&
      !str(values.note, "").trim()
    ) {
      setError("Enter a work update.");
      return;
    }
    setBusy(true);
    try {
      const request = bodyFor();
      await ctx.api.call(request.file, request.action, { body: request.body });
      ctx.closeForm(token);
      ctx.refresh();
      router.back();
    } catch (e) {
      setError(
        !editing &&
          kind === "projects" &&
          invoiceItems.length &&
          (e as { status?: number }).status === 404
          ? "Update this portal to save a project with invoice items."
          : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  };
  const deleteUser = async () => {
    if (
      !(await confirmAction(
        "Delete this account?",
        "Sign-in will be disabled and the account moved to Trash.",
      ))
    )
      return;
    setBusy(true);
    try {
      await ctx.api.call("api_v22.php", "user_delete", {
        body: { ids: [num(old.id)] },
      });
      ctx.closeForm(token);
      ctx.refresh();
      router.back();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen
      title={`${editing ? "Edit" : "Add"} ${({ projects: "project", users: "users & access", item: "item", assignment: "employees", payment: "payment", "attendance-edit": "attendance time", "update-edit": "work update", password: "password" } as Row)[kind] ?? kind}`}
    >
      {loading && <Loading />}
      {error && <ErrorBox error={error} />}
      {kind === "projects" && !editing && (
        <Card>
          <InvoicePicker
            disabled={busy || loading}
            hasItems={invoiceItems.length > 0}
            onBusy={setReadingInvoice}
            onError={setError}
            onDraft={importDraft}
          />
          {invoiceStatus ? <Txt>{invoiceStatus}</Txt> : null}
        </Card>
      )}
      <Card>
        {defs.map((d) =>
          d.label.includes("YYYY-MM-DD") &&
          !["check_in", "check_out"].includes(d.key) ? (
            <DateField
              key={d.key}
              label={d.label}
              value={str(values[d.key], "")}
              onChange={(v) => set(d.key, v)}
              optional={!d.required}
            />
          ) : d.options ? (
            <Select
              key={d.key}
              label={d.label}
              value={values[d.key] ?? ""}
              options={d.options}
              onChange={(v) => set(d.key, v)}
              disabled={busy}
            />
          ) : (
            <Field
              key={d.key}
              label={d.label}
              value={str(values[d.key], "")}
              onChangeText={(v) => set(d.key, v)}
              multiline={d.lines}
              secureTextEntry={d.password}
              autoCapitalize={
                d.key === "email" || d.password ? "none" : "sentences"
              }
              keyboardType={
                d.number
                  ? "decimal-pad"
                  : d.key === "email"
                    ? "email-address"
                    : "default"
              }
              editable={!busy}
              maxLength={d.max}
            />
          ),
        )}
        {kind === "projects" && !editing && !!invoiceStatus && (
          <>
            <Heading>Project items</Heading>
            {invoiceItems.map((row) => (
              <View key={row.key} style={{ gap: 8, marginVertical: 6 }}>
                <Field
                  label="Item name"
                  value={row.item_name}
                  maxLength={200}
                  editable={!busy && !readingInvoice}
                  onChangeText={(v) => updateItem(row.key, "item_name", v)}
                />
                <Field
                  label="Planned quantity"
                  value={row.planned_qty}
                  editable={!busy && !readingInvoice}
                  keyboardType="number-pad"
                  onChangeText={(v) => updateItem(row.key, "planned_qty", v)}
                />
                <Button
                  secondary
                  label="Remove item"
                  disabled={busy || readingInvoice}
                  onPress={() =>
                    setInvoiceItems((v) => v.filter((i) => i.key !== row.key))
                  }
                />
              </View>
            ))}
            <Button
              secondary
              label="Add item"
              disabled={busy || readingInvoice || invoiceItems.length >= 250}
              onPress={() => {
                const key = ++nextKey.current;
                setInvoiceItems((v) => [
                  ...v,
                  { key, item_name: "", planned_qty: "1" },
                ]);
              }}
            />
          </>
        )}
        {kind === "calendar" && (
          <Checkbox
            label="All-day reminder"
            value={!!values.all_day}
            onChange={(v) => set("all_day", v)}
          />
        )}
        {["updates", "update-edit"].includes(kind) && (
          <MentionField
            label="Work update"
            entity="project"
            id={num(values.project_id ?? old.project_id)}
            value={str(values.note, "")}
            onChange={(v) => set("note", v)}
            selected={mentions}
            onSelect={setMentions}
          />
        )}
        {kind === "users" && (
          <>
            <Checkbox
              label="Account active"
              value={!!values.active}
              onChange={(v) => set("active", v)}
            />
            {values.role === "customer" ? (
              <Txt>
                Customer access: Tickets & Tracker. Customers see only their own
                linked records.
              </Txt>
            ) : (
              <>
                <Checkbox
                  label="Admin privilege"
                  value={!!values.admin_privilege}
                  onChange={(v) => set("admin_privilege", v)}
                />
                <Heading>Allowed portal areas</Heading>
                {MENU.filter((m) => m.key !== "settings").map((m) => (
                  <Checkbox
                    key={m.key}
                    label={m.name}
                    value={areas.includes(m.key)}
                    onChange={(checked) =>
                      setAreas(
                        checked
                          ? [...areas, m.key]
                          : areas.filter((a) => a !== m.key),
                      )
                    }
                  />
                ))}
              </>
            )}
          </>
        )}
        {kind === "attendance-edit" && (
          <Checkbox
            label="Still on site"
            value={!!values.still_open}
            onChange={(v) => set("still_open", v)}
          />
        )}
        {kind === "payment" && (
          <Txt>
            Installment: {old.due_date} · Remaining:{" "}
            {old.currency ?? workspace?.currency} {old.remaining}
          </Txt>
        )}
      </Card>
      {(["tasks", "tracker", "assignment"].includes(kind) ||
        (kind === "calendar" && isAdmin(ctx.user)) ||
        (kind === "tickets" && isAdmin(ctx.user))) && (
        <PeoplePicker
          people={people}
          selected={members}
          onChange={setMembers}
        />
      )}
      <Button
        label={busy ? "Saving…" : "Save"}
        disabled={busy || loading || readingInvoice}
        onPress={() => void save()}
        icon="save-outline"
      />
      {kind === "users" && editing && (
        <Button
          danger
          label="Delete account"
          onPress={() => void deleteUser()}
          disabled={busy}
        />
      )}
    </Screen>
  );
}
