import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { usePortal, useResource, notify, confirmAction } from "../core/state";
import {
  Row,
  Upload,
  str,
  num,
  list,
  isAdmin,
  isCustomer,
} from "../core/types";
import { mentionIds, money, whatsapp, dubaiDay } from "../core/domain";
import { pickAttachment, saveFile } from "../services/device";
import {
  Button,
  Caption,
  Card,
  Checkbox,
  Chip,
  choices,
  Empty,
  ErrorBox,
  Field,
  Heading,
  Loading,
  MentionField,
  Message,
  PeoplePicker,
  S,
  Screen,
  Select,
  Team,
  Txt,
  external,
} from "../components/ui";
import { EntityCard, WorkTimeline } from "./cards";
export function DetailScreen({ kind, id }: { kind: string; id: number }) {
  const ctx = usePortal();
  const file =
    kind === "projects"
      ? "api.php"
      : kind === "tasks"
        ? "api_v267.php"
        : kind === "tickets"
          ? "api.php"
          : kind === "tracker"
            ? isCustomer(ctx.user)
              ? "customer_tracker.php"
              : "api_v270.php"
            : "api_v270.php";
  const action =
    kind === "projects"
      ? "project_details"
      : kind === "tasks"
        ? "details"
        : kind === "tickets"
          ? "ticket_details"
          : kind === "tracker"
            ? isCustomer(ctx.user)
              ? "details"
              : "amc"
            : "event";
  const r = useResource(
    () => ctx.api.call(file, action, { params: { id } }),
    kind + id,
    false,
  );
  const data = r.data;
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const mutate = async (f: string, a: string, body: Row) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await ctx.api.call(f, a, { body });
      await r.reload();
      ctx.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (record: Row) => {
    if (
      !(await confirmAction(
        "Delete this record?",
        ["projects", "tasks", "tickets"].includes(kind)
          ? "The record will move to Trash."
          : "This record will be removed from the active list.",
      ))
    )
      return;
    const entity = (
      {
        projects: "project",
        tasks: "task",
        tickets: "ticket",
        tracker: "amc",
        calendar: "calendar",
      } as Row
    )[kind];
    try {
      if (kind === "tracker" || kind === "calendar")
        await ctx.api.call(
          "api_v270.php",
          kind === "tracker" ? "amc_delete" : "event_delete",
          { body: { id, version: num(record.version) } },
        );
      else if (kind === "tasks")
        await ctx.api.call("api_v267.php", "delete", {
          body: { id, version: num(record.version) },
        });
      else
        await ctx.api.call("api_v22.php", "delete", { body: { entity, id } });
      ctx.refresh();
      router.back();
    } catch (e) {
      notify((e as Error).message);
    }
  };
  return (
    <Screen
      title={
        (
          {
            projects: "Projects",
            tasks: "Tasks",
            tickets: "Tickets",
            tracker: "Tracker",
            calendar: "Calendar",
          } as Row
        )[kind] ?? "Details"
      }
      onRefresh={r.reload}
      refreshing={r.refreshing}
    >
      {r.loading && !data && <Loading />}
      {(r.error || error) && (
        <ErrorBox error={r.error || error} retry={r.reload} />
      )}{" "}
      {data && (
        <>
          {kind === "projects" &&
            (() => {
              const p = data.project ?? {};
              const assigned = list(data.team).some(
                (v) => num(v.id) === num(ctx.user?.id),
              );
              return (
                <>
                  <Card>
                    <Heading>{str(p.name)}</Heading>
                    <View style={[S.row, { justifyContent: "space-between" }]}>
                      <Txt style={{ flex: 1, fontWeight: "700" }}>
                        {str(p.client_company ?? p.client_name)}
                      </Txt>
                      <Chip value={p.status} />
                    </View>
                    <WorkTimeline project={p} />
                    <Caption label="Site" value={p.site_address} />
                    <Caption
                      label="Dates"
                      value={`${str(p.started_at)} → ${str(p.due_at)}`}
                    />
                    <Txt selectable>{str(p.description, "")}</Txt>
                    <Heading>Assigned employees</Heading>
                    <Team people={list(data.team)} />
                    {(p.google_maps_link || p.site_address) && (
                      <Button
                        secondary
                        label="Go to site"
                        onPress={() =>
                          void external(
                            str(
                              p.google_maps_link,
                              `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(str(p.site_address, ""))}`,
                            ),
                          )
                        }
                      />
                    )}
                  </Card>
                  {(isAdmin(ctx.user) || assigned) && (
                    <Button
                      label={
                        p.status === "completed"
                          ? "Completed"
                          : "Mark completed"
                      }
                      disabled={busy || p.status === "completed"}
                      icon="checkmark-circle-outline"
                      onPress={() => {
                        void confirmAction(
                          "Complete this work?",
                          "This marks the project completed for the whole team.",
                        ).then((yes) => {
                          if (yes)
                            void mutate("api.php", "project_complete", {
                              id,
                              completed: true,
                            });
                        });
                      }}
                    />
                  )}
                  {isAdmin(ctx.user) && (
                    <View style={S.row}>
                      <Button
                        secondary
                        label="Edit work"
                        onPress={() => ctx.form("projects", p)}
                      />
                      <Button
                        secondary
                        label="Assign employees"
                        onPress={() =>
                          ctx.form(
                            "assignment",
                            { id, team: data.team, employees: data.employees },
                            0,
                            { employees: data.employees },
                          )
                        }
                      />
                      <Button
                        secondary
                        label="Add item"
                        onPress={() => ctx.form("item", {}, id)}
                      />
                    </View>
                  )}
                  <Heading>Project items</Heading>
                  {!list(data.items).length && <Empty text="No items added." />}
                  {list(data.items).map((item) => (
                    <ProjectItem
                      key={item.id + ":" + item.quantity_version}
                      item={item}
                      project={id}
                      enabled={data.quantity_ready === true}
                      reload={r.reload}
                    />
                  ))}
                  <Heading>Tasks</Heading>
                  {list(data.tasks?.rows).map((t) => (
                    <EntityCard key={t.id} kind="tasks" item={t} />
                  ))}
                  <Heading>Work updates</Heading>
                  {list(data.updates).map((v) => (
                    <View key={v.id} style={{ gap: 8 }}>
                      <Message message={v} />
                      {isAdmin(ctx.user) && (
                        <Button
                          secondary
                          label="Edit update"
                          onPress={() => ctx.form("update-edit", v, id)}
                        />
                      )}
                    </View>
                  ))}
                  <UpdateComposer entity="project" id={id} saved={r.reload} />
                  {isAdmin(ctx.user) && (
                    <Button
                      danger
                      label="Delete project"
                      onPress={() => void remove(p)}
                    />
                  )}
                </>
              );
            })()}
          {kind === "tasks" &&
            (() => {
              const t = data.task ?? {};
              return (
                <>
                  <Card>
                    <Heading>{str(t.title)}</Heading>
                    <Txt muted>{str(t.task_number)}</Txt>
                    <View style={S.row}>
                      <Chip value={t.status} />
                      <Chip value={t.priority} />
                    </View>
                    <Caption label="Company" value={t.client_company} />
                    <Caption label="Project" value={t.project_name} />
                    <Caption label="Due" value={t.due_at} />
                    <Txt selectable>
                      {str(t.description, "No description added.")}
                    </Txt>
                    <Team people={list(t.assignees)} />
                  </Card>
                  <TaskComposer key={t.version} task={t} saved={r.reload} />
                  {isAdmin(ctx.user) && (
                    <Button
                      secondary
                      label="Edit task & assigned employees"
                      onPress={() => ctx.form("tasks", t)}
                    />
                  )}
                  <Heading>Task history</Heading>
                  {list(data.history?.rows).map((v) => (
                    <Message key={v.id} message={v} />
                  ))}
                  {isAdmin(ctx.user) && (
                    <Button
                      danger
                      label="Delete task"
                      onPress={() => void remove(t)}
                    />
                  )}
                </>
              );
            })()}
          {kind === "tickets" &&
            (() => {
              const t = data.ticket ?? {};
              return (
                <>
                  <Card>
                    <Heading>{str(t.subject)}</Heading>
                    <Txt muted>{str(t.ticket_number)}</Txt>
                    <View style={S.row}>
                      <Chip value={t.status} />
                      <Chip value={t.priority} />
                    </View>
                    <Caption
                      label="Company"
                      value={t.customer_company ?? t.company}
                    />
                    <Caption label="Department" value={t.department} />
                    <Txt selectable>{str(t.description)}</Txt>
                    {!isCustomer(ctx.user) && (
                      <>
                        <Heading>Assigned employees</Heading>
                        <Team people={list(t.assignees)} />
                      </>
                    )}
                  </Card>
                  {isAdmin(ctx.user) &&
                    (ctx.user?.areas ?? []).includes("users") && (
                      <Card>
                        <Heading>Customer portal access</Heading>
                        {num(t.customer_id) > 0 ? (
                          <>
                            <Caption
                              label="Linked customer"
                              value={
                                data.customer_access?.company ??
                                t.customer_company ??
                                t.company
                              }
                            />
                            <Caption
                              label="Account email"
                              value={data.customer_access?.email}
                            />
                          </>
                        ) : (
                          <>
                            <Txt>
                              Link this ticket to an existing customer account.
                            </Txt>
                            <Button
                              secondary
                              label="Link existing customer"
                              icon="link-outline"
                              onPress={() =>
                                router.push({
                                  pathname: "/customer-link",
                                  params: { id: String(id) },
                                })
                              }
                            />
                          </>
                        )}
                      </Card>
                    )}
                  <Heading>Conversation</Heading>
                  {list(data.messages).map((m) => (
                    <Message key={m.id} message={m} />
                  ))}
                  {list(data.attachments).map((a) => (
                    <Button
                      secondary
                      key={a.id}
                      label={str(a.original_name)}
                      icon="attach-outline"
                      onPress={() => {
                        void ctx.api
                          .bytes("support_api.php", "download", { id: a.id })
                          .then((bytes) =>
                            saveFile(
                              bytes,
                              str(a.original_name, "attachment"),
                              str(a.mime_type, "application/octet-stream"),
                            ),
                          )
                          .catch((e) => notify(e.message));
                      }}
                    />
                  ))}
                  <TicketComposer
                    key={"ticket-" + id}
                    ticket={t}
                    options={data.assignment_options ?? {}}
                    saved={r.reload}
                  />
                  {isAdmin(ctx.user) && (
                    <Button
                      danger
                      label="Delete ticket"
                      onPress={() => void remove(t)}
                    />
                  )}
                </>
              );
            })()}
          {kind === "tracker" && (
            <TrackerContent
              record={data.tracker ?? data.amc ?? {}}
              payments={list(data.payments)}
              customer={isCustomer(ctx.user)}
              reload={r.reload}
              remove={() => void remove(data.amc ?? {})}
            />
          )}
          {kind === "calendar" &&
            (() => {
              const e = data.event ?? {};
              const edit =
                isAdmin(ctx.user) || num(e.owner_id) === num(ctx.user?.id);
              return (
                <>
                  <Card>
                    <Heading>{str(e.title)}</Heading>
                    <Chip value={e.kind} />
                    <Caption label="Date" value={e.event_date} />
                    <Caption
                      label="Time · company time"
                      value={num(e.all_day) === 1 ? "All day" : e.event_time}
                    />
                    <Caption label="Repeats" value={e.repeat_freq} />
                    <Txt selectable>{str(e.note, "")}</Txt>
                    <Chip value={e.status} />
                  </Card>
                  {edit && (
                    <>
                      <Button
                        secondary
                        label="Edit reminder"
                        onPress={() => ctx.form("calendar", e)}
                      />
                      <Button
                        danger
                        label="Remove reminder"
                        onPress={() => void remove(e)}
                      />
                    </>
                  )}
                </>
              );
            })()}
        </>
      )}
    </Screen>
  );
}
function ProjectItem({
  item,
  project,
  enabled,
  reload,
}: {
  item: Row;
  project: number;
  enabled: boolean;
  reload: () => Promise<void>;
}) {
  const ctx = usePortal();
  const actual = num(
    item.actual_qty ?? item.installed_qty ?? item.deployed_qty,
  );
  const [amount, setAmount] = useState(String(actual)),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const update = async (tick?: boolean) => {
    if (busy) return;
    if (
      !/^(0|[1-9]\d*)(\.\d{1,2})?$/.test(amount) ||
      Number(amount) > 100000000 ||
      (Number(item.planned_qty) % 1 === 0 && Number(amount) % 1 !== 0)
    ) {
      setError("Enter a whole installed quantity.");
      return;
    }
    setBusy(true);
    try {
      await ctx.api.call(
        "api_v22.php",
        tick === undefined ? "item_quantity" : "item_deploy",
        {
          body: {
            id: num(item.id),
            quantity_version: num(item.quantity_version),
            ...(tick === undefined
              ? { actual_qty: amount }
              : { deployed: tick }),
          },
        },
      );
      await reload();
      ctx.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <Heading>{str(item.item_name)}</Heading>
      <Caption label="Part number" value={item.part_number} />
      <Txt>{str(item.notes, "")}</Txt>
      <Caption label="Planned quantity" value={item.planned_qty} />
      <Field
        label="Actual installed"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        editable={enabled && !busy}
      />
      <Txt muted>
        {actual} / {num(item.planned_qty)} installed ·{" "}
        {Math.max(0, num(item.planned_qty) - actual)} remaining
      </Txt>
      <Button
        label="Update quantity"
        disabled={!enabled || busy}
        onPress={() => void update()}
      />
      <Checkbox
        label="Installed / deployed"
        value={num(item.deployed) === 1}
        onChange={(v) => {
          if (enabled && !busy) void update(v);
        }}
      />
      {error && <ErrorBox error={error} />}{" "}
      {isAdmin(ctx.user) && (
        <Button
          secondary
          label="Edit item"
          onPress={() => ctx.form("item", item, project)}
        />
      )}
    </Card>
  );
}
function UpdateComposer({
  entity,
  id,
  saved,
}: {
  entity: string;
  id: number;
  saved: () => Promise<void>;
}) {
  const { api } = usePortal();
  const [note, setNote] = useState(""),
    [people, setPeople] = useState<Row[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const submit = async () => {
    if (busy || !note.trim()) return;
    setBusy(true);
    try {
      await api.call("api.php", "project_update", {
        body: {
          project_id: id,
          note: note.trim(),
          mention_ids: mentionIds(note, people),
        },
      });
      setNote("");
      setPeople([]);
      await saved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <Heading>Post work update</Heading>
      <MentionField
        label="Work update"
        value={note}
        onChange={setNote}
        entity={entity}
        id={id}
        selected={people}
        onSelect={setPeople}
      />
      {error && <ErrorBox error={error} />}
      <Button
        label="Post update"
        disabled={busy}
        onPress={() => void submit()}
      />
    </Card>
  );
}
function TaskComposer({
  task,
  saved,
}: {
  task: Row;
  saved: () => Promise<void>;
}) {
  const { api } = usePortal();
  const [status, setStatus] = useState(task.status),
    [note, setNote] = useState(""),
    [people, setPeople] = useState<Row[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api.call("api_v267.php", "save", {
        body: {
          id: num(task.id),
          version: num(task.version),
          status,
          note: note.trim(),
          mention_ids: mentionIds(note, people),
        },
      });
      setNote("");
      setPeople([]);
      await saved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <Heading>Update task</Heading>
      <Select
        label="Status"
        value={status}
        options={choices(["pending", "in_progress", "completed"])}
        onChange={setStatus}
      />
      <MentionField
        label="Progress note"
        entity="task"
        id={num(task.id)}
        value={note}
        onChange={setNote}
        selected={people}
        onSelect={setPeople}
      />
      {error && <ErrorBox error={error} />}
      <Button
        label="Reply & update"
        onPress={() => void save()}
        disabled={busy}
      />
    </Card>
  );
}
function TicketComposer({
  ticket: t,
  options,
  saved,
}: {
  ticket: Row;
  options: Row;
  saved: () => Promise<void>;
}) {
  const { api, user } = usePortal();
  const [message, setMessage] = useState(""),
    [people, setPeople] = useState<Row[]>([]),
    [status, setStatus] = useState(
      t.status === "waiting"
        ? "waiting"
        : ["closed", "resolved"].includes(t.status)
          ? "closed"
          : "open",
    ),
    [priority, setPriority] = useState(t.priority ?? "normal"),
    [privateNote, setPrivate] = useState(false),
    [members, setMembers] = useState<number[]>((t.assignee_ids ?? []).map(num)),
    [expectedMembers, setExpectedMembers] = useState<number[]>(
      (t.assignee_ids ?? []).map(num),
    ),
    [attachment, setAttachment] = useState<Upload | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const pick = async (camera: boolean) => {
    try {
      const a = await pickAttachment(camera);
      if (a) setAttachment(a);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const save = async () => {
    if (busy) return;
    if ((isCustomer(user) || attachment) && !message.trim()) {
      setError("Write a reply message.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.call(
        "support_api.php",
        isCustomer(user) ? "reply" : "update_reply",
        {
          fields: {
            id: String(t.id),
            message: message.trim(),
            mention_ids: JSON.stringify(mentionIds(message, people)),
            ...(!isCustomer(user)
              ? { status, priority, private_note: privateNote ? "1" : "0" }
              : {}),
            ...(isAdmin(user)
              ? {
                  assignee_ids: JSON.stringify(members),
                  expected_assignee_ids: JSON.stringify(expectedMembers),
                }
              : {}),
          },
          ...(attachment ? { attachment } : {}),
        },
      );
      setMessage("");
      setPeople([]);
      setAttachment(null);
      setExpectedMembers([...members]);
      await saved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <Heading>{isCustomer(user) ? "New reply" : "Reply & update"}</Heading>
      {!isCustomer(user) && (
        <>
          <Select
            label="Status"
            value={status}
            options={choices(["open", "waiting", "closed"])}
            onChange={setStatus}
          />
          <Select
            label="Priority"
            value={priority}
            options={choices(["low", "normal", "high", "urgent"])}
            onChange={setPriority}
          />
        </>
      )}
      {isAdmin(user) && (
        <PeoplePicker
          people={list(options.employees)}
          selected={members}
          onChange={setMembers}
        />
      )}
      <MentionField
        label="Reply message"
        entity="ticket"
        id={num(t.id)}
        value={message}
        onChange={setMessage}
        selected={people}
        onSelect={setPeople}
        privateNote={privateNote}
      />
      {!isCustomer(user) && (
        <Checkbox
          label="Internal note · staff only"
          value={privateNote}
          onChange={setPrivate}
        />
      )}
      <View style={S.row}>
        <Button
          secondary
          label="Camera"
          icon="camera-outline"
          disabled={busy}
          onPress={() => void pick(true)}
        />
        <Button
          secondary
          label="Attach file"
          icon="attach-outline"
          disabled={busy}
          onPress={() => void pick(false)}
        />
      </View>
      {attachment && (
        <>
          <Txt>{attachment.name} · up to 2 MB</Txt>
          <Button
            secondary
            label="Remove attachment"
            onPress={() => setAttachment(null)}
          />
        </>
      )}
      {error && <ErrorBox error={error} />}
      <Button
        label={busy ? "Saving…" : "Send reply & update"}
        onPress={() => void save()}
        disabled={busy}
      />
    </Card>
  );
}
function TrackerContent({
  record: a,
  payments,
  customer,
  reload,
  remove,
}: {
  record: Row;
  payments: Row[];
  customer: boolean;
  reload: () => Promise<void>;
  remove: () => void;
}) {
  const ctx = usePortal();
  const schedule = list(customer ? a.payment_dates : a.schedule);
  const url = whatsapp(a.customer_phone);
  return (
    <>
      <Card>
        <Heading>{str(a.title)}</Heading>
        <View style={S.row}>
          <Chip
            value={
              customer
                ? a.service_type
                : a.tracker_type === "subscription"
                  ? "Subscription"
                  : "IT AMC"
            }
          />
          <Chip value={a.timeline_state} />
        </View>
        <Caption label="Company" value={a.company} />
        <Caption label="Reference" value={a.reference} />
        {!customer && url && (
          <Button
            secondary
            label="WhatsApp customer"
            onPress={() => void external(url)}
          />
        )}
        <Caption
          label="Service dates"
          value={`${a.start_date} → ${a.end_date}`}
        />
        <Heading>
          {num(a.days_remaining) < 0
            ? `${Math.abs(num(a.days_remaining))} days expired`
            : `${num(a.days_remaining)} days remaining`}
        </Heading>
        <Caption
          label="Next unpaid date"
          value={a.next_payment_date ?? a.next_payment}
        />
        <Caption
          label="Payment frequency"
          value={a.payment_frequency ?? `${a.payment_cycle} months`}
        />
        <Caption label="Department" value={a.department} />
        {!customer && (
          <>
            <Caption label="Internal notes" value={a.notes} />
            <Team people={list(a.members)} />
          </>
        )}
      </Card>
      <Card>
        <Heading>Payment details</Heading>
        <View style={[S.row, { alignItems: "flex-start" }]}>
          {[
            ["Total scheduled", a.total_amount],
            ["Paid", a.paid_amount],
            [
              "Outstanding",
              a.outstanding_amount ?? num(a.total_amount) - num(a.paid_amount),
            ],
            ["Overdue", a.overdue_amount],
          ].map(([label, amount]) => (
            <View key={label} style={{ width: "46%" }}>
              <Caption label={label} value={money(amount, a.currency)} />
            </View>
          ))}
        </View>
      </Card>
      {!customer && isAdmin(ctx.user) && (
        <Button
          label="Send customer email"
          icon="mail-outline"
          onPress={() =>
            router.push({
              pathname: "/tracker-email",
              params: { id: String(a.id) },
            })
          }
        />
      )}
      <Heading>Payment schedule</Heading>
      {schedule.map((s) => (
        <Card key={s.due_date}>
          <View style={[S.row, { justifyContent: "space-between" }]}>
            <Heading>{s.due_date}</Heading>
            <Chip value={s.status} />
          </View>
          <Caption label="Amount" value={money(s.amount, a.currency)} />
          <Caption label="Paid" value={money(s.paid, a.currency)} />
          <Caption label="Remaining" value={money(s.remaining, a.currency)} />
          {!customer && isAdmin(ctx.user) && num(s.remaining) > 0 && (
            <Button
              secondary
              label="Record payment"
              onPress={() =>
                ctx.form("payment", {
                  ...s,
                  amc_id: a.id,
                  currency: a.currency,
                  amount: s.remaining,
                  paid_at: dubaiDay(),
                })
              }
            />
          )}
        </Card>
      ))}
      <Heading>Payment history</Heading>
      {!list(customer ? a.payment_history : payments).length && (
        <Empty text="No payments recorded yet." />
      )}
      {list(customer ? a.payment_history : payments).map((p) => (
        <Card key={p.id ?? p.reference}>
          <Heading>{money(p.amount, a.currency)}</Heading>
          <Caption label="Payment date" value={p.paid_at} />
          <Caption label="Installment" value={p.due_date} />
          <Caption label="Reference" value={p.reference} />
          {!customer && p.voided_at && <Chip value="Voided" />}
          {!customer && isAdmin(ctx.user) && !p.voided_at && (
            <Button
              danger
              label="Void payment"
              onPress={() => {
                void confirmAction(
                  "Void this payment?",
                  "The payment will be marked void and its history retained.",
                ).then(async (yes) => {
                  if (!yes) return;
                  try {
                    await ctx.api.call("api_v270.php", "payment_void", {
                      body: { amc_id: num(a.id), payment_id: num(p.id) },
                    });
                    await reload();
                  } catch (e) {
                    notify((e as Error).message);
                  }
                });
              }}
            />
          )}
        </Card>
      ))}
      {!customer && isAdmin(ctx.user) && (
        <>
          <Button
            secondary
            label="Edit tracker"
            onPress={() => ctx.form("tracker", a)}
          />
          <Button danger label="Delete tracker" onPress={remove} />
        </>
      )}
      {customer && (
        <Txt muted>
          For renewals or payment questions, contact your company’s support
          team.
        </Txt>
      )}
    </>
  );
}
