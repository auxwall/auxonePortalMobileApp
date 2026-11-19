import React from "react";
import { View } from "react-native";
import { usePortal } from "../core/state";
import { Row, str, num, list, isCustomer } from "../core/types";
import { localTime, money } from "../core/domain";
import {
  Card,
  Heading,
  Txt,
  S,
  Chip,
  Caption,
  Team,
  Icon,
  C,
} from "../components/ui";
export function EntityCard({ kind, item }: { kind: string; item: Row }) {
  const { open, user } = usePortal();
  const title = item.subject ?? item.name ?? item.title ?? item.project_name;
  const company =
    item.client_company ??
    item.customer_company ??
    item.company ??
    item.client_name;
  return (
    <Card
      testID={`record-${kind}-${item.id}`}
      onPress={() => open(kind, num(item.id))}
    >
      <View
        style={[S.row, { justifyContent: "space-between", flexWrap: "nowrap" }]}
      >
        <Heading>{str(title)}</Heading>
        <Icon name="chevron-forward" color={C.muted} />
      </View>
      {company && (
        <View style={[S.row, { justifyContent: "space-between" }]}>
          <Txt style={{ fontWeight: "700", flex: 1 }}>{str(company)}</Txt>
          {kind === "projects" && <Chip value={item.status} />}
        </View>
      )}
      <View style={S.row}>
        {kind !== "projects" && (
          <Chip value={item.timeline_state ?? item.status} />
        )}{" "}
        {item.priority && <Chip value={item.priority} />}
      </View>
      {kind === "tasks" && (
        <Txt selectable>{str(item.description, "No description added.")}</Txt>
      )}
      {kind === "projects" && <WorkTimeline project={item} />}{" "}
      {item.due_at && <Caption label="Due" value={item.due_at} />}{" "}
      {kind === "tracker" && (
        <>
          <Caption
            label="Service dates"
            value={`${str(item.start_date)} → ${str(item.end_date)}`}
          />
          <Txt>
            {num(item.days_remaining) < 0
              ? `${Math.abs(num(item.days_remaining))} days expired`
              : `${num(item.days_remaining)} days remaining`}
          </Txt>
          {isCustomer(user) && (
            <View style={S.row}>
              <Caption
                label="Paid"
                value={money(item.paid_amount, item.currency)}
              />
              <Caption
                label="Outstanding"
                value={money(item.outstanding_amount, item.currency)}
              />
            </View>
          )}
        </>
      )}
      {!isCustomer(user) && ["projects", "tasks", "tickets"].includes(kind) && (
        <Team people={list(item.assignees ?? item.team)} />
      )}{" "}
      {item.updated_at && <Txt muted>{localTime(item.updated_at)}</Txt>}
    </Card>
  );
}
export function WorkTimeline({ project: p }: { project: Row }) {
  let message = "No due date";
  if (p.status === "completed") message = "Completed";
  else if (p.due_at) {
    const now = new Date(new Date().getTime() + 4 * 3600000)
      .toISOString()
      .slice(0, 10);
    const d = Math.round(
      (Date.parse(p.due_at + "T00:00:00Z") - Date.parse(now + "T00:00:00Z")) /
        86400000,
    );
    message =
      d < 0
        ? `${Math.abs(d)} days overdue`
        : d === 0
          ? "Due today"
          : `${d} days remaining`;
  }
  if (p.status === "on_hold") message = "On hold · " + message;
  const color =
    p.status === "on_hold"
      ? "#8051A6"
      : message.includes("overdue")
        ? C.red
        : p.status === "completed"
          ? C.green
          : C.gold;
  return (
    <View
      style={{
        backgroundColor: color + "0C",
        borderRadius: 14,
        padding: 12,
        gap: 9,
      }}
    >
      <Txt style={{ fontWeight: "700", color }}>{message}</Txt>
      <View
        style={{ height: 4, backgroundColor: color + "25", borderRadius: 5 }}
      >
        <View
          style={{
            height: 4,
            backgroundColor: color,
            width:
              p.status === "completed" || message.includes("overdue")
                ? "100%"
                : "45%",
            borderRadius: 5,
          }}
        />
      </View>
    </View>
  );
}
