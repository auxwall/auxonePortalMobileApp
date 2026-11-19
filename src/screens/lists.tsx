import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { usePortal, useResource, confirmAction, notify } from "../core/state";
import { Row, MENU, str, list, num, isAdmin, isCustomer } from "../core/types";
import {
  Button,
  Card,
  Caption,
  Chip,
  Empty,
  ErrorBox,
  Field,
  Heading,
  Loading,
  Message,
  Pager,
  Person,
  S,
  Screen,
  Select,
  choices,
  Txt,
} from "../components/ui";
import { EntityCard } from "./cards";
export function ListingScreen({
  area,
  initial = {},
}: {
  area: string;
  initial?: Row;
}) {
  const ctx = usePortal();
  const [filters, setFilters] = useState<Row>(initial),
    [q, setQ] = useState(str(initial.q, "")),
    [page, setPage] = useState(1),
    [role, setRole] = useState("employee");
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((f) => ({ ...f, q }));
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [q]);
  const resource = useResource(
    async () => {
      const params = {
        ...filters,
        page,
        ...(area === "users" ? { role } : {}),
      };
      if (area === "tasks")
        return ctx.api.call("api_v267.php", "list", { params });
      if (area === "tracker")
        return ctx.api.call(
          isCustomer(ctx.user) ? "customer_tracker.php" : "api_v270.php",
          isCustomer(ctx.user) ? "list" : "amcs",
          { params },
        );
      if (area === "users")
        return ctx.api.call("api_v21.php", "users", { params });
      if (area === "trash")
        return ctx.api.call("api_v22.php", "trash", { params });
      return ctx.api.call("api.php", "list", {
        params: { ...params, kind: area },
      });
    },
    JSON.stringify([area, filters, page, role]),
  );
  const r = resource.data;
  const update = (key: string, v: string) => {
    setFilters({ ...filters, [key]: v });
    setPage(1);
  };
  const create =
    area === "tickets" ||
    area === "updates" ||
    (["projects", "tasks", "tracker", "users"].includes(area) &&
      isAdmin(ctx.user));
  const statuses: Record<string, string[]> = {
    tickets: ["", "open", "waiting", "closed", "unresolved"],
    projects: ["", "planning", "active", "on_hold", "completed"],
    tasks: [
      "",
      "pending",
      "in_progress",
      "completed",
      "due",
      "overdue",
      "open",
    ],
    tracker: ["", "active", "due_soon", "expired", "closed", "payment_due"],
  };
  const restore = async (v: Row) => {
    if (!(await confirmAction("Restore this record?", str(v.title ?? v.label))))
      return;
    try {
      await ctx.api.call("api_v22.php", "restore", {
        body: { entity: v.entity, id: num(v.entity_id) },
      });
      await resource.reload();
      ctx.refresh();
    } catch (e) {
      notify((e as Error).message);
    }
  };
  return (
    <Screen
      title={MENU.find((m) => m.key === area)?.name ?? area}
      onRefresh={resource.reload}
      refreshing={resource.refreshing}
    >
      {create && (
        <Button
          label={
            (
              {
                projects: "New project",
                tasks: "Assign task",
                tracker: "Add tracker",
                users: "Add account",
                updates: "Post work update",
                tickets: "Create ticket",
              } as Row
            )[area]
          }
          icon="add"
          onPress={() => ctx.form(area)}
        />
      )}
      {area !== "trash" && (
        <Field
          label={`Search ${area === "projects" ? "projects" : area}`}
          value={q}
          onChangeText={setQ}
          placeholder="Name, company, reference…"
        />
      )}
      {statuses[area] && (
        <Select
          label="Status"
          value={filters.status ?? ""}
          options={statuses[area].map((s) => ({
            value: s,
            label: s ? choices([s])[0].label : "All statuses",
          }))}
          onChange={(v) => update("status", v)}
        />
      )}
      {area === "tracker" && (
        <Select
          label="Tracker type"
          value={filters[isCustomer(ctx.user) ? "type" : "tracker_type"] ?? ""}
          options={[
            { value: "", label: "IT AMC & subscriptions" },
            { value: "it_amc", label: "IT AMC" },
            { value: "subscription", label: "Subscription" },
          ]}
          onChange={(v) =>
            update(isCustomer(ctx.user) ? "type" : "tracker_type", v)
          }
        />
      )}
      {area === "users" && (
        <Select
          label="Account type"
          value={role}
          options={[
            { value: "employee", label: "Employees" },
            { value: "customer", label: "Customers" },
          ]}
          onChange={(v) => {
            setRole(v);
            setPage(1);
          }}
        />
      )}
      {resource.error && (
        <ErrorBox error={resource.error} retry={resource.reload} />
      )}{" "}
      {resource.loading && !r && <Loading />}
      {r && (
        <>
          {!list(r.rows).length && <Empty />}
          {list(r.rows).map((v, i) =>
            area === "users" ? (
              <Card key={v.id} onPress={() => ctx.form("users", v)}>
                <Person person={v} />
                {v.company && <Txt>{v.company}</Txt>}
                <Txt>{str(v.email)}</Txt>
                <View style={S.row}>
                  <Chip value={num(v.active) === 1 ? "active" : "disabled"} />
                  {v.admin_privilege && <Chip value="admin" />}
                </View>
              </Card>
            ) : area === "trash" ? (
              <Card key={i}>
                <Heading>{str(v.title ?? v.label)}</Heading>
                <Caption label="Type" value={v.entity} />
                <Button
                  secondary
                  label="Restore"
                  onPress={() => void restore(v)}
                  icon="refresh"
                />
              </Card>
            ) : area === "updates" ? (
              <View key={v.id} style={{ gap: 8 }}>
                <Heading>{str(v.project_name)}</Heading>
                <Message message={v} />
                {num(v.project_id) > 0 && (
                  <Button
                    secondary
                    label="Open project"
                    onPress={() => ctx.open("projects", num(v.project_id))}
                  />
                )}
              </View>
            ) : (
              <EntityCard key={v.id} kind={area} item={v} />
            ),
          )}
          <Pager data={r} page={page} onPage={setPage} />
        </>
      )}
    </Screen>
  );
}
